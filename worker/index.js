/* Cloudflare Worker for Clawd Studio:
 * - Hosts web/ static assets via env.ASSETS
 * - Exposes Work/Agent-friendly HTTP API (/llms.txt, /agent.md, /api/guide,
 *   /api/works, /api/render, /w/:id.:ext) with optional KV short-link storage
 *   and stateless fallback.
 */
import C from '../web/engine.js';
import Life from '../web/life.js';
import Brain from '../web/brain.js';
import P from '../lib/png.js';

const MAX_BODY_BYTES = 64 * 1024;
const MAX_BEATS = 120;
const MAX_FRAMES = 300;
const KV_TTL_SECONDS = 2592000; // 30 days
const ID_RE = /^[a-z0-9_-]{4,32}$/i;
const WORK_PATH_RE = /^\/w\/([a-z0-9_-]{4,32})\.(gif|contact\.png|sheet\.png|png|svg|json)$/i;
const ALPHANUM = '0123456789abcdefghijklmnopqrstuvwxyz';
const FORMATS = new Set(['gif', 'contact', 'png', 'svg', 'sheet', 'json']);

const EXT_TO_FORMAT = {
  gif: 'gif',
  'contact.png': 'contact',
  'sheet.png': 'sheet',
  png: 'png',
  svg: 'svg',
  json: 'json',
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function withCors(headers = {}) {
  return { ...CORS_HEADERS, ...headers };
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: withCors({
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    }),
  });
}

function textResponse(body, status = 200, extraHeaders = {}) {
  return new Response(body, {
    status,
    headers: withCors({
      'Content-Type': 'text/plain; charset=utf-8',
      ...extraHeaders,
    }),
  });
}

export function clampScale(val, def, max = 10) {
  if (val === undefined || val === null || val === '') return def;
  const n = Number(val);
  if (!Number.isFinite(n)) return def;
  return Math.max(1, Math.min(max, Math.round(n)));
}

export function parseBg(val, fallback = null) {
  if (val === undefined || val === null || val === '') return fallback;
  const s = String(val).trim();
  if (!s) return fallback;
  if (s === 'transparent' || s === 'none') return null;
  if (C.PAL[s]) return C.PAL[s];
  if (/^#[0-9a-f]{3}$/i.test(s)) {
    return '#' + s.slice(1).split('').map(c => c + c).join('');
  }
  if (/^#[0-9a-f]{6}$/i.test(s)) return s;
  return fallback;
}

export function base64UrlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generateId(len = 8) {
  const buf = new Uint8Array(len);
  crypto.getRandomValues(buf);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += ALPHANUM[buf[i] % ALPHANUM.length];
  }
  return out;
}

async function readJsonCapped(request, maxBytes = MAX_BODY_BYTES) {
  const contentLength = request.headers.get('content-length');
  if (contentLength !== null) {
    const n = Number(contentLength);
    if (Number.isFinite(n) && n > maxBytes) {
      return { error: jsonResponse({ ok: false, error: `Payload too large (max ${maxBytes} bytes)` }, 413) };
    }
  }

  let bytes;
  if (request.body && typeof request.body.getReader === 'function') {
    const reader = request.body.getReader();
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          try { await reader.cancel(); } catch {}
          return { error: jsonResponse({ ok: false, error: `Payload too large (max ${maxBytes} bytes)` }, 413) };
        }
        chunks.push(value);
      }
    } catch {
      return { error: jsonResponse({ ok: false, error: 'Failed to read request body' }, 400) };
    }
    bytes = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      bytes.set(c, offset);
      offset += c.byteLength;
    }
  } else {
    let ab;
    try {
      ab = await request.arrayBuffer();
    } catch {
      return { error: jsonResponse({ ok: false, error: 'Failed to read request body' }, 400) };
    }
    if (ab.byteLength > maxBytes) {
      return { error: jsonResponse({ ok: false, error: `Payload too large (max ${maxBytes} bytes)` }, 413) };
    }
    bytes = new Uint8Array(ab);
  }

  if (bytes.byteLength === 0) {
    return { error: jsonResponse({ ok: false, error: 'Empty request body' }, 400) };
  }

  try {
    const text = new TextDecoder('utf-8').decode(bytes);
    return { data: JSON.parse(text) };
  } catch {
    return { error: jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400) };
  }
}

