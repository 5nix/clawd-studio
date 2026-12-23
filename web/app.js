{
const $ = id => document.getElementById(id), C = Clawd, PRE = CLAWD_PRESETS;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let sample = null, downloads = null, db = null, uid = null;
let hist = [], at = -1, R = null, t = 0, playing = !still, bg = 'auto', busy = null, mine = [], tab = 'ex';
function paintAt(x, ox, oy, S, r, i, back) { // 直接按行合并同色块绘制，绕开共享离屏 canvas 的 GPU 竞争
  const g = r && r.frames && r.frames[i];
  if (back) { x.fillStyle = back; x.fillRect(ox, oy, S, S); }
  else x.clearRect(ox, oy, S, S);
  if (!g) return;
  const W = r.W || C.W, H = r.H || C.H, s = S / W, pal = r.pal;
  let cur = '';
  for (let py = 0; py < H; py++) {
    const row = py * W, y0 = oy + py * s;
    for (let px = 0; px < W;) {
      const k = g[row + px];
      if (!k) { px++; continue; }
      let w = 1;
      while (px + w < W && g[row + px + w] === k) w++;
      const col = pal[k];
      if (col) {
        if (col !== cur) { x.fillStyle = col; cur = col; }
        x.fillRect(ox + px * s, y0, w * s, s);
      }
      px += w;
    }
  }
}
function paint(cv, r, i, back, force) { // 把第 i 帧画到任意画布
  const g = r && r.frames && r.frames[i], b = back || '';
  if (!force && cv._g === g && cv._bg === b) return;
  cv._g = g; cv._bg = b;
  paintAt(cv.getContext('2d'), 0, 0, cv.width, r, i, back);
}
const back = () => bg === 'auto' ? R.bg : bg;
let openApiDrawer = null;
const say = m => { $('msg').textContent = m || ''; };
const sayKeyPrompt = (m, label = '配置密钥', fallback = '') => {
  const el = $('msg');
  if (!openApiDrawer) { el.textContent = (m || '') + fallback; return; }
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'msg-link'; b.textContent = label;
  b.onclick = openApiDrawer;
  el.replaceChildren(document.createTextNode(m || ''), b);
};

// —— 舞台 ——
let groups = [];
function show() {
  const cur = hist[at]; R = C.render(cur.script); t = 0; outro = null;
  $('name').textContent = R.title; $('json').value = JSON.stringify(cur.script, null, 1);
  groups = []; let n = 0; C.merge(R.frames).forEach(m => { groups.push({ i: n, n: m.n }); n += m.n; });
  fresh(); pos = 0; $('take').textContent = `${at + 1} / ${hist.length}`; $('hist').hidden = hist.length < 2; $('mname').textContent = R.title; mark(); $('undo').disabled = at <= 0; $('redo').disabled = at >= hist.length - 1; draw();
}
// 胶片：一整条匀速流过，首尾相接；正中固定的放映窗里就是正在放的画面
const CELL = 98, PER = 0.42; let slots = [], pos = 0, drag = null, stripW = 0, lastHx = null; const wrap = (k, n) => ((k % n) + n) % n;
const cellsN = () => Math.max(2, Math.round(R.frames.length / C.FPS / PER)); // 一圈有几格，每格约 0.42 秒
const fresh = () => { for (const s of slots) { s.j = null; s.el._g = null; } };
function layReel() {
  stripW = $('strip').clientWidth;
  const m = Math.ceil(stripW / CELL) + 3;
  if (slots.length === m) { if (R && reelOn) reel(); return; }
  for (const s of slots) { s.el.width = s.el.height = 0; }
  slots = Array.from({ length: m }, () => { const el = Object.assign(document.createElement('canvas'), { width: 48, height: 48 }); return { el, j: null, tx: null }; });
  $('strip').replaceChildren(...slots.map(s => s.el)); if (R && reelOn) reel();
}
function layHorizon() {
  const top = $('top'), scr = $('screen');
  if (!top || !scr) return;
  const y = scr.getBoundingClientRect().top - top.getBoundingClientRect().top + scr.getBoundingClientRect().height * 44 / 48;
  top.style.setProperty('--horizon', y.toFixed(2) + 'px');
}
function reel() {
  if (!R || !slots.length) return;
  const n = cellsN(), m = slots.length, p = t / R.frames.length * n; pos = p + Math.round((pos - p) / n) * n; // 走最近的方向，过了结尾接着往前
  const first = Math.floor(pos) - (m >> 1), mid = stripW / 2 - CELL / 2, bk = back();
  const hx = -Math.round(wrap(pos * CELL, 34));
  if (hx !== lastHx) { lastHx = hx; const h = $('holes'); if (h) h.style.transform = `translate3d(${hx}px,0,0)`; } // 齿孔跟着走（纯合成层位移）
  for (let j = first; j < first + m; j++) { const s = slots[wrap(j, m)];
    if (s.j !== j) { s.j = j; const k = wrap(j, n); paint(s.el, R, Math.floor(k * R.frames.length / n), bk); }
    const tx = Math.round(mid + (j - pos) * CELL) + 3;
    if (s.tx !== tx) { s.tx = tx; s.el.style.transform = `translate3d(${tx}px,0,0)`; } }
}
const slide = px => { const L = R.frames.length; setPlay(false); t = wrap(t + px / CELL / cellsN() * L, L); draw(); };
$('reel').onpointerdown = e => { drag = { x: e.clientX, from: e.clientX, moved: false }; };
addEventListener('pointermove', e => { if (!drag) return; if (Math.abs(e.clientX - drag.from) > 4) drag.moved = true; if (drag.moved) { slide(drag.x - e.clientX); drag.x = e.clientX; } });
addEventListener('pointerup', e => { const g = drag; drag = null; if (g && !g.moved) { const b = $('strip').getBoundingClientRect(), d = Math.round((e.clientX - b.left - b.width / 2) / CELL); if (d) slide((Math.round(pos) + d - pos) * CELL); else setPlay(!playing); } });
addEventListener('pointercancel', () => { drag = null; });
$('reel').addEventListener('wheel', e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); slide(e.deltaX); }, { passive: false });
const dark = c => { const h = /^#[0-9a-f]{6}$/i.test(c || '') ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : null; return h ? h[0] * .3 + h[1] * .59 + h[2] * .11 < 128 : null; };
let worn = '', topOn = true, reelOn = true;
function scene0(sky, r) { // 片子的天和地铺满整个上半页，字色跟着深浅换
  const land = r.pal['~'] || '', key = sky + '|' + land; if (key === worn) return; worn = key;
  const st = $('top').style, put = (k, v) => v ? st.setProperty(k, v) : st.removeProperty(k), ink = c => dark(c) === null ? '' : dark(c) ? '#faf6ee' : '#141413';
  put('--set', sky); put('--setink', ink(sky)); put('--floor', land); put('--floorink', ink(land));
}
const frameIdx = () => { const L = R.frames.length; return ((Math.floor(t) % L) + L) % L; };
function draw() {
  if (busy || outro || !R) return;
  const f = frameIdx(), bk = back();
  scene0(bk, R);
  if (topOn) paint($('view'), R, f, bk);
  if (reelOn) { reel(); paint($('gate'), R, f, bk); }
}
function setPlay(v) { outro = null; playing = v; $('play').classList.toggle('on', v); $('play').setAttribute('aria-label', v ? '暂停' : '播放'); }
function push(script, prompt, keep) { hist = hist.slice(0, at + 1); hist.push({ script, prompt }); if (hist.length > 40) hist.shift(); at = hist.length - 1; if (!keep) setPlay(!still); show(); }

const TH = ClawdTheater.Theater(C); let outro = null; // 生成时的小剧场；outro 是收尾的一小段
const finale = k => { if (!still) outro = { r: TH.clip(k), f: 0 }; };
const onSet = (r, i, w) => { // 舞台和胶片放映窗一起演；换屋子时从中间往两边露出来
  for (const id of ['view', 'gate']) {
    if ((id === 'view' && !topOn) || (id === 'gate' && !reelOn)) continue;
    const cv = $(id); paint(cv, r, i, r.bg, !!w);
    if (w) { const x = cv.getContext('2d'), n = Math.round(w * 24) * cv.width / 48; x.fillStyle = r.bg || '#141413'; x.fillRect(0, 0, n, cv.height * 44 / 48); x.fillRect(cv.width - n, 0, n, cv.height * 44 / 48); cv._g = null; }
  }
  scene0(r.bg, r);
};
function skit() { // 演一格；减少动态效果时每个状态只放一张定格
  if (still) { if (busy.k !== busy.shown) { busy.shown = busy.k; const r = TH.clip(busy.k); onSet(r, Math.floor(r.frames.length * .6), 0); $('name').textContent = TH.room(busy.k); } return; }
  const s = TH.tick(); onSet(s.r, s.i, s.wipe); if ($('name').textContent !== s.room) $('name').textContent = s.room;
}
let cards = [], wide = false, last = 0, clock = 0;
const stageIO = new IntersectionObserver(es => es.forEach(e => {
  if (e.target === $('top')) { topOn = e.isIntersecting; if (topOn && R && !busy && !outro) paint($('view'), R, frameIdx(), back()); }
  else if (e.target === $('reel')) { reelOn = e.isIntersecting; if (reelOn && R && !busy && !outro) { reel(); paint($('gate'), R, frameIdx(), back()); } }
}), { rootMargin: '80px' });
const seen = new IntersectionObserver(es => es.forEach(e => { const c = e.target._card; if (c) { c.on = e.isIntersecting; if (c.on && !c.r) { c.r = C.render(c.script); paint(c.cv, c.r, Math.floor(c.r.frames.length / 2), c.r.bg); } } }), { rootMargin: '80px' });
function loop(now) {
  const dt = Math.max(0, Math.min(200, now - last)); last = now; const c0 = Math.floor(clock * C.FPS); clock += dt / 1000; const tick = Math.floor(clock * C.FPS);
  if (busy) { for (let n = c0; n < tick; n++) skit(); }
  else if (outro) { if (tick !== c0) { onSet(outro.r, outro.f, 0); outro.f += tick - c0; if (outro.f >= outro.r.frames.length) { outro = null; t = 0; draw(); } } }
  else if (playing && R) { const L = R.frames.length, a = frameIdx(); t = ((t + dt * C.FPS / 1000 * +$('speed').value) % L + L) % L; if (frameIdx() !== a) draw(); else if (reelOn) reel(); }
  if (tick !== c0 && topOn) PAL.tick();
  if (tick !== c0 && !still) for (const c of cards) if (c.on) { const r = c.r || (c.r = C.render(c.script)), L = r.frames.length; paint(c.cv, r, ((tick % L) + L) % L, r.bg); }
  requestAnimationFrame(loop);
}
function invalidateAll() {
  $('view')._g = null; $('gate')._g = null;
  for (const s of slots) { s.j = null; s.el._g = null; }
  for (const c of cards) c.cv._g = null;
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  last = performance.now();
  invalidateAll();
  if (PAL.redraw) PAL.redraw();
  if (R && !busy && !outro) draw();
  const tick = Math.floor(clock * C.FPS);
  for (const c of cards) if (c.on && c.r) {
    const L = c.r.frames.length;
    paint(c.cv, c.r, still ? Math.floor(L / 2) : ((tick % L) + L) % L, c.r.bg, true);
  }
});

