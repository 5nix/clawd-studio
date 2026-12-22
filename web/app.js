{
const $ = id => document.getElementById(id), C = Clawd, PRE = CLAWD_PRESETS;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let sample = null, downloads = null, db = null, uid = null;
let hist = [], at = -1, R = null, t = 0, playing = !still, bg = 'auto', busy = null, mine = [], tab = 'ex';
const buf = Object.assign(document.createElement('canvas'), { width: C.W, height: C.H }), bx = buf.getContext('2d');
const rgb = {};
const hex = h => rgb[h] || (rgb[h] = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)));

function paint(cv, r, i, back) { // 把第 i 帧画到任意画布
  const im = bx.createImageData(C.W, C.H), g = r.frames[i];
  g.forEach((k, n) => { if (k) { const c = hex(r.pal[k]); im.data.set([c[0], c[1], c[2], 255], n * 4); } });
  bx.putImageData(im, 0, 0);
  const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, cv.width, cv.height);
  if (back) { x.fillStyle = back; x.fillRect(0, 0, cv.width, cv.height); }
  x.drawImage(buf, 0, 0, cv.width, cv.height);
}
const back = () => bg === 'auto' ? R.bg : bg;
const say = m => { $('msg').textContent = m || ''; };

// —— 舞台 ——
let groups = [];
function show() {
  const cur = hist[at]; R = C.render(cur.script); t = 0; outro = null;
  $('name').textContent = R.title; $('json').value = JSON.stringify(cur.script, null, 1);
  groups = []; let n = 0; C.merge(R.frames).forEach(m => { groups.push({ i: n, n: m.n }); n += m.n; });
  $('strip').replaceChildren(...groups.slice(0, 120).map((g, k) => {
    const b = document.createElement('button'), c = Object.assign(document.createElement('canvas'), { width: 96, height: 96 }), s = document.createElement('span');
    s.textContent = Math.round(g.n * 1000 / Clawd.FPS) + ' ms'; b.append(c, s); b.setAttribute('aria-label', `第 ${k + 1} 帧`);
    b.onclick = () => { setPlay(false); t = g.i; draw(); }; paint(c, R, g.i, back()); return b;
  }));
  $('strip').scrollLeft = 0; $('undo').disabled = at <= 0; $('redo').disabled = at >= hist.length - 1; draw();
}
let onEl = null;
function draw() {
  if (busy || outro) return;
  paint($('view'), R, Math.floor(t) % R.frames.length, back()); $('view').classList.toggle('solid', !!back());
  const f = Math.floor(t) % R.frames.length, k = groups.findIndex(g => f >= g.i && f < g.i + g.n), el = $('strip').children[k];
  if (el !== onEl) { onEl && onEl.classList.remove('on'); el && el.classList.add('on'); onEl = el; }
}
function setPlay(v) { outro = null; playing = v; $('play').textContent = v ? '暂停' : '播放'; }
function push(script, prompt, keep) { hist = hist.slice(0, at + 1); hist.push({ script, prompt }); if (hist.length > 40) hist.shift(); at = hist.length - 1; if (!keep) setPlay(!still); show(); }

const TH = ClawdTheater.Theater(C); let outro = null; // 生成时的小剧场；outro 是收尾的一小段
const finale = k => { if (!still) outro = { r: TH.clip(k), f: 0 }; };
function skit() { // 演一格；减少动态效果时每个状态只放一张定格
  if (still) { if (busy.k !== busy.shown) { busy.shown = busy.k; const r = TH.clip(busy.k); paint($('view'), r, Math.floor(r.frames.length * .6), null); } return; }
  const { r, i } = TH.tick(); paint($('view'), r, i, null);
}
let cards = [], last = 0, clock = 0;
const seen = new IntersectionObserver(es => es.forEach(e => { const c = cards.find(c => c.cv === e.target); if (c) c.on = e.isIntersecting; }), { rootMargin: '80px' });
function loop(now) {
  const dt = Math.min(200, now - last); last = now; const c0 = Math.floor(clock * Clawd.FPS); clock += dt / 1000; const tick = Math.floor(clock * Clawd.FPS);
  if (busy) { $('view').classList.remove('solid'); for (let n = c0; n < tick; n++) skit(); }
  else if (outro) { if (tick !== c0) { $('view').classList.remove('solid'); paint($('view'), outro.r, outro.f, null); outro.f += tick - c0; if (outro.f >= outro.r.frames.length) { outro = null; t = 0; draw(); } } }
  else if (playing && R) { const a = Math.floor(t); t = (t + dt * C.FPS / 1000 * +$('speed').value) % R.frames.length; if (Math.floor(t) !== a) draw(); }
  if (tick !== c0 && !still) for (const c of cards) if (c.on) paint(c.cv, c.r || (c.r = C.render(c.script)), tick % c.r.frames.length, c.r.bg);
  requestAnimationFrame(loop);
}

