const test = require('node:test'), assert = require('node:assert/strict'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
process.env.CLAWD_WORKS = fs.mkdtempSync(path.join(os.tmpdir(), 'clawd-'));
const { config, complete, parseScript } = require('../lib/llm.js'), S = require('../lib/studio.js'), { serve } = require('../lib/server.js'), PRE = require('../web/presets.js');
const GOOD = JSON.stringify(PRE[10].script), DULL = '{"title":"站","beats":[{"ms":1500},{"ms":1500,"arms":"low"},{"ms":300}],"props":[{"s":"gift"}]}';

/* 假的模型服务，两种协议都会说，回复故意切碎 */
async function fake(replies, status = 200) {
  const seen = []; const srv = http.createServer((q, r) => { let b = ''; q.on('data', d => b += d).on('end', () => {
    seen.push({ url: q.url, headers: q.headers, body: JSON.parse(b) });
    if (status !== 200) { r.writeHead(status); return r.end('{"error":{"message":"no"}}'); }
    const ant = q.url.endsWith('/messages'), text = replies[Math.min(seen.length, replies.length) - 1]; r.writeHead(200, { 'content-type': 'text/event-stream' });
    for (let i = 0; i < text.length; i += 97) { const t = text.slice(i, i + 97); r.write('data: ' + JSON.stringify(ant ? { type: 'content_block_delta', delta: { type: 'text_delta', text: t } } : { choices: [{ delta: { content: t } }] }) + '\n\n'); }
    r.end('data: ' + JSON.stringify(ant ? { type: 'message_delta', delta: { stop_reason: 'end_turn' } } : { choices: [{ delta: {}, finish_reason: 'stop' }] }) + '\n\ndata: [DONE]\n\n'); }); });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); srv.unref(); return { srv, seen, url: 'http://127.0.0.1:' + srv.address().port };
}
const env = { anthropic: u => ({ ANTHROPIC_API_KEY: 'k', ANTHROPIC_BASE_URL: u, CLAWD_MODEL: 'm' }), openai: u => ({ OPENAI_API_KEY: 'k', OPENAI_BASE_URL: u + '/v1', CLAWD_MODEL: 'm' }) };

