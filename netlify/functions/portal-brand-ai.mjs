import {
  describeAuthError,
  requireClientOrStaffCaller,
} from './lib/requireAuth.mjs';
import {
  collectGeminiText,
  geminiJsonGenerationConfig,
  geminiModelCandidates,
  shouldTryNextGeminiModel,
} from './lib/geminiModels.mjs';

/**
 * Company → Brand workspace AI helper (portal + CRM).
 * POST {
 *   clientId,
 *   action: 'draft' | 'improve' | 'questions',
 *   area, section: { id, title, description, ideas[], type },
 *   currentText, currentColors, instruction, useWebsite,
 *   company: { name, website, industry, description, city, region },
 *   brandContext,  // markdown of other saved brand sections
 *   brandScript,   // BrandScript (Customer Journey Builder) summary
 * }
 * Returns { ok: true, text, colors?, note? }
 */

const stripCodeFences = (text) =>
  String(text || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

function extractFirstJsonObject(text) {
  if (typeof text !== 'string') return null;
  const cleaned = stripCodeFences(text);
  try {
    return JSON.parse(cleaned);
  } catch {
    /* fall through */
  }
  const start = cleaned.indexOf('{');
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (inString) {
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '{') depth += 1;
    if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(cleaned.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

async function callGeminiJson({ apiKey, prompt, system, temperature = 0.65 }) {
  const configs = [
    geminiJsonGenerationConfig({
      temperature,
      topP: 0.95,
      maxOutputTokens: 8192,
    }),
    {
      temperature,
      topP: 0.95,
      maxOutputTokens: 8192,
      responseMimeType: 'application/json',
    },
    {
      temperature,
      topP: 0.95,
      maxOutputTokens: 8192,
    },
  ];

  let lastError = '';
  for (const model of geminiModelCandidates()) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    for (const generationConfig of configs) {
      const body = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig,
      };
      if (system) {
        body.systemInstruction = { parts: [{ text: system }] };
      }

      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        lastError = data?.error?.message || data?.message || `HTTP ${resp.status}`;
        if (
          /thinking|unknown name|invalid.*argument|json|mime|schema/i.test(
            String(lastError),
          )
        ) {
          continue;
        }
        if (shouldTryNextGeminiModel(lastError)) break;
        continue;
      }

      const text = collectGeminiText(data);
      const parsed = extractFirstJsonObject(text);
      if (parsed) return parsed;
      lastError = 'Model returned unparseable JSON.';
    }
    if (lastError && shouldTryNextGeminiModel(lastError)) continue;
  }
  throw new Error(lastError || 'Gemini generation failed.');
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

const clip = (v, n) => String(v || '').slice(0, n);

function isBlockedHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  if (!h.includes('.') || h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) return true; // raw IPs
  if (h.startsWith('[') || h.includes(':')) return true; // IPv6
  return false;
}

async function fetchText(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const resp = await fetch(url, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; IgniteBrandHelper/1.0; +https://ignitepm.com)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!resp.ok) return '';
    return stripHtml(await resp.text()).slice(0, 7000);
  } catch {
    return '';
  } finally {
    clearTimeout(t);
  }
}

async function readWebsite(raw) {
  let url = String(raw || '').trim();
  if (!url) return '';
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return '';
  }
  if (isBlockedHost(parsed.hostname)) return '';
  const origin = parsed.origin;
  const [home, about] = await Promise.all([fetchText(origin), fetchText(`${origin}/about`)]);
  return [home && `HOME PAGE:\n${home}`, about && `ABOUT PAGE:\n${about}`].filter(Boolean).join('\n\n');
}

const SYSTEM = `You help a marketing agency (Ignite Performance Marketing) and its clients write a brand guidelines workspace.
Writing rules:
- Plain, natural Canadian English with contractions. Sound like a real person at the business, not marketing fluff.
- Never use em dashes or en dashes. Use commas, periods or colons instead.
- No filler or stock AI phrases (e.g. "in today's fast-paced world", "elevate", "unlock", "seamless", "delve", "tailored solutions", "look no further").
- Never invent facts: no made-up numbers, years, awards, certifications, review counts, names or colours. Only use what is in the provided context.
- Where a fact is needed but missing, write a short placeholder in square brackets, e.g. [year founded] or [add HEX], so the team knows to fill it in.
- Use short paragraphs or simple "- " bullet lists. No markdown headings, no bold, no tables.
- Keep it tight and useful: something a designer or copywriter could act on.
Respond with JSON only.`;

