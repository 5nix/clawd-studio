/* 灵动度体检：只看渲染结果，量官方动画和我们的差距。官方数值来自逐帧数据。 */
(function (root) {
// frames: [{rows:[string]...}]，# 亮橙 % 阴影 @ 眼睛，其他是道具；ms 为时长
function measure(fr) {
  const inf = fr.map(f => {
    const R = f.rows, H = R.length, w = Math.max(...R.map(r => r.length)); let top = H, bot = 0, x0 = w, x1 = 0; const prop = [], eye = [];
    let bx0 = w, bx1 = 0; const full = [];
    R.forEach((r, y) => { let run = 0, best = 0, bs = 0, s = 0; for (let x = 0; x < w; x++) { const c = r[x] || '.'; if (c === '#' || c === '%' || c === '@' && run) { if (!run) s = x; if (++run > best) { best = run; bs = s; } } else run = 0;
      if (c === '#' || c === '%') { top = Math.min(top, y); bot = Math.max(bot, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); } else if (c !== '.') (c === '@' && r[x - 1] && r[x + 1] && /[#%@]/.test(r[x - 1]) ? eye : prop).push([x, y, c]); } if (best >= 14) full.push([best, bs]); });
    const b = full.length ? full.reduce((a, q) => q[0] < a[0] ? q : a) : [16, x0]; bx0 = b[1]; bx1 = bx0 + 15;
    const side = (f2) => { const s = []; for (let y = Math.max(0, bot - 24); y <= bot; y++) for (let k = 1; k < 9; k++) if (/[#%]/.test((R[y] || '')[f2(k)] || '')) s.push((bot - y) * 10 + k); return s.join(); };
    const px = prop.length ? Math.min(...prop.map(p => p[0])) : 0, py = prop.length ? Math.min(...prop.map(p => p[1])) : 0;
    const legs = R.slice(Math.max(0, bot - 2), bot + 1).map(r => r.slice(Math.max(0, bx0 - 2), bx1 + 3)).join('|');
    return { h: H - top, L: side(k => bx0 - k), Rr: side(k => bx1 + k), eye: eye.map(e => [e[0] - bx0, e[1] - top]).join(';'), legs, prop: prop.map(p => [p[0] - px, p[1] - py, p[2]]).join(';'), has: prop.length, at: px + ',' + (H - py), x: bx0 };
  });
  const n = inf.length; let moves = 0, parts = 0, solo = 0, asym = 0;
  for (let i = 0; i < n; i++) { const a = inf[(i + n - 1) % n], b = inf[i]; if (b.L !== b.Rr) asym++;
    const c = ['L', 'Rr', 'eye', 'legs', 'h', 'prop'].filter(k => a[k] !== b[k]); if (c.length || a.at !== b.at) { moves++; parts += c.length; } if ((a.L !== b.L) !== (a.Rr !== b.Rr)) solo++; }
  const sec = fr.reduce((s, f) => s + f.ms, 0) / 1000, uq = k => new Set(inf.map(x => x[k])).size, held = Math.max(...fr.map(f => f.ms));
  return { sec: +sec.toFixed(1), drawings: new Set(fr.map(f => f.rows.join('\n'))).size, asym: Math.round(asym / n * 100), solo: Math.round(solo / Math.max(1, moves) * 100), heights: uq('h'), arms: new Set(inf.map(x => x.L + '/' + x.Rr)).size, eyes: uq('eye'), legs: uq('legs'), propShapes: new Set(inf.filter(x => x.has).map(x => x.prop)).size, hasProp: inf.some(x => x.has), held };
}
// 从渲染结果给出要改的地方；英文给 Claude，中文给人看
function check(C, script) {
  const script0 = script || {}; script = C.expand(script).script; const s = JSON.parse(JSON.stringify(script)); delete s.bg; delete s.ground; delete s.rim; s.fx = [];
  const R = C.render(s), W = R.W, m = measure(C.merge(R.frames).map(f => ({ ms: f.n * 1000 / C.FPS, rows: Array.from({ length: R.H }, (_, y) => Array.from({ length: W }, (_, x) => f.g[y * W + x] || '.').join('')) })));
  const en = [], zh = [], add = (e, z) => { en.push(e); zh.push(z); }, still = m.sec < 1.2, short = m.sec < 2.4 || !(s.props || []).length && (s.beats || []).length <= 4; // 挥手这类单个动作不苛求
  if (still) add(`the whole loop is only ${m.sec} s; there is no room for a small act`, '太短');
  if (!short && m.legs <= 3) add(`his legs show only ${m.legs} different drawings (official films average 8): shift his weight, step, dig in with legs "dig", kick, tuck`, '腿几乎没动');
  if (!short && m.eyes <= 3) add(`his eyes show only ${m.eyes} different drawings (official 8): look at the thing first, wink, squint on effort, widen on surprise`, '眼神变化少');
  if (!short && m.heights <= 2) add(`his height hardly changes (${m.heights} levels, official 5): add a wind-up, a hop, a hunch or a slump`, '身体没有起伏');
  if (!short && m.asym < 25) add('both arms do the same thing nearly all the time: let one lead, one hold still or do another job', '两只手总是对称');
  if (!short && (s.props || []).length && m.propShapes <= 1) add('the prop is a rigid sticker, one drawing for the whole film: let it unfold, react to being touched, wobble, get used up', '道具像贴纸');
  if (m.drawings < 8 && !short) add(`only ${m.drawings} different drawings in ${m.sec} s (official films 10-30)`, '画面张数太少');
  if (R.eyesHidden > .15) add(`props cover his eyes in ${Math.round(R.eyesHidden * 100)}% of the frames: make them smaller or lower, or hold them at his side`, '道具挡住眼睛');
  const quick = script.beats ? (script.props || []).filter(p => Array.isArray(p.path) && p.path.length > 1 && p.from != null && p.to === p.from && (script.beats[p.from] || {}).ms < 200) : [];
  if (quick.length) add(`${quick.map(p => p.s).join(', ')} cross the stage in under 200 ms, nobody sees it: give the flight 250-420 ms`, '飞的东西一闪而过');
  const raw = script0.beats || [], stock = raw.filter(b => b && b.use).length;
  if (stock > 1 && stock * 2 > raw.length) add(`${stock} of ${raw.length} beats are stock clips, so it looks like any other film: write the main moment and the joke by hand and draw the key object in its states`, '大半是现成积木，主戏要自己编');
  const who = [...new Set((script.props || []).map(p => p && String(p.s)))], man = who.filter(n => /(^|_)(mom|mum|mother|dad|father|boss|owner|human|person|people|man|woman|boy|girl|kid|child|customer|guest|grandma|grandpa|police|cop|worker|teacher|student|farmer|passerby)(\d|_|[A-Z]|$)/.test(n)), pals = who.filter(n => C.SPR[n] && C.SPR[n].cast);
  if (man.length) add(`${man.join(', ')}: there are no humans in his world. Show the viewer instead (a light "beam", the mouse "cursor", him looking at us) or use one small critter`, '画面里出现了人类');
  if (pals.length > 1) add(`${pals.length} companions (${pals.join(', ')}) crowd the stage: keep one at most`, '配角太多');
  // 自己画的道具：太小、和背景糊在一起；气泡挂太久
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), bg = script.bg && (C.PAL[script.bg] || script.bg), bgc = /^#[0-9a-f]{6}$/i.test(bg || '') ? hex(bg) : null, used = new Set((script.props || []).map(p => p && p.s)), tiny = [], mud = [];
  for (const [k, v] of Object.entries(script.sprites || {})) { if (!used.has(k) || k.includes('~') || !v) continue; let f = Array.isArray(v) ? v : v.frames; if (!Array.isArray(f)) continue; if (Array.isArray(f[0])) f = f[f.length - 1]; else if (String(f[0]).includes('\n')) f = f[0].split('\n');
    const px = f.join('').split('').filter(c => c !== '.' && c !== ' '), w = Math.max(...f.map(r => String(r).length)); if (!px.length) continue; if (w < 5 && f.length < 5) tiny.push(k);
    if (bgc) { const near = px.filter(c => { const h = (script.colors || {})[c] || C.PAL[c]; return h && hex(h).reduce((s, n, i) => s + Math.abs(n - bgc[i]), 0) < 48; }).length; if (near / px.length > .8) mud.push(k); } }
  if (tiny.length) add(`your sprite ${tiny.join(', ')} is under 5 px, nobody can tell what it is: draw it 7-12 px or use a library sprite`, '自画道具太小');
  if (mud.length) add(`your sprite ${mud.join(', ')} has nearly the same colour as the background: give it a light tone or change the set`, '自画道具和背景糊在一起');
  // 场上的东西大半时间在画面外：观众看不到的配角等于没有
  const nB = (script.beats || []).length, gone = {}, seen = {}, N = C.normalize(script).script;
  for (const S of N.props) { const p = S, sp = N.sprites[p.s] || C.SPR[p.s], w = sp && Math.max(...(sp.frames || sp)[0].map(r => r.length)); if (!w || S.at !== 'world' || w > 40) continue; const a = S.from, b = Math.max(S.from, S.to);
    for (let i = a; i <= b && i < nB; i++) { const K = S.path; let x = S.dx; if (K) { let u = K[0], v = K[0]; for (let j = 0; j < K.length; j++) if (K[j][0] <= i + .5) { u = K[j]; v = K[j + 1] || K[j]; } x += u[1] + (v[1] - u[1]) * (v[0] > u[0] ? Math.min(1, Math.max(0, (i + .5 - u[0]) / (v[0] - u[0]))) : 0); }
      const vis = Math.min(24, x + w / 2) - Math.max(-24, x - w / 2), ms = +script.beats[i].ms || 330; seen[p.s] = (seen[p.s] || 0) + ms; if (vis < w * .6) gone[p.s] = (gone[p.s] || 0) + ms; } }
  const off = Object.keys(gone).filter(k => gone[k] > 1200 && gone[k] > seen[k] * .5);
  if (off.length) add(`${off.join(', ')} stands outside the picture most of the time: the stage is only 48 wide, at "world" keep dx between -17 and 17`, '东西跑到画面外了');
  let say = 0, long = 0; for (const b of script.beats || []) { if (b && b.say != null) say = b.say ? 0.001 : 0; if (say) { say += +b.ms || 500; long = Math.max(long, say); } }
  if (long > 2500) add('the speech bubble stays up too long: clear it with "say":"" on the next beat', '气泡挂太久');
  return { ...m, en, zh };
}
const api = { measure, check };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Life = api;
})(typeof self !== 'undefined' ? self : globalThis);
