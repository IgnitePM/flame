import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  dispatchMcpJsonRpc,
  handleInitialize,
  listMcpTools,
} from './mcpProtocol.mjs';

describe('handleInitialize', () => {
  it('returns tools capability and server info', () => {
    const result = handleInitialize({ protocolVersion: '2025-03-26' });
    assert.equal(result.protocolVersion, '2025-03-26');
    assert.ok(result.capabilities.tools);
    assert.equal(result.serverInfo.name, 'ignite-flame');
    assert.match(result.instructions, /log_perplexity_credits/i);
  });
});

describe('listMcpTools', () => {
  it('exposes read + write tools', () => {
    const { tools } = listMcpTools();
    const names = tools.map((t) => t.name).sort();
    assert.deepEqual(names, [
      'add_deal_note',
      'add_subtask',
      'add_todo_comment',
      'complete_todo',
      'create_client_note',
      'create_deal',
      'create_lead',
      'create_todo',
      'get_client',
      'get_client_notes',
      'get_deal',
      'get_lead',
      'get_retainer_usage',
      'get_sales_pipeline',
      'get_timesheet_audit',
      'link_document',
      'list_completed_todos',
      'list_deals',
      'list_leads',
      'list_open_todos',
      'list_staff',
      'list_staff_timesheets',
      'list_time_logs',
      'log_expense',
      'log_lead_activity',
      'log_perplexity_credits',
      'log_time',
      'search_clients',
      'update_deal',
      'update_lead',
      'update_todo',
      'update_todo_due_date',
    ]);
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
    assert.equal(byName.search_clients.annotations.readOnlyHint, true);
    assert.equal(byName.create_todo.annotations.readOnlyHint, false);
    assert.equal(byName.update_todo.annotations.readOnlyHint, false);
    assert.ok(byName.create_todo.inputSchema.properties.recurrenceMode);
    assert.equal(byName.log_time.annotations.readOnlyHint, false);
    assert.equal(byName.link_document.annotations.readOnlyHint, false);
  });

  it('marks sales reads read-only and sales writes as writes', () => {
    const { tools } = listMcpTools();
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
    for (const name of [
      'get_sales_pipeline',
      'list_leads',
      'get_lead',
      'list_deals',
      'get_deal',
    ]) {
      assert.equal(byName[name].annotations.readOnlyHint, true, name);
    }
    for (const name of [
      'create_lead',
      'update_lead',
      'log_lead_activity',
      'create_deal',
      'update_deal',
      'add_deal_note',
    ]) {
      assert.equal(byName[name].annotations.readOnlyHint, false, name);
    }
    assert.deepEqual(byName.list_leads.inputSchema.properties.status.enum, [
      'open',
      'converted',
      'archived',
      'all',
    ]);
    assert.deepEqual(byName.log_lead_activity.inputSchema.properties.type.enum, [
      'note',
      'call',
      'meeting',
      'email_sent',
      'email_received',
      'tag',
    ]);
  });

  it('exposes no sales tool that deletes or archives', () => {
    const names = listMcpTools().tools.map((t) => t.name);
    assert.equal(names.some((n) => /delete|archive|convert/i.test(n)), false);
  });

  it('marks all time-tracking audit tools as read-only', () => {
    const { tools } = listMcpTools();
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
    for (const name of [
      'list_staff',
      'get_timesheet_audit',
      'list_staff_timesheets',
      'list_time_logs',
      'list_completed_todos',
    ]) {
      assert.equal(byName[name].annotations.readOnlyHint, true, name);
      assert.equal(byName[name].annotations.destructiveHint, false, name);
    }
    assert.deepEqual(
      byName.list_staff_timesheets.inputSchema.properties.status.enum,
      ['all', 'active', 'break', 'completed'],
    );
  });
});

describe('dispatchMcpJsonRpc', () => {
  it('handles notifications with 202', async () => {
    const res = await dispatchMcpJsonRpc({
      jsonrpc: '2.0',
      method: 'notifications/initialized',
    });
    assert.equal(res.status, 202);
  });

  it('lists tools without Firestore', async () => {
    const res = await dispatchMcpJsonRpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/list',
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.result.tools.length, 32);
  });

  it('validates bad dates on get_timesheet_audit before touching Firestore', async () => {
    const res = await dispatchMcpJsonRpc({
      jsonrpc: '2.0',
      id: 10,
      method: 'tools/call',
      params: {
        name: 'get_timesheet_audit',
        arguments: { startDate: '2026-02-31' },
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.result.isError, true);
    assert.match(res.body.result.content[0].text, /valid calendar date/i);
  });

  it('returns tool error for unknown tool', async () => {
    const res = await dispatchMcpJsonRpc({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'drop_database', arguments: {} },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.result.isError, true);
  });

  it('requires category for create_todo before Firestore write', async () => {
    const res = await dispatchMcpJsonRpc({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'create_todo',
        arguments: { clientId: 'missing', text: 'Do thing' },
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.result.isError, true);
    assert.match(res.body.result.content[0].text, /category/i);
  });

  it('requires credits for log_perplexity_credits', async () => {
    const res = await dispatchMcpJsonRpc({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'log_perplexity_credits',
        arguments: { clientId: 'x', category: 'SEO' },
      },
    });
    assert.equal(res.body.result.isError, true);
    assert.match(res.body.result.content[0].text, /credits/i);
  });

  it('requires url or driveFileId for link_document', async () => {
    const res = await dispatchMcpJsonRpc({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: {
        name: 'link_document',
        arguments: { clientId: 'x' },
      },
    });
    assert.equal(res.body.result.isError, true);
    assert.match(res.body.result.content[0].text, /url|driveFileId/i);
  });

  it('requires todoId+text for add_todo_comment', async () => {
    const res = await dispatchMcpJsonRpc({
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: {
        name: 'add_todo_comment',
        arguments: { clientId: 'x', text: '' },
      },
    });
    assert.equal(res.body.result.isError, true);
    assert.match(res.body.result.content[0].text, /todoId|text/i);
  });

  it('requires todoId for complete_todo', async () => {
    const res = await dispatchMcpJsonRpc({
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: {
        name: 'complete_todo',
        arguments: { clientId: 'x' },
      },
    });
    assert.equal(res.body.result.isError, true);
    assert.match(res.body.result.content[0].text, /todoId/i);
  });
});
