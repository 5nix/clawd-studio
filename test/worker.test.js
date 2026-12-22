const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, '..');
const WORKER_URL = pathToFileURL(path.join(ROOT, 'worker', 'index.js')).href;
const PRE = require('../web/presets.js');
const SAMPLE_SCRIPT = PRE[10].script;
const PNG_MAGIC = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

let workerMod;
test.before(async () => {
  workerMod = await import(WORKER_URL);
});

function makeMockKV() {
  const store = new Map();
  const puts = [];
  return {
    store,
    puts,
    async get(key) {
      return store.has(key) ? store.get(key) : null;
    },
    async put(key, value, opts) {
      store.set(key, String(value));
      puts.push({ key, opts });
    },
  };
}

function makeMockAssets() {
  const seen = [];
  return {
    seen,
    async fetch(req) {
      const u = new URL(req.url);
      seen.push(u.pathname);
      return new Response(`ASSET:${u.pathname}`, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    },
  };
}

function req(urlPath, init = {}) {
  const url = urlPath.startsWith('http') ? urlPath : `https://clawd.example${urlPath}`;
  return new Request(url, init);
}

function assertCors(res) {
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  assert.match(res.headers.get('access-control-allow-methods') || '', /GET/);
  assert.match(res.headers.get('access-control-allow-methods') || '', /POST/);
  assert.match(res.headers.get('access-control-allow-methods') || '', /OPTIONS/);
  assert.match(res.headers.get('access-control-allow-headers') || '', /Content-Type/i);
}

test('GET /llms.txt and GET /agent.md return agent guide with CORS and dynamic origin', async () => {
  const worker = workerMod.default;
  for (const p of ['/llms.txt', '/agent.md']) {
    const res = await worker.fetch(req(`https://studio.test${p}`), {});
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/plain/i);
    assertCors(res);
    const text = await res.text();
    assert.match(text, /GET https:\/\/studio\.test\/api\/guide/);
    assert.match(text, /POST https:\/\/studio\.test\/api\/works/);
    assert.match(text, /urls\.contact/);
    assert.match(text, /urls\.gif/);
    assert.match(text, /urls\.play/);
    assert.match(text, /#j=/);
    assert.match(text, /#s=/);
    assert.match(text, /no humans/i);
    assert.match(text, /Creative-first/i);
    assert.match(text, /Use only English for every word inside the picture/i);
    assert.match(text, /dx -17\.\.17/);
    assert.match(text, /transparent when "bg" is omitted/i);
  }
});

test('GET /api/guide returns Brain.doc() and appends CURRENT SCRIPT when ?from=<id> exists in KV', async () => {
  const worker = workerMod.default;
  const kv = makeMockKV();

  const plain = await worker.fetch(req('/api/guide'), { CLAWD_WORKS: kv });
  assert.equal(plain.status, 200);
  assert.match(plain.headers.get('content-type') || '', /text\/plain/i);
  assertCors(plain);
  const plainText = await plain.text();
  assert.ok(plainText.length > 100);
  assert.ok(!plainText.includes('CURRENT SCRIPT'));
  assert.match(plainText, /WHOSE WORLD THIS IS/);
  assert.match(plainText, /WITH US:/);
  assert.match(plainText, /WITH A THING:/);
  assert.match(plainText, /no humans/i);
  assert.match(plainText, /Use only English for every word inside the picture/);
  assert.match(plainText, /dx runs from -24 to 24/);
  assert.match(plainText, /\bbeam\b/);
  assert.match(plainText, /\bcursor\b/);

  await kv.put('ab12cd34', JSON.stringify({ prompt: '送花', script: SAMPLE_SCRIPT, at: Date.now() }));
  const fromRes = await worker.fetch(req('/api/guide?from=ab12cd34'), { CLAWD_WORKS: kv });
  assert.equal(fromRes.status, 200);
  const fromText = await fromRes.text();
  assert.ok(fromText.includes('CURRENT SCRIPT'));
  const jsonPart = fromText.split('CURRENT SCRIPT\n')[1].trim();
  assert.deepEqual(JSON.parse(jsonPart), SAMPLE_SCRIPT);

  // Unknown id or missing KV gracefully returns base guide
  const missingRes = await worker.fetch(req('/api/guide?from=notfound1'), { CLAWD_WORKS: kv });
  assert.equal(missingRes.status, 200);
  assert.ok(!(await missingRes.text()).includes('CURRENT SCRIPT'));

  const noKvRes = await worker.fetch(req('/api/guide?from=ab12cd34'), {});
  assert.equal(noKvRes.status, 200);
  assert.ok(!(await noKvRes.text()).includes('CURRENT SCRIPT'));
});

test('POST /api/works with mock KV stores work with 30-day TTL and returns all output URLs', async () => {
  const worker = workerMod.default;
  const kv = makeMockKV();

  const res = await worker.fetch(
    req('https://clawd.example/api/works', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: '送一朵花', script: SAMPLE_SCRIPT }),
    }),
    { CLAWD_WORKS: kv }
  );

  assert.equal(res.status, 200);
  assertCors(res);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.match(data.id, /^[a-z0-9]{8}$/);
  assert.equal(data.title, SAMPLE_SCRIPT.title);
  assert.ok(typeof data.seconds === 'number' && data.seconds > 0);
  assert.ok(typeof data.drawings === 'number' && data.drawings > 0);
  assert.ok(typeof data.frames === 'number' && data.frames > 0 && data.frames <= 300);
  assert.ok(Array.isArray(data.warn));
  assert.ok(Array.isArray(data.life));
  assert.ok(Array.isArray(data.lifeZh));

  const id = data.id;
  assert.deepEqual(data.urls, {
    play: `https://clawd.example/?w=${id}`,
    gif: `https://clawd.example/w/${id}.gif`,
    contact: `https://clawd.example/w/${id}.contact.png`,
    png: `https://clawd.example/w/${id}.png`,
    svg: `https://clawd.example/w/${id}.svg`,
    sheet: `https://clawd.example/w/${id}.sheet.png`,
    json: `https://clawd.example/w/${id}.json`,
  });

  assert.equal(kv.puts.length, 1);
  assert.equal(kv.puts[0].key, id);
  assert.deepEqual(kv.puts[0].opts, { expirationTtl: 2592000 });
  const stored = JSON.parse(kv.store.get(id));
  assert.equal(stored.prompt, '送一朵花');
  assert.deepEqual(stored.script, SAMPLE_SCRIPT);
  assert.equal(typeof stored.at, 'number');
});