// —— 作品架 ——
function shelf() {
  seen.disconnect();
  for (const c of cards) { c.cv.width = c.cv.height = 0; }
  cards = [];
  const items = tab === 'ex' ? [...PRE.filter(p => p.show), ...PRE.filter(p => !p.show && !p.official), ...PRE.filter(p => p.official)].map(p => ({ prompt: p.prompt, script: p.script })) : mine;
  const q = $('find').value.trim().toLowerCase(), hit = q ? items.filter(it => (it.script.title + it.prompt).toLowerCase().includes(q)) : items, few = !wide && !q && hit.length > 24;
  $('empty').hidden = hit.length > 0; $('empty').textContent = q ? '没找到。要不让 Clawd 现拍一部？' : '还没有作品，去上面开拍第一部吧。';
  $('all').hidden = !few; $('all').textContent = `全部 ${hit.length} 部`;
  $('list').replaceChildren(...(few ? hit.slice(0, 18) : hit).map(it => {
    const d = document.createElement('div'), b = document.createElement('button'), cv = Object.assign(document.createElement('canvas'), { width: 48, height: 48 }), h = document.createElement('b');
    d.className = 'card'; h.textContent = it.script.title || '未命名'; b.title = it.prompt; d.script = it.script; b.append(cv, h);
    b.onclick = () => { if (busy) return; push(it.script, it.prompt); scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); };
    d.append(b);
    if (it.id) { const x = document.createElement('button'); x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', '删除 ' + h.textContent);
      x.onclick = () => { if (x.dataset.sure) return drop(it.id); x.dataset.sure = 1; x.textContent = '删除？'; x.style.width = 'auto'; setTimeout(() => { delete x.dataset.sure; x.textContent = '×'; x.style.width = ''; }, 3000); }; d.append(x); }
    const c = { cv, script: it.script }; cards.push(c); d._card = c; seen.observe(d); return d;
  })); mark();
}
const mark = () => [...$('list').children].forEach(d => d.classList.toggle('now', !!hist[at] && d.script === hist[at].script));
$('find').oninput = () => shelf(); $('all').onclick = () => { wide = true; shelf(); };
$('dice').onclick = () => { if (busy) return; const p = PRE[Math.floor(Math.random() * PRE.length)]; push(p.script, p.prompt); PAL.play('hop'); scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); };
const KEY = 'clawd-works', HIDE_KEY = 'clawd-works-hidden';
const SEED = Array.isArray(window.CLAWD_WORKS) ? window.CLAWD_WORKS.filter(m => m && m.script && Array.isArray(m.script.beats)) : [];
function loadLocalMine() {
  let saved = [], hidden = new Set();
  try { saved = JSON.parse(localStorage.getItem(KEY) || '[]').filter(m => m && m.script); } catch (e) {}
  try { hidden = new Set(JSON.parse(localStorage.getItem(HIDE_KEY) || '[]')); } catch (e) {}
  const seenIds = new Set(saved.map(m => m.id));
  const seeded = SEED.filter(m => !seenIds.has(m.id) && !hidden.has(m.id)).map(m => JSON.parse(JSON.stringify(m)));
  return [...saved, ...seeded].sort((a, b) => (+b.at || 0) - (+a.at || 0));
}
async function save(prompt, script) {
  const it = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), prompt: prompt.slice(0, 600), script, at: Date.now() };
  mine = [it, ...mine]; if (tab === 'me') shelf();
  try {
    if (db && uid) await db.doc('data/users/' + uid + '/' + it.id).set({ prompt: it.prompt, script: JSON.stringify(script), at: it.at });
    else localStorage.setItem(KEY, JSON.stringify(mine.slice(0, 60)));
  } catch (e) { say('动画做好了，但没能存进“我的作品”。需要的话请先下载。'); }
}
async function drop(id) {
  const old = mine; mine = mine.filter(m => m.id !== id); shelf();
  try {
    if (db && uid) await db.doc('data/users/' + uid + '/' + id).delete();
    else {
      localStorage.setItem(KEY, JSON.stringify(mine));
      if (SEED.some(m => m.id === id)) {
        let hidden = [];
        try { hidden = JSON.parse(localStorage.getItem(HIDE_KEY) || '[]'); } catch (e) {}
        if (!hidden.includes(id)) hidden.push(id);
        localStorage.setItem(HIDE_KEY, JSON.stringify(hidden));
      }
    }
  }
  catch (e) { mine = old; shelf(); say('删除失败，请再试一次。'); }
}

