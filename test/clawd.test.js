const test = require('node:test'), assert = require('node:assert/strict'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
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
test('所有示例和作品都没有体检问题', () => { const dir = path.join(__dirname, '..', 'works'); for (const s of [...PRE.map(p => p.script), ...fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(dir, f))).script)]) { const c = S.check(s); assert.deepEqual([...c.warn, ...c.life], [], s.title); } });
test('网页服务：存取作品、生成、挡住外站', async () => {
  const f = await fake([GOOD]), srv = await serve(config(env.anthropic(f.url)), { port: 0 }), u = 'http://127.0.0.1:' + srv.address().port, H = { 'x-clawd': '1' };
  assert.equal((await fetch(u + '/api/generate', { method: 'POST', body: '{}' })).status, 403); assert.equal((await fetch(u + '/..%2f..%2fpackage.json')).status, 404); assert.equal((await fetch(u + '/')).status, 200);
  assert.ok(!JSON.stringify(await (await fetch(u + '/api/status')).json()).includes('"k"'));
  await fetch(u + '/api/works/a1', { method: 'PUT', headers: H, body: JSON.stringify({ prompt: 'p', script: PRE[4].script }) }); assert.equal((await (await fetch(u + '/api/works')).json())[0].id, 'a1');
  await fetch(u + '/api/works/a1', { method: 'DELETE', headers: H }); assert.equal((await (await fetch(u + '/api/works')).json()).length, 0);
  const lines = (await (await fetch(u + '/api/generate', { method: 'POST', headers: H, body: JSON.stringify({ prompt: 'x' }) })).text()).trim().split('\n').map(JSON.parse); assert.equal(lines.at(-1).script.title, '送你花');
  srv.close(); srv.closeAllConnections(); f.srv.close();
});