test('POST /api/works without KV returns stateless fallback with decodable #s= URL', async () => {
  const worker = workerMod.default;
  const res = await worker.fetch(
    req('https://stateless.test/api/works', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(SAMPLE_SCRIPT), // raw script without wrapper
    }),
    {}
  );

  assert.equal(res.status, 200);
  assertCors(res);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.id, null);
  assert.equal(data.storage, 'stateless');
  assert.ok(Array.isArray(data.life));
  assert.equal(data.urls.render, 'https://stateless.test/api/render');
  assert.ok(data.urls.play.startsWith('https://stateless.test/#s='));

  // Decode base64url payload exactly as web/app.js does
  let b64 = data.urls.play.split('#s=')[1].replace(/-/g, '+').replace(/_/g, '/');
  if (b64.length % 4) b64 += '='.repeat(4 - (b64.length % 4));
  const decoded = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
  assert.deepEqual(decoded, SAMPLE_SCRIPT);
});

test('GET /w/:id.:ext serves gif, contact.png, png, svg, sheet.png, json plus 404 and 503', async () => {
  const worker = workerMod.default;
  const kv = makeMockKV();
  const id = 'work1234';
  await kv.put(id, JSON.stringify({ prompt: '送花', script: SAMPLE_SCRIPT, at: 1700000000000 }));

  const env = { CLAWD_WORKS: kv };

  // 1. .gif
  const gifRes = await worker.fetch(req(`/w/${id}.gif`), env);
  assert.equal(gifRes.status, 200);
  assert.equal(gifRes.headers.get('content-type'), 'image/gif');
  assert.equal(gifRes.headers.get('cache-control'), 'public, max-age=86400, immutable');
  assertCors(gifRes);
  const gifBuf = Buffer.from(await gifRes.arrayBuffer());
  assert.equal(gifBuf.subarray(0, 6).toString('ascii'), 'GIF89a');

  // 2. .contact.png
  const contactRes = await worker.fetch(req(`/w/${id}.contact.png`), env);
  assert.equal(contactRes.status, 200);
  assert.equal(contactRes.headers.get('content-type'), 'image/png');
  const contactBuf = Buffer.from(await contactRes.arrayBuffer());
  assert.deepEqual(contactBuf.subarray(0, 8), PNG_MAGIC);

  // 3. .png (with scale override)
  const pngRes = await worker.fetch(req(`/w/${id}.png?scale=4&frame=0&bg=transparent`), env);
  assert.equal(pngRes.status, 200);
  assert.equal(pngRes.headers.get('content-type'), 'image/png');
  const pngBuf = Buffer.from(await pngRes.arrayBuffer());
  assert.deepEqual(pngBuf.subarray(0, 8), PNG_MAGIC);
  assert.equal(pngBuf.readUInt32BE(16), 48 * 4);
  assert.equal(pngBuf.readUInt32BE(20), 48 * 4);

  // 4. .svg
  const svgRes = await worker.fetch(req(`/w/${id}.svg?frame=1`), env);
  assert.equal(svgRes.status, 200);
  assert.match(svgRes.headers.get('content-type') || '', /image\/svg\+xml/i);
  assert.match(await svgRes.text(), /^<svg[\s>]/);

  // 5. .sheet.png
  const sheetRes = await worker.fetch(req(`/w/${id}.sheet.png`), env);
  assert.equal(sheetRes.status, 200);
  assert.equal(sheetRes.headers.get('content-type'), 'image/png');
  const sheetBuf = Buffer.from(await sheetRes.arrayBuffer());
  assert.deepEqual(sheetBuf.subarray(0, 8), PNG_MAGIC);

  // 6. .json
  const jsonRes = await worker.fetch(req(`/w/${id}.json`), env);
  assert.equal(jsonRes.status, 200);
  assert.match(jsonRes.headers.get('content-type') || '', /application\/json/i);
  const jsonData = await jsonRes.json();
  assert.equal(jsonData.id, id);
  assert.equal(jsonData.prompt, '送花');
  assert.deepEqual(jsonData.script, SAMPLE_SCRIPT);

  // 7. Missing id -> 404
  const notFound = await worker.fetch(req('/w/missing1.gif'), env);
  assert.equal(notFound.status, 404);
  assertCors(notFound);

  // 8. No KV binding -> 503
  const noKv = await worker.fetch(req(`/w/${id}.gif`), {});
  assert.equal(noKv.status, 503);
  assertCors(noKv);
});