// —— 作品架 ——
function shelf() {
  seen.disconnect(); cards = [];
  const items = tab === 'ex' ? PRE.map(p => ({ prompt: p.prompt, script: p.script })) : mine;
  $('empty').hidden = tab === 'ex' || items.length > 0;
  $('list').replaceChildren(...items.map(it => {
    const d = document.createElement('div'), b = document.createElement('button'), cv = Object.assign(document.createElement('canvas'), { width: 288, height: 288 }), h = document.createElement('b'), s = document.createElement('small');
    d.className = 'card'; h.textContent = it.script.title || '未命名'; s.textContent = it.prompt; b.append(cv, h, s);
    b.onclick = () => { if (busy) return; $('ask').value = it.prompt; push(it.script, it.prompt); scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); };
    d.append(b);
    if (it.id) { const x = document.createElement('button'); x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', '删除 ' + h.textContent);
      x.onclick = () => { if (x.dataset.sure) return drop(it.id); x.dataset.sure = 1; x.textContent = '删除？'; x.style.width = 'auto'; setTimeout(() => { delete x.dataset.sure; x.textContent = '×'; x.style.width = ''; }, 3000); }; d.append(x); }
    const c = { cv, script: it.script }; c.r = C.render(it.script); paint(cv, c.r, Math.floor(c.r.frames.length / 2), c.r.bg); cards.push(c); seen.observe(cv); return d;
  }));
}
const KEY = 'clawd-works';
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
  try { if (db && uid) await db.doc('data/users/' + uid + '/' + id).delete(); else localStorage.setItem(KEY, JSON.stringify(mine)); }
  catch (e) { mine = old; shelf(); say('删除失败，请再试一次。'); }
}

// —— 生成 ——
const ERR = { not_granted: '没有获得使用 Claude 的许可，这次用关键词拼了一版。重新打开页面可以再次允许。', rate_limited: '请求太频繁或用量到上限了，请稍后再试。', session_expired: '登录过期了，请重新登录 Claude。', refused: 'Claude 不方便画这个，换个说法试试。', invalid_json: '这次的剧本没写完整，请再点一次。', empty_completion: '这次没有生成内容，请换个说法再试。', images_unavailable: '这里不能发送图片，看图精修用不了。' };
async function sheetBlob() {
  const pick = groups.length <= 16 ? groups : Array.from({ length: 16 }, (_, i) => groups[Math.floor(i * groups.length / 16)]);
  const S = 288, cv = Object.assign(document.createElement('canvas'), { width: S * 4, height: S * Math.ceil(pick.length / 4) }), x = cv.getContext('2d'), one = Object.assign(document.createElement('canvas'), { width: S, height: S });
  pick.forEach((g, i) => { paint(one, R, g.i, R.bg || '#bcd1ca'); x.drawImage(one, i % 4 * S, Math.floor(i / 4) * S); x.strokeStyle = '#fff'; x.strokeRect(i % 4 * S, Math.floor(i / 4) * S, S, S); });
  return new Promise(r => cv.toBlob(r, 'image/png'));
}
function lock(v) { busy = v ? {} : null; for (const i of ['make', 'edit', 'look', 'undo', 'redo', 'apply']) $(i).disabled = v; $('stop').hidden = !v; if (!v) { $('undo').disabled = at <= 0; $('redo').disabled = at >= hist.length - 1; } }
let ctl = null;
async function run(mode) {
  if (busy) return;
  const req = $('ask').value.trim(), cur = hist[at];
  if (!req && mode !== 'look') { say('先写一句话，告诉 Clawd 要演什么。'); $('ask').focus(); return; }
  const offline = () => { const s = Brain.local(req), k = s.known; delete s.known; push(s, req); save(req, s); return k; };
  if (!sample) {
    if (mode !== 'new') { say((window.clawdHint || '修改需要 Claude，当前页面连不上它。') + '可以直接改下面的剧本。'); return; }
    const why = window.clawdHint || '当前页面连不上 Claude。'; say(why + (offline() ? '先用关键词拼了一版。' : '也没认出关键词，先让 Clawd 站着等你。')); return;
  }
  const goal = mode === 'look' ? cur.prompt : req, name = mode === 'edit' ? cur.prompt + '；' + req : goal;
  const imgs = mode === 'look' ? [await sheetBlob()] : null;
  lock(true); TH.reset(busy.k = mode === 'look' ? 'watch' : 'think'); const scene = (k, n) => { if (busy) busy.k = k; TH.to(k, n); }; ctl = new AbortController(); const t0 = Date.now(); let phase = mode === 'look' ? 'Clawd 正在看回放' : 'Clawd 正在构思';
  const timer = setInterval(() => say(`${phase}… ${Math.round((Date.now() - t0) / 1000)} 秒`), 500);
  try {
    const opt = { modelTier: $('deep').checked ? 'complex' : 'default', cache: false, signal: ctl.signal, onText: ({ text }) => { const n = (text.match(/"ms"|"do"/g) || []).length; if (/"beats"/.test(text)) { phase = `正在排第 ${n} 拍`; scene('beats', n); } else if (/"sprites"/.test(text)) { phase = '正在画道具'; scene('draw'); } else if (/"acting"/.test(text)) { phase = '正在设计表演'; scene('act'); } } };
    if (imgs) opt.images = imgs;
    let s = await sample.json(Brain.buildPrompt(goal, mode === 'new' ? null : cur.script, mode === 'look', mode === 'look' ? Life.check(C, cur.script).en : null), opt);
    if (Array.isArray(s)) s = s[0];
    if (!s || !Array.isArray(s.beats) || !s.beats.length) throw { code: 'invalid_json' };
    C.render(s); // 先试渲染，出错不影响当前作品
    let life = Life.check(C, s);
    if (mode === 'new' && $('deep').checked && life.en.length) { // 精细模式：体检不过关就让它再演一遍
      phase = `第一版${life.zh[0]}，正在重排`; scene('redo');
      try { let s2 = await sample.json(Brain.buildPrompt(goal, s, true, life.en, true), { ...opt, onText: undefined }); if (Array.isArray(s2)) s2 = s2[0]; if (s2 && Array.isArray(s2.beats) && s2.beats.length) { C.render(s2); const l2 = Life.check(C, s2); if (l2.en.length <= life.en.length) { s = s2; life = l2; } } }
      catch (e) { if (e && e.code === 'cancelled') throw e; } // 第二遍失败就用第一版
    }
    lock(false); push(s, name); finale('done'); save(name, s); say(mode === 'look' ? '精修好了。不喜欢可以点“上一版”。' : life.zh.length > 1 ? `做好了。体检发现：${life.zh.slice(0, 2).join('、')}。可以点“让 Claude 看图精修”。` : '做好了。想调整就再写一句，点“在这个基础上改”。');
  } catch (e) {
    lock(false); const code = e && e.code;
    if (code === 'cancelled') { say('已停止。'); finale('cut'); }
    else { if (code === 'not_granted' && mode === 'new') offline(); say((e && e.detail) || ERR[code] || '这次没成功，请再试一次。'); finale(code === 'rate_limited' ? 'tired' : 'oops'); }
    draw();
  } finally { clearInterval(timer); }
}
$('make').onclick = () => run('new'); $('edit').onclick = () => run('edit'); $('look').onclick = () => run('look'); $('stop').onclick = () => ctl && ctl.abort();
$('ask').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); run('new'); } };