function validateAndExtract(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { error: 'Request body must be a JSON object' };
  }
  const hasWrapper = Object.prototype.hasOwnProperty.call(payload, 'script');
  const script = hasWrapper ? payload.script : payload;
  if (!script || typeof script !== 'object' || Array.isArray(script)) {
    return { error: 'Missing or invalid "script" object' };
  }
  if (!Array.isArray(script.beats) || script.beats.length === 0) {
    return { error: '"script.beats" must be a non-empty array' };
  }
  if (script.beats.length > MAX_BEATS) {
    return { error: `"script.beats" exceeds maximum of ${MAX_BEATS} beats` };
  }
  const prompt = typeof payload.prompt === 'string' ? payload.prompt.slice(0, 2000) : '';
  return { script, prompt };
}

function renderAndCheck(script) {
  let R;
  try {
    R = C.render(script);
  } catch (err) {
    return { error: `Render failed: ${err && err.message ? err.message : String(err)}` };
  }
  if (R.frames.length > MAX_FRAMES) {
    return { error: `Too many rendered frames (${R.frames.length}, max ${MAX_FRAMES})` };
  }
  let m;
  try {
    m = Life.check(C, script);
  } catch (err) {
    return { error: `Check failed: ${err && err.message ? err.message : String(err)}` };
  }
  return { R, m };
}

function frameIndex(R, val) {
  const def = Math.floor(R.frames.length / 2);
  if (val === undefined || val === null || val === '') return def;
  const n = Number(val);
  if (!Number.isFinite(n)) return def;
  return Math.max(0, Math.min(R.frames.length - 1, Math.floor(n)));
}

function renderFormat(R, jsonPayload, format, opts = {}) {
  const back = opts.bg === undefined || opts.bg === null ? (R.bg || null) : parseBg(opts.bg, R.bg || null);
  switch (format) {
    case 'gif': {
      const scale = clampScale(opts.scale, 6, 10);
      const bytes = C.gif(R, scale, back);
      return { body: bytes, contentType: 'image/gif' };
    }
    case 'contact': {
      const buf = P.contact(R);
      return { body: buf, contentType: 'image/png' };
    }
    case 'sheet': {
      const buf = P.strip(R, back);
      return { body: buf, contentType: 'image/png' };
    }
    case 'png': {
      const scale = clampScale(opts.scale, 10, 10);
      const idx = frameIndex(R, opts.frame);
      const buf = P.png(R, [R.frames[idx]], { scale, back });
      return { body: buf, contentType: 'image/png' };
    }
    case 'svg': {
      const idx = frameIndex(R, opts.frame);
      const svg = C.svg(R, idx, back);
      return { body: svg, contentType: 'image/svg+xml; charset=utf-8' };
    }
    case 'json': {
      return { body: JSON.stringify(jsonPayload, null, 2), contentType: 'application/json; charset=utf-8' };
    }
    default:
      return null;
  }
}

