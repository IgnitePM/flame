/**
 * Sales pipeline (leads, deals, lead activity) for the Perplexity MCP connector.
 *
 * Reads and writes use the same Firestore documents and field shapes as the
 * Sales Funnel UI, so anything the agent writes shows up on the board normally.
 * Deliberately excluded: deleting or archiving leads/deals, and converting a
 * lead into a client. Those stay with staff in the app.
 */

import {
  listSalesDealsForCoach,
  buildSalesAiPayload,
} from '../../../src/utils/salesAiPayload.js';
import {
  isClosedStage,
  leadDisplayName,
  makeDealNote,
  normalizeDealAssociation,
  resolvePipelineStages,
  stageById,
  todayYmd,
} from '../../../src/utils/salesPipeline.js';
import { buildLeadActivityDoc } from '../../../src/utils/leadActivity.js';
import { normalizeCompanyProfileFields } from '../../../src/utils/clientCompanyProfile.js';
import {
  normalizeClientContacts,
  normalizePrimaryContact,
} from '../../../src/utils/clientDocuments.js';
import { clip, MAX_NOTE_CHARS } from './mcpSanitize.mjs';
import {
  mergeNoteText,
  resolveMcpActorEmail,
} from './mcpClientWriteUtils.mjs';
import {
  DEAL_STATUS_FILTERS,
  LEAD_ACTIVITY_TYPES,
  LEAD_STATUS_FILTERS,
} from './mcpSalesConstants.mjs';
import {
  createDoc,
  fetchCollection,
  fetchDoc,
  getDigestDb,
  mergeDoc,
  mergeDocTransactional,
} from './firebaseDigestClient.mjs';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;
const MAX_ACTIVITIES = 25;
const MAX_DEAL_NOTES = 20;
const MAX_ACTIVITY_BODY_CHARS = 1_000;
const MAX_TEXT_FIELD_CHARS = 500;
const MAX_NAME_CHARS = 200;

const PROFILE_KEYS = Object.keys(normalizeCompanyProfileFields({}));

function fail(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function clampLimit(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return DEFAULT_LIMIT;
  return Math.min(MAX_LIMIT, Math.max(1, Math.floor(n)));
}

function cleanText(raw, max = MAX_TEXT_FIELD_CHARS) {
  return clip(String(raw ?? '').trim(), max);
}

function requireId(raw, field) {
  const id = String(raw ?? '').trim();
  if (!id || id === 'undefined' || id.includes('/')) {
    throw fail('bad_request', `${field} is required (a Firestore document id).`);
  }
  return id;
}

function optionalEmail(raw, field) {
  if (raw === undefined || raw === null) return undefined;
  const s = String(raw).trim().toLowerCase();
  if (!s) return '';
  if (!s.includes('@')) {
    throw fail('bad_request', `${field} must be an email address.`);
  }
  return s;
}

function optionalDate(raw, field) {
  if (raw === undefined) return undefined;
  if (raw === null || String(raw).trim() === '') return null;
  const s = String(raw).trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    throw fail('bad_request', `${field} must be a date in YYYY-MM-DD format.`);
  }
  return s;
}

function optionalAmount(raw, field) {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) {
    throw fail('bad_request', `${field} must be a number of 0 or more.`);
  }
  return n;
}