// —— 生成 ——
const ERR = { not_granted: '没有获得使用模型的许可，这次用关键词拼了一版。', bad_key: 'API 密钥无效或没有权限，请点右上角检查密钥。', rate_limited: '请求太频繁或用量到上限了，请稍后再试。', session_expired: '登录过期了，请重新登录。', refused: '模型不方便画这个，换个说法试试。', invalid_json: '这次的剧本没写完整，请再点一次。', empty_completion: '这次没有生成内容，请换个说法再试。', images_unavailable: '这里不能发送图片，没法自己挑毛病。' };
async function sheetBlob() {
  const pick = groups.length <= 16 ? groups : Array.from({ length: 16 }, (_, i) => groups[Math.floor(i * groups.length / 16)]);
  const S = 288, cv = Object.assign(document.createElement('canvas'), { width: S * 4, height: S * Math.ceil(pick.length / 4) }), x = cv.getContext('2d');
  pick.forEach((g, i) => { const ox = i % 4 * S, oy = Math.floor(i / 4) * S; paintAt(x, ox, oy, S, R, g.i, R.bg || '#bcd1ca'); x.strokeStyle = '#fff'; x.strokeRect(ox, oy, S, S); });
  return new Promise(r => cv.toBlob(b => { cv.width = cv.height = 0; r(b); }, 'image/png'));
}
const PAL = ClawdPal(C, $('pal'), still);
const clap = () => { $('stick').classList.add('hit'); PAL.play('shock'); if (!busy) setTimeout(() => $('stick').classList.remove('hit'), 420); };
function lock(v) { busy = v ? {} : null; document.body.classList.toggle('rolling', v); if (v) clap(); else { $('stick').classList.remove('hit'); if (R) $('name').textContent = R.title; } $('make').hidden = v; $('look').hidden = v || !canLook || mode !== 'edit'; for (const i of ['mnew', 'medit', 'ask', 'deep']) $(i).disabled = v; for (const i of ['make', 'look', 'undo', 'redo', 'apply']) $(i).disabled = v; $('stop').hidden = !v; if (!v) { $('undo').disabled = at <= 0; $('redo').disabled = at >= hist.length - 1; } }
let ctl = null;
async function run(mode) {
  if (busy) return;
  const req = $('ask').value.trim(), cur = hist[at];
  if (!req && mode !== 'look') { say('先写一句。'); $('ask').focus(); return; }
  const offline = () => { clap(); const s = Brain.local(req), k = s.known; delete s.known; push(s, req); save(req, s); return k; };
  if (!sample) {
    if (mode !== 'new') { sayKeyPrompt('改片要先接上模型。', '接上模型', ''); return; }
    sayKeyPrompt(offline() ? '还没接上模型，先用关键词拼了一版。' : '还没接上模型，Clawd 不知道怎么演。', '接上模型', window.clawdHint || '');
    return;
  }
  const goal = mode === 'look' ? cur.prompt : req, name = mode === 'edit' ? cur.prompt + '；' + req : goal;
  const imgs = mode === 'look' ? [await sheetBlob()] : null;
  lock(true); TH.reset(busy.k = mode === 'look' ? 'watch' : 'think'); const scene = (k, n) => { if (busy) busy.k = k; TH.to(k, n); }; ctl = new AbortController(); const t0 = Date.now(); let phase = mode === 'look' ? 'Clawd 正在看回放' : 'Clawd 正在构思';
  const timer = setInterval(() => say(`${phase}… ${Math.round((Date.now() - t0) / 1000)} 秒`), 500);
  try {
    const opt = { modelTier: 'default', effort: 'high', cache: false, signal: ctl.signal, onText: ({ text, thinking }) => {
      if (thinking && !text) { if (phase !== 'Clawd 正在深度思考') { phase = 'Clawd 正在深度思考'; scene('think'); say(`${phase}… ${Math.round((Date.now() - t0) / 1000)} 秒`); } return; }
      const n = (text.match(/"ms"|"do"|"use"/g) || []).length;
      if (/"beats"/.test(text)) { phase = `正在排第 ${n} 拍`; scene('beats', n); }
      else if (/"sprites"/.test(text)) { phase = '正在画道具'; scene('draw'); }
      else if (/"acting"/.test(text)) { phase = '正在设计表演'; scene('act'); }
    } };
    if (imgs) opt.images = imgs;
    let s = await sample.json(Brain.buildPrompt(goal, mode === 'new' ? null : cur.script, mode === 'look', mode === 'look' ? Life.check(C, cur.script).en : null), opt);
    if (Array.isArray(s)) s = s[0];
    if (!s || !Array.isArray(s.beats) || !s.beats.length) throw { code: 'invalid_json' };
    C.render(s); // 先试渲染，出错不影响当前作品
    let life = Life.check(C, s);
    if (mode === 'new' && $('deep').checked && life.en.length) { // 自查：体检不过关就让它重拍一遍
      phase = `第一版${life.zh[0]}，正在重排`; scene('redo');
      try { let s2 = await sample.json(Brain.buildPrompt(goal, s, true, life.en, true), { ...opt, modelTier: 'complex', onText: undefined }); if (Array.isArray(s2)) s2 = s2[0]; if (s2 && Array.isArray(s2.beats) && s2.beats.length) { C.render(s2); const l2 = Life.check(C, s2); if (l2.en.length <= life.en.length) { s = s2; life = l2; } } }
      catch (e) { if (e && e.code === 'cancelled') throw e; } // 第二遍失败就用第一版
    }
    lock(false); push(s, name); $('ask').value = ''; setMode('edit'); finale('done'); PAL.play('yay'); save(name, s); say(mode === 'look' ? '挑完了，重拍了一版。' : life.zh.length > 1 ? `拍好了，不过${life.zh.slice(0, 2).join('、')}。可以“让它自己挑毛病”。` : '好，过！');
  } catch (e) {
    lock(false); const code = e && e.code;
    if (code === 'cancelled') { say('已停止。'); finale('cut'); }
    else { if (code === 'not_granted' && mode === 'new') offline(); say((e && e.detail) || ERR[code] || '这次没成功，请再试一次。'); finale(code === 'rate_limited' ? 'tired' : 'oops'); PAL.play('dizzy'); }
    draw();
  } finally { clearInterval(timer); }
}
let mode = 'new', canLook = false;
function setMode(m, focus) { // 一个输入框一个主按钮：拍新的，或改正在放的这部
  mode = m; const ed = m === 'edit'; $('mnew').setAttribute('aria-pressed', !ed); $('medit').setAttribute('aria-pressed', ed);
  $('ask').placeholder = ed ? '哪里要改？' : '让 Clawd 演点什么？'; $('make').textContent = ed ? '照这样改' : '开拍！';
  $('look').hidden = !ed || !canLook || !!busy; $('deep').closest('label').hidden = ed; if (focus) $('ask').focus();
}
$('mnew').onclick = () => setMode('new', true); $('medit').onclick = () => setMode('edit', true); setMode('new');
$('make').onclick = () => run(mode); $('look').onclick = () => run('look'); $('stop').onclick = () => ctl && ctl.abort();
$('ask').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); run(mode); } };

