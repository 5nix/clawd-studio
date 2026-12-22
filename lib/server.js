/* 本地网页服务。只监听本机；密钥留在这里，不会发给浏览器。 */
const http = require('http'), fs = require('fs'), path = require('path');
const { complete, parseScript, fail } = require('./llm.js'), { works } = require('./studio.js');
const WEB = path.join(__dirname, '..', 'web'), TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml' };
const json = (r, code, v) => { r.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); r.end(JSON.stringify(v)); };
const read = q => new Promise((ok, no) => { let n = 0; const b = []; q.on('data', d => { if ((n += d.length) > 12e6) { no(new Error('内容太大')); q.destroy(); } else b.push(d); }); q.on('end', () => { try { ok(JSON.parse(Buffer.concat(b))); } catch (e) { no(e); } }); q.on('error', no); });

function serve(cfg, { port = 5180, host = '127.0.0.1' } = {}) {
  const local = h => host !== '127.0.0.1' || /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(h || '');
  const srv = http.createServer(async (q, r) => {
    try {
      const url = new URL(q.url, 'http://x'), p = url.pathname;
      if (!local(q.headers.host)) return json(r, 403, { detail: '只能从本机访问' }); // 防止别的网站借 DNS 指到这里
      if (p.startsWith('/api/')) {
        if (q.method !== 'GET' && (q.headers['x-clawd'] !== '1')) return json(r, 403, { detail: '缺少请求头' }); // 别的网站发不出这个头
        if (p === '/api/status') return json(r, 200, cfg.ready ? { ready: true, kind: cfg.kind, model: cfg.model, images: cfg.images } : { ready: false, why: cfg.why });
        if (p === '/api/works' && q.method === 'GET') return json(r, 200, works.list());
        const id = p.match(/^\/api\/works\/([\w-]{1,64})$/)?.[1];
        if (id && q.method === 'PUT') { const v = await read(q); if (!v.script || !Array.isArray(v.script.beats)) return json(r, 400, { detail: '剧本不对' }); works.save(v.prompt, v.script, id, +v.at || Date.now()); return json(r, 200, {}); }
        if (id && q.method === 'DELETE') { works.remove(id); return json(r, 200, {}); }
        if (p === '/api/generate' && q.method === 'POST') { // 逐行 JSON：{text} … 最后 {script} 或 {error}
          const v = await read(q), ac = new AbortController(); r.on('close', () => { if (!r.writableFinished) ac.abort(); });
          r.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' });
          const send = o => { if (!r.destroyed) r.write(JSON.stringify(o) + '\n'); };
          try { if (typeof v.prompt !== 'string') throw fail('api_error', '缺少提示词'); let n = 0; const text = await complete(cfg, { prompt: v.prompt, images: Array.isArray(v.images) ? v.images.slice(0, 4) : [], deep: !!v.deep }, { signal: ac.signal, onText: t => { send({ add: t.slice(n) }); n = t.length; } }); send({ script: parseScript(text) }); }
          catch (e) { if (e.code !== 'cancelled') console.error('生成失败：' + e.message); send({ error: { code: e.code || 'api_error', detail: e.detail || e.message } }); }
          return r.end();
        }
        return json(r, 404, { detail: '没有这个接口' });
      }
      const f = path.join(WEB, p === '/' ? 'index.html' : path.normalize(decodeURIComponent(p)));
      if (!f.startsWith(WEB + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end('404'); }
      r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); fs.createReadStream(f).pipe(r);
    } catch (e) { if (!r.headersSent) json(r, 400, { detail: e.message }); else r.end(); }
  });
  return new Promise((ok, no) => { srv.once('error', no); srv.listen(port, host, () => ok(srv)); });
}
module.exports = { serve };
