/* 本地运行时，用本地服务顶替 claude.ai 页面提供的能力（模型、存作品、下载）。
   在 claude.ai 里打开时 window.claude 已经存在，这个文件什么都不做。 */
if (!window.claude && location.protocol.startsWith('http')) {
  const H = { 'content-type': 'application/json', 'x-clawd': '1' };
  const api = async (p, o) => { const r = await fetch(p, o), v = await r.json(); if (!r.ok) throw new Error(v.detail || r.status); return v; };
  const status = api('/api/status').catch(() => null);
  const blob64 = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(b); });
  const make = {
    async sample() {
      const s = await status; if (!s || !s.ready) { if (s) window.clawdHint = s.why; return null; }
      return { limits: async () => ({ images: s.images ? { maxCount: 4 } : null }),
        async json(prompt, o = {}) {
          let r;
          try {
            r = await fetch('/api/generate', { method: 'POST', headers: H, signal: o.signal, body: JSON.stringify({ prompt, deep: o.modelTier === 'complex', images: await Promise.all((o.images || []).map(blob64)) }) });
            const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', text = '';
            for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i;
              while ((i = buf.indexOf('\n')) >= 0) { const v = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); if (v.error) throw v.error; if (v.script) return v.script; if (v.add) { text += v.add; o.onText && o.onText({ text, delta: v.add }); } } }
            throw { code: 'network', detail: '本地服务中断了，请再试一次。' };
          } catch (e) { if (o.signal && o.signal.aborted) throw { code: 'cancelled' }; throw e && e.code && e.detail ? e : { code: 'network', detail: '连不上本地服务，它还在运行吗？' }; }
        } };
    },
    async downloads() { return { async save({ filename, data }) { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } }; },
    async user() { return (await status) && { id: async () => 'local' }; },
    async db() { // 作品存成 works/ 里的文件，命令行生成的也会出现在这里
      if (!await status) return null; let cb = null;
      const pull = async () => { const L = await api('/api/works'); cb && cb({ metadata: { fromCache: false }, docs: L.map(w => ({ id: w.id, data: () => ({ prompt: w.prompt, script: JSON.stringify(w.script), at: w.at }) })) }); };
      document.addEventListener('visibilitychange', () => { if (!document.hidden) pull().catch(() => {}); });
      const id = p => p.split('/').pop();
      return { doc: p => ({ async set(v) { await api('/api/works/' + id(p), { method: 'PUT', headers: H, body: JSON.stringify({ ...v, script: JSON.parse(v.script) }) }); await pull(); }, async delete() { await api('/api/works/' + id(p), { method: 'DELETE', headers: H }); await pull(); } }), collection: () => ({ onSnapshot(f, bad) { cb = f; pull().catch(bad || (() => {})); return () => { cb = null; }; } }) };
    },
  };
  window.claude = { use: async n => make[n] ? make[n]() : null };
}