// —— 控制 ——
$('play').onclick = $('view').onclick = () => setPlay(!playing);
const step = d => { setPlay(false); const f = frameIdx(), k = groups.findIndex(g => f >= g.i && f < g.i + g.n), g = groups[(k + d + groups.length) % groups.length]; t = g.i; draw(); };
addEventListener('keydown', e => { if (busy || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,textarea,select,button,a,[role=dialog]')) return; if (e.key === ' ') { e.preventDefault(); setPlay(!playing); } else if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1); });
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
$('undo').onclick = () => { at--; show(); }; $('redo').onclick = () => { at++; show(); };
$('apply').onclick = () => { try { const s = JSON.parse($('json').value); C.render(s); push(s, hist[at].prompt); save(hist[at].prompt, s); say('已应用手改的剧本。'); } catch (e) { say('剧本不是有效的 JSON，请检查括号和逗号。'); } };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('json').value); say('剧本已复制。'); } catch (e) { $('json').select(); say('请按 Ctrl+C 或 ⌘C 复制。'); } };
const SW = [['auto', '跟随剧本（默认透明）', ''], ['#faf9f5', '米白', '#faf9f5'], ['#ffffff', '白', '#fff'], ['#141413', '黑', '#141413'], ['#6a9bcc', '天蓝', '#6a9bcc'], ['#f2c977', '金黄', '#f2c977'], ['#cbcadb', '淡紫', '#cbcadb']];
$('sws').append(...SW.map(([v, n, c]) => { const b = document.createElement('button'); b.className = 'sw' + (c ? '' : ' t'); b.append(document.createElement('i')); b.firstChild.style.background = c; b.title = n; b.setAttribute('aria-label', '背景：' + n); b.setAttribute('aria-pressed', v === bg); b.onclick = () => { bg = v; [...$('sws').children].forEach(x => x.setAttribute('aria-pressed', x === b)); fresh(); draw(); }; return b; }));
const deal = CLAWD_IDEAS.dealer(), ideas = () => $('chips').replaceChildren(...deal(6).map(q => { const b = document.createElement('button'); b.textContent = q; b.onclick = () => { $('ask').value = q; setMode('new', true); PAL.play('hop'); }; return b; }));
$('more').onclick = () => { ideas(); $('more').classList.remove('spin'); void $('more').offsetWidth; $('more').classList.add('spin'); setTimeout(() => $('more').classList.remove('spin'), 320); }; ideas();
$('open').onclick = () => { const h = $('script').hidden = !$('script').hidden; $('open').setAttribute('aria-expanded', !h); };
const pickTab = v => { tab = v; $('t1').setAttribute('aria-selected', v === 'ex'); $('t2').setAttribute('aria-selected', v === 'me'); shelf(); };
$('t1').onclick = () => pickTab('ex'); $('t2').onclick = () => pickTab('me');