test('配置：默认、两组都有、缺模型名', () => {
  assert.equal(config({}).ready, false); assert.equal(config({ ANTHROPIC_API_KEY: 'k' }).model, 'claude-opus-5-6');
  assert.equal(config({ ANTHROPIC_API_KEY: 'k', OPENAI_API_KEY: 'k', CLAWD_PROVIDER: 'openai', CLAWD_MODEL: 'm' }).kind, 'openai');
  assert.match(config({ OPENAI_API_KEY: 'k' }).why, /CLAWD_MODEL/); assert.equal(config({ OPENAI_BASE_URL: 'http://localhost:11434/v1', CLAWD_MODEL: 'm' }).ready, true);
});
for (const kind of ['anthropic', 'openai']) test(kind + ' 协议：生成、看图、精细重排', async () => {
  const f = await fake(['好的：\n```json\n' + GOOD + '\n```']), c = config(env[kind](f.url)); let last = '';
  const s = await S.generate(c, { req: '送花' }, { onText: t => last = t }); assert.equal(s.title, '送你花'); assert.ok(last.includes('```json'));
  assert.equal(f.seen[0].url, kind === 'openai' ? '/v1/chat/completions' : '/v1/messages'); assert.equal(f.seen[0].headers[kind === 'openai' ? 'authorization' : 'x-api-key'], kind === 'openai' ? 'Bearer k' : 'k');
  await S.generate(c, { req: '送花', cur: s, look: true }); assert.equal(f.seen[1].body.messages[0].content.filter(x => /image/.test(x.type)).length, 1); f.srv.close();
  const g = await fake([DULL, GOOD]); assert.equal((await S.generate(config(env[kind](g.url)), { req: '送花', deep: true })).title, '送你花'); assert.equal(g.seen.length, 2); g.srv.close();
});
test('报错分得清', async () => {
  for (const [st, code] of [[401, 'bad_key'], [429, 'rate_limited'], [500, 'api_error']]) { const f = await fake([''], st); await assert.rejects(complete(config(env.openai(f.url)), { prompt: 'x' }), { code }); f.srv.close(); }
  await assert.rejects(complete(config(env.openai('http://127.0.0.1:1')), { prompt: 'x' }), { code: 'network' }); assert.throws(() => parseScript('{"beats":['), { code: 'invalid_json' });
});
test('导出六种格式', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'clawd-')), fs6 = S.exportAll(PRE[4].script, path.join(d, 'a'), { formats: S.FORMATS }); assert.equal(fs6.length, 6);
  assert.equal(fs.readFileSync(fs6[0]).subarray(0, 6).toString(), 'GIF89a'); assert.equal(fs.readFileSync(fs6[1]).readUInt32BE(16), 960); assert.match(fs.readFileSync(fs6[2], 'utf8'), /^<svg/);
});
// 笑点就是盖住眼睛、或东西本来就小的几部，逐条写明；新片不要随手往里加
const MEANT = { 披萨盖头: '眼睛', 爆米花失控: '眼睛', 泡温泉: '眼睛', 珍珠堵住啦: '太小', 按下葫芦起了瓢: '太小', 烤棉花糖: '太小', '递归：走进更小的自己': '太小' };
test('所有示例和作品都没有体检问题', () => { const dir = path.join(__dirname, '..', 'works'); for (const s of [...PRE.map(p => p.script), ...fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(dir, f))).script)]) { const c = S.check(s), life = c.lifeZh.filter(x => !(MEANT[s.title] && x.includes(MEANT[s.title]))); assert.deepEqual([...c.warn, ...life], [], s.title); } });
test('网页服务：存取作品、生成、挡住外站', async () => {
  const f = await fake([GOOD]), srv = await serve(config(env.anthropic(f.url)), { port: 0 }), u = 'http://127.0.0.1:' + srv.address().port, H = { 'x-clawd': '1' };
  assert.equal((await fetch(u + '/api/generate', { method: 'POST', body: '{}' })).status, 403); assert.equal((await fetch(u + '/..%2f..%2fpackage.json')).status, 404); assert.equal((await fetch(u + '/')).status, 200);
  assert.ok(!JSON.stringify(await (await fetch(u + '/api/status')).json()).includes('"k"'));
  await fetch(u + '/api/works/a1', { method: 'PUT', headers: H, body: JSON.stringify({ prompt: 'p', script: PRE[4].script }) }); assert.equal((await (await fetch(u + '/api/works')).json())[0].id, 'a1');
  await fetch(u + '/api/works/a1', { method: 'DELETE', headers: H }); assert.equal((await (await fetch(u + '/api/works')).json()).length, 0);
  const lines = (await (await fetch(u + '/api/generate', { method: 'POST', headers: H, body: JSON.stringify({ prompt: 'x' }) })).text()).trim().split('\n').map(JSON.parse); assert.equal(lines.at(-1).script.title, '送你花');
  srv.close(); srv.closeAllConnections(); f.srv.close();
});

/* —— 浏览器直连 BYOK（web/local.js）沙箱测试 —— */
const LOCAL_JS = path.join(__dirname, '..', 'web', 'local.js');
function makeStorage() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear() };
}
function loadLocal(opts = {}) {
  const localStorage = opts.localStorage || makeStorage();
  const sessionStorage = opts.sessionStorage || makeStorage();
  const location = opts.location || { protocol: 'https:', origin: 'https://clawd.test', pathname: '/', search: '', hash: '', href: 'https://clawd.test/' };
  const docHead = opts.brainDoc || '';
  const win = { ...(opts.window || {}), Brain: opts.Brain || { doc: () => docHead } };
  const baseFetch = opts.fetch || ((u, init) => (String(u).startsWith('/') ? Promise.reject(new TypeError('offline')) : fetch(u, init)));
  class MockFileReader {
    readAsDataURL(b) {
      Promise.resolve(b.arrayBuffer ? b.arrayBuffer() : Buffer.from(b)).then(ab => {
        this.result = 'data:image/png;base64,' + Buffer.from(ab).toString('base64');
        this.onload && this.onload();
      }, err => this.onerror && this.onerror(err));
    }
  }
  const ctx = {
    window: win,
    location,
    localStorage,
    sessionStorage,
    fetch: baseFetch,
    TextDecoder,
    TextEncoder,
    FileReader: MockFileReader,
    document: { title: 'Clawd', hidden: false, addEventListener() {}, createElement: () => ({ click() {} }) },
    history: { replaceState() {} },
    crypto: globalThis.crypto,
    URL,
    URLSearchParams,
    AbortController,
    Response,
    ReadableStream,
    Blob,
    performance,
    btoa,
    atob,
    setTimeout,
    clearTimeout,
    Brain: win.Brain,
  };
  win.location = location;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(LOCAL_JS, 'utf8'), ctx, { filename: 'web/local.js' });
  return { window: win, localStorage, sessionStorage, location };
}