export function buildAgentGuide(origin) {
  return `Clawd Studio — AI Agent Guide
==============================
Turn any user idea into a Clawd pixel animation (48x48, 12/24 fps) using this HTTP API.

WORKFLOW (Work / Agent mode with HTTP GET + POST):
1. Fetch the animation spec:
   GET ${origin}/api/guide
   (To edit an existing work, pass ?from=<id>: GET ${origin}/api/guide?from=<id>)

2. Write ONE Clawd JSON script following the spec (reply with valid JSON containing "beats", optional "acting", "title", "set", "bg", "ground", "sprites", "props", "fx").
   Key rules from the spec:
   - Creative-first: decide "acting" first, write the main moment and gag by hand, and draw key objects in 2-4 states; treat kit blocks ("use") as spare parts (usually 0-1 per film).
   - Whose world this is: no humans in Clawd's world (no people, family, boss, or customer). The viewer outside the screen is represented by "beam", "cursor", "pethand", "popup", or Clawd glancing at us. Either play WITH US boldly or let a thing/object be his partner (at most one small non-human critter companion).
   - Official bounds: Clawd has two eyes and no mouth; body is always 16 px wide. Use only English for every word inside the picture (bubbles, signs, screens, labels, and books); "title" and "acting" are not drawn.
   - Stage bounds: stage is 48 px wide; at "world", keep props within dx -17..17, and leave out "dx"/"dy" when giving a "path".
   - Limits: max 64KB body, 1-120 beats, max 300 rendered frames. Default background is transparent when "bg" is omitted.

3. Submit the script to run the life.js quality check and get output URLs:
   POST ${origin}/api/works
   Content-Type: application/json
   Body: {"prompt":"<original user request>","script":{...}}

   Returns JSON with:
   - "ok", "id", "title", "seconds", "drawings", "frames"
   - "warn": renderer warnings (e.g. hand too far from grip)
   - "life" / "lifeZh": quality check notes from life.js
   - "urls": { play, gif, contact, png, svg, sheet, json }
   (If KV short-link storage is not configured on this server, "id" is null, "storage" is "stateless", and "urls" returns { play: "${origin}/#s=<base64url>", render: "${origin}/api/render" }.)

4. Self-review visually (1-2 rounds):
   Fetch urls.contact (contact.png) if your environment can view images, or inspect "warn" and "life".
   Fix any issues (covered eyes, floating props, stiff legs/eyes, muddy contrast, flat timing) and POST ${origin}/api/works again.

5. Deliver the finished animation to the user:
   - Share urls.gif (download and attach the .gif file if your tool supports attachments).
   - Share urls.play (interactive playable web link).

STATELESS RENDER ENDPOINT (no KV needed):
POST ${origin}/api/render?format=gif|contact|png|svg|sheet|json&scale=6&bg=<hex|transparent|none>&frame=<n>
Body: {"script":{...},"format":"gif","scale":6} (or raw script JSON {"beats":[...]}).
Scale is clamped to 1..10 (defaults: gif=6 [288px], png=10 [480px]).

FALLBACK FOR READ-ONLY CHAT MODES (no HTTP POST):
If your chat environment cannot make POST requests (for example, plain chat without Agent/Work mode):
- Suggest the user switch to Work/Agent mode (e.g. ChatGPT Agent/Code, Claude Cowork, Gemini Work mode), OR
- Give the user a direct playable link built locally in your response:
  * ${origin}/#j=<url-encoded-json>
  * ${origin}/#s=<base64url-json>
`;
}

async function handleGuide(url, env) {
  let doc = Brain.doc();
  const from = url.searchParams.get('from');
  if (from && ID_RE.test(from) && env && env.CLAWD_WORKS) {
    try {
      const raw = await env.CLAWD_WORKS.get(from);
      if (raw) {
        const parsed = JSON.parse(raw);
        const script = parsed && parsed.script ? parsed.script : parsed;
        if (script && Array.isArray(script.beats)) {
          doc += `\n\nCURRENT SCRIPT\n${JSON.stringify(script)}\n`;
        }
      }
    } catch {
      // Ignore malformed KV entries and return the base guide.
    }
  }
  return textResponse(doc, 200, { 'Cache-Control': 'public, max-age=300' });
}