// —— 导出 ——
async function give(filename, data) {
  try {
    if (downloads) await downloads.save({ filename, data });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    say('已保存 ' + filename);
  } catch (e) { say(e && e.code === 'declined' ? '已取消保存。' : '这里没能保存，请换到浏览器里打开再试。'); }
}
const fn = ext => `clawd-${(R.title || 'anim').replace(/[\\/:*?"<>|\s]+/g, '-')}.${ext}`;
const frame = () => frameIdx();
$('gif').onclick = () => { say('正在打包 GIF…'); setTimeout(() => give(fn('gif'), new Blob([C.gif(R, +$('size').value, back())], { type: 'image/gif' })), 30); };
$('svg').onclick = () => give(fn('svg'), C.svg(R, frame(), back()));
$('png').onclick = () => { const c = Object.assign(document.createElement('canvas'), { width: 960, height: 960 }); paintAt(c.getContext('2d'), 0, 0, 960, R, frame(), back()); c.toBlob(b => { c.width = c.height = 0; give(fn('png'), b); }); };
$('sheet').onclick = () => { const S = 192, n = groups.length, k = Math.min(n, 12), c = Object.assign(document.createElement('canvas'), { width: S * k, height: S * Math.ceil(n / k) }), x = c.getContext('2d'); groups.forEach((g, i) => { paintAt(x, i % k * S, Math.floor(i / k) * S, S, R, g.i, back()); }); c.toBlob(b => { c.width = c.height = 0; give(fn('sheet.png').replace('.sheet', '-精灵图'), b); }); };