test('BYOK：claude.ai 宿主已存在 window.claude 时保持原样', () => {
  const hostClaude = { use: async () => null, tag: 'claude-ai-host' };
  const { window: win } = loadLocal({ window: { claude: hostClaude } });
  assert.equal(win.claude, hostClaude);
  assert.equal(win.claude.tag, 'claude-ai-host');
  assert.equal(win.ClawdBYOK, undefined);
});

test('BYOK OpenAI 兼容直连：Bearer、SSE 流式回调、剔除 <think>', async () => {
  const reply = '<think>{"draft":"ignore me"}\n先构思一下动作节奏</think>\n```json\n' + GOOD + '\n```';
  const f = await fake([reply]);
  try {
    const { window: win } = loadLocal();
    win.ClawdBYOK.saveProfile({ id: 'deepseek', kind: 'openai', base: f.url + '/v1', model: 'deepseek-flash', key: 'sk-ds-test', vision: true }, false);
    const sample = await win.claude.use('sample');
    assert.ok(sample);
    const chunks = [];
    const s = await sample.json('送花', { onText: ({ text, delta }) => chunks.push({ text, delta }) });
    assert.equal(s.title, '送你花');
    assert.ok(chunks.length >= 2);
    assert.equal(chunks.at(-1).text, reply);
    assert.equal(f.seen.length, 1);
    assert.ok(f.seen[0].url.endsWith('/chat/completions'));
    assert.equal(f.seen[0].headers.authorization, 'Bearer sk-ds-test');
    assert.equal(f.seen[0].body.stream, true);
  } finally {
    f.srv.close();
  }
});

test('BYOK OpenRouter 直连：自动附加 HTTP-Referer 和 X-Title', async () => {
  const seen = [];
  const sseText = 'data: ' + JSON.stringify({ choices: [{ delta: { content: GOOD } }] }) + '\n\ndata: [DONE]\n\n';
  const mockFetch = async (url, init) => {
    if (String(url).startsWith('/')) throw new TypeError('offline');
    seen.push({ url: String(url), headers: init.headers, body: JSON.parse(init.body) });
    const enc = new TextEncoder();
    const stream = new ReadableStream({
      start(ctrl) {
        for (let i = 0; i < sseText.length; i += 64) ctrl.enqueue(enc.encode(sseText.slice(i, i + 64)));
        ctrl.close();
      },
    });
    return new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
  };
  const { window: win } = loadLocal({ fetch: mockFetch });
  win.ClawdBYOK.saveProfile({ id: 'openrouter', kind: 'openai', base: 'https://openrouter.ai/api/v1', model: 'anthropic/claude-sonnet-4.5', key: 'sk-or-test', vision: true }, false);
  const sample = await win.claude.use('sample');
  const s = await sample.json('送花');
  assert.equal(s.title, '送你花');
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(seen[0].headers.authorization, 'Bearer sk-or-test');
  assert.equal(seen[0].headers['HTTP-Referer'], 'https://clawd.test');
  assert.equal(seen[0].headers['X-Title'], 'Clawd Studio');
});