function buildPrompt(body, websiteText) {
  const s = body.section || {};
  const c = body.company || {};
  const isColors = s.type === 'colors';
  const action = body.action;
  const lines = [
    `AREA: ${clip(body.area, 80)}`,
    `SECTION: ${clip(s.title, 120)}`,
    `PURPOSE: ${clip(s.description, 400)}`,
    `WHAT TO INCLUDE: ${(Array.isArray(s.ideas) ? s.ideas : []).map((x) => clip(x, 160)).join('; ')}`,
    '',
    'COMPANY PROFILE:',
    `Name: ${clip(c.name, 120)}`,
    c.industry ? `Industry: ${clip(c.industry, 120)}` : '',
    c.city || c.region ? `Location: ${[c.city, c.region].filter(Boolean).map((x) => clip(x, 80)).join(', ')}` : '',
    c.website ? `Website: ${clip(c.website, 200)}` : '',
    c.description ? `Description: ${clip(c.description, 1500)}` : '',
    '',
    body.brandScript ? `BRANDSCRIPT (customer story work):\n${clip(body.brandScript, 5000)}\n` : '',
    body.brandContext ? `OTHER SAVED BRAND SECTIONS:\n${clip(body.brandContext, 14000)}\n` : '',
    websiteText ? `WEBSITE TEXT (for facts and voice):\n${websiteText}\n` : '',
    body.currentText ? `CURRENT TEXT IN THIS SECTION:\n${clip(body.currentText, 8000)}\n` : '',
    isColors && Array.isArray(body.currentColors) && body.currentColors.length
      ? `CURRENT COLOURS: ${JSON.stringify(body.currentColors.slice(0, 24))}\n`
      : '',
    body.instruction ? `EXTRA INSTRUCTIONS FROM THE USER: ${clip(body.instruction, 600)}\n` : '',
  ];
  let task;
  if (action === 'improve') {
    task = 'TASK: Improve the current text for this section. Keep every fact and the meaning, tighten the wording, fix gaps against WHAT TO INCLUDE using only known facts, and follow the writing rules.';
  } else if (action === 'questions') {
    task = 'TASK: Write 5 to 8 short, specific questions the agency should ask the client to complete this section well. Base them on what is missing from the context. Return them as a "- " bullet list in "text".';
  } else {
    task = 'TASK: Draft this section using the context above. Use placeholders in [brackets] for anything not known.';
  }
  const shape = isColors && action !== 'questions'
    ? '{"text": "notes on how the colours are used", "colors": [{"name": "", "hex": "#RRGGBB", "use": ""}], "note": "one short line on what still needs confirming"}. Only include colours with HEX values stated in the context; otherwise return an empty colors array.'
    : '{"text": "the section content", "note": "one short line on what still needs confirming, or empty"}';
  return `${lines.filter((l) => l !== '').join('\n')}\n\n${task}\n\nReturn JSON exactly like: ${shape}`;
}

function cleanText(t) {
  return String(t || '')
    .replace(/\s*[\u2014\u2013]\s*/g, ', ')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^#+\s*/gm, '')
    .trim();
}

const json = (status, obj) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });

export default async (req) => {
  if (req.method !== 'POST') return json(405, { ok: false, error: 'Method not allowed' });
  let body;
  try {
    body = await req.json();
  } catch {
    return json(400, { ok: false, error: 'Invalid JSON.' });
  }
  const clientId = String(body?.clientId || '').trim();
  if (!clientId) return json(400, { ok: false, error: 'Missing client.' });
  try {
    await requireClientOrStaffCaller(req.headers, clientId);
  } catch (err) {
    const { status, message } = describeAuthError(err);
    return json(status, { ok: false, error: message });
  }
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return json(500, { ok: false, error: 'AI is not configured (missing GEMINI_API_KEY).' });
  if (!['draft', 'improve', 'questions'].includes(body.action)) {
    return json(400, { ok: false, error: 'Unknown action.' });
  }
  if (!body.section?.title) return json(400, { ok: false, error: 'Missing section.' });

  try {
    const websiteText = body.useWebsite && body.action !== 'improve' ? await readWebsite(body.company?.website) : '';
    const result = await callGeminiJson({
      apiKey,
      system: SYSTEM,
      prompt: buildPrompt(body, websiteText),
      temperature: body.action === 'improve' ? 0.4 : 0.6,
    });
    const colors = Array.isArray(result?.colors)
      ? result.colors
          .map((c) => ({
            name: clip(c?.name, 80),
            hex: /^#?[0-9a-f]{6}$/i.test(String(c?.hex || '').trim())
              ? `#${String(c.hex).trim().replace(/^#/, '').toUpperCase()}`
              : '',
            use: clip(c?.use, 200),
          }))
          .filter((c) => c.hex)
          .slice(0, 24)
      : undefined;
    return json(200, {
      ok: true,
      text: cleanText(result?.text),
      colors,
      note: cleanText(result?.note),
      usedWebsite: !!websiteText,
    });
  } catch (err) {
    console.error('[portal-brand-ai]', err);
    return json(502, { ok: false, error: err?.message || 'AI request failed.' });
  }
};