// —— 比例图 ——
{ const r = C.render({ beats: [{ ms: 80 }] }), g = r.frames[0]; let s = '<rect x="-1" y="-1" width="26" height="18" fill="#faf9f5"/>';
  for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) { const c = g[(28 + y) * 48 + 12 + x]; s += `<rect x="${x}" y="${y}" width="1" height="1" fill="${c ? r.pal[c] : 'none'}" stroke="#141413" stroke-opacity=".18" stroke-width=".05"/>`; }
  const T = (x, y, v, a) => `<text x="${x}" y="${y}" font-size="1.15" font-weight="700" text-anchor="${a || 'middle'}" fill="currentColor">${v}</text>`, L = (a, b, c, d) => `<path d="M${a} ${b}L${c} ${d}" stroke="currentColor" stroke-width=".14"/>`;
  s += L(4, -2, 20, -2) + L(4, -2.4, 4, -1.6) + L(20, -2.4, 20, -1.6) + T(12, -2.7, '身体 16') + L(0, 18, 24, 18) + L(0, 17.6, 0, 18.4) + L(24, 17.6, 24, 18.4) + T(12, 19.5, '含手臂 24') + L(26, 0, 26, 16) + L(25.6, 0, 26.4, 0) + L(25.6, 16, 26.4, 16) + T(26.7, 8.4, '高 16', 'start');
  $('fig').innerHTML = s; }

// —— 分享链接加载（?w=<id> / #s=<base64url> / #j=<url-encoded-json>） ——
function unwrapShared(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  if (data.script && typeof data.script === 'object' && Array.isArray(data.script.beats) && data.script.beats.length > 0) {
    return { script: data.script, prompt: typeof data.prompt === 'string' ? data.prompt : '' };
  }
  if (Array.isArray(data.beats) && data.beats.length > 0) {
    return { script: data, prompt: typeof data.prompt === 'string' ? data.prompt : '' };
  }
  return null;
}
function b64urlToBytes(str) {
  let s = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = s.length % 4;
  if (pad === 1) throw new Error('invalid_base64');
  if (pad) s += '='.repeat(4 - pad);
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
async function decodeBase64UrlJson(b64) {
  const bytes = b64urlToBytes(b64);
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) {
    if (typeof DecompressionStream !== 'function') throw e;
    const ds = new DecompressionStream('deflate-raw');
    const text = await new Response(new Blob([bytes]).stream().pipeThrough(ds)).text();
    return JSON.parse(text);
  }
}
function applyShared(raw, label) {
  const item = unwrapShared(raw);
  if (!item) { say('分享链接里的剧本无效，已为你展示示例动画。'); return false; }
  C.render(item.script);
  $('ask').value = item.prompt || '';
  push(item.script, item.prompt || item.script.title || label);
  setMode('new');
  PAL.play('hop');
  say(`已加载${label}《${item.script.title || '未命名'}》`);
  return true;
}
async function loadFromUrl() {
  const params = new URLSearchParams(location.search);
  const wid = params.get('w');
  if (wid && /^[a-z0-9_-]{4,32}$/i.test(wid)) {
    say('正在加载分享作品…');
    try {
      const res = await fetch('/w/' + encodeURIComponent(wid) + '.json');
      if (!res.ok) {
        say(res.status === 404 ? '没找到这个分享作品，可能已过期。' : res.status === 503 ? '当前站点未开启短链存储，请使用 #s= 链接。' : `加载分享作品失败（${res.status}）。`);
        return;
      }
      applyShared(await res.json(), '分享作品');
    } catch (e) {
      say('加载分享作品失败，请检查网络或链接是否有效。');
    }
    return;
  }
  const rawHash = location.hash ? location.hash.slice(1) : '';
  if (rawHash.startsWith('s=')) {
    let payload = rawHash.slice(2).split('&')[0].trim();
    if (!payload) return;
    try { payload = decodeURIComponent(payload); } catch (e) {}
    try {
      applyShared(await decodeBase64UrlJson(payload), '分享动画');
    } catch (e) {
      say('无法解析 #s= 分享链接，请确认链接完整。');
    }
    return;
  }
  if (rawHash.startsWith('j=')) {
    const payload = rawHash.slice(2);
    if (!payload) return;
    try {
      applyShared(JSON.parse(decodeURIComponent(payload)), '分享动画');
    } catch (e) {
      say('无法解析 #j= 剧本链接，请检查 JSON 是否完整。');
    }
  }
}