// —— 控制 ——
$('play').onclick = $('view').onclick = () => setPlay(!playing);
const step = d => { setPlay(false); const f = Math.floor(t) % R.frames.length, k = groups.findIndex(g => f >= g.i && f < g.i + g.n), g = groups[(k + d + groups.length) % groups.length]; t = g.i; draw(); if (onEl) $('strip').scrollLeft = onEl.offsetLeft - $('strip').offsetLeft - 120; };
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
$('undo').onclick = () => { at--; show(); }; $('redo').onclick = () => { at++; show(); };
$('apply').onclick = () => { try { const s = JSON.parse($('json').value); C.render(s); push(s, hist[at].prompt); save(hist[at].prompt, s); say('已应用手改的剧本。'); } catch (e) { say('剧本不是有效的 JSON，请检查括号和逗号。'); } };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('json').value); say('剧本已复制。'); } catch (e) { $('json').select(); say('请按 Ctrl+C 或 ⌘C 复制。'); } };
const SW = [['auto', '跟随剧本（默认透明）', ''], ['#faf9f5', '米白', '#faf9f5'], ['#ffffff', '白', '#fff'], ['#141413', '黑', '#141413'], ['#6a9bcc', '天蓝', '#6a9bcc'], ['#f2c977', '金黄', '#f2c977'], ['#cbcadb', '淡紫', '#cbcadb']];
$('sws').append(...SW.map(([v, n, c]) => { const b = document.createElement('button'); b.className = 'sw' + (c ? '' : ' t'); b.style.background = c; b.title = n; b.setAttribute('aria-label', '背景：' + n); b.setAttribute('aria-pressed', v === bg); b.onclick = () => { bg = v; [...$('sws').children].forEach(x => x.setAttribute('aria-pressed', x === b)); [...$('strip').children].forEach((e, i) => paint(e.firstChild, R, groups[i].i, back())); draw(); }; return b; }));
const IDEAS = ['在沙漠里挖出一瓶可乐，打开喷了一脸', '变成忍者，扔出三枚飞镖', '被一只猫追着跑', '修好 bug 后从电脑里放出烟花', '坐过山车，吓得捂住眼睛'];
$('chips').append(...IDEAS.map(q => { const b = document.createElement('button'); b.textContent = q; b.onclick = () => { $('ask').value = q; $('ask').focus(); }; return b; }));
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
const frame = () => Math.floor(t) % R.frames.length;
$('gif').onclick = () => { say('正在打包 GIF…'); setTimeout(() => give(fn('gif'), new Blob([C.gif(R, +$('size').value, back())], { type: 'image/gif' })), 30); };
$('svg').onclick = () => give(fn('svg'), C.svg(R, frame(), back()));
$('png').onclick = () => { const c = Object.assign(document.createElement('canvas'), { width: 960, height: 960 }); paint(c, R, frame(), back()); c.toBlob(b => give(fn('png'), b)); };
$('sheet').onclick = () => { const S = 192, n = groups.length, k = Math.min(n, 12), c = Object.assign(document.createElement('canvas'), { width: S * k, height: S * Math.ceil(n / k) }), x = c.getContext('2d'), o = Object.assign(document.createElement('canvas'), { width: S, height: S }); groups.forEach((g, i) => { paint(o, R, g.i, back()); x.drawImage(o, i % k * S, Math.floor(i / k) * S); }); c.toBlob(b => give(fn('sheet.png').replace('.sheet', '-精灵图'), b)); };