test('BYOK Anthropic 直连：直连头与 Brain.doc() 缓存拆分', async () => {
  const f = await fake([GOOD]);
  try {
    const head = 'CLAWD_BRAIN_DOC_HEADER\n';
    const tail = '画一个送花动画';
    const { window: win } = loadLocal({ brainDoc: head });
    win.ClawdBYOK.saveProfile({ id: 'anthropic', kind: 'anthropic', base: f.url, model: 'claude-sonnet-4-5', key: 'sk-ant-test', vision: true }, false);
    const sample = await win.claude.use('sample');
    const s = await sample.json(head + tail);
    assert.equal(s.title, '送你花');
    assert.equal(f.seen.length, 1);
    assert.equal(f.seen[0].url, '/v1/messages');
    assert.equal(f.seen[0].headers['anthropic-dangerous-direct-browser-access'], 'true');
    assert.equal(f.seen[0].headers['anthropic-version'], '2023-06-01');
    assert.equal(f.seen[0].headers['x-api-key'], 'sk-ant-test');
    const parts = f.seen[0].body.messages[0].content;
    assert.equal(parts.length, 2);
    assert.equal(parts[0].text, head);
    assert.deepEqual(parts[0].cache_control, { type: 'ephemeral' });
    assert.equal(parts[1].text, tail);
  } finally {
    f.srv.close();
  }
});

test('BYOK 连接测试与错误分类', async () => {
  const okSrv = await fake(['OK']);
  const badSrv = await fake([''], 401);
  try {
    const { window: win } = loadLocal();
    const res = await win.ClawdBYOK.testConnection({ id: 'deepseek', kind: 'openai', base: okSrv.url + '/v1', model: 'deepseek-flash', key: 'sk-ok' });
    assert.equal(typeof res.ms, 'number');
    assert.ok(res.ms >= 0);

    await assert.rejects(
      win.ClawdBYOK.testConnection({ id: 'deepseek', kind: 'openai', base: badSrv.url + '/v1', model: 'deepseek-flash', key: 'sk-bad' }),
      { code: 'bad_key' }
    );
    await assert.rejects(
      win.ClawdBYOK.testConnection({ id: 'deepseek', kind: 'openai', base: '', model: 'deepseek-flash', key: 'sk-ok' }),
      { code: 'api_error' }
    );
    await assert.rejects(
      win.ClawdBYOK.testConnection({ id: 'deepseek', kind: 'openai', base: okSrv.url + '/v1', model: ' ', key: 'sk-ok' }),
      { code: 'api_error' }
    );
    await assert.rejects(
      win.ClawdBYOK.testConnection({ id: 'deepseek', kind: 'openai', base: okSrv.url + '/v1', model: 'deepseek-flash', key: '' }),
      { code: 'bad_key' }
    );
  } finally {
    okSrv.srv.close();
    badSrv.srv.close();
  }
});

test('BYOK 存储位置切换与按服务商分槽清理', () => {
  const localStorage = makeStorage();
  const sessionStorage = makeStorage();
  const { window: win } = loadLocal({ localStorage, sessionStorage });
  const KEY = 'clawd-byok-v1';

  win.ClawdBYOK.saveProfile({ id: 'deepseek', kind: 'openai', base: 'https://api.deepseek.com/v1', model: 'deepseek-flash', key: 'sk-ds-1', vision: true }, false);
  assert.ok(localStorage.getItem(KEY));
  assert.equal(sessionStorage.getItem(KEY), null);
  assert.equal(JSON.parse(localStorage.getItem(KEY)).sessionOnly, false);

  win.ClawdBYOK.saveProfile({ id: 'anthropic', kind: 'anthropic', base: 'https://api.anthropic.com', model: 'claude-sonnet-4-5', key: 'sk-ant-2', vision: true }, true);
  assert.ok(sessionStorage.getItem(KEY));
  assert.equal(localStorage.getItem(KEY), null);
  assert.equal(JSON.parse(sessionStorage.getItem(KEY)).sessionOnly, true);

  // 新沙箱重新读取 storage，应恢复分槽数据与激活项
  const reloaded = loadLocal({ localStorage, sessionStorage });
  assert.equal(reloaded.window.ClawdBYOK.activeConfig().id, 'anthropic');
  assert.equal(reloaded.window.ClawdBYOK.getProfile('deepseek').key, 'sk-ds-1');

  // 清除 deepseek 密钥不应影响 anthropic 槽位与当前激活项
  reloaded.window.ClawdBYOK.clearProfile('deepseek');
  assert.equal(reloaded.window.ClawdBYOK.getProfile('deepseek').key, '');
  assert.equal(reloaded.window.ClawdBYOK.getProfile('anthropic').key, 'sk-ant-2');
  assert.equal(reloaded.window.ClawdBYOK.activeConfig().id, 'anthropic');

  // 清除当前激活的 anthropic 后 activeConfig 变为 null
  reloaded.window.ClawdBYOK.clearProfile('anthropic');
  assert.equal(reloaded.window.ClawdBYOK.getProfile('anthropic').key, '');
  assert.equal(reloaded.window.ClawdBYOK.activeConfig(), null);
});