async function handleCreateWork(request, url, env) {
  const { data, error } = await readJsonCapped(request);
  if (error) return error;

  const extracted = validateAndExtract(data);
  if (extracted.error) {
    return jsonResponse({ ok: false, error: extracted.error }, 400);
  }
  const { script, prompt } = extracted;

  const checked = renderAndCheck(script);
  if (checked.error) {
    return jsonResponse({ ok: false, error: checked.error }, 400);
  }
  const { R, m } = checked;

  const base = {
    ok: true,
    title: typeof script.title === 'string' ? script.title : '',
    seconds: m.sec,
    drawings: m.drawings,
    frames: R.frames.length,
    warn: R.warn,
    life: m.en,
    lifeZh: m.zh,
  };

  const origin = url.origin;
  if (env && env.CLAWD_WORKS) {
    let id = generateId(8);
    for (let i = 0; i < 3; i++) {
      const exists = await env.CLAWD_WORKS.get(id);
      if (!exists) break;
      id = generateId(8);
    }
    const record = { prompt, script, at: Date.now() };
    await env.CLAWD_WORKS.put(id, JSON.stringify(record), { expirationTtl: KV_TTL_SECONDS });

    return jsonResponse({
      id,
      ...base,
      urls: {
        play: `${origin}/?w=${id}`,
        gif: `${origin}/w/${id}.gif`,
        contact: `${origin}/w/${id}.contact.png`,
        png: `${origin}/w/${id}.png`,
        svg: `${origin}/w/${id}.svg`,
        sheet: `${origin}/w/${id}.sheet.png`,
        json: `${origin}/w/${id}.json`,
      },
    });
  }

  const encoded = base64UrlEncode(JSON.stringify(script));
  return jsonResponse({
    id: null,
    storage: 'stateless',
    ...base,
    urls: {
      play: `${origin}/#s=${encoded}`,
      render: `${origin}/api/render`,
    },
  });
}

async function handleRender(request, url) {
  const { data, error } = await readJsonCapped(request);
  if (error) return error;

  const extracted = validateAndExtract(data);
  if (extracted.error) {
    return jsonResponse({ ok: false, error: extracted.error }, 400);
  }
  const { script } = extracted;

  const formatRaw = url.searchParams.get('format') || data.format || 'gif';
  const format = String(formatRaw).toLowerCase();
  if (!FORMATS.has(format)) {
    return jsonResponse({ ok: false, error: `Unsupported format "${format}". Use one of: ${[...FORMATS].join(', ')}` }, 400);
  }

  const scale = url.searchParams.has('scale') ? url.searchParams.get('scale') : data.scale;
  const bg = url.searchParams.has('bg') ? url.searchParams.get('bg') : data.bg;
  const frame = url.searchParams.has('frame') ? url.searchParams.get('frame') : data.frame;

  let R;
  try {
    R = C.render(script);
  } catch (err) {
    return jsonResponse({ ok: false, error: `Render failed: ${err && err.message ? err.message : String(err)}` }, 400);
  }
  if (R.frames.length > MAX_FRAMES) {
    return jsonResponse({ ok: false, error: `Too many rendered frames (${R.frames.length}, max ${MAX_FRAMES})` }, 400);
  }

  const rendered = renderFormat(R, script, format, { scale, bg, frame });
  return new Response(rendered.body, {
    status: 200,
    headers: withCors({
      'Content-Type': rendered.contentType,
      'Cache-Control': 'no-store',
    }),
  });
}