// —— 启动 ——
function start(d) {
  new ResizeObserver(layReel).observe($('strip')); layReel();
  const hObs = new ResizeObserver(layHorizon); hObs.observe($('screen')); hObs.observe($('top')); layHorizon();
  stageIO.observe($('top')); stageIO.observe($('reel'));
  if (d && d.hist && d.hist.length) { hist = d.hist; at = Math.min(d.at | 0, hist.length - 1); $('ask').value = d.ask || ''; show(); }
  else { const top = PRE.filter(p => ['卡在烟囱里', '滚雪球', '冲浪翻车记', '月亮台灯', '考古大发现'].includes(p.script.title)), p = top[Math.floor(Math.random() * top.length)] || PRE[0]; push(p.script, p.prompt); }
  setPlay(playing); shelf(); requestAnimationFrame(n => { last = n; loop(n); });
  loadFromUrl();
}
window.addEventListener('hashchange', () => {
  if (busy) return;
  const h = location.hash || '';
  if (h.startsWith('#s=') || h.startsWith('#j=')) loadFromUrl();
});
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ hist: hist.slice(-8), at: Math.max(0, at - Math.max(0, hist.length - 8)), ask: $('ask').value }));
mine = loadLocalMine();
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
const use = n => window.claude && window.claude.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
async function refreshSample() {
  sample = await use('sample');
  if (sample) {
    const l = await sample.limits().catch(() => null);
    canLook = !!(l && l.images); setMode(mode);
  } else {
    canLook = false; setMode(mode);
  }
}
refreshSample();
use('downloads').then(d => { downloads = d; if (!d && window.claude) for (const i of ['gif', 'size', 'png', 'svg', 'sheet']) $(i).hidden = true; });
Promise.all([use('db'), use('user')]).then(async ([d, u]) => {
  if (!d || !u) return; const id = await u.id(); if (!id) return; db = d; uid = id;
  d.collection('data/users/' + id).onSnapshot(sn => {
    const local = mine.filter(m => !sn.docs.some(x => x.id === m.id) && sn.metadata && sn.metadata.fromCache);
    mine = [...local, ...sn.docs.map(x => { try { const v = x.data(); return { id: x.id, prompt: String(v.prompt), script: JSON.parse(v.script), at: +v.at || 0 }; } catch (e) { return null; } }).filter(Boolean)].sort((a, b) => b.at - a.at);
    if (tab === 'me') shelf();
  }, () => {});
}).catch(() => {});

