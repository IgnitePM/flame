import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dispatchMcpJsonRpc } from './mcpProtocol.mjs';
import {
  buildLeadUpdate,
  dealStatusMatches,
  leadMatchesQuery,
  resolveStageId,
} from './mcpSales.mjs';
import { resolvePipelineStages } from '../../../src/utils/salesPipeline.js';

const STAGES = resolvePipelineStages(null);

async function callTool(name, args, id = 1) {
  const res = await dispatchMcpJsonRpc({
    jsonrpc: '2.0',
    id,
    method: 'tools/call',
    params: { name, arguments: args },
  });
  return res.body.result;
}

describe('resolveStageId', () => {
  it('accepts a stage id', () => {
    assert.equal(resolveStageId(STAGES, 'proposal_sent'), 'proposal_sent');
  });

  it('accepts a stage label case-insensitively', () => {
    assert.equal(resolveStageId(STAGES, '  proposal SENT '), 'proposal_sent');
    assert.equal(resolveStageId(STAGES, 'Closed (Won)'), 'closed_won');
  });

  it('rejects an unknown stage and lists the valid ones', () => {
    assert.throws(
      () => resolveStageId(STAGES, 'hot_lead'),
      (err) => {
        assert.equal(err.code, 'bad_request');
        assert.match(err.message, /Unknown stage "hot_lead"/);
        assert.match(err.message, /new_lead/);
        return true;
      },
    );
  });
});

describe('dealStatusMatches', () => {
  const open = { closed: false, isWon: false, isLost: false };
  const won = { closed: true, isWon: true, isLost: false };
  const lost = { closed: true, isWon: false, isLost: true };

  it('filters by open, won, lost, closed, and all', () => {
    assert.equal(dealStatusMatches(open, 'open'), true);
    assert.equal(dealStatusMatches(won, 'open'), false);
    assert.equal(dealStatusMatches(won, 'won'), true);
    assert.equal(dealStatusMatches(lost, 'won'), false);
    assert.equal(dealStatusMatches(lost, 'lost'), true);
    assert.equal(dealStatusMatches(open, 'closed'), false);
    assert.equal(dealStatusMatches(lost, 'closed'), true);
    assert.equal(dealStatusMatches(open, 'all'), true);
    assert.equal(dealStatusMatches(won, 'all'), true);
  });
});

describe('leadMatchesQuery', () => {
  const lead = {
    companyName: 'Acme Plumbing',
    website: 'acmeplumbing.ca',
    primaryContact: { name: 'Jo Smith', email: 'jo@acmeplumbing.ca' },
  };

  it('matches on company, website, and primary contact fields', () => {
    assert.equal(leadMatchesQuery(lead, 'acme'), true);
    assert.equal(leadMatchesQuery(lead, 'acmeplumbing.ca'), true);
    assert.equal(leadMatchesQuery(lead, 'jo smith'), true);
    assert.equal(leadMatchesQuery(lead, 'jo@acme'), true);
  });

  it('rejects unrelated queries', () => {
    assert.equal(leadMatchesQuery(lead, 'roofing'), false);
  });
});

describe('buildLeadUpdate', () => {
  it('only includes fields the caller actually sent', () => {
    const update = buildLeadUpdate({ leadId: 'x', industry: 'Plumbing' });
    assert.deepEqual(update.fields, {});
    assert.deepEqual(update.contactPatch, {});
    assert.deepEqual(update.profilePatch, { industry: 'Plumbing' });
  });

  it('keeps companyName and the legacy name field in sync', () => {
    const update = buildLeadUpdate({ companyName: '  Acme  ' });
    assert.equal(update.fields.companyName, 'Acme');
    assert.equal(update.fields.name, 'Acme');
  });

  it('rejects an empty companyName', () => {
    assert.throws(() => buildLeadUpdate({ companyName: '   ' }), /companyName cannot be empty/);
  });

  it('maps contact arguments onto primary contact keys', () => {
    const update = buildLeadUpdate({
      contactName: 'Jo',
      contactEmail: 'jo@example.com',
      contactTitle: 'Owner',
    });
    assert.deepEqual(update.contactPatch, {
      name: 'Jo',
      email: 'jo@example.com',
      title: 'Owner',
    });
  });

  it('treats appendNotes as an addition, not a replacement', () => {
    const update = buildLeadUpdate({ appendNotes: 'Called, asked for pricing' });
    assert.equal(update.appendNotes, 'Called, asked for pricing');
    assert.equal(update.fields.notes, undefined);
  });

  it('rejects notes that exceed the note limit', () => {
    assert.throws(
      () => buildLeadUpdate({ appendNotes: 'x'.repeat(12_001) }),
      (err) => err.code === 'too_long',
    );
  });
});

describe('sales tool validation (no Firestore calls)', () => {
  it('create_lead requires companyName', async () => {
    const result = await callTool('create_lead', { website: 'x.ca' });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /companyName is required/);
  });

  it('create_lead rejects a malformed ownerEmail', async () => {
    const result = await callTool('create_lead', {
      companyName: 'Acme',
      ownerEmail: 'not-an-email',
    });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /ownerEmail must be an email address/);
  });

  it('update_lead requires at least one change', async () => {
    const result = await callTool('update_lead', { leadId: 'abc' });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /Nothing to update/);
  });

  it('update_lead rejects a leadId that could address another document', async () => {
    const result = await callTool('update_lead', { leadId: 'leads/other', phone: '1' });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /leadId is required/);
  });

  it('log_lead_activity rejects an unknown activity type', async () => {
    const result = await callTool('log_lead_activity', {
      leadId: 'abc',
      type: 'client_note_saved',
      body: 'hi',
    });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /type must be one of/);
  });

  it('log_lead_activity requires a body or title', async () => {
    const result = await callTool('log_lead_activity', { leadId: 'abc', type: 'call' });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /body or title is required/);
  });

  it('create_deal rejects passing both leadId and clientId', async () => {
    const result = await callTool('create_deal', { leadId: 'a', clientId: 'b' });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /not both/);
  });

  it('create_deal requires a link to a lead or client', async () => {
    const result = await callTool('create_deal', { name: 'Orphan deal' });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /leadId or clientId is required/);
  });

  it('create_deal rejects a malformed closeDate', async () => {
    const result = await callTool('create_deal', {
      leadId: 'a',
      closeDate: 'next friday',
    });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /YYYY-MM-DD/);
  });

  it('update_deal requires at least one change', async () => {
    const result = await callTool('update_deal', { dealId: 'd1' });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /Nothing to update/);
  });

  it('add_deal_note rejects empty text', async () => {
    const result = await callTool('add_deal_note', { dealId: 'd1', text: '   ' });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /text is required/);
  });

  it('get_sales_pipeline rejects a malformed ownerEmail', async () => {
    const result = await callTool('get_sales_pipeline', { ownerEmail: 'bob' });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /ownerEmail must be an email address/);
  });

  it('list_leads rejects an unknown status filter', async () => {
    const result = await callTool('list_leads', { status: 'hot' });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /status must be one of/);
  });

  it('list_deals rejects an unknown status filter', async () => {
    const result = await callTool('list_deals', { status: 'stalled' });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /status must be one of/);
  });
});