function normalizeName(raw) {
  return String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function recencyOf(record) {
  return Number(record?.lastActivityAt || record?.updatedAt || record?.createdAt || 0);
}

function byRecencyDesc(a, b) {
  return recencyOf(b) - recencyOf(a);
}

async function loadStages(db) {
  return resolvePipelineStages(await fetchDoc(db, 'settings/salesPipeline'));
}

export function resolveStageId(stages, raw) {
  const q = String(raw ?? '').trim();
  const lower = q.toLowerCase();
  const hit = stages.find(
    (s) => s.id === q || s.label.trim().toLowerCase() === lower,
  );
  if (!hit) {
    const valid = stages.map((s) => `${s.id} (${s.label})`).join(', ');
    throw fail('bad_request', `Unknown stage "${q}". Valid stages: ${valid}.`);
  }
  return hit.id;
}

export function dealStatusMatches(row, status) {
  if (status === 'all') return true;
  if (status === 'open') return !row.closed;
  if (status === 'won') return row.isWon;
  if (status === 'lost') return row.isLost;
  if (status === 'closed') return row.closed;
  return true;
}

function dealBrief(deal, stages) {
  const stage = stageById(stages, deal.stageId);
  return {
    id: deal.id,
    name: deal.name || 'Untitled deal',
    amount: Number(deal.amount) || 0,
    stageId: deal.stageId || '',
    stage: stage?.label || deal.stageId || '',
    closed: isClosedStage(stage),
    isWon: !!stage?.isWon,
    isLost: !!stage?.isLost,
    ownerEmail: deal.ownerEmail || '',
    closeDate: deal.closeDate || null,
    lastActivityAt: deal.lastActivityAt || deal.updatedAt || deal.createdAt || null,
    leadId: deal.leadId || null,
    clientId: deal.clientId || null,
  };
}

function leadSummary(lead, leadDeals, stages) {
  const openDeals = leadDeals.filter(
    (d) => !isClosedStage(stageById(stages, d.stageId)),
  );
  return {
    id: lead.id,
    companyName: leadDisplayName(lead, 'Untitled lead'),
    website: lead.website || '',
    phone: lead.phone || '',
    status: lead.status || 'open',
    ownerEmail: lead.ownerEmail || '',
    primaryContact: normalizePrimaryContact(lead.primaryContact),
    lastActivityAt: lead.lastActivityAt || lead.updatedAt || lead.createdAt || null,
    openDealCount: openDeals.length,
    openDealIds: openDeals.map((d) => d.id),
    convertedClientId: lead.convertedClientId || null,
  };
}

function activityView(activity) {
  return {
    id: activity.id,
    type: activity.type || '',
    title: activity.title || '',
    body: clip(activity.body || '', MAX_ACTIVITY_BODY_CHARS),
    actorEmail: activity.actorEmail || '',
    source: activity.source || '',
    at: activity.at || null,
  };
}

export function leadMatchesQuery(lead, q) {
  const haystack = [
    leadDisplayName(lead, ''),
    lead.name,
    lead.companyName,
    lead.website,
    lead.phone,
    lead.primaryContact?.name,
    lead.primaryContact?.email,
  ]
    .map((v) => String(v || '').toLowerCase())
    .join(' ');
  return haystack.includes(q);
}

export async function listLeads({
  query,
  status = 'open',
  ownerEmail,
  limit,
} = {}) {
  const statusFilter = String(status || 'open').trim().toLowerCase();
  if (!LEAD_STATUS_FILTERS.includes(statusFilter)) {
    throw fail('bad_request', `status must be one of: ${LEAD_STATUS_FILTERS.join(', ')}.`);
  }
  const owner = optionalEmail(ownerEmail, 'ownerEmail');
  const q = String(query || '').trim().toLowerCase();
  const db = await getDigestDb();
  const [leads, deals, stages] = await Promise.all([
    fetchCollection(db, 'leads'),
    fetchCollection(db, 'deals'),
    loadStages(db),
  ]);

  const matched = leads
    .filter((lead) => {
      const s = lead.status || 'open';
      if (statusFilter !== 'all' && s !== statusFilter) return false;
      if (owner && String(lead.ownerEmail || '').toLowerCase() !== owner) return false;
      if (q && !leadMatchesQuery(lead, q)) return false;
      return true;
    })
    .sort(byRecencyDesc);

  const dealsByLead = new Map();
  for (const d of deals) {
    if (!d.leadId) continue;
    if (!dealsByLead.has(d.leadId)) dealsByLead.set(d.leadId, []);
    dealsByLead.get(d.leadId).push(d);
  }

  const page = matched.slice(0, clampLimit(limit));
  return {
    count: page.length,
    totalMatched: matched.length,
    leads: page.map((lead) =>
      leadSummary(lead, dealsByLead.get(lead.id) || [], stages),
    ),
  };
}

export async function getLead({ leadId } = {}) {
  const id = requireId(leadId, 'leadId');
  const db = await getDigestDb();
  const lead = await fetchDoc(db, `leads/${id}`);
  if (!lead) throw fail('not_found', 'Lead not found. Try list_leads.');

  const [deals, activities, stages] = await Promise.all([
    fetchCollection(db, 'deals', { where: [['leadId', '==', id]] }),
    fetchCollection(db, 'leadActivities', { where: [['leadId', '==', id]] }),
    loadStages(db),
  ]);

  return {
    lead: {
      id: lead.id,
      companyName: leadDisplayName(lead, 'Untitled lead'),
      status: lead.status || 'open',
      ownerEmail: lead.ownerEmail || '',
      website: lead.website || '',
      phone: lead.phone || '',
      notes: clip(lead.notes || '', MAX_NOTE_CHARS),
      primaryContact: normalizePrimaryContact(lead.primaryContact),
      contacts: normalizeClientContacts(lead.contacts),
      profile: normalizeCompanyProfileFields(lead),
      convertedClientId: lead.convertedClientId || null,
      createdAt: lead.createdAt || null,
      updatedAt: lead.updatedAt || null,
      lastActivityAt: lead.lastActivityAt || null,
    },
    deals: deals.sort(byRecencyDesc).map((d) => dealBrief(d, stages)),
    activities: activities
      .sort((a, b) => Number(b.at || 0) - Number(a.at || 0))
      .slice(0, MAX_ACTIVITIES)
      .map(activityView),
  };
}

export async function listDeals({
  status = 'open',
  stage,
  ownerEmail,
  leadId,
  clientId,
  limit,
} = {}) {
  const statusFilter = String(status || 'open').trim().toLowerCase();
  if (!DEAL_STATUS_FILTERS.includes(statusFilter)) {
    throw fail('bad_request', `status must be one of: ${DEAL_STATUS_FILTERS.join(', ')}.`);
  }
  const owner = optionalEmail(ownerEmail, 'ownerEmail');
  const lid = String(leadId || '').trim();
  const cid = String(clientId || '').trim();
  const db = await getDigestDb();
  const [deals, leads, clients, stages] = await Promise.all([
    fetchCollection(db, 'deals'),
    fetchCollection(db, 'leads'),
    fetchCollection(db, 'clients'),
    loadStages(db),
  ]);

  let stageIds = null;
  if (stage !== undefined && String(stage).trim() !== '') {
    stageIds = new Set([resolveStageId(stages, stage)]);
  }

  const scoped = deals.filter((d) => {
    if (owner && String(d.ownerEmail || '').toLowerCase() !== owner) return false;
    if (lid && d.leadId !== lid) return false;
    if (cid && d.clientId !== cid) return false;
    if (stageIds && !stageIds.has(d.stageId)) return false;
    return true;
  });

  const rows = listSalesDealsForCoach({ deals: scoped, leads, clients, stages })
    .filter((row) => dealStatusMatches(row, statusFilter))
    .sort((a, b) => (b.lastActivityAt || 0) - (a.lastActivityAt || 0));

  const page = rows.slice(0, clampLimit(limit));
  return {
    count: page.length,
    totalMatched: rows.length,
    deals: page,
  };
}

export async function getDeal({ dealId } = {}) {
  const id = requireId(dealId, 'dealId');
  const db = await getDigestDb();
  const deal = await fetchDoc(db, `deals/${id}`);
  if (!deal) throw fail('not_found', 'Deal not found. Try list_deals.');

  const [stages, lead, client] = await Promise.all([
    loadStages(db),
    deal.leadId ? fetchDoc(db, `leads/${deal.leadId}`) : null,
    deal.clientId ? fetchDoc(db, `clients/${deal.clientId}`) : null,
  ]);

  const notes = Array.isArray(deal.notes) ? deal.notes : [];
  let linked = null;
  if (lead) {
    linked = {
      type: 'lead',
      id: lead.id,
      name: leadDisplayName(lead, 'Lead'),
      status: lead.status || 'open',
      primaryContact: normalizePrimaryContact(lead.primaryContact),
    };
  } else if (client) {
    linked = {
      type: 'client',
      id: client.id,
      name: client.name || 'Client',
      primaryContact: normalizePrimaryContact(client.primaryContact),
    };
  }

  return {
    deal: {
      ...dealBrief(deal, stages),
      createDate: deal.createDate || null,
      createdAt: deal.createdAt || null,
      updatedAt: deal.updatedAt || null,
      stageChangedAt: deal.stageChangedAt || null,
      lostReason: deal.lostReason || '',
    },
    linked,
    notesTotal: notes.length,
    notes: notes.slice(-MAX_DEAL_NOTES).map((n) => ({
      id: n.id,
      body: clip(n.body || '', MAX_NOTE_CHARS),
      authorEmail: n.authorEmail || '',
      createdAt: n.createdAt || null,
    })),
  };
}

export async function getSalesPipeline({ ownerEmail } = {}) {
  const owner = optionalEmail(ownerEmail, 'ownerEmail');
  const db = await getDigestDb();
  const [deals, leads, clients, pipelineDoc] = await Promise.all([
    fetchCollection(db, 'deals'),
    fetchCollection(db, 'leads'),
    fetchCollection(db, 'clients'),
    fetchDoc(db, 'settings/salesPipeline'),
  ]);
  const scopedDeals = owner
    ? deals.filter((d) => String(d.ownerEmail || '').toLowerCase() === owner)
    : deals;
  const payload = buildSalesAiPayload({
    deals: scopedDeals,
    leads,
    clients,
    salesPipeline: pipelineDoc,
    adminUsers: [],
    user: null,
    mineOnly: false,
  });
  const result = { ...payload, scope: owner || 'all' };
  delete result.viewer;
  return result;
}

const LEAD_CONTACT_KEYS = {
  contactName: 'name',
  contactEmail: 'email',
  contactPhone: 'phone',
  contactTitle: 'title',
};

export async function createLead(args = {}) {
  const companyName = cleanText(args.companyName, MAX_NAME_CHARS);
  if (!companyName) throw fail('bad_request', 'companyName is required.');
  const owner = optionalEmail(args.ownerEmail, 'ownerEmail') || '';

  const db = await getDigestDb();
  const wanted = normalizeName(companyName);
  const existing = (await fetchCollection(db, 'leads')).find(
    (l) =>
      (l.status || 'open') !== 'archived' &&
      normalizeName(leadDisplayName(l, '')) === wanted,
  );
  if (existing) {
    throw fail(
      'duplicate',
      `A lead for "${companyName}" already exists (id ${existing.id}). Use update_lead or log_lead_activity on it instead.`,
    );
  }

  const now = Date.now();
  const data = {
    name: companyName,
    companyName,
    website: cleanText(args.website),
    phone: cleanText(args.phone, 60),
    notes: cleanText(args.notes, MAX_NOTE_CHARS),
    ownerEmail: owner,
    primaryContact: normalizePrimaryContact({
      name: cleanText(args.contactName, MAX_NAME_CHARS),
      email: cleanText(args.contactEmail),
      phone: cleanText(args.contactPhone, 60),
      title: cleanText(args.contactTitle),
    }),
    contacts: [],
    ...normalizeCompanyProfileFields(args),
    status: 'open',
    convertedClientId: null,
    createdAt: now,
    updatedAt: now,
    lastActivityAt: now,
  };
  const id = await createDoc(db, 'leads', data);
  return { id, companyName, status: 'open', ownerEmail: owner };
}

export function buildLeadUpdate(args) {
  const fields = {};
  if (args.companyName !== undefined) {
    const companyName = cleanText(args.companyName, MAX_NAME_CHARS);
    if (!companyName) throw fail('bad_request', 'companyName cannot be empty.');
    fields.companyName = companyName;
    fields.name = companyName;
  }
  if (args.website !== undefined) fields.website = cleanText(args.website);
  if (args.phone !== undefined) fields.phone = cleanText(args.phone, 60);
  if (args.ownerEmail !== undefined) {
    fields.ownerEmail = optionalEmail(args.ownerEmail, 'ownerEmail') ?? '';
  }
  if (args.notes !== undefined) {
    const notes = String(args.notes ?? '').trim();
    if (notes.length > MAX_NOTE_CHARS) {
      throw fail('too_long', `notes exceeds ${MAX_NOTE_CHARS} characters.`);
    }
    fields.notes = notes;
  }
  let appendNotes;
  if (args.appendNotes !== undefined && String(args.appendNotes).trim() !== '') {
    if (fields.notes !== undefined) {
      throw fail('bad_request', 'Pass notes (replace) or appendNotes, not both.');
    }
    appendNotes = String(args.appendNotes).trim();
    if (appendNotes.length > MAX_NOTE_CHARS) {
      throw fail('too_long', `appendNotes exceeds ${MAX_NOTE_CHARS} characters.`);
    }
  }

  const contactPatch = {};
  for (const [argKey, contactKey] of Object.entries(LEAD_CONTACT_KEYS)) {
    if (args[argKey] !== undefined) contactPatch[contactKey] = cleanText(args[argKey]);
  }

  const profilePatch = {};
  const profile = normalizeCompanyProfileFields(args);
  for (const key of PROFILE_KEYS) {
    if (args[key] !== undefined) profilePatch[key] = profile[key];
  }

  return { fields, appendNotes, contactPatch, profilePatch };
}

export async function updateLead(args = {}) {
  const id = requireId(args.leadId, 'leadId');
  const update = buildLeadUpdate(args);
  const hasChange =
    Object.keys(update.fields).length > 0 ||
    update.appendNotes !== undefined ||
    Object.keys(update.contactPatch).length > 0 ||
    Object.keys(update.profilePatch).length > 0;
  if (!hasChange) {
    throw fail('bad_request', 'Nothing to update. Pass at least one field to change.');
  }

  const db = await getDigestDb();
  if (!(await fetchDoc(db, `leads/${id}`))) {
    throw fail('not_found', 'Lead not found. Try list_leads.');
  }

  const updatedKeys = new Set([
    ...Object.keys(update.fields),
    ...Object.keys(update.profilePatch),
  ]);
  if (update.appendNotes !== undefined) updatedKeys.add('notes');
  if (Object.keys(update.contactPatch).length > 0) updatedKeys.add('primaryContact');

  await mergeDocTransactional(db, `leads/${id}`, (current) => {
    const patch = {
      ...update.fields,
      ...update.profilePatch,
      updatedAt: Date.now(),
    };
    if (update.appendNotes !== undefined) {
      patch.notes = mergeNoteText(current.notes, update.appendNotes, 'append');
    }
    if (Object.keys(update.contactPatch).length > 0) {
      patch.primaryContact = normalizePrimaryContact({
        ...normalizePrimaryContact(current.primaryContact),
        ...update.contactPatch,
      });
    }
    return patch;
  });

  return { id, updated: [...updatedKeys].sort() };
}

export async function logLeadActivity(args = {}) {
  const id = requireId(args.leadId, 'leadId');
  const type = String(args.type || 'note').trim();
  if (!LEAD_ACTIVITY_TYPES.includes(type)) {
    throw fail('bad_request', `type must be one of: ${LEAD_ACTIVITY_TYPES.join(', ')}.`);
  }
  const body = cleanText(args.body, MAX_NOTE_CHARS);
  const title = cleanText(args.title, MAX_NAME_CHARS);
  if (!body && !title) throw fail('bad_request', 'body or title is required.');

  let at = Date.now();
  if (args.occurredAt !== undefined && String(args.occurredAt).trim() !== '') {
    const parsed = Date.parse(String(args.occurredAt));
    if (!Number.isFinite(parsed)) {
      throw fail('bad_request', 'occurredAt must be an ISO date-time string.');
    }
    at = parsed;
  }

  const actor = resolveMcpActorEmail(args.actorEmail);
  const db = await getDigestDb();
  const lead = await fetchDoc(db, `leads/${id}`);
  if (!lead) throw fail('not_found', 'Lead not found. Try list_leads.');

  const doc = buildLeadActivityDoc({
    leadId: id,
    leadName: leadDisplayName(lead, ''),
    type,
    title,
    body,
    actorEmail: actor,
    source: 'manual',
    meta: { via: 'mcp' },
    at,
  });
  const activityId = await createDoc(db, 'leadActivities', doc);
  await mergeDoc(db, `leads/${id}`, {
    updatedAt: Date.now(),
    lastActivityAt: doc.at,
  });
  return { id: activityId, leadId: id, type, at: doc.at };
}

export async function createDeal(args = {}) {
  const leadIdRaw = String(args.leadId || '').trim();
  const clientIdRaw = String(args.clientId || '').trim();
  if (leadIdRaw && clientIdRaw) {
    throw fail('bad_request', 'Pass leadId or clientId, not both.');
  }
  if (!leadIdRaw && !clientIdRaw) {
    throw fail('bad_request', 'leadId or clientId is required to link the deal.');
  }
  const assoc = normalizeDealAssociation({
    leadId: leadIdRaw,
    clientId: clientIdRaw,
  });
  const amount = optionalAmount(args.amount, 'amount') ?? 0;
  const closeDate = optionalDate(args.closeDate, 'closeDate') ?? null;
  const owner = optionalEmail(args.ownerEmail, 'ownerEmail') || '';
  const requestedName = cleanText(args.name, MAX_NAME_CHARS);

  const db = await getDigestDb();
  const stages = await loadStages(db);
  const stageId = args.stageId
    ? resolveStageId(stages, args.stageId)
    : stages[0]?.id || 'new_lead';

  let name = requestedName;
  if (assoc.leadId) {
    const lead = await fetchDoc(db, `leads/${assoc.leadId}`);
    if (!lead) throw fail('not_found', 'Lead not found. Try list_leads.');
    if (!name) name = leadDisplayName(lead, 'New deal');
    if (!args.allowDuplicate) {
      const existing = await fetchCollection(db, 'deals', {
        where: [['leadId', '==', assoc.leadId]],
      });
      const open = existing.filter(
        (d) => !isClosedStage(stageById(stages, d.stageId)),
      );
      if (open.length > 0) {
        throw fail(
          'duplicate',
          `Lead already has ${open.length} open deal(s): ${open
            .map((d) => d.id)
            .join(', ')}. Pass allowDuplicate=true to add another.`,
        );
      }
    }
  } else {
    const client = await fetchDoc(db, `clients/${assoc.clientId}`);
    if (!client) throw fail('not_found', 'Client not found. Try search_clients.');
    if (!name) name = client.name ? `${client.name} — New business` : 'New deal';
  }

  const now = Date.now();
  const id = await createDoc(db, 'deals', {
    name,
    amount,
    stageId,
    ownerEmail: owner,
    closeDate,
    createDate: todayYmd(),
    leadId: assoc.leadId,
    clientId: assoc.clientId,
    lostReason: '',
    notes: [],
    createdAt: now,
    updatedAt: now,
    lastActivityAt: now,
    stageChangedAt: now,
  });
  return {
    id,
    name,
    amount,
    stageId,
    stage: stageById(stages, stageId)?.label || stageId,
    leadId: assoc.leadId,
    clientId: assoc.clientId,
    ownerEmail: owner,
    closeDate,
  };
}

export async function updateDeal(args = {}) {
  const id = requireId(args.dealId, 'dealId');
  const fields = {};
  if (args.name !== undefined) {
    fields.name = cleanText(args.name, MAX_NAME_CHARS) || 'Untitled deal';
  }
  const amount = optionalAmount(args.amount, 'amount');
  if (amount !== undefined) fields.amount = amount;
  if (args.ownerEmail !== undefined) {
    fields.ownerEmail = optionalEmail(args.ownerEmail, 'ownerEmail') ?? '';
  }
  const closeDate = optionalDate(args.closeDate, 'closeDate');
  if (closeDate !== undefined) fields.closeDate = closeDate;
  if (args.lostReason !== undefined) {
    fields.lostReason = cleanText(args.lostReason, MAX_TEXT_FIELD_CHARS);
  }
  const hasStage =
    args.stageId !== undefined && String(args.stageId).trim() !== '';
  if (Object.keys(fields).length === 0 && !hasStage) {
    throw fail('bad_request', 'Nothing to update. Pass at least one field to change.');
  }

  const db = await getDigestDb();
  const stages = await loadStages(db);
  const requestedStageId = hasStage ? resolveStageId(stages, args.stageId) : null;
  if (!(await fetchDoc(db, `deals/${id}`))) {
    throw fail('not_found', 'Deal not found. Try list_deals.');
  }

  let finalStageId = requestedStageId;
  await mergeDocTransactional(db, `deals/${id}`, (current) => {
    const now = Date.now();
    const patch = { ...fields, updatedAt: now, lastActivityAt: now };
    const nextStageId = requestedStageId || current.stageId;
    finalStageId = nextStageId;
    if (requestedStageId && requestedStageId !== current.stageId) {
      patch.stageId = requestedStageId;
      patch.stageChangedAt = now;
    }
    const finalStage = stageById(stages, nextStageId);
    if (finalStage?.isLost) {
      patch.lostReason =
        fields.lostReason !== undefined
          ? fields.lostReason
          : current.lostReason || '';
    } else {
      patch.lostReason = '';
    }
    return patch;
  });

  return {
    id,
    updated: [
      ...Object.keys(fields),
      ...(requestedStageId ? ['stageId'] : []),
    ].sort(),
    stageId: finalStageId,
    stage: stageById(stages, finalStageId)?.label || finalStageId,
  };
}

export async function addDealNote(args = {}) {
  const id = requireId(args.dealId, 'dealId');
  const text = String(args.text || '').trim();
  if (!text) throw fail('bad_request', 'text is required.');
  if (text.length > MAX_NOTE_CHARS) {
    throw fail('too_long', `Note text exceeds ${MAX_NOTE_CHARS} characters.`);
  }
  const actor = resolveMcpActorEmail(args.actorEmail);

  const db = await getDigestDb();
  if (!(await fetchDoc(db, `deals/${id}`))) {
    throw fail('not_found', 'Deal not found. Try list_deals.');
  }

  let note = null;
  await mergeDocTransactional(db, `deals/${id}`, (current) => {
    note = makeDealNote(text, actor, []);
    return {
      notes: [...(Array.isArray(current.notes) ? current.notes : []), note],
      updatedAt: note.createdAt,
      lastActivityAt: note.createdAt,
    };
  });
  return { dealId: id, noteId: note.id, createdAt: note.createdAt };
}