test('POST /api/render renders gif, contact, svg, png, sheet, json without KV', async () => {
  const worker = workerMod.default;
  const cases = [
    { format: 'gif', check: async r => { assert.equal(r.headers.get('content-type'), 'image/gif'); assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0, 6).toString('ascii'), 'GIF89a'); } },
    { format: 'contact', check: async r => { assert.equal(r.headers.get('content-type'), 'image/png'); assert.deepEqual(Buffer.from(await r.arrayBuffer()).subarray(0, 8), PNG_MAGIC); } },
    { format: 'sheet', check: async r => { assert.equal(r.headers.get('content-type'), 'image/png'); assert.deepEqual(Buffer.from(await r.arrayBuffer()).subarray(0, 8), PNG_MAGIC); } },
    { format: 'png', scale: 5, check: async r => { assert.equal(r.headers.get('content-type'), 'image/png'); const b = Buffer.from(await r.arrayBuffer()); assert.deepEqual(b.subarray(0, 8), PNG_MAGIC); assert.equal(b.readUInt32BE(16), 48 * 5); } },
    { format: 'svg', check: async r => { assert.match(r.headers.get('content-type') || '', /image\/svg\+xml/i); assert.match(await r.text(), /^<svg[\s>]/); } },
    { format: 'json', check: async r => { assert.match(r.headers.get('content-type') || '', /application\/json/i); assert.deepEqual(await r.json(), SAMPLE_SCRIPT); } },
  ];

  for (const c of cases) {
    const res = await worker.fetch(
      req('/api/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script: SAMPLE_SCRIPT, format: c.format, scale: c.scale }),
      }),
      {}
    );
    assert.equal(res.status, 200, c.format);
    assertCors(res);
    await c.check(res);
  }

  // Also test query param override with raw script and scale clamping (>10 clamped to 10)
  const clamped = await worker.fetch(
    req('/api/render?format=png&scale=99', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(SAMPLE_SCRIPT),
    }),
    {}
  );
  assert.equal(clamped.status, 200);
  const clampedBuf = Buffer.from(await clamped.arrayBuffer());
  assert.equal(clampedBuf.readUInt32BE(16), 48 * 10);
});