// —— 右上角像素菜单 & 浏览器直连 API 配置 ——
if (window.ClawdBYOK) {
  const B = window.ClawdBYOK;
  const btn = $('menu-btn'), dr = $('api-drawer'), bd = $('api-backdrop');
  let curPid = (B.activeConfig() || B.getStore()).active || (B.activeConfig() ? B.activeConfig().id : 'deepseek');
  if (!B.PRESETS.some(p => p.id === curPid)) curPid = 'deepseek';
  let curEffort = '';
  btn.hidden = false;

  const setStatus = (msg, cls) => { const el = $('api-status'); el.textContent = msg || ''; el.className = 'dr-status' + (cls ? ' ' + cls : ''); };
  const effortLabel = id => (B.EFFORTS.find(e => e.id === id) || B.EFFORTS[0]).label;
  const readForm = () => ({
    id: curPid,
    kind: $('api-kind').value,
    base: $('api-base').value.trim(),
    model: $('api-model').value.trim(),
    deepModel: $('api-deep-model').value.trim(),
    effort: curEffort,
    key: $('api-key').value.trim(),
    vision: $('api-vision').checked,
  });

  function renderEfforts() {
    $('api-efforts').replaceChildren(...B.EFFORTS.map(e => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = e.label;
      b.setAttribute('aria-pressed', e.id === curEffort);
      b.onclick = () => { curEffort = e.id; renderEfforts(); };
      return b;
    }));
  }

  function updateBadge() {
    const active = B.activeConfig(), srv = B.getServer();
    if (active) {
      btn.classList.add('ready');
      const shortModel = (active.model || B.presetOf(active.id).name).split('/').pop();
      $('menu-tag').textContent = shortModel;
      const ef = active.effort ? ` · 思考:${effortLabel(active.effort)}` : '';
      btn.title = `浏览器直连：${B.presetOf(active.id).name} / ${active.model}${ef}`;
      $('api-mode').textContent = '浏览器直连';
    } else if (srv && srv.ready) {
      btn.classList.add('ready');
      $('menu-tag').textContent = srv.model || '本地服务';
      btn.title = `本地服务（.env）：${srv.model}`;
      $('api-mode').textContent = '本地 .env';
    } else {
      btn.classList.remove('ready');
      $('menu-tag').textContent = 'API 密钥';
      btn.title = '配置自己的 API Key（浏览器直连）';
      $('api-mode').textContent = '未配置';
    }
  }

  function renderProviders() {
    const st = B.getStore();
    $('api-providers').replaceChildren(...B.PRESETS.map(p => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = p.name;
      b.setAttribute('aria-pressed', p.id === curPid);
      if (st.profiles[p.id] && st.profiles[p.id].key) b.classList.add('has-key');
      b.onclick = () => { curPid = p.id; loadProvider(p.id); };
      return b;
    }));
  }

  function loadProvider(id) {
    const p = B.presetOf(id), cfg = B.getProfile(id);
    renderProviders();
    $('api-note').textContent = p.note;
    $('api-key').value = cfg.key;
    $('api-key').type = 'password';
    $('api-key').placeholder = p.keyHint || 'sk-...';
    $('api-eye').textContent = '显示';
    const lk = $('api-key-link');
    if (p.keyUrl) { lk.href = p.keyUrl; lk.hidden = false; } else { lk.hidden = true; }
    $('api-oauth-row').hidden = !(p.oauth && B.canOAuth());
    $('api-sync-models').hidden = !p.liveModels;
    $('api-model').value = cfg.model;
    curEffort = cfg.effort || '';
    renderEfforts();
    const fillList = list => $('api-model-list').replaceChildren(...list.map(m => { const o = document.createElement('option'); o.value = m; return o; }));
    fillList(p.models);
    const syncChips = () => {
      const curM = $('api-model').value.trim();
      [...$('api-model-chips').children].forEach(c => c.setAttribute('aria-pressed', c.textContent === curM));
    };
    $('api-model-chips').replaceChildren(...p.models.map(m => {
      const c = document.createElement('button'); c.type = 'button'; c.textContent = m;
      c.setAttribute('aria-pressed', m === cfg.model);
      c.onclick = () => { $('api-model').value = m; syncChips(); };
      return c;
    }));
    $('api-model').oninput = syncChips;
    $('api-base').value = cfg.base;
    $('api-kind').value = cfg.kind;
    $('api-deep-model').value = cfg.deepModel;
    $('api-vision').checked = cfg.vision;
    $('api-session').checked = !!B.getStore().sessionOnly;
    $('api-adv').open = id === 'custom';
    setStatus('');
  }

  function openDrawer() {
    const active = B.activeConfig();
    if (active) curPid = active.id;
    loadProvider(curPid);
    updateBadge();
    bd.hidden = false; dr.hidden = false;
    $('api-key').focus();
  }
  openApiDrawer = openDrawer;
  function closeDrawer() { bd.hidden = true; dr.hidden = true; btn.focus(); }

  btn.onclick = openDrawer;
  $('api-close').onclick = closeDrawer;
  bd.onclick = closeDrawer;
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !dr.hidden) closeDrawer(); });
  $('api-eye').onclick = () => { const k = $('api-key'), show = k.type === 'password'; k.type = show ? 'text' : 'password'; $('api-eye').textContent = show ? '隐藏' : '显示'; };

  $('api-save').onclick = async () => {
    const cfg = readForm();
    if (!cfg.base) return setStatus('请填写接口地址（Base URL）。', 'err');
    if (!/^https?:\/\//i.test(cfg.base)) return setStatus('接口地址需以 http:// 或 https:// 开头。', 'err');
    if (!cfg.model) return setStatus('请填写模型名称。', 'err');
    if (cfg.id !== 'custom' && !cfg.key) return setStatus('请先填写 API Key。', 'err');
    B.saveProfile(cfg, $('api-session').checked);
    $('api-base').value = B.getProfile(cfg.id).base;
    await refreshSample();
    updateBadge();
    renderProviders();
    setStatus(`已保存并切换为 ${B.presetOf(cfg.id).name}（${cfg.model}）。`, 'ok');
    say(`已启用浏览器直连：${B.presetOf(cfg.id).name} / ${cfg.model}`);
    setTimeout(() => { if (!dr.hidden) closeDrawer(); }, 450);
  };

  $('api-test').onclick = async () => {
    const cfg = readForm();
    $('api-test').disabled = true;
    setStatus('正在从浏览器直连测试…');
    try {
      const r = await B.testConnection(cfg);
      setStatus(`连接成功（${r.ms} ms），可以保存并开始生成。`, 'ok');
    } catch (e) {
      setStatus(e.detail || e.message || '连接失败。', 'err');
    } finally {
      $('api-test').disabled = false;
    }
  };

  $('api-clear').onclick = async () => {
    B.clearProfile(curPid);
    await refreshSample();
    updateBadge();
    loadProvider(curPid);
    const active = B.activeConfig(), srv = B.getServer();
    if (active) {
      setStatus(`已清除 ${B.presetOf(curPid).name} 密钥，当前仍使用 ${B.presetOf(active.id).name}。`, 'ok');
    } else if (srv && srv.ready) {
      setStatus(`已清除浏览器密钥，回退到本地服务（${srv.model}）。`, 'ok');
      say(`已切回本地服务（${srv.model}）。`);
    } else {
      setStatus('已清除浏览器保存的密钥。', 'ok');
      say('已清除密钥。');
    }
  };

  $('api-oauth').onclick = async () => {
    try {
      setStatus('正在跳转到 OpenRouter 授权页…');
      await B.startOpenRouterOAuth();
    } catch (e) {
      setStatus(e.detail || e.message, 'err');
    }
  };

  $('api-sync-models').onclick = async () => {
    const syncBtn = $('api-sync-models');
    syncBtn.disabled = true;
    setStatus('正在从 OpenRouter 拉取最新模型目录…');
    try {
      const all = await B.fetchOpenRouterModels();
      const merged = [...new Set([...B.presetOf('openrouter').models, ...all])];
      $('api-model-list').replaceChildren(...merged.map(m => { const o = document.createElement('option'); o.value = m; return o; }));
      setStatus(`已同步 OpenRouter 最新 ${all.length} 个模型，可在输入框直接搜索选择。`, 'ok');
    } catch (e) {
      setStatus(e.detail || e.message || '同步模型列表失败。', 'err');
    } finally {
      syncBtn.disabled = false;
    }
  };

  B.onChange(() => { updateBadge(); refreshSample(); });
  updateBadge();
  B.finishOpenRouterOAuth().then(async key => {
    if (key) {
      curPid = 'openrouter';
      await refreshSample();
      updateBadge();
      say('已完成 OpenRouter 一键授权，可以直接输入一句话生成动画。');
    }
  }).catch(e => {
    sayKeyPrompt((e.detail || e.message || 'OpenRouter 授权失败，请重试或手动粘贴密钥。') + ' ', '打开设置');
  });
}
}