test('静态内置作品 web/works.js 与 works/ 目录同步且全部体检通过', () => {
  const bundled = require('../web/works.js');
  const dir = path.join(__dirname, '..', 'works');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort();
  assert.equal(bundled.length, files.length);
  assert.deepEqual(bundled.map(w => w.id).sort(), files);
  for (const w of bundled) {
    assert.ok(w.prompt && w.script && Array.isArray(w.script.beats));
    const c = S.check(w.script);
    assert.deepEqual([...c.warn, ...c.life], [], w.script.title);
  }
});

test('BYOK 思考等级（effort）按各服务商协议正确透传，且连接测试不带思考参数', async () => {
  const seen = [];
  const sseOk = 'data: ' + JSON.stringify({ choices: [{ delta: { reasoning: 'thinking...' } }] }) + '\n\n'
    + 'data: ' + JSON.stringify({ choices: [{ delta: { content: GOOD } }] }) + '\n\n'
    + 'data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] }) + '\n\ndata: [DONE]\n\n';
  const antOk = 'data: ' + JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: GOOD } }) + '\n\n'
    + 'data: ' + JSON.stringify({ type: 'message_delta', delta: { stop_reason: 'end_turn' } }) + '\n\n';
  const mockFetch = async (url, init = {}) => {
    if (String(url).includes('/api/status')) return new Response('{}', { status: 404 });
    const body = JSON.parse(init.body);
    seen.push({ url: String(url), body });
    const text = String(url).includes('/messages') ? antOk : sseOk;
    if (!body.stream) return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } });
    const enc = new TextEncoder();
    const stream = new ReadableStream({ start(c) { c.enqueue(enc.encode(text)); c.close(); } });
    return new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
  };
  const { window: win } = loadLocal({ fetch: mockFetch });

  // 1. OpenRouter: reasoning.effort + 流式 delta.reasoning 触发 thinking 回调
  let sawThinking = false;
  win.ClawdBYOK.saveProfile({ id: 'openrouter', kind: 'openai', base: 'https://openrouter.ai/api/v1', model: 'deepseek/deepseek-v4.1-flash-1214', effort: 'high', key: 'sk-or', vision: true }, false);
  await (await win.claude.use('sample')).json('送花', { onText: e => { if (e.thinking) sawThinking = true; } });
  assert.equal(sawThinking, true);
  assert.deepEqual(seen.at(-1).body.reasoning, { effort: 'high' });

  // OpenRouter: effort = none -> reasoning.enabled = false
  win.ClawdBYOK.saveProfile({ id: 'openrouter', kind: 'openai', base: 'https://openrouter.ai/api/v1', model: 'anthropic/claude-sonnet-5.6', effort: 'none', key: 'sk-or', vision: true }, false);
  await (await win.claude.use('sample')).json('送花');
  assert.deepEqual(seen.at(-1).body.reasoning, { enabled: false });

  // 2. DeepSeek: thinking + reasoning_effort
  win.ClawdBYOK.saveProfile({ id: 'deepseek', kind: 'openai', base: 'https://api.deepseek.com/v1', model: 'deepseek-flash', effort: 'max', key: 'sk-ds', vision: true }, false);
  await (await win.claude.use('sample')).json('送花');
  assert.deepEqual(seen.at(-1).body.thinking, { type: 'enabled' });
  assert.equal(seen.at(-1).body.reasoning_effort, 'max');

  // 3. Anthropic 5.x: adaptive thinking + output_config.effort
  win.ClawdBYOK.saveProfile({ id: 'anthropic', kind: 'anthropic', base: 'https://api.anthropic.com', model: 'claude-sonnet-5-6', effort: 'high', key: 'sk-ant', vision: true }, false);
  await (await win.claude.use('sample')).json('送花');
  assert.deepEqual(seen.at(-1).body.thinking, { type: 'adaptive' });
  assert.deepEqual(seen.at(-1).body.output_config, { effort: 'high' });

  // 4. testConnection 不附加思考参数（避免测试连接超时）
  await win.ClawdBYOK.testConnection({ id: 'openrouter', kind: 'openai', base: 'https://openrouter.ai/api/v1', model: 'anthropic/claude-opus-5.6', effort: 'max', key: 'sk-or' });
  assert.equal(seen.at(-1).body.reasoning, undefined);
  assert.equal(seen.at(-1).body.reasoning_effort, undefined);
});