test('Safety & validation: invalid JSON, empty beats, >64KB, >300 frames, CORS OPTIONS, ASSETS fallback', async () => {
  const worker = workerMod.default;
  const assets = makeMockAssets();

  // Invalid JSON
  const badJson = await worker.fetch(
    req('/api/works', { method: 'POST', body: '{not-json' }),
    {}
  );
  assert.equal(badJson.status, 400);
  assertCors(badJson);

  // Empty beats
  const emptyBeats = await worker.fetch(
    req('/api/works', { method: 'POST', body: JSON.stringify({ script: { beats: [] } }) }),
    {}
  );
  assert.equal(emptyBeats.status, 400);

  // >64KB payload (with Content-Length and via stream without Content-Length)
  const bigStr = JSON.stringify({ script: { title: 'x'.repeat(70 * 1024), beats: [{ ms: 500 }] } });
  const bigRes = await worker.fetch(
    req('/api/works', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': String(bigStr.length) },
      body: bigStr,
    }),
    {}
  );
  assert.ok(bigRes.status === 413 || bigRes.status === 400, `got ${bigRes.status}`);

  const bigRenderRes = await worker.fetch(
    req('/api/render', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bigStr,
    }),
    {}
  );
  assert.ok(bigRenderRes.status === 413 || bigRenderRes.status === 400, `got ${bigRenderRes.status}`);

  // >300 frames rejected (30s at 12fps = 360 frames)
  const tooLong = { beats: Array.from({ length: 30 }, () => ({ ms: 1000 })) };
  const framesRes = await worker.fetch(
    req('/api/works', { method: 'POST', body: JSON.stringify({ script: tooLong }) }),
    {}
  );
  assert.equal(framesRes.status, 400);
  assert.match((await framesRes.json()).error, /300/);

  const framesRender = await worker.fetch(
    req('/api/render?format=gif', { method: 'POST', body: JSON.stringify({ script: tooLong }) }),
    {}
  );
  assert.equal(framesRender.status, 400);

  // OPTIONS CORS preflight
  for (const p of ['/llms.txt', '/agent.md', '/api/guide', '/api/works', '/api/render', '/w/abcd1234.gif']) {
    const opt = await worker.fetch(req(p, { method: 'OPTIONS' }), {});
    assert.equal(opt.status, 204, p);
    assertCors(opt);
  }

  // Unknown /api/* returns 404 JSON rather than falling back to ASSETS
  const badApi = await worker.fetch(req('/api/does-not-exist'), { ASSETS: assets });
  assert.equal(badApi.status, 404);
  assert.equal(assets.seen.length, 0);

  // Static paths fall back to env.ASSETS
  const home = await worker.fetch(req('/'), { ASSETS: assets });
  assert.equal(home.status, 200);
  assert.equal(await home.text(), 'ASSET:/');
  const scriptAsset = await worker.fetch(req('/app.js'), { ASSETS: assets });
  assert.equal(scriptAsset.status, 200);
  assert.equal(await scriptAsset.text(), 'ASSET:/app.js');

  // Without ASSETS binding, returns 404
  const noAssets = await worker.fetch(req('/'), {});
  assert.equal(noAssets.status, 404);
});

