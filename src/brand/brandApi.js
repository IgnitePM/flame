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
  if (Array.isArray(value?.files)) {
    entry.files = value.files
      .filter((f) => f && f.url)
      .map((f) => ({
        url: String(f.url),
        path: String(f.path || ''),
        name: String(f.name || '').slice(0, 120),
        contentType: String(f.contentType || ''),
        size: Number(f.size || 0) || 0,
        uploadedAt: Number(f.uploadedAt || Date.now()),
        uploadedByEmail: String(f.uploadedByEmail || '').toLowerCase(),
      }))
      .slice(0, 30);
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

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.readAsDataURL(file);
  });
}

function guessType(file) {
  if (file.type) return file.type;
  const ext = String(file.name || '').split('.').pop().toLowerCase();
  return (
    { svg: 'image/svg+xml', ai: 'application/postscript', eps: 'application/postscript', pdf: 'application/pdf' }[ext] || ''
  );
}

/** Upload one brand file through the server (works for clients and staff). */
export async function uploadBrandFile({ clientId, sectionId, file, email }) {
  if (!file) throw new Error('Choose a file.');
  if (file.size > MAX_UPLOAD_BYTES) throw new Error(`${file.name} is over 4 MB. Try a compressed PNG or an SVG.`);
  const dataBase64 = await fileToBase64(file);
  const resp = await authedFetch('/.netlify/functions/portal-brand-upload', {
    clientId,
    sectionId,
    fileName: file.name,
    contentType: guessType(file),
    dataBase64,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.ok) throw new Error(data?.error || `Upload failed (HTTP ${resp.status}).`);
  return { ...data.file, uploadedAt: Date.now(), uploadedByEmail: String(email || '').toLowerCase() };
}