test('素材库：积木、布景、配角、故事都能演，写错名字也不崩', () => {
  const C = require('../web/engine.js'), K = require('../web/kit.js'), M = K.menu(), ok = s => { const R = C.render(s); assert.deepEqual(R.warn, [], JSON.stringify(s)); assert.ok(R.frames.length > 20); return R; };
  for (const [k, v] of Object.entries(C.SPR)) for (const f of v.frames) assert.equal(new Set(f.map(r => r.length)).size, 1, k + ' 每行要一样宽');
  for (const b of M.blocks) ok({ beats: [{ use: b.name, ...(b.need === 'who' ? { who: 'pup' } : {}), ...(b.need || b.name === 'snatched' ? { prop: 'apple' } : {}) }] });
  for (const s of M.sets) ok({ set: s.name, beats: [{ use: 'look' }] });
  for (const s of K.STORIES) { ok(s.script); assert.deepEqual(S.check(s.script).life.filter(n => !/stock clips/.test(n)), [], s.prompt); assert.equal(K.story(s.prompt), s); }
  assert.ok(C.render({ beats: [{ use: 'constructor' }, { use: 5 }, null, { use: 'give' }, { use: 'catch', prop: '__proto__' }], set: 'toString' }).warn.length);
  assert.match(C.render({ beats: [{ use: 'catch', prop: 'hongbao' }] }).warn.join(), /redpacket/);
  // 创作优先：全是积木要提醒；说明书里积木排在画法之后，也不附现成故事
  assert.match(S.check(K.STORIES[0].script).life.join(), /stock clips/); const B = require('../web/brain.js'), d = B.doc(); assert.ok(d.indexOf('SPARE PARTS') > d.indexOf('LIBRARY')); assert.ok(!B.buildPrompt(K.STORIES[0].prompt).includes(K.STORIES[0].script.acting));
  // 自己写的 from/to 数的是 beats 里的第几项
  const e = C.expand({ beats: [{ use: 'joy' }, { ms: 500 }, { use: 'proud' }], props: [{ s: 'crown', from: 1, to: 1 }] }).script, p = e.props.find(p => p.s === 'crown'); assert.equal(p.from, 6); assert.equal(p.to, 6);
});

test('他的世界里没有人类：素材里没有，自己画了会被体检指出', () => {
  const C = require('../web/engine.js'), K = require('../web/kit.js'); for (const n of ['kid', 'boss', 'mom']) assert.ok(!C.SPR[n]);
  assert.match(S.check({ sprites: { mom: ['wwwwww', 'wwwwww', 'wwwwww', 'wwwwww', 'wwwwww'] }, beats: [{ use: 'joy' }], props: [{ s: 'mom', at: 'world' }] }).life.join(), /no humans/);
  assert.match(require('../web/brain.js').doc(), /no humans/); assert.equal(K.story('被鼠标戳').script.title, '别戳啦');
});