test('Frontend smoke check: web/app.js syntax valid, web/index.html links /llms.txt', () => {
  const appPath = path.join(ROOT, 'web', 'app.js');
  execFileSync(process.execPath, ['--check', appPath]);

  const html = fs.readFileSync(path.join(ROOT, 'web', 'index.html'), 'utf8');
  assert.match(html, /<link[^>]+rel="alternate"[^>]+href="\/llms\.txt"/i);
  assert.match(html, /href="\/llms\.txt"/);

  const appSrc = fs.readFileSync(appPath, 'utf8');
  assert.ok(!/^\s*(import|export)\s/m.test(appSrc), 'web/app.js must remain a plain browser script');
  assert.match(html, /id="deep"\s+checked/);
  assert.match(html, /id="gate"/);
  assert.match(html, /--floor:/); // 舞台没有框，天和地铺满上半页
});

test('PR #1 final rules: transparent default bg and off-stage prop check in Worker API', async () => {
  const worker = workerMod.default;
  const zlib = require('node:zlib');
  const transparentScript = {
    title: '透明底测试',
    beats: [{ ms: 500 }, { ms: 500, armR: 'raise' }],
  };

  // GIF without bg keeps transparent GCE flag (0x09)
  const gifRes = await worker.fetch(
    req('/api/render?format=gif&scale=2', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(transparentScript),
    }),
    {}
  );
  assert.equal(gifRes.status, 200);
  const gifBuf = Buffer.from(await gifRes.arrayBuffer());
  const gceIdx = gifBuf.indexOf(Buffer.from([0x21, 0xf9, 0x04]));
  assert.ok(gceIdx > 0, 'GIF should contain Graphic Control Extension');
  assert.equal(gifBuf[gceIdx + 3], 9, 'GIF GCE packed field should enable transparency when bg is omitted');

  // PNG without bg has alpha=0 at top-left pixel (0,0)
  const pngRes = await worker.fetch(
    req('/api/render?format=png&scale=2&frame=0', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(transparentScript),
    }),
    {}
  );
  assert.equal(pngRes.status, 200);
  const pngBuf = Buffer.from(await pngRes.arrayBuffer());
  const idatOff = pngBuf.indexOf(Buffer.from('IDAT'));
  const idatLen = pngBuf.readUInt32BE(idatOff - 4);
  const rawScan = zlib.inflateSync(pngBuf.subarray(idatOff + 4, idatOff + 4 + idatLen));
  assert.equal(rawScan[4], 0, 'PNG pixel (0,0) alpha should be 0 when bg is omitted');

  // SVG without bg emits no background <rect>
  const svgRes = await worker.fetch(
    req('/api/render?format=svg&frame=0', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(transparentScript),
    }),
    {}
  );
  assert.equal(svgRes.status, 200);
  const svgText = await svgRes.text();
  assert.ok(!svgText.includes('<rect '), 'SVG should not emit a filled background rect when bg is omitted');

  // Off-stage prop warning surfaces via POST /api/works
  const offstage = {
    title: '出画测试',
    beats: Array.from({ length: 6 }, () => ({ ms: 500 })),
    props: [{ s: 'duck', at: 'world', dx: 28, enter: 'cut' }],
  };
  const workRes = await worker.fetch(
    req('/api/works', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ script: offstage }),
    }),
    {}
  );
  assert.equal(workRes.status, 200);
  const workData = await workRes.json();
  assert.ok(workData.lifeZh.includes('东西跑到画面外了'), `expected off-stage warning, got ${JSON.stringify(workData.lifeZh)}`);

  // Duplicated dx + path is normalized once (not pushed off-stage)
  const dupPath = {
    title: '不重复叠加',
    beats: Array.from({ length: 6 }, () => ({ ms: 500 })),
    props: [{ s: 'duck', at: 'world', dx: 13, enter: 'cut', path: [[0, 13, 0], [5, 13, 0]] }],
  };
  const dupRes = await worker.fetch(
    req('/api/works', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ script: dupPath }),
    }),
    {}
  );
  assert.equal(dupRes.status, 200);
  const dupData = await dupRes.json();
  assert.ok(!dupData.lifeZh.includes('东西跑到画面外了'), `duplicated dx+path should stay visible, got ${JSON.stringify(dupData.lifeZh)}`);
});
