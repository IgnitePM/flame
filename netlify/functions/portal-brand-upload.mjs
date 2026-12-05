import { describeAuthError, requireClientOrStaffCaller } from './lib/requireAuth.mjs';
import { getDigestStorage } from './lib/firebaseDigestClient.mjs';

/**
 * Company → Brand Kit file upload (logos etc.) for clients and staff.
 * Storage rules only let staff write under client-files/, so the browser sends
 * the file here, we verify the caller can access the client, then upload as
 * the digest bot (staff). Clients can already read client-files/{clientId}.
 *
 * POST { clientId, sectionId, fileName, contentType, dataBase64 }
 * Returns { ok, file: { url, path, name, contentType, size } }
 */

const MAX_BYTES = 4 * 1024 * 1024; // keeps the JSON body under Netlify's 6 MB limit
const ALLOWED = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'application/pdf',
  'application/postscript',
  'application/illustrator',
  'application/eps',
  'image/x-eps',
]);

const json = (status, obj) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });

export default async (req) => {
  if (req.method !== 'POST') return json(405, { ok: false, error: 'Method not allowed' });
  let body;
  try {
    body = await req.json();
  } catch {
    return json(400, { ok: false, error: 'Invalid request (file may be too large).' });
  }
  const clientId = String(body?.clientId || '').trim();
  if (!clientId || /[/\\]/.test(clientId)) return json(400, { ok: false, error: 'Missing client.' });

  let caller;
  try {
    caller = await requireClientOrStaffCaller(req.headers, clientId);
  } catch (err) {
    const { status, message } = describeAuthError(err);
    return json(status, { ok: false, error: message });
  }

  const sectionId = String(body.sectionId || 'misc').replace(/[^a-z0-9_-]/gi, '').slice(0, 40) || 'misc';
  const contentType = String(body.contentType || '').toLowerCase();
  if (!ALLOWED.has(contentType)) {
    return json(400, { ok: false, error: 'Upload a PNG, JPG, SVG, WebP, GIF, PDF, AI or EPS file.' });
  }
  let bytes;
  try {
    bytes = Buffer.from(String(body.dataBase64 || ''), 'base64');
  } catch {
    return json(400, { ok: false, error: 'Could not read the file.' });
  }
  if (!bytes.length) return json(400, { ok: false, error: 'The file is empty.' });
  if (bytes.length > MAX_BYTES) return json(413, { ok: false, error: 'Files must be under 4 MB.' });

  const safe = String(body.fileName || 'file').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'file';
  const path = `client-files/${clientId}/brand/${sectionId}/${Date.now()}_${safe}`;

  try {
    const storage = await getDigestStorage();
    const { ref, uploadBytes, getDownloadURL } = await import('firebase/storage');
    const r = ref(storage, path);
    await uploadBytes(r, new Uint8Array(bytes), {
      contentType,
      customMetadata: { uploadedBy: String(caller?.email || ''), source: 'brand-kit' },
    });
    const url = await getDownloadURL(r);
    return json(200, {
      ok: true,
      file: { url, path, name: String(body.fileName || safe).slice(0, 120), contentType, size: bytes.length },
    });
  } catch (err) {
    console.error('[portal-brand-upload]', err);
    return json(502, { ok: false, error: err?.message || 'Upload failed.' });
  }
};