test('灵感：正好 300 个，不重复，翻完一轮才重来', () => {
  const I = require('../web/ideas.js'); assert.equal(I.ALL.length, 300); assert.equal(new Set(I.ALL).size, 300);
  const shown = new Set(PRE.map(p => p.prompt.replace(/^Clawd /, ''))); for (const q of I.ALL) assert.ok(!shown.has(q) && q.length <= 24, q);
  const deal = I.dealer(), seen = []; for (let i = 0; i < 49; i++) { const six = deal(6); assert.equal(new Set(six).size, 6); seen.push(...six); } assert.equal(new Set(seen).size, 294);
  const next = deal(6); assert.equal(new Set(next).size, 6); assert.equal(new Set([...seen, ...next]).size, 300);
});

test('小剧场：每一幕都能渲染，常见状态至少三幕', () => {
  const T = require('../web/theater.js'), C = require('../web/engine.js');
  for (const k in T.SC) for (const c of T.SC[k]) { const r = C.render(T.dress(c, T.ROOMS[k])); assert.deepEqual(r.warn, [], k); assert.ok(r.bg, k); }
  for (const k of ['think', 'act', 'draw', 'beats']) assert.ok(T.SC[k].length >= 3, k);
});

test('位置写了两遍只算一次；配角跑出画面体检会报', () => {
  const C = require('../web/engine.js'), L = require('../web/life.js'), duck = (p, n = 13) => ({ beats: Array.from({ length: 6 }, () => ({ ms: 500 })), props: [{ s: 'duck', at: 'world', dx: n, enter: 'cut', ...p }] });
  const g = s => C.render(s).frames.map(f => f.join('')).join('|'), off = s => L.check(C, s).zh.includes('东西跑到画面外了');
  assert.equal(g(duck({ path: [[0, 13, 0], [5, 13, 0]] })), g(duck({ dx: undefined, path: [[0, 13, 0], [5, 13, 0]] })));
  assert.notEqual(g(duck({ path: [[0, 0, 0], [5, 0, 0]] })), g(duck({ dx: undefined, path: [[0, 0, 0], [5, 0, 0]] }))); // 从原地起步的相对路线照旧
  assert.ok(off(duck({}, 28))); assert.ok(!off(duck({})));
});

test('Claude 官方接口默认多想一会儿，别家服务不擅自加参数', () => {
  const { config, request } = require('../lib/llm.js'), b = e => request(config(e), { prompt: 'x' }).body;
  assert.deepEqual(b({ ANTHROPIC_API_KEY: 'k' }).output_config, { effort: 'high' });
  assert.equal(b({ OPENAI_API_KEY: 'k', CLAWD_MODEL: 'm' }).reasoning_effort, undefined);
  assert.equal(b({ OPENAI_API_KEY: 'k', CLAWD_MODEL: 'm', CLAWD_EFFORT: 'low' }).reasoning_effort, 'low');
});

test('GIF89a 编码：3 位短色值 bg 正确展开，超大色板不撞 LZW 码表', () => {
  const C = require('../web/engine.js');
  const R = C.render({ title: 'hex3', beats: [{ ms: 200 }, { ms: 200, armR: 'raise' }] });

  // 1. 3-digit hex background (#fff -> [255,255,255], #0a5 -> [0,170,85])
  const gWhite = C.gif(R, 1, '#fff');
  assert.equal(Buffer.from(gWhite.subarray(0, 6)).toString('ascii'), 'GIF89a');
  assert.deepEqual([...gWhite.subarray(13, 16)], [255, 255, 255]);

  const gTeal = C.gif(R, 1, '#0a5');
  assert.deepEqual([...gTeal.subarray(13, 16)], [0, 170, 85]);

  // 2. >63 colors palette: bits must expand to 7 (GCT = 128) so indices never collide with LZW clear/eoi
  const bigPal = {};
  for (let i = 0; i < 70; i++) {
    const ch = String.fromCharCode(0x21 + i);
    bigPal[ch] = `#${(i * 3 % 256).toString(16).padStart(2, '0')}${(i * 7 % 256).toString(16).padStart(2, '0')}${(i * 11 % 256).toString(16).padStart(2, '0')}`;
  }
  const keys = Object.keys(bigPal);
  const frame = new Array(16).fill('');
  for (let i = 0; i < 16; i++) frame[i] = keys[i + 54]; // use indices >= 55..70 (> 63)
  const fakeR = { W: 4, H: 4, pal: bigPal, frames: [frame, frame] };
  const gBig = C.gif(fakeR, 1, '#123');
  assert.equal(Buffer.from(gBig.subarray(0, 6)).toString('ascii'), 'GIF89a');
  const gctBits = (gBig[10] & 7) + 1;
  assert.equal(gctBits, 7, '70+1 colors should select 7-bit GCT (128 entries)');
  assert.deepEqual([...gBig.subarray(13, 16)], [0x11, 0x22, 0x33]);
  // Image descriptor starts after header(13) + GCT(128*3) + NETSCAPE(19) + GCE(8) = 424
  const imgOff = 13 + (1 << gctBits) * 3 + 19 + 8;
  assert.equal(gBig[imgOff], 0x2c, 'Image Descriptor marker');
  assert.equal(gBig[imgOff + 10], 7, 'LZW min code size must match 7 bits');
  assert.equal(gBig[gBig.length - 1], 0x3b, 'GIF trailer byte');
});