async function handleGetWork(request, url, env, ctx) {
  const match = url.pathname.match(WORK_PATH_RE);
  if (!match) {
    return jsonResponse({ ok: false, error: 'Invalid work path. Expected /w/<id>.<gif|contact.png|sheet.png|png|svg|json>' }, 400);
  }
  const id = match[1];
  const ext = match[2].toLowerCase();
  const format = EXT_TO_FORMAT[ext];

  if (!env || !env.CLAWD_WORKS) {
    return jsonResponse({ ok: false, error: 'KV storage (CLAWD_WORKS) is not configured' }, 503);
  }

  const isGet = request.method.toUpperCase() === 'GET';
  const cache = isGet && typeof caches !== 'undefined' && caches && caches.default ? caches.default : null;
  if (cache) {
    try {
      const hit = await cache.match(request);
      if (hit) return hit;
    } catch {
      // Proceed without cache on match failure.
    }
  }

  const raw = await env.CLAWD_WORKS.get(id);
  if (!raw) {
    return jsonResponse({ ok: false, error: 'Work not found' }, 404);
  }

  let record;
  try {
    record = JSON.parse(raw);
  } catch {
    return jsonResponse({ ok: false, error: 'Stored work is corrupted' }, 500);
  }
  const script = record && record.script ? record.script : record;
  if (!script || !Array.isArray(script.beats)) {
    return jsonResponse({ ok: false, error: 'Stored work has no valid script' }, 500);
  }

  const scale = url.searchParams.get('scale');
  const bg = url.searchParams.has('bg') ? url.searchParams.get('bg') : null;
  const frame = url.searchParams.get('frame');

  let R;
  try {
    R = C.render(script);
  } catch (err) {
    return jsonResponse({ ok: false, error: `Render failed: ${err && err.message ? err.message : String(err)}` }, 500);
  }
  if (R.frames.length > MAX_FRAMES) {
    return jsonResponse({ ok: false, error: `Too many rendered frames (${R.frames.length}, max ${MAX_FRAMES})` }, 400);
  }

  const jsonPayload = record && record.script ? { id, prompt: record.prompt || '', script, at: record.at || 0 } : { id, prompt: '', script, at: 0 };
  const rendered = renderFormat(R, jsonPayload, format, { scale, bg, frame });

  const response = new Response(rendered.body, {
    status: 200,
    headers: withCors({
      'Content-Type': rendered.contentType,
      'Cache-Control': 'public, max-age=86400, immutable',
    }),
  });

  if (cache) {
    const putPromise = cache.put(request, response.clone()).catch(() => {});
    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(putPromise);
    } else {
      await putPromise;
    }
  }

  return response;
}

export async function handleRequest(request, env = {}, ctx = null) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  const isApiRoute =
    path === '/llms.txt' ||
    path === '/agent.md' ||
    path.startsWith('/api/') ||
    path.startsWith('/w/');

  if (isApiRoute && method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: withCors() });
  }

  if (path === '/llms.txt' || path === '/agent.md') {
    if (method !== 'GET' && method !== 'HEAD') {
      return textResponse('Method Not Allowed', 405, { Allow: 'GET, HEAD, OPTIONS' });
    }
    const body = buildAgentGuide(url.origin);
    return textResponse(method === 'HEAD' ? null : body, 200, { 'Cache-Control': 'public, max-age=300' });
  }

  if (path === '/api/guide') {
    if (method !== 'GET' && method !== 'HEAD') {
      return jsonResponse({ ok: false, error: 'Method Not Allowed' }, 405, { Allow: 'GET, HEAD, OPTIONS' });
    }
    const res = await handleGuide(url, env);
    if (method === 'HEAD') {
      return new Response(null, { status: res.status, headers: res.headers });
    }
    return res;
  }

  if (path === '/api/works') {
    if (method !== 'POST') {
      return jsonResponse({ ok: false, error: 'Method Not Allowed' }, 405, { Allow: 'POST, OPTIONS' });
    }
    return handleCreateWork(request, url, env);
  }

  if (path === '/api/render') {
    if (method !== 'POST') {
      return jsonResponse({ ok: false, error: 'Method Not Allowed' }, 405, { Allow: 'POST, OPTIONS' });
    }
    return handleRender(request, url);
  }

  if (path.startsWith('/w/')) {
    if (method !== 'GET' && method !== 'HEAD') {
      return jsonResponse({ ok: false, error: 'Method Not Allowed' }, 405, { Allow: 'GET, HEAD, OPTIONS' });
    }
    const res = await handleGetWork(request, url, env, ctx);
    if (method === 'HEAD') {
      return new Response(null, { status: res.status, headers: res.headers });
    }
    return res;
  }

  if (path.startsWith('/api/')) {
    return jsonResponse({ ok: false, error: 'Not Found' }, 404);
  }

  if (env && env.ASSETS && typeof env.ASSETS.fetch === 'function') {
    return env.ASSETS.fetch(request);
  }
  return new Response('Not Found', { status: 404 });
}

export default {
  async fetch(request, env, ctx) {
    return handleRequest(request, env, ctx);
  },
};