// —— 比例图 ——
{ const r = C.render({ beats: [{ ms: 80 }] }), g = r.frames[0]; let s = '<rect x="-1" y="-1" width="26" height="18" fill="#faf9f5"/>';
  for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) { const c = g[(28 + y) * 48 + 12 + x]; s += `<rect x="${x}" y="${y}" width="1" height="1" fill="${c ? r.pal[c] : 'none'}" stroke="#141413" stroke-opacity=".18" stroke-width=".05"/>`; }
  const T = (x, y, v, a) => `<text x="${x}" y="${y}" font-size="1.15" font-weight="700" text-anchor="${a || 'middle'}" fill="#141413">${v}</text>`, L = (a, b, c, d) => `<path d="M${a} ${b}L${c} ${d}" stroke="#141413" stroke-width=".14"/>`;
  s += L(4, -2, 20, -2) + L(4, -2.4, 4, -1.6) + L(20, -2.4, 20, -1.6) + T(12, -2.7, '身体 16') + L(0, 18, 24, 18) + L(0, 17.6, 0, 18.4) + L(24, 17.6, 24, 18.4) + T(12, 19.5, '含手臂 24') + L(26, 0, 26, 16) + L(25.6, 0, 26.4, 0) + L(25.6, 16, 26.4, 16) + T(26.7, 8.4, '高 16', 'start');
  $('fig').innerHTML = s; }

// —— 启动 ——
function start(d) {
  if (d && d.hist && d.hist.length) { hist = d.hist; at = Math.min(d.at | 0, hist.length - 1); $('ask').value = d.ask || ''; show(); }
  else { $('ask').value = PRE[3].prompt; push(PRE[3].script, PRE[3].prompt); }
  setPlay(playing); shelf(); requestAnimationFrame(n => { last = n; loop(n); });
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ hist: hist.slice(-8), at: Math.max(0, at - Math.max(0, hist.length - 8)), ask: $('ask').value }));
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
try { mine = JSON.parse(localStorage.getItem(KEY) || '[]').filter(m => m && m.script); } catch (e) {}
const use = n => window.claude && window.claude.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
use('sample').then(async s => { sample = s; if (s) { const l = await s.limits().catch(() => null); $('look').hidden = !(l && l.images); } });
use('downloads').then(d => { downloads = d; if (!d && window.claude) for (const i of ['gif', 'size', 'png', 'svg', 'sheet']) $(i).hidden = true; });
Promise.all([use('db'), use('user')]).then(async ([d, u]) => {
  if (!d || !u) return; const id = await u.id(); if (!id) return; db = d; uid = id;
  d.collection('data/users/' + id).onSnapshot(sn => {
    const local = mine.filter(m => !sn.docs.some(x => x.id === m.id) && sn.metadata && sn.metadata.fromCache);
    mine = [...local, ...sn.docs.map(x => { try { const v = x.data(); return { id: x.id, prompt: String(v.prompt), script: JSON.parse(v.script), at: +v.at || 0 }; } catch (e) { return null; } }).filter(Boolean)].sort((a, b) => b.at - a.at);
    if (tab === 'me') shelf();
  }, () => {});
}).catch(() => {});
}
