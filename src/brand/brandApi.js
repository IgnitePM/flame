import { authedFetch } from '../utils/authedFetch.js';
import { loadPortalToolSave, savePortalToolSave } from '../portalTools/toolSave.js';
import { BRAND_AREAS } from './brandSections.js';

export const BRANDSCRIPT_TOOL_ID = 'customer_journey_builder';

/** Load all brand areas plus the BrandScript save for a client. */
export async function loadBrandWorkspace(clientId) {
  const [areas, journey] = await Promise.all([
    Promise.all(
      BRAND_AREAS.map(async (a) => {
        const row = await loadPortalToolSave(clientId, a.toolId).catch(() => null);
        return [a.id, row?.data?.sections && typeof row.data.sections === 'object' ? row.data.sections : {}];
      }),
    ),
    loadPortalToolSave(clientId, BRANDSCRIPT_TOOL_ID).catch(() => null),
  ]);
  return { sections: Object.fromEntries(areas), journey: journey?.data || null };
}

/**
 * Save one section. Firestore merge deep-merges maps, so only the changed
 * section is sent and other people's edits to other sections are kept.
 */
export async function saveBrandSection({ client, areaId, sectionId, value, email }) {
  const area = BRAND_AREAS.find((a) => a.id === areaId);
  if (!area) throw new Error('Unknown brand area.');
  const entry = {
    text: String(value?.text || ''),
    updatedAt: Date.now(),
    updatedByEmail: String(email || '').trim().toLowerCase(),
  };
  if (Array.isArray(value?.colors)) {
    entry.colors = value.colors
      .map((c) => ({
        name: String(c?.name || '').slice(0, 80),
        hex: String(c?.hex || '').slice(0, 9),
        use: String(c?.use || '').slice(0, 200),
      }))
      .slice(0, 24);
  }
  await savePortalToolSave({
    clientId: client.id,
    clientName: client.name || '',
    toolId: area.toolId,
    title: area.title,
    data: { sections: { [sectionId]: entry } },
    updatedByEmail: email || '',
  });
  return entry;
}

/** Ask the AI to draft or improve a section. Returns { text, colors? }. */
export async function brandAi(payload) {
  const resp = await authedFetch('/.netlify/functions/portal-brand-ai', payload);
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || data?.ok === false) {
    throw new Error(data?.error || `AI request failed (HTTP ${resp.status}).`);
  }
  return data;
}