test('iOS WebKit 回归防护：无共享 buf putImageData+drawImage，无 explain 逐帧建 canvas', () => {
  const root = path.join(__dirname, '..');
  const app = fs.readFileSync(path.join(root, 'web', 'app.js'), 'utf8');
  const index = fs.readFileSync(path.join(root, 'web', 'index.html'), 'utf8');
  const explain = fs.readFileSync(path.join(root, 'web', 'explain.html'), 'utf8');
  const kit = fs.readFileSync(path.join(root, 'web', 'kit.html'), 'utf8');
  const pal = fs.readFileSync(path.join(root, 'web', 'pal.js'), 'utf8');

  // web/app.js: no shared buf / putImageData / drawImage(buf), has direct paintAt + visibilitychange + dt floor
  assert.ok(!/\bputImageData\b/.test(app), 'web/app.js must not use putImageData');
  assert.ok(!/\bcreateImageData\b/.test(app), 'web/app.js must not use createImageData');
  assert.ok(!/\bdrawImage\s*\(\s*buf\b/.test(app), 'web/app.js must not drawImage(buf)');
  assert.match(app, /function paintAt\(/);
  assert.match(app, /visibilitychange/);
  assert.match(app, /Math\.max\(\s*0\s*,/);

  // web/index.html: right-sized display canvases, no blanket will-change on strip slots, no giant 300vw pseudo-layer
  assert.match(index, /id="view"\s+width="480"\s+height="480"/);
  assert.match(index, /id="gate"\s+width="96"\s+height="96"/);
  assert.ok(!/#strip canvas\{[^}]*will-change/.test(index), '#strip canvas must not carry blanket will-change');
  assert.ok(!/width:\s*300vw/.test(index), '#screen::before giant 300vw layer should be removed');

  // web/explain.html: paint() does not allocate a canvas, uses requestAnimationFrame instead of setInterval
  const paintBlock = explain.match(/function paint\([\s\S]*?\n\}/);
  assert.ok(paintBlock, 'explain.html paint() should exist');
  assert.ok(!/createElement\s*\(\s*['"]canvas['"]\s*\)/.test(paintBlock[0]), 'explain.html paint() must not allocate <canvas>');
  assert.ok(!/\bsetInterval\b/.test(explain), 'explain.html should use requestAnimationFrame instead of setInterval');
  assert.match(explain, /requestAnimationFrame/);
  assert.match(explain, /visibilitychange/);

  // web/kit.html & web/pal.js: direct fillRect (no createImageData/putImageData), safe rAF/redraw
  assert.ok(!/\bcreateImageData\b/.test(kit), 'kit.html must not allocate ImageData per frame');
  assert.match(kit, /Math\.max\(\s*0\s*,/);
  assert.match(kit, /visibilitychange/);
  assert.ok(!/\bputImageData\b/.test(pal), 'pal.js should use direct fillRect');
  assert.match(pal, /\bredraw\s*\(/);
});
