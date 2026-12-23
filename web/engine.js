/* Clawd 引擎：把一份"剧本" JSON 渲染成像素帧。浏览器和 Node 通用。
   比例、颜色、节奏量自 Anthropic 官方 GIF（24×16 半格、12 fps）。
   官方动作走一拍二（12 fps），补间、惯性、拖影走 24 fps。 */
(function (root) {
const W = 48, H = 48, GROUND = 44, FPS = 24;
const TICK = 1000 / FPS;

// ---------- 调色板（字符 -> 颜色） ----------
const PAL = {
  '#': '#d97757', '%': '#bf694d', '@': '#000000',
  k: '#141413', K: '#30302e', d: '#5e5d59', g: '#9c9a92', l: '#d1cfc5', w: '#faf9f5',
  y: '#f2c977', Y: '#fbe3a6', O: '#e09a35', r: '#cf4a3c', R: '#8f3230',
  b: '#6a9bcc', B: '#3a659b', i: '#b5dcec', c: '#bcd1ca', e: '#7d9a5b', E: '#4f6b3c',
  p: '#d96f93', P: '#f3c3cf', v: '#cbcadb', V: '#8779b5', n: '#94603f', N: '#5c3a2a', t: '#d9b38a',
  u: '#7a3350', o: '#f3b98b', G: '#b9cf7a', h: '#f3e6cb', m: '#4c4d78', M: '#262846', q: '#f3a88c',
};
const PAL_DOC = '. transparent | # Clawd orange | % orange shade | @ pure black | k near-black | K charcoal | d dark grey | g grey | l light grey | w ivory white | y gold | Y pale yellow | O amber | r red | R dark red | b sky blue | B navy blue | i ice blue | c mint grey | e green | E dark green | p pink | P pale pink | v lavender | V purple | n brown | N dark brown | t tan | u plum (shadow of reds) | o peach | G light green | h warm cream | m indigo (shadow of blues) | M night indigo (screens) | q light coral (rim light only)';

// ---------- 眼睛：左眼像素（宽 w），右眼镜像 ----------
const EYES = {
  normal: [2, [[0,0],[1,0],[0,1],[1,1]]],
  tall:   [2, [[0,0],[1,0],[0,1],[1,1],[0,2],[1,2],[0,3],[1,3]]],
  big:    [3, [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]]],
  closed: [3, [[0,1],[1,1],[2,1]]],
  happy:  [4, [[1,1],[2,1],[0,2],[3,2]]],
  bliss:  [4, [[0,1],[3,1],[1,2],[2,2]]],
  sad:    [4, [[2,0],[3,0],[0,1],[1,1],[2,1]]],
  angry:  [4, [[0,0],[1,0],[1,1],[2,1],[3,1],[2,2],[3,2]]],
  squint: [3, [[0,0],[1,0],[2,1],[0,2],[1,2]]],
  x:      [3, [[0,0],[2,0],[1,1],[0,2],[2,2]]],
  half:   [3, [[0,0],[1,0],[2,0],[1,1],[2,1]]],
  dot:    [1, [[0,1]]],
  lid:    [2, [[0,1],[1,1]]],
  none:   [0, []],
};
const wink = { winkL: ['closed', 'normal'], winkR: ['normal', 'closed'] };

// ---------- 手臂：以右臂书写，body 坐标（身体宽 0..15，手臂默认第 4 行） ----------
// [矩形...], b:[x,y] 是 4×4 手块的左上角，道具握点对准手块中心
const ARMS = {
  side:  { r: [[16,4,4,4]], b: [16,4] },
  low:   { r: [[16,7,4,4]], b: [16,7] },
  down:  { r: [[16,5,2,6]], b: [15,8] },
  mid:   { r: [[14,-2,4,4],[16,2,2,1]], b: [14,-2] },
  up:    { r: [[11,-4,4,4]], b: [11,-4] },
  up2:   { r: [[10,-4,4,4]], b: [10,-4] },
  raise: { r: [[16,1,3,4],[16,-4,4,6]], b: [16,-4] },
  wave1: { r: [[12,-4,4,2],[12,-2,4,1,'%']], b: [12,-4], tilt: 1 },
  wave2: { r: [[11,-4,4,2],[11,-2,4,1,'%']], b: [11,-4], tilt: 1 },
  swing: { r: [[14,-4,4,1],[14,-3,5,1],[14,-2,3,1,'%'],[17,-2,2,1],[16,-1,1,5,'%'],[17,-1,2,1],[17,0,3,4]], b: [16,-3], tilt: 1 },
  fwd:   { r: [[16,5,3,4],[19,6,1,3,'%']], b: [16,5] },
  reach: { r: [[16,4,6,3]], b: [18,4] },
  shrug: { r: [[16,3,3,3],[18,1,3,3]], b: [18,1] },
  hip:   { r: [[16,4,4,2],[18,6,2,2],[16,8,3,2]], b: [17,6] },
  chin:  { r: [[10,6,5,3],[10,9,5,1,'%'],[9,6,1,3,'%']], b: [10,6] },
  belly: { r: [[9,7,7,3],[9,10,7,1,'%'],[8,7,1,3,'%']], b: [8,7] },
  cover: { r: [[9,1,6,4],[9,5,6,1,'%'],[8,1,1,4,'%']], b: [9,1] },
  flop:  { r: [[16,4,4,5],[16,9,3,1],[16,10,2,1]], b: [16,6] },
  mid2:  { r: [[13,-4,4,4],[16,-1,1,1]], b: [13,-4] },
  none:  { r: [], b: [16,4] },
};
const VIEWS = ['front', 'right', 'left', 'back', 'sideR', 'sideL'];
const LEGS = ['stand', 'walk1', 'walk2', 'walk3', 'walk4', 'splay', 'tuck', 'kickR', 'kickL', 'sit', 'dangle', 'none', 'dig'];
const REST = { x: 0, y: 0, view: 'front', crouch: 0, stretch: 0, bob: 0, tilt: 0, lean: 0, rot: 0,
  armL: 'side', armR: 'side', eyes: 'normal', lookX: 0, lookY: 0, legs: 'stand', hide: false };

// ---------- 画布 ----------
const LW = 112, LH = 112, LX = 48, LG = 80; // 角色图层：身体左缘列、地面行
const grid = (w, h) => { const g = new Array(w * h).fill(0); g.w = w; g.h = h; return g; };
const put = (g, x, y, c) => { if (c && c !== '.' && x >= 0 && y >= 0 && x < g.w && y < g.h) g[y * g.w + x] = c; };

/* 逐张画的姿势（照官方「掏电脑」逐帧量的）。坐标以身体左上角为原点。
   dx 身体平移, h 身高, lg 腿型, sh 侧面阴影宽, r 手臂等色块 [x,y,w,h,色], e 眼睛色块, lap 电脑像素行 */
const LAP = [[9,0],[8,1,2],[7,2,2],[6,3,2],[5,4,2],[0,5,6]].map(([x, y, w = 1]) => [x, y, w, 1, '@']);
const lapAt = (x, y) => LAP.map(b => [b[0] + x, b[1] + y, b[2], b[3], b[4]]);
const HU = { h: 11, lg: 'hunch', sh: 4, e: [[6,3,2,2],[14,3,2,2]] }, TALL = [[6,3,2,3],[14,3,2,3]];
const POUNCE = [[16,1,1,1,'%'],[16,2,1,1,'%'],[17,2,2,1],[16,3,1,2,'%'],[17,3,3,2],[16,5,2,1,'%'],[18,5,2,1],[16,6,3,1,'%'],[19,6,1,1],[16,7,4,1,'%'],[16,9,4,5]];
const KEY = [ // 敲键盘三帧循环：近手按下 / 换手 / 远手按下
  [[16,5,4,2,'%'],[16,7,3,5],[19,7,1,3,'%']],
  [[16,6,3,4],[19,7,1,3,'%'],[16,10,4,1,'%']],
  [[16,5,3,4],[16,10,4,3,'%']]];
const WIND = k => ({ h: 12, lg: 3, r: [[-4,2,4,4],[16,6 + k,3,3],[16,9 + k,2,1]], e: [[2,5,3,1],[12,4,2,2]] });
const CELS = {
  wind0: WIND(0), wind1: WIND(1),
  toss1: { h: 12, lg: 4, r: [[-4,5,4,4],[16,2,4,4],[16,6,3,1],[16,7,2,1]], e: [[2,2,2,2],[12,2,2,2]], lap: [[17,-3,2,1],[17,-2,4,1],[19,-1,5,1],[21,0,3,1],[17,1,7,1]] },
  toss2: { h: 12, lg: 4, r: [[-4,5,4,4],[16,-1,4,4]], e: [[2,2,2,2],[12,2,2,2]], lap: [[22,-7,1,5],[17,-2,6,1]] },
  toss3: { h: 12, lg: 4, r: [[-4,4,4,4],[16,5,2,1],[16,6,3,1],[16,7,2,2],[16,9,4,3]], e: [[2,3,2,2],[12,3,2,2]], lap: [[26,3,2,1],[25,4,4,1],[24,5,5,1],[24,6,4,1],[18,7,9,1],[18,8,7,1]] },
  toss4: { h: 12, lg: 4, r: [[-4,5,4,4],[16,9,4,4]], e: [[2,3,2,2],[12,3,2,2]], lap: lapAt(19,10) },
  toss5: { h: 12, lg: 4, r: [[-4,3,4,4],[16,4,4,4]], e: [[2,3,2,2],[12,3,2,2]], lap: [[28,12,2,1],[26,13,2,1],[24,14,2,1],[19,15,6,1]] },
  yay: { dx: 1, h: 13, lg: 4, sh: 2, r: [[3,-3,4,2],[2,-1,5,1],[13,-3,4,2],[13,-1,5,1],[16,0,2,3]], e: [[3,4,2,2],[13,4,2,2]], lap: lapAt(18,10) },
  pounce: { ...HU, dx: 2, lg: 'hunch4', r: POUNCE, e: TALL, lap: lapAt(17,9) },
  key0: { ...HU, r: KEY[0] }, key1: { ...HU, r: KEY[1], up: 1 }, key2: { ...HU, r: KEY[2] },
  grab0: { ...HU, dx: 2, r: KEY[2], lap: lapAt(17,8), top: [[16,13,4,1]] },
  grab1: { ...HU, dx: 2, r: KEY[0], lap: lapAt(17,8), top: [[16,10,4,4]] },
  grab2: { ...HU, dx: 1, ldx: 1, lg: 'hunch4', r: POUNCE.slice(0, -2), e: TALL, lap: lapAt(17,5), top: [[16,8,2,1],[16,9,4,2],[14,11,7,1],[15,12,6,1],[14,13,7,1]] },
  grab3: { h: 12, lg: 4, sh: 2, r: [[-2,5,5,4],[3,5,1,4,'%'],[2,4,2,1,'%'],[2,9,2,1,'%'],[16,5,2,1],[16,6,3,1],[16,7,4,1],[16,8,6,2],[16,10,1,1]], e: [[4,3,2,2],[14,3,2,2]], lap: [[18,5,2,1],[19,6,2,1],[20,7,3,1],[22,8,2,2],[17,10,7,1]] },
  back0: { ...WIND(1), e: [[2,4,2,2],[12,4,2,2]] },
  back1: { h: 12, lg: 3, r: [[-4,2,4,4],[16,7,2,4]], e: [[2,4,2,2],[12,4,2,2]] },
  back2: { h: 12, lg: 4, r: [[-4,5,4,4],[16,5,4,4]], e: [[2,2,2,2],[12,2,2,2]] },
};
[0, 1, 2].forEach(i => CELS['lapkey' + i] = { ...HU, dx: 2, r: KEY[i], lap: lapAt(17, i === 1 ? 7 : 8) }); // 官方每敲一下，电脑弹 1 格
const viewYaw = v => v === 'right' ? 1 : v === 'left' ? -1 : 0;
/* 画一只 Clawd。hook(anchors, stage) 在身体画完后被调用，可放道具并返回手要去的位置：
   { L: {x, y, rest}, R: ... }（图层坐标）。返回锚点和手臂像素（供盖在前景道具上）。 */
function drawClawd(L, p, hook) {
  if (CELS[p.cel]) return drawCel(L, p, CELS[p.cel], hook);
  const side = p.view === 'sideL' || p.view === 'sideR', isBack = p.view === 'back';
  const yaw = side || isBack ? 0 : p.yaw == null ? viewYaw(p.view) : p.yaw, q = Math.abs(yaw);
  const mir = p.view === 'sideL' || yaw < 0, turned = q >= .5, sw = Math.round(q * 3);
  const sit = p.legs === 'sit', walking = /^walk/.test(p.legs), cr = p.crouch;
  const st = Math.min(3, p.stretch); let legH = Math.max(0, Math.min(6, 4 + p.bob + Math.max(0, st - 1) - cr));
  if (sit) legH = 1; if (p.legs === 'tuck') legH = 2; if (p.legs === 'none') legH = 0;
  const bodyH = 12 + Math.min(1, st) - (cr >= 5 ? 1 : 0), b = bodyH;
  const wide = 0, top = LG - legH - bodyH;
  const eyeY = Math.min(bodyH - 3, 2 + (p.eyeLock ? 0 : cr === 2 ? 3 : cr > 2 ? 1 : 0)) + p.lookY;
  const armY = (p.ay || 0) + (cr >= 4 ? -1 : 0);
  const X = x => LX + (mir ? 15 - x : x);
  const P = (x, y, c) => put(L, X(x), top + y, c);
  const R = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(x + i, y + j, c); };
  const aL = mir ? p.armR : p.armL, aR = mir ? p.armL : p.armR; // 屏幕左右 -> 本地左右
  const AL = ARMS[aL] || ARMS.side, AR = ARMS[aR] || ARMS.side;
  let tilt = p.tilt * (mir ? -1 : 1);
  if (!tilt && AR.tilt) tilt = 1; else if (!tilt && AL.tilt) tilt = -1;
  const spr1 = left => { const v = (left === mir ? p.ayR : p.ayL) || 0; return (left ? AL : AR).b[1] < 0 ? Math.max(0, v) : v; }; // 举起的手只往下弹，不会离开身体
  const drop = A => cr >= 2 && !A.tilt && A.b[1] >= 0 ? (cr === 2 ? 2 : 1) : 0;
  // 手块位置（图层坐标，已含蹲伏等偏移）
  const blockOf = (A, left) => { let [x, y] = A.b; if (side && x >= 11) x -= 2; if (x >= 16) x += wide; const lx = left ? 12 - x : x; return [mir ? LX + 12 - lx : LX + lx, top + y + armY + drop(A) + spr1(left)]; };
  const cx = LX + 7.5, bl = blockOf(AL, true), br = blockOf(AR, false);
  const moveL = mir ? p.hr : p.hl, moveR = mir ? p.hl : p.hr; // 补间中的手块（相对身体的屏幕坐标）
  if (moveL) { bl[0] = LX + moveL[0]; bl[1] = top + moveL[1]; } if (moveR) { br[0] = LX + moveR[0]; br[1] = top + moveR[1]; }
  const hand = k => [k[0] + 1.5, k[1] + 1.5];
  const an = { head: [cx, top - 1], face: [cx + Math.round(yaw * 2), top + eyeY + 1], belly: [cx, top + 8], body: [cx, top + b - 1], feet: [cx, LG - 1],
    handL: hand(mir ? br : bl), handR: hand(mir ? bl : br), back: [X(0), top + 5], top, bodyH, mir, bl: mir ? br : bl, br: mir ? bl : br };
  const want = hook(an, 'aim') || {};
  const goL = mir ? want.R : want.L, goR = mir ? want.L : want.R;

  // 手臂：4×4 方块从肩膀扫到目标，和官方敲电脑、赛车里的伸手方式一致
  let over = [];
  const sweep = (from, to, paint) => { const n = Math.max(1, Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])); for (let i = 0; i <= n; i++) paint(Math.round(from[0] + (to[0] - from[0]) * i / n), Math.round(from[1] + (to[1] - from[1]) * i / n)); };
  const armTo = (left, tx, ty, far, prev, keep) => {
    if (!keep && !far && prev === null && ty > top + 3 && tx >= LX - 3 && tx <= LX + 15) tx = Math.max(LX - 1, Math.min(LX + 13, tx)); // 抱在身前：两手对称贴着身体
    let sx = left === mir ? LX + 13 - (side ? 2 : 0) : LX - 1 + (side ? 2 : 0); const col = !far && Math.abs(tx - sx) <= 3 && keep && Math.abs(ty - (top + 4)) > 2; if (col) sx = tx; // 竖直举、竖直垂，官方画法
    const sy = top + (col && ty < top ? 1 : 4) + armY + (cr >= 2 ? 1 : 0); // 肩膀块
    if (!keep && !far && prev === null && tx + 2 > LX && tx + 1 < LX + 15 && ty > top + 4) ty = Math.min(ty, top + b - 3);
    const dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy), M = 15; if (d > M) { tx = Math.round(sx + dx / d * M); ty = Math.round(sy + dy / d * M); }
    const c0 = far ? '%' : '#', hug = !far && tx + 2 > LX && tx + 1 < LX + 15 && ty > top + 3 && ty < top + b - 1, sy0 = hug ? Math.max(sy, ty - 1) : sy, cells = new Map(), box = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) cells.set((y + j) * LW + x + i, c); };
    sweep([sx, sy0], [tx, ty], (x, y) => box(x, y, 4, hug ? 3 : 4, c0));
    const inside = tx + 2 > LX && tx + 1 < LX + 15 && ty + 2 > top && ty < top + b; // 手在身体前面时给下缘和内缘一条阴影
    if (inside && !far) { sweep([sx, sy0], [tx, ty], (x, y) => { for (let i = 0; i < 4; i++) { const k = (y + (hug ? 3 : 4)) * LW + x + i; if (!cells.has(k)) cells.set(k, '%'); } }); const ex = sx > tx ? tx - 1 : tx + 4; for (let j = 0; j < (hug ? 3 : 4); j++) if (!cells.has((ty + j) * LW + ex)) cells.set((ty + j) * LW + ex, '%'); }
    cells.forEach((c, k) => put(L, k % LW, Math.floor(k / LW), c));
    if (keep) cells.forEach((c, k) => { const x = k % LW, y = Math.floor(k / LW); if (!far || x < LX || x > LX + 15 || y < top) over.push([x, y, c]); }); // 远侧手被身体挡住
  };
  const tgt = g => g.rest ? [Math.round(g.x - 1.5), Math.round(g.y - 3)] : [Math.round(g.x - 1.5), Math.round(g.y - 1.5)];
  const farArm = turned && goL; // 转身时远侧手从身后伸出
  if (farArm) { const [x, y] = tgt(goL); if (goL.keep) armTo(true, x, y, true, null, true); else armTo(true, x, y, true); }

  // 腿
  const dragX = (p.drag || 0) * (mir ? -1 : 1);
  const dig = p.legs === 'dig' && !side && legH > 1;
  const leg = (x, w, h, c, dy) => { for (let j = 0; j < h; j++) R(x + Math.round(dragX * (j + (dy || 0)) / Math.max(1, legH - 1)), b + (dy || 0) + j, w, 1, c); };
  if (dig) [0, 4, 10, 14].forEach((x, i) => { const c = i || !turned ? '#' : '%'; R(x, b, 2, legH - 2, c); R(x - 1, b + legH - 2, 3, 1, c); R(x - 1, b + legH - 1, 2, 1, c); });
  else if (side) { const s = { walk1: [3, 11], walk2: [5, 9], walk3: [6, 8], walk4: [4, 10] }[p.legs] || [4, 10]; if (legH) { leg(s[0], 2, legH, '%'); leg(s[1], 2, legH, '#'); } }
  else if (turned) {
    const S = { walk1: [[0,4,10,15],[1,0,1,0]], walk2: [[-1,3,11,15],[0,1,0,1]], walk3: [[-1,3,12,15],[1,0,1,0]], walk4: [[-1,4,11,14],[0,1,0,1]],
      kickR: [[1,5,9,14],[1,1,1,0]], kickL: [[-1,5,9,13],[0,1,1,1]] }[p.legs] || [[1,5,9,13],[1,1,1,1]];
    if (legH) S[0].forEach((x, i) => { leg(x, 2, Math.max(1, legH - (S[1][i] ? 0 : 1)), i ? '#' : '%'); });
    if (legH && walking) S[0].forEach(x => { if (x < 0) P(0, b, '%'); if (x > 14) P(15, b, '#'); });
  } else {
    const lift = { walk1: [1,0,1,0], walk3: [0,1,0,1], kickL: [2,0,0,0], kickR: [0,0,0,2] }[p.legs] || [0,0,0,0];
    const xs = [0, 4, 10, 14].map((x, i) => x + (i < 2 ? -1 : 1) * (wide > 1 ? wide - 1 : wide));
    const kick = legH > 1 && (p.legs === 'kickL' ? 0 : p.legs === 'kickR' ? 3 : -1);
    if (p.legs === 'splay' && legH > 1) {
      [[-1,3],[3,3],[10,3],[14,3]].forEach(([x, w]) => leg(x, w, 1, '#')); [-1, 3, 11, 15].forEach(x => leg(x, 2, legH - 2, '#', 1)); [0, 4, 10, 14].forEach(x => leg(x, 2, 1, '#', legH - 1));
    } else if (legH) xs.forEach((x, i) => { if (i === kick) { R(x, b, 2, 1, '#'); R(i ? 14 : -2, b + 1, 4, 1, '#'); R(i ? 16 : -2, b + 2, 2, Math.max(0, Math.min(1, legH - 3)), '#'); return; } leg(x, 2, Math.max(1, legH - lift[i]), '#'); if (cr >= 2 && !isBack) leg(x, 2, 1, '%'); });
  }

  // 身体
  if (side) { R(2, 0, 12, b, '#'); R(2, 0, 2, b, '%'); }
  else {
    R(-wide, 0, 16 + wide * 2, b, '#'); if (sw) R(-wide, 0, sw, b, '%');
    if (tilt) { const f = tilt > 0, T = Math.abs(tilt); R(f ? (T > 1 ? 5 : 8) : 0, -1, T > 1 ? 11 : 8, 1, '#'); if (T > 1) R(f ? 11 : 0, -2, 5, 1, '#'); if (sw && !f) R(0, -T, sw, T, '%'); }
  }
  hook(an, 'hold');

  // 静止手臂：官方像素
  const drawArm = (A, left, far) => { for (const [x, y, w, h, c] of A.r) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const ax = x + i + (x >= 16 ? wide : 0) - (side && x >= 11 ? 2 : 0); let col = c || '#'; if (far && ax >= 16) col = '%';
    P(left ? 15 - ax : ax, y + j + armY + spr1(left) + (AR.tilt && left || AL.tilt && !left ? 1 : 0) + drop(A), col); } };
  const near = n => n === 'chin' || n === 'belly' || n === 'cover';
  const one = (left) => {
    const go = left ? goL : goR, mv = left ? moveL : moveR, name = left ? aL : aR, A = left ? AL : AR, prev = left === !mir ? p.ptL : p.ptR;
    if (go) { if (left && farArm) return; const [x, y] = tgt(go); armTo(left, x, y, false, null, go.keep); return; }
    if (mv) { armTo(left, LX + mv[0], top + mv[1], left && turned, prev && [LX + prev[0], top + prev[1]]); return; }
    if (side) { if (left || !A.r.length) return; if (name === 'side' || name === 'low' || name === 'down') { R(8, 5, 4, 4, '#'); R(8, 9, 4, 1, '%'); R(7, 5, 1, 4, '%'); } else drawArm(A, false); return; }
    if (turned && name === 'side') { const y = 4 + armY + spr1(left) + (left ? tilt : -tilt) * 2 + (cr >= 2 ? 1 : 0);
      if (left) { const k = walking ? 3 : 4; R(-k, y, 3, 4, '%'); R(3 - k, y, k, 4, '#'); } else { R(16, y, 3, 4, '#'); if (walking) R(16, y, 1, 4, '%'); } return; }
    drawArm(A, left, left && turned && !near(name));
  };
  one(true); one(false);

  // 眼睛最后画，只落在橙色上：手和道具不会误盖，捂眼时除外
  if (!isBack) {
    const pair = wink[p.eyes] ? (mir ? wink[p.eyes].slice().reverse() : wink[p.eyes]) : [p.eyes, p.eyes], lk0 = p.lookX * (mir ? -1 : 1), lk = turned || side ? Math.min(0, lk0) : lk0; // 侧身时近侧眼已贴边，不再往外挤
    pair.forEach((nm, i) => {
      if (side && i === 0 || p[i === (mir ? 1 : 0) ? 'armL' : 'armR'] === 'cover' && !p.hl && !p.hr) return;
      const [w, px] = EYES[nm] || EYES.normal, sq = w <= 2 && w > 0;
      let x0 = (i === 0 ? 2 : 14 - w) + (wide > 1 ? (i ? 1 : -1) * (wide - 1) : 0); x0 += Math.round(q * (i === 0 && sq ? 3 : 2)); if (side) x0 = 13 - w;
      const y0 = eyeY - (nm === 'big' ? 1 : 0) - (!turned || Math.abs(tilt) > 1 ? (tilt > 0 && i === 1 || tilt < 0 && i === 0 ? Math.abs(tilt) : 0) : 0);
      for (const [ex, ey] of px) { const x = X(x0 + (i === 1 ? w - 1 - ex : ex) + lk), y = top + y0 + ey, c = L[y * LW + x]; if (c === '#' || c === '%') put(L, x, y, '@'); }
    });
  }
  hook(an, 'front'); an.over = over;
  return an;
}

function drawCel(L, p, c, hook) {
  const mir = p.view === 'left' || p.view === 'sideL', dx = c.dx || 0, legH = c.lg === 'hunch4' ? 4 : c.lg === 'hunch' ? 3 : c.lg, top = LG - legH - c.h, ay = p.ay || 0;
  const X = x => LX + (mir ? 15 - x - dx : x + dx), box = (x, y, w, h, k) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(L, X(x + i), top + y + j, k || '#'); };
  const mid = X(7.5), hR = [X(17.5), top + 8 + ay], hL = [X(-2), top + 6];
  const an = { head: [mid, top - 1], face: [(X(c.e[0][0]) + X(c.e[1][0] + 1)) / 2, top + c.e[0][1] + 1], belly: [mid, top + 8], body: [mid, top + c.h - 1], feet: [mid, LG - 1], handL: mir ? hR : hL, handR: mir ? hL : hR, back: [X(0), top + 5], top, bodyH: c.h, mir, over: [] };
  hook(an, 'aim');
  [0, 4, 10, 14].map(x => x + (c.ldx || 0)).forEach((x, i) => { const k = i || !c.sh ? '#' : '%'; if (typeof c.lg === 'number') box(x, c.h, 2, legH, k); else { box(x, c.h, 2, legH - 2, k); box(x - 1, c.h + legH - 2, 3, 1, k); box(x - 1, c.h + legH - 1, 2, 1, k); } }); // 弓背时脚往后撇
  box(0, 0, 16, c.h, '#'); if (c.sh) box(0, 0, c.sh, c.h, '%');
  hook(an, 'hold');
  if (c.lap && !p.noLap) c.lap.forEach(b => box(...b));
  c.r.forEach(b => box(b[0], b[1] + ay, b[2], b[3], b[4])); (c.top || []).forEach(b => box(...b));
  const nm = p.eyes && p.eyes !== 'normal' ? p.eyes : null;
  c.e.forEach((b, i) => { if (!nm) return box(...b, '@'); const [w, px] = EYES[(wink[nm] || [nm, nm])[mir ? 1 - i : i]] || EYES.normal; const x0 = b[0] + Math.round((b[2] - w) / 2) - (i && b[0] > 13 && w > 2 ? 1 : 0); px.forEach(([ex, ey]) => box(x0 + (i ? w - 1 - ex : ex), 3 + ey, 1, 1, '@')); });
  hook(an, 'front');
  return an;
}

// ---------- 官方动作：每项 [拍数, 姿势] ----------
const DO = {
  idle: () => [[5, {}], [1, { eyes: 'closed' }], [7, {}], [4, { crouch: 1 }]],
  blink: () => [[1, { eyes: 'closed' }]],
  // Clawd-Waving.gif：蹲 -> 甩手 -> 左右各一拍
  wave: (n) => { const o = [[1, { crouch: 2 }], [1, { armR: 'swing' }]]; for (let i = 0; i < 5 * n; i++) o.push([1, { armR: 'wave1' }], [1, { armR: 'wave2' }]); o.push([1, { armR: 'swing' }], [2, {}]); return o; },
  // Clawd-Jumping.gif
  jump: (n, e) => { const o = []; for (let i = 0; i < n; i++) o.push([1, { crouch: 2 }], [1, { y: 3, stretch: 2, armL: 'mid', armR: 'mid', eyes: 'tall', bob: 1 }],
    [1, { y: 9, armL: 'up', armR: 'up' }], [1, { y: 10, armL: 'up2', armR: 'up2' }], [1, { y: 10, armL: 'up', armR: 'up' }], [1, { y: 10, armL: 'up2', armR: 'up2' }],
    [2, { y: 9, armL: 'up', armR: 'up' }], [1, { y: 6, armL: 'mid2', armR: 'mid2' }], [1, { stretch: 2, armL: 'flop', armR: 'flop', eyes: 'tall', legs: 'splay', lookY: -1 }],
    [1, { crouch: 1, legs: 'splay', armL: 'low', armR: 'low', eyes: 'tall', ay: -1 }], [1, { bob: 1, armL: 'low', armR: 'low', ay: 1 }], [3, {}]);
    if (e === 'happy') o.forEach(f => { if (f[1].y) f[1].eyes = 'happy'; }); return o; },
  // Clawd-Dancing.gif：三拍一步，左右交替
  dance: (n) => { const o = []; for (let i = 0; i < n; i++) for (const v of ['right', 'left']) { const k = v === 'right' ? 1 : -1, a = k > 0 ? 'kickR' : 'kickL', b = k > 0 ? 'kickL' : 'kickR';
    o.push([1, { view: v, eyes: 'happy', stretch: 1 }], [1, { view: v, eyes: 'happy' }], [2, { view: v, eyes: 'happy', crouch: 1 }],
      [2, { view: v, eyes: 'happy', tilt: k, legs: a }], [2, { view: v, eyes: 'happy', crouch: 1 }], [2, { view: v, eyes: 'happy', tilt: -k, legs: b }],
      [2, { view: v, eyes: 'happy', crouch: 1 }], [2, { view: v, eyes: 'happy', stretch: 1 }], [2, { eyes: 'happy', crouch: 1, legs: 'splay' }]); } return o; },
  // Clawd-CrabWalking.gif：四相步，身体在 2、3 相抬高一格
  walk: (n, e, dir) => { const o = []; for (let i = 0; i < n; i++) [['walk1',0],['walk2',1],['walk3',1],['walk4',0]].forEach(([l, b]) => o.push([1, { view: dir < 0 ? 'left' : 'right', legs: l, bob: b }])); return o; },
  run: (n, e, dir) => { const o = []; for (let i = 0; i < n; i++) o.push([1, { view: dir < 0 ? 'left' : 'right', legs: 'walk2', bob: 1, lean: dir < 0 ? -2 : 2 }], [1, { view: dir < 0 ? 'left' : 'right', legs: 'walk4', y: 2, lean: dir < 0 ? -2 : 2 }]); return o; },
  hop: (n) => { const o = []; for (let i = 0; i < n; i++) o.push([1, { crouch: 2 }], [1, { y: 3, bob: 1 }], [1, { y: 4 }], [1, { y: 2 }], [1, { crouch: 1 }]); return o; },
  bounce: (n) => { const o = []; for (let i = 0; i < n; i++) o.push([2, { crouch: 0 }], [2, { crouch: 1 }]); return o; },
  nod: (n) => { const o = []; for (let i = 0; i < n; i++) o.push([2, { crouch: 1, lookY: 1 }], [2, {}]); return o; },
  shake: (n) => { const o = []; for (let i = 0; i < n; i++) o.push([1, { view: 'left' }], [1, {}], [1, { view: 'right' }], [1, {}]); return o; },
  spin: (n) => { const o = []; for (let i = 0; i < n; i++) o.push(...['front', 'right', 'sideR', 'back', 'sideL', 'left'].map(v => [1, { view: v }])); return o; },
  // 敲电脑：近臂两档交替
  type: (n) => { const o = []; for (let i = 0; i < n; i++) o.push([1, { view: 'right', cel: 'key0' }], [1, { view: 'right', cel: 'key1' }], [1, { view: 'right', cel: 'key2' }]); return o; },
  windup: (n) => { const o = []; for (let i = 0; i < n; i++) o.push([1, { cel: 'wind0' }], [1, { cel: 'wind1' }]); return o; },
  yay: (n) => { const o = []; for (let i = 0; i < n; i++) o.push([1, { cel: 'yay', noLap: 1 }], [2, { crouch: 1, armL: 'mid', armR: 'mid' }]); return o; },
  laptop: (n) => { const c = (d, cel, x) => [d, { cel, ...x }], o = [c(1, 'wind0'), c(1, 'wind1'), c(1, 'wind0'), c(2, 'wind1'), c(1, 'toss1'), c(2, 'toss2'), c(1, 'toss3'), c(1, 'toss4'), c(1, 'toss5'), c(1, 'yay'), c(1, 'pounce')];
    for (let i = 0; i < n * 3 + 1; i++) o.push(c(1, 'lapkey' + (i + 1) % 3)); o.push(c(1, 'grab0'), c(1, 'grab1'), c(1, 'grab2'), c(1, 'grab3'), c(2, 'back0'), c(1, 'back1'), c(1, 'back2')); return o; },
  shiver: (n) => { const o = []; for (let i = 0; i < n; i++) o.push([1, { x: 1 }], [1, { x: -1 }]); return o; },
  cheer: (n) => { const o = []; for (let i = 0; i < n; i++) o.push([2, { armL: 'up', armR: 'up', eyes: 'happy', bob: 1 }], [2, { armL: 'mid', armR: 'mid', eyes: 'happy', crouch: 1 }]); return o; },
  headbang: (n) => { const o = []; for (let i = 0; i < n; i++) o.push([1, { crouch: 0, tilt: 1 }], [1, { crouch: 1 }], [2, { crouch: 2, eyes: 'squint' }]); return o; },
  // Clawd-Lurking.gif：从左边探头
  peek: () => [[5, { x: -34 }], [2, { x: -24, view: 'right' }], [3, { x: -22, view: 'right' }], [6, { x: -21, view: 'right' }], [1, { x: -21, view: 'right', eyes: 'closed' }], [6, { x: -21, view: 'right' }], [1, { x: -25, view: 'right' }], [1, { x: -34 }]],
};

// ---------- 道具库 ----------
const RAW = root.CLAWD_PROPS || (typeof require === 'function' ? { ...require('./props.js'), ...require('./cast.js') } : {});
const KIT = root.ClawdKit || (typeof require === 'function' ? require('./kit.js') : null); // 表演积木，没有也能跑
const SPR = {};
for (const k in RAW) SPR[k] = { cast: RAW[k].cast, a: RAW[k].a, at: RAW[k].at, z: RAW[k].z, doc: RAW[k].doc, grip: RAW[k].grip, hands: RAW[k].hands, tap: RAW[k].tap, rest: RAW[k].rest, stiff: RAW[k].stiff, keys: RAW[k].keys, seq: RAW[k].seq, frames: RAW[k].f.map(s => typeof s === 'string' ? s.replace(/^\n|\n\s*$/g, '').split('\n') : s) };

function rotRows(rows, r) { // 顺时针 90° 步进
  for (let k = 0; k < r; k++) { const h = rows.length, w = Math.max(...rows.map(s => s.length)); const o = []; for (let x = 0; x < w; x++) { let s = ''; for (let y = h - 1; y >= 0; y--) s += rows[y][x] || '.'; o.push(s); } rows = o; }
  return rows;
}
function blit(g, rows, ox, oy, flip) {
  const w = Math.max(...rows.map(s => s.length));
  rows.forEach((s, y) => { for (let x = 0; x < s.length; x++) put(g, ox + (flip ? w - 1 - x : x), oy + y, s[x]); });
}

// ---------- 3×5 字体 ----------
const FONT = {};
'A:757:55|B:656:56|C:744:47|D:655:56|E:746:47|F:746:44|G:745:57|H:557:55|I:722:27|J:111:57|K:556:55|L:444:47|M:577:55|N:755:55|O:755:57|P:757:44|Q:755:73|R:756:55|S:747:17|T:722:22|U:555:57|V:555:52|W:557:75|X:552:55|Y:557:22|Z:712:47|0:755:57|1:262:27|2:717:47|3:717:17|4:557:11|5:747:17|6:747:57|7:711:22|8:757:57|9:757:17|!:222:02|?:712:02|.:000:02|,:000:24|-:007:00|+:027:20|/:112:44|::020:20|\':220:00|=:070:70|>:421:24|<:124:21|*:052:50|%:512:45|(:244:42|):211:12|_:000:07|#:575:75|♥:077:20|$:367:36'
  .split('|').forEach(s => { const m = s.match(/^([\s\S]):(\d{3}):(\d{2})$/); if (m) FONT[m[1]] = (m[2] + m[3]).split('').map(Number); });
function text(g, str, x, y, c) { for (const ch of String(str).toUpperCase()) { const f = FONT[ch]; if (f) f.forEach((r, j) => { for (let i = 0; i < 3; i++) if (r >> (2 - i) & 1) put(g, x + i, y + j, c); }); x += 4; } }

// ---------- 特效：相位随整段循环取整，首尾必然接得上 ----------
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const G = {
  note: ['.kk', '.k.', '.k.', 'kk.', 'kk.'], note2: ['.kkkk', '.k..k', '.k..k', 'kk.kk', 'kk.kk'],
  heart: ['p.p', 'ppp', '.p.'], heart2: ['.pp.pp.', 'pPppppp', 'ppppppp', '.ppppp.', '..ppp..', '...p...'],
  z: ['kkk', '..k', '.k.', 'kkk'], Z: ['kkkkk', '...k.', '..k..', '.k...', 'kkkkk'],
  spark: ['.y.', 'ywy', '.y.'], spark2: ['..y..', '..y..', 'yywyy', '..y..', '..y..'],
  drop: ['.b', 'bb', 'bb'], bub: ['.vv.', 'vw.v', 'v..v', '.vv.'], bub2: ['vv', 'vv'],
  bang: ['kk', 'kk', 'kk', '..', 'kk'], ask: ['kkk.', '..kk', '.kk.', '....', '.kk.'],
  coin: ['.yy.', 'yOYy', 'yOYy', '.yy.'], flake: ['.w.', 'www', '.w.'], petal: ['PP', 'pP'], leaf: ['.O', 'Oe'],
};
const COL = s => (/^[#%a-zA-Z@]$/.test(s) && (PAL[s])) ? s : null;
const tint = (rows, from, to) => to ? rows.map(r => r.split(from).join(to)) : rows;
const FX = {
  notes: { n: 3, p: 22, f: (g, x, y, q, i, c) => blit(g, tint(i % 2 ? G.note : G.note2, 'k', c || 'B'), x + [9, -13, 3][i % 3] + Math.round(Math.sin(q * 6.3 + i) * 1.5), y - 3 - Math.round(q * 14), 0) },
  hearts: { n: 3, p: 20, f: (g, x, y, q, i, c) => blit(g, tint(q > .15 && q < .8 && i % 2 === 0 ? G.heart2 : G.heart, 'p', c), x + [6, -12, -2][i % 3] + Math.round(Math.sin(q * 6.3 + i * 2)), y - 4 - Math.round(q * 14), 0) },
  sparkle: { n: 5, p: 12, f: (g, x, y, q, i, c) => { const px = x + [-16, 14, -11, 10, 0][i % 5], py = y + [2, -2, -9, -11, -14][i % 5]; if (q < .25) put(g, px, py, c || 'y'); else if (q < .5) blit(g, tint(G.spark, 'y', c), px - 1, py - 1); else if (q < .7) blit(g, tint(G.spark2, 'y', c), px - 2, py - 2); else if (q < .8) put(g, px, py, 'w'); } },
  zzz: { n: 3, p: 30, f: (g, x, y, q, i, c) => blit(g, tint(q < .45 ? G.z : G.Z, 'k', c || 'b'), x + 7 + Math.round(q * 9), y - 3 - Math.round(q * 15)) },
  sweat: { n: 2, p: 12, f: (g, x, y, q, i, c) => q < .8 && blit(g, tint(G.drop, 'b', c), x + (i % 2 ? 8 : -10) + Math.round((i % 2 ? 1 : -1) * q * 4), y - 2 + Math.round(q * q * 10)) },
  tears: { n: 4, p: 10, at: 'face', f: (g, x, y, q, i, c) => { const s = i % 2 ? 1 : -1; put(g, x + s * (5 + Math.round(q * 5)), y + 1 + Math.round(q * q * 12), c || 'b'); put(g, x + s * (5 + Math.round(q * 5)), y + 2 + Math.round(q * q * 12), c || 'b'); } },
  steam: { n: 3, p: 16, f: (g, x, y, q, i, c) => { const px = x + (i - 1) * 3 + Math.round(Math.sin(q * 6.3 + i)), py = y - 2 - Math.round(q * 8); put(g, px, py, c || 'l'); if (q < .7) put(g, px, py - 1, c || 'l'); } },
  smoke: { n: 5, p: 18, f: (g, x, y, q, i, c) => { const r = 1 + Math.round(q * 2), px = x + Math.round((hash(i) - .5) * 4 + q * (hash(i + 9) - .5) * 12), py = y - Math.round(q * 14); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.abs(a) + Math.abs(b) <= r && (q < .6 || (a + b) & 1)) put(g, px + a, py + b, c || (i % 2 ? 'g' : 'l')); } },
  confetti: { n: 26, p: 26, scr: 1, f: (g, x, y, q, i) => { const c = 'ybpre#V'[i % 7], px = Math.round(hash(i) * W + Math.sin(q * 9 + i) * 2), py = Math.round(q * (H + 6)) - 4; put(g, px, py, c); if (Math.floor(q * 14 + i) % 2) put(g, px + 1, py, c); else put(g, px, py + 1, c); } },
  splash: { n: 10, p: 7, at: 'feet', f: (g, x, y, q, i, c) => { const d = i % 2 ? 1 : -1, v = 5 + hash(i) * 6, h = 2 + hash(i + 4) * 4, px = Math.round(x + d * (8 + v * q)), py = Math.round(y - h * 4 * q * (1 - q)); put(g, px, py, c || (i % 3 ? 'b' : 'i')); if (q < .5) put(g, px, py + 1, c || 'b'); if (i < 2) for (let k = 0; k < 4; k++) put(g, Math.round(x + d * (9 + q * 6)) + k * d, y, c || 'i'); } },
  burst: { n: 18, p: 16, f: (g, x, y, q, i, c) => { const a = i / 18 * 6.283, r = 4 + 17 * Math.sqrt(q), px = Math.round(x + Math.cos(a) * r), py = Math.round(y - 2 + Math.sin(a) * r * .8 + q * q * 9); if (q < .92) { put(g, px, py, c || 'yrbpe'[i % 5]); if (q < .5) put(g, px + 1, py, c || 'yrbpe'[i % 5]); } } },
  rain: { n: 26, p: 7, scr: 1, back: 1, f: (g, x, y, q, i, c) => { const px = Math.round(hash(i) * (W + 8) - q * 4), py = Math.round(q * (GROUND + 4)) - 3; for (let k = 0; k < 3; k++) if (py + k < GROUND) put(g, px, py + k, c || 'b'); if (q > .93) { put(g, px - 1, GROUND - 1, c || 'b'); put(g, px + 2, GROUND - 1, c || 'b'); } } },
  snow: { n: 22, p: 44, scr: 1, f: (g, x, y, q, i, c) => { const px = Math.round(hash(i) * W + Math.sin(q * 6.283 + i) * 2), py = Math.round(q * (GROUND + 3)) - 3; if (i % 5 === 0) blit(g, tint(G.flake, 'w', c || 'i'), px, py); else put(g, px, py, c || (i % 2 ? 'i' : 'w')); } },
  petals: { n: 12, p: 40, scr: 1, f: (g, x, y, q, i, c) => blit(g, tint(G.petal, 'p', c), Math.round(hash(i) * (W + 12) - q * 12 + Math.sin(q * 9 + i) * 2), Math.round(q * (GROUND + 3)) - 3, i % 2) },
  leaves: { n: 9, p: 40, scr: 1, f: (g, x, y, q, i, c) => blit(g, i % 2 ? G.leaf : tint(G.leaf, 'O', 'r'), Math.round(hash(i + 3) * (W + 12) - q * 12 + Math.sin(q * 9 + i) * 3), Math.round(q * (GROUND + 3)) - 3, i % 2) },
  stars: { n: 18, p: 24, scr: 1, back: 1, f: (g, x, y, q, i, c) => { const px = Math.round(hash(i) * (W - 2)), py = Math.round(hash(i + 50) * (GROUND - 14)); if (i % 6 === 0 && q > .4 && q < .7) blit(g, tint(G.spark, 'y', c || 'Y'), px - 1, py - 1); else if (q < .85) put(g, px, py, c || (i % 3 ? 'l' : 'Y')); } },
  warp: { n: 14, p: 8, scr: 1, back: 1, f: (g, x, y, q, i, c) => { const py = Math.round(4 + hash(i) * (GROUND - 8)), L = 3 + Math.round(hash(i + 7) * 5), px = Math.round((1 - q) * (W + 12)) - 8; for (let k = 0; k < L; k++) put(g, px + k, py, c || 'l'); } },
  dust: { n: 4, p: 9, at: 'feet', f: (g, x, y, q, i, c) => { const s = i % 2 ? 1 : -1, px = x + s * (9 + Math.round(q * 6)) + (i > 1 ? s * 2 : 0), py = y - Math.round(q * (i > 1 ? 2 : 4)); if (q < .85) { put(g, px, py, c || 'g'); if (q < .5) { put(g, px + 1, py, c || 'g'); put(g, px, py - 1, c || 'l'); } } } },
  bubbles: { n: 5, p: 26, f: (g, x, y, q, i, c) => q < .9 ? blit(g, tint(i % 2 ? G.bub : G.bub2, 'v', c || 'b'), x + [6, -12, 12, -5, 1][i % 5] + Math.round(Math.sin(q * 9 + i)), y - Math.round(q * 18)) : put(g, x + [6, -12, 12, -5, 1][i % 5], y - 19, 'b') },
  exclaim: { n: 1, p: 14, f: (g, x, y, q, i, c) => blit(g, tint(G.bang, 'k', c || 'r'), x, y - 7 - (q < .15 ? 1 : 0)) },
  question: { n: 1, p: 14, f: (g, x, y, q, i, c) => blit(g, tint(G.ask, 'k', c || 'B'), x - 1, y - 7 - (q < .5 ? 1 : 0)) },
  fire: { n: 14, p: 8, at: 'feet', f: (g, x, y, q, i, c) => { const px = x - 9 + Math.round(hash(i) * 18), h = Math.round((1 - q) * 3) + 1, py = y - Math.round(q * 9); for (let k = 0; k < h; k++) put(g, px, py - k, q < .3 ? 'Y' : q < .6 ? 'y' : q < .8 ? 'O' : 'r'); } },
  coins: { n: 5, p: 18, scr: 1, f: (g, x, y, q, i, c) => blit(g, G.coin, Math.round(hash(i + 2) * (W - 4)), Math.round(q * q * (GROUND - 2)) - 4) },
  code: { n: 12, p: 26, scr: 1, back: 1, f: (g, x, y, q, i, c) => { const px = Math.floor(hash(i) * 12) * 4, py = Math.round(q * (GROUND + 8)) - 6; text(g, '01{}<>/=+*#;'[i], px, py, c || (q > .6 ? 'c' : 'e')); } },
  shock: { n: 1, p: 10, at: 'feet', f: (g, x, y, q, i, c) => { const r = 9 + Math.round(q * 11); if (q < .8) for (const s of [-1, 1]) { put(g, x + s * r, y, c || 'd'); put(g, x + s * (r + 1), y - 1, c || 'g'); put(g, x + s * (r - 2), y, c || 'g'); } } },
  dizzy: { n: 3, p: 14, f: (g, x, y, q, i, c) => { const a = (q) * 6.283, px = Math.round(x + Math.cos(a) * 9), py = Math.round(y - 4 + Math.sin(a) * 2); blit(g, tint(G.spark, 'y', c), px - 1, py - 1); } },
};

// ---------- 规范化：Claude 写错也不会崩 ----------
const num = (v, d, lo, hi) => { v = Number(v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
const int = (v, d, lo, hi) => Math.round(num(v, d, lo, hi));
function normPose(b) {
  const p = {};
  const I = { x: [-60, 60], y: [0, 48], crouch: [0, 5], stretch: [0, 3], bob: [0, 2], tilt: [-1, 1], lean: [-2, 2], lookX: [-2, 2], lookY: [-1, 3] };
  for (const k in I) if (b[k] != null) p[k] = int(b[k], REST[k], ...I[k]);
  if (b.rot != null) p.rot = ((Math.round(num(b.rot, 0, -720, 720) / 90) % 4) + 4) % 4 * 90;
  if (b.view != null) p.view = VIEWS.includes(b.view) ? b.view : 'front';
  if (b.arms != null && ARMS[b.arms]) p.armL = p.armR = b.arms;
  if (b.armL != null && ARMS[b.armL]) p.armL = b.armL;
  if (b.armR != null && ARMS[b.armR]) p.armR = b.armR;
  if (b.eyes != null) p.eyes = EYES[b.eyes] || wink[b.eyes] ? b.eyes : 'normal';
  if (b.legs != null) p.legs = LEGS.includes(b.legs) ? b.legs : 'stand';
  if (b.hide != null) p.hide = !!b.hide;
  return p;
}
const ENTER = ['toss', 'pop', 'drop', 'cut'];
const expand = s => { const w = []; return { script: KIT && s && typeof s === 'object' ? KIT.expand(s, SPR, w) : s || {}, warn: w }; };
function normalize(raw) {
  const { script: s, warn } = expand(raw);
  const out = { title: String(s.title || '未命名').slice(0, 40), bg: null, colors: {}, sprites: {}, beats: [], props: [], fx: [] };
  if (s.bg) { const v = String(s.bg); if (/^#[0-9a-f]{6}$/i.test(v)) out.bg = v; else if (PAL[v]) out.bg = PAL[v]; }
  if (s.rim && typeof s.rim === 'object' || /^[LRT]$/.test(s.rim)) { const m = typeof s.rim === 'string' ? { side: s.rim } : s.rim; if (/^[LRT]$/.test(m.side)) out.rim = { side: m.side, color: COL(m.color) || 'q' }; }
  if (s.ground && (PAL[s.ground] || /^#[0-9a-f]{6}$/i.test(s.ground))) out.ground = PAL[s.ground] || s.ground;
  for (const k in s.colors || {}) if (/^[0-9]$/.test(k) && /^#[0-9a-f]{6}$/i.test(s.colors[k])) out.colors[k] = s.colors[k];
  for (const k in s.sprites || {}) {
    let f = s.sprites[k]; f = Array.isArray(f) ? f : f && f.frames;
    if (typeof f === 'string') f = [f];
    if (!Array.isArray(f) || !f.length) { warn.push('空道具 ' + k); continue; }
    if (typeof f[0] === 'string' && !f[0].includes('\n')) f = [f];
    const fr = f.slice(0, 12).map(r => (typeof r === 'string' ? r.split('\n') : Array.isArray(r) ? r : []).slice(0, 48).map(x => String(x).replace(/ /g, '.').slice(0, 64))).filter(r => r.length);
    for (const r of fr) for (let y = 0; y < r.length; y++) r[y] = [...r[y]].map(c => c === '.' || PAL[c] || out.colors[c] ? c : '.').join('');
    if (fr.length) { const gp = s.sprites[k].grip; out.sprites[k] = { frames: fr, grip: Array.isArray(gp) ? (Array.isArray(gp[0]) ? gp : [gp]).filter(v => Array.isArray(v) && v.length > 1).slice(0, 2).map(v => [num(v[0], 0, 0, 63), num(v[1], 0, 0, 47)]) : null }; }
  }
  const beats = Array.isArray(s.beats) ? s.beats.slice(0, 120) : [];
  for (const b of beats) {
    if (!b || typeof b !== 'object') continue;
    const o = { pose: normPose(b), raw: b, ms: num(b.ms, b.do ? 0 : 160, 0, 6000), tween: !!b.tween };
    if (b.do != null) { if (DO[b.do]) o.do = b.do; else warn.push('未知动作 ' + b.do); }
    o.times = int(b.times, 1, 1, 12);
    if (b.reset) o.reset = true;
    if (b.say != null) o.say = String(b.say).slice(0, 10);
    out.beats.push(o);
  }
  if (!out.beats.length) out.beats.push({ pose: {}, ms: 0, do: 'idle', times: 1 });
  const nB = out.beats.length;
  const ATS = ['head', 'face', 'belly', 'body', 'feet', 'handL', 'handR', 'back', 'world'];
  for (const p of (Array.isArray(s.props) ? s.props.slice(0, 80) : [])) {
    if (!p || !(out.sprites[p.s] || SPR[p.s])) { warn.push('未知道具 ' + (p && p.s)); continue; }
    const lib = out.sprites[p.s] ? {} : SPR[p.s];
    out.props.push({ s: p.s, at: ATS.includes(p.at) ? p.at : lib.at || 'world', dx: num(p.dx, 0, -96, 96), dy: num(p.dy, 0, -96, 96),
      z: ['front', 'hold', 'back'].includes(p.z) ? p.z : lib.z || 'front', from: int(p.from, 0, 0, nB - 1), to: int(p.to, nB - 1, 0, nB - 1),
      flip: !!p.flip, rot: (Math.round(num(p.rot, 0, -720, 720) / 90) % 4 + 4) % 4, every: int(p.every, 2, 1, 48),
      seq: Array.isArray(p.seq) && p.seq.length ? p.seq.map(v => int(v, 0, 0, 11)) : lib.seq || null, arc: num(p.arc, 0, -40, 40),
      hands: ['L', 'R', 'both'].includes(p.hands) ? p.hands : p.hands === false || p.hands === 'none' ? null : lib.hands || null, tap: int(p.tap, lib.tap || 0, 0, 12), rest: p.rest == null ? !!lib.rest : !!p.rest,
      stiff: p.stiff == null ? !!lib.stiff : !!p.stiff, enter: ENTER.includes(p.enter) ? p.enter : null, exit: ENTER.includes(p.exit) ? p.exit : null,
      path: Array.isArray(p.path) ? p.path.filter(k => Array.isArray(k) && k.length >= 3).map(k => [num(k[0], 0, 0, nB), num(k[1], 0, -96, 96), num(k[2], 0, -96, 96)]).sort((a, b) => a[0] - b[0]) : null });
    { const o = out.props[out.props.length - 1], k = o.path && o.path[0]; // 位置在 dx/dy 和 path 里各写了一遍：只算一次，不然会被推出画面
      if (k) { if (Math.abs(o.dx) > 2 && Math.abs(k[1] - o.dx) <= 2) o.dx = 0; if (Math.abs(o.dy) > 2 && Math.abs(k[2] - o.dy) <= 2) o.dy = 0; } }
  }
  for (const f of (Array.isArray(s.fx) ? s.fx.slice(0, 30) : [])) {
    const t = typeof f === 'string' ? { t: f } : f || {};
    if (!FX[t.t]) { warn.push('未知特效 ' + t.t); continue; }
    out.fx.push({ t: t.t, at: ATS.includes(t.at) ? t.at : FX[t.t].at || 'head', dx: num(t.dx, 0, -48, 48), dy: num(t.dy, 0, -48, 48), from: int(t.from, 0, 0, nB - 1), to: int(t.to, nB - 1, 0, nB - 1), color: COL(t.color) });
  }
  return { script: out, warn };
}

// ---------- 展开时间线：节拍 -> 24 fps 姿势，自动补间、过冲、惯性和小动作 ----------
const ticks = ms => 2 * Math.max(1, Math.round(ms / TICK / 2)); // 全部一拍二 = 12 fps
const EXACT = ['wave', 'jump', 'dance', 'walk', 'run', 'spin', 'shiver', 'peek', 'type', 'laptop', 'windup', 'yay']; // 逐格动作，不插补间
const NUMS = ['x', 'y', 'lean', 'crouch', 'stretch', 'bob', 'lookX', 'lookY'];
const inOut = q => q < .5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q);
// 手块相对身体的屏幕坐标（正面基准），补间用
const blk = (n, left) => { const A = ARMS[n]; if (!A || n === 'none') return null; return [left ? 12 - A.b[0] : A.b[0], A.b[1]]; };
function tweenPose(a, b, q) { // q 可略大于 1（过冲）
  const p = { ...b }, e = Math.min(1, q);
  for (const k of NUMS) p[k] = Math.round(a[k] + (b[k] - a[k]) * (k === 'crouch' || k === 'stretch' ? q : e));
  p.crouch = Math.max(0, p.crouch); p.stretch = Math.max(0, p.stretch); p.bob = Math.max(0, p.bob);
  const ya = viewYaw(a.view), yb = viewYaw(b.view), flat = v => v === 'front' || v === 'left' || v === 'right';
  if (a.view !== b.view && flat(a.view) && flat(b.view)) { p.yaw = Math.round((ya + (yb - ya) * e) * 3) / 3; p.view = p.yaw > .4 ? 'right' : p.yaw < -.4 ? 'left' : 'front'; }
  for (const [k, h, left] of [['armL', 'hl', true], ['armR', 'hr', false]]) if (a[k] !== b[k]) { const u = blk(a[k], left), v = blk(b[k], left); if (!u || !v) continue;
    const d = Math.hypot(u[0] - v[0], u[1] - v[1]); if (d < 2) continue; const lift = d > 5 ? Math.sin(Math.PI * e) * (left ? -1.6 : 1.6) : 0; // 走弧线，向外鼓
    p[h] = [Math.round(u[0] + (v[0] - u[0]) * q + lift), Math.round(u[1] + (v[1] - u[1]) * q)]; }
  const shut = n => n === 'closed' || n === 'happy' || n === 'bliss'; if (shut(a.eyes) !== shut(b.eyes) && a.eyes !== 'none' && b.eyes !== 'none' && !(wink[a.eyes] || wink[b.eyes]) && q < .75) p.eyes = 'lid';
  if (a.legs === 'stand' && b.legs === 'stand' && a.y < 1 && b.y < 1 && e < 1) { const big = k => { const u = blk(a[k], k === 'armL'), v = blk(b[k], k === 'armL'); return u && v && Math.hypot(u[0] - v[0], u[1] - v[1]) > 5; }; if (a.view !== b.view || big('armR')) p.legs = 'walk1'; else if (big('armL')) p.legs = 'walk3'; } // 重心转移：手一甩、身一转，脚也倒一步
  else if (e < .5) { p.legs = a.legs; p.tilt = a.tilt; p.rot = a.rot; } p.hide = b.hide;
  return p;
}
const clean = p => { const o = { ...p }; delete o.hl; delete o.hr; delete o.yaw; return o; };
function timeline(sc) {
  const build = first => {
    const T = [], starts = []; let cur = { ...REST }, say = null, prev = first;
    const add = (p, bi, exact, landing) => T.push({ p, bi, say, exact, landing });
    sc.beats.forEach((b, bi) => {
      starts.push(T.length);
      if (b.reset) cur = { ...REST, x: cur.x };
      if (b.say !== undefined) say = b.say || null;
      const to = { ...cur, ...b.pose }, from = bi === 0 && !['walk', 'run', 'hop'].includes(b.do) ? { ...cur, x: to.x, y: to.y } : cur;
      if (b.do) {
        const dir = Math.sign(to.x - from.x) || (to.view === 'left' ? -1 : 1), exact = EXACT.includes(b.do);
        const seq = []; DO[b.do](b.times, b.pose.eyes, dir).forEach(f => { for (let k = 0; k < f[0] * 2; k++) seq.push([f[1], k, f[0] * 2]); });
        const n = seq.length, len = Math.max(n, b.ms ? ticks(b.ms) : 0), loopish = !['wave', 'jump', 'peek', 'laptop'].includes(b.do); let last = prev, lastF = null, base = prev;
        for (let k = 0; k < len; k++) {
          const [f, fk, fn] = k < n ? seq[k] : loopish ? seq[k % n] : [{}, 9, 9];
          const q = (Math.floor(k / 2) * 2 + 2) / len, bx = from.x + (to.x - from.x) * Math.min(1, q), by = from.y + (to.y - from.y) * Math.min(1, q);
          let p = { ...to, ...f };
          for (const key in b.pose) if (!['x', 'y', 'crouch', 'view'].includes(key)) p[key] = b.pose[key];
          if (b.pose.view && !['spin', 'shake', 'dance'].includes(b.do)) p.view = b.pose.view;
          p.x = Math.round(bx + (f.x || 0)); p.y = Math.round(by + (f.y || 0)); p.crouch = Math.min(5, (f.crouch || 0) + to.crouch);
          if (f !== lastF) { base = last; lastF = f; }
          const m = Math.min(3, Math.floor(fn / 2)); const target = p;
          if (!exact && base && fk < m) p = tweenPose(base, p, inOut((fk + 1) / (m + 1)));
          add(p, bi, exact); last = target; prev = clean(target);
        }
      } else {
        const n = ticks(b.ms || 160);
        const hopUp = prev && !b.tween && prev.y < 2 && to.y >= 6, land = prev && prev.y >= 5 && to.y < 2 && !to.crouch && !b.tween && !to.rot;
        if (hopUp && prev.crouch < 2 && T.length) for (let k = Math.max(starts[bi - 1] || 0, T.length - 4), i = 0; k < T.length; k++, i++) if (!T[k].exact) T[k].p = { ...T[k].p, crouch: i < 2 ? 1 : 2 }; // 起跳前自动下蹲
        const far = prev ? Math.max(Math.abs(prev.x - to.x) / 2, Math.abs(prev.y - to.y) / 2, prev.armL !== to.armL || prev.armR !== to.armR ? 5 : 2) : 0;
        const k0 = !prev || prev.hide || to.hide || Math.abs(prev.rot - to.rot) % 360 ? 0 : b.tween ? n : Math.min(n >= 10 ? 4 : n >= 4 ? 2 : 0, 2 * Math.ceil(far / 3));
        for (let k = 0; k < n; k++) {
          let p = { ...to };
          if (k < k0) { const u = (Math.floor(k / 2) * 2 + 2) / (k0 + (b.tween ? 0 : 2)); const e = b.tween ? inOut(u) : 1 - (1 - u) * (1 - u);
            p = tweenPose(prev, to, e); if (!b.tween && Math.abs(prev.y - to.y) > 3) p.y = Math.round(prev.y + (to.y - prev.y) * (to.y > prev.y ? 1 - (1 - u) * (1 - u) : u * u)); }
          if (k >= k0 && k < k0 + 2 && k0 && n >= 8 && !b.tween && prev.armL !== to.armL && prev.armR !== to.armR) { const lag = tweenPose(prev, to, .72); if (to.view === 'left') p.hr = lag.hr; else p.hl = lag.hl; } // 远侧手晚到一格
          if (land && k >= k0 && k - k0 < 4) { p.crouch = 2; if (k - k0 < 2) p.legs = 'splay'; }
          // 长停顿里只眨一次眼，其余一动不动（官方如此）
          const rest = n - k0, i = k - k0;
          if (rest >= 24 && !b.tween && to.y === 0 && !to.rot && to.crouch < 3 && i > 0) {
            const eye = to.eyes === 'normal' || to.eyes === 'big', bl = Math.floor(rest * .78);
            if (eye && rest >= 26 && i >= bl && i < bl + 4) p.eyes = i === bl || i === bl + 3 ? 'lid' : 'closed';
          }
          add(p, bi, false, land && k === k0);
        }
        prev = { ...to };
      }
      cur = to;
    });
    return { T, starts, end: prev };
  };
  let o = build(null); const a = o.T[0].p, z = o.end;
  if (z && !o.T[0].exact && Math.abs(z.x - a.x) <= 10 && Math.abs(z.y - a.y) <= 14 && !z.hide) o = build(z); // 循环接缝也补间
  const { T, starts } = o;
  if (T.length > 720) T.length = 720;
  starts.push(T.length);
  // 惯性：手臂、腿、道具各有弹簧；跑两圈让首尾状态一致
  const st = { l: 0, vl: 0, r: 0, vr: 0, d: 0, vd: 0, bx: 0, vx: 0, by: 0, vy: 0 }, N = T.length;
  const topOf = p => p.y + 16 + p.stretch + p.bob - Math.min(p.crouch, 4);
  for (let pass = 0; pass < 2; pass++) for (let t = 0; t < N; t++) {
    const o = T[t], w = T[(t + N - 1) % N], p = o.p; let dx = p.x - w.p.x, dh = topOf(p) - topOf(w.p); if (Math.abs(dx) > 14 || p.hide || w.p.hide) { dx = 0; dh = 0; }
    const S = (k, v, kick, K, C) => { st[v] += -st[k] * K - st[v] * C; st[k] += st[v] + kick; };
    S('l', 'vl', dh * .75, .3, .38); S('r', 'vr', dh * .75, .22, .3); S('d', 'vd', -dx * .55, .34, .5); S('bx', 'vx', -dx * .5 - (p.lean - w.p.lean) * .6, .2, .24); S('by', 'vy', -dh * .5, .3, .34);
    const c = (v, m) => Math.max(-m, Math.min(m, Math.round(v)));
    o.bend = Math.max(-1.4, Math.min(1.4, st.bx)); o.lift = p.y > 0 || dh < 0 ? c(Math.max(0, st.by), 1) : c(Math.max(0, st.by * .7), 1);
    if (!o.exact) { p.ayL = c(st.l, 1); p.ayR = c(st.r, 1); if (p.legs === 'stand' || p.legs === 'dangle' || p.legs === 'splay') p.drag = p.y > 1 ? c(st.d, 1) : 0; }
    o.p = p; if (p.hl && w.p.hl) p.ptL = w.p.hl; if (p.hr && w.p.hr) p.ptR = w.p.hr;
    if (p.hl && !w.p.hl) p.ptL = blk(w.p.armL, true); if (p.hr && !w.p.hr) p.ptR = blk(w.p.armR, false);
  }
  for (let t = 0; t + 1 < N; t += 2) { T[t + 1].p = T[t].p; T[t + 1].bend = T[t].bend; T[t + 1].lift = T[t].lift; }
  return { T, starts };
}

function scaleRows(rows, sx, sy) { const w = Math.max(...rows.map(r => r.length)), h = rows.length, W2 = Math.max(1, Math.round(w * sx)), H2 = Math.max(1, Math.round(h * sy)); return Array.from({ length: H2 }, (_, y) => Array.from({ length: W2 }, (_, x) => rows[Math.min(h - 1, Math.floor((y + .5) / H2 * h))][Math.min(w - 1, Math.floor((x + .5) / W2 * w))] || '.').join('')); }

function render(raw) {
  const { script: sc, warn } = normalize(raw);
  const { T, starts } = timeline(sc);
  const N = T.length, frames = [], contact = []; let eyeN = 0, eyeHid = 0;
  const spr = n => sc.sprites[n] || SPR[n], nB = sc.beats.length;
  const active = (o, bi) => o.from <= o.to ? bi >= o.from && bi <= o.to : bi >= o.from || bi <= o.to;
  // 同名道具首尾相接时算同一件，不重复入场
  const joined = (o, bi) => sc.props.some(k => k !== o && k.s === o.s && active(k, (bi + nB) % nB));
  for (const o of sc.props) { o.in = o.enter || (o.from > 0 && !joined(o, o.from - 1) ? (o.path ? 'pop' : o.z === 'back' ? 'drop' : 'toss') : 'cut'); o.out = o.exit || (o.to < nB - 1 && !joined(o, o.to + 1) && !o.path ? 'pop' : 'cut'); }

  for (let t = 0; t < N; t++) {
    if (t & 1) { frames.push(frames[t - 1]); continue; }
    const { p, bi, say, bend, lift } = T[t], g = grid(W, H), beatPos = bi + (t - starts[bi]) / Math.max(1, starts[bi + 1] - starts[bi]);
    // 计算道具落点；返回 {rows,x,y,pt(像素)->坐标,draw}
    const place = (o, ax, ay, mirror, home) => {
      const S = spr(o.s), k = Math.floor(t / 2 / o.every), idx = o.seq ? o.seq[k % o.seq.length] : k % S.frames.length;
      let rows = S.frames[Math.min(idx, S.frames.length - 1)], w = Math.max(...rows.map(r => r.length)), h = rows.length;
      const held = o.at === 'handL' || o.at === 'handR', grips = S.grip || null;
      let A = held && grips ? grips[0] : S.a || [Math.floor((w - 1) / 2), held ? Math.max(0, h - 3) : h - 1]; A = [A[0], A[1]];
      const turn = v => { let q = v, H2 = h, W2 = w; for (let i = 0; i < o.rot; i++) { q = [H2 - 1 - q[1], q[0]]; [W2, H2] = [H2, W2]; } return q; };
      if (o.rot) { A = held || S.a ? turn(A) : null; rows = rotRows(rows, o.rot); w = Math.max(...rows.map(r => r.length)); h = rows.length; if (!A) A = [Math.floor((w - 1) / 2), h - 1]; }
      let dx = o.dx, dy = o.dy + (o.jog || 0), vx = 0, vy = 0;
      if (o.path && o.path.length) { const at = bp => { const K = o.path; let a = K[0], b = K[0]; for (let i = 0; i < K.length; i++) if (K[i][0] <= bp) { a = K[i]; b = K[i + 1] || K[i]; } const q = b[0] > a[0] ? Math.min(1, Math.max(0, (bp - a[0]) / (b[0] - a[0]))) : 0; return [a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q + (a !== b ? o.arc * 4 * q * (1 - q) : 0)]; };
        const c = at(beatPos), pb = at(Math.max(o.from, beatPos - 1 / Math.max(1, starts[bi + 1] - starts[bi]))); dx += c[0]; dy += c[1]; vx = c[0] - pb[0]; vy = c[1] - pb[1]; }
      // 入场 / 退场：从身后甩出，压扁、放大、过冲再落定
      const age = t - starts[o.from], left = starts[o.to + 1] - 1 - t; let sx = 1, sy = 1, ghost = 0;
      const wrap = o.from > o.to;
      if (!wrap && o.in !== 'cut' && age < 6) { const q = [.3, .3, .75, .75, 1, 1][age]; if (o.in === 'toss' || o.in === 'pop') { sx = [.35, .35, 1.2, 1.2, 1, 1][age]; sy = [1.05, 1.05, .6, .6, 1, 1][age]; } else { sy = [1, 1, .85, .85, 1, 1][age]; }
        if (o.in === 'toss' && home) { dx += (home[0] - ax) * (1 - q) * (mirror ? -1 : 1); dy += -(home[1] - ay) * (1 - q) + (o.at === 'belly' ? -2 : Math.sin(Math.PI * Math.min(1, q)) * 7);  } if (o.in === 'drop') dy += [12, 12, 0, 0, 0, 0][age]; }
      else if (!wrap && o.out !== 'cut' && left < 4) { sx = [.35, .35, 1.15, 1.15][left]; sy = [.8, .8, .65, .65][left]; }
      if (sx !== 1 || sy !== 1) { const w0 = w, h0 = h; rows = scaleRows(rows, sx, sy); w = rows[0].length; h = rows.length; A = [Math.round(A[0] * w / w0), Math.round(A[1] * h / h0)]; }
      const flip = o.flip !== mirror, axx = flip ? w - 1 - A[0] : A[0], ox = Math.round(ax - axx + (mirror ? -dx : dx)), oy = Math.round(ay - A[1] - dy);
      const soft = !o.stiff && o.at !== 'world' && o.at !== 'feet' && o.at !== 'face' && h > 3 && !(o.hands && o.at === 'belly');
      const shift = y => soft ? Math.round(bend * Math.min(1.3, Math.abs(y - A[1]) / 9)) : 0;
      return { ox, oy, pt: v => { const q = o.rot ? turn(v) : v; return [ox + (flip ? w - 1 - q[0] : q[0]) + .5 - .5, oy + q[1]]; },
        draw: tg => { const one = (X, Y, sparse) => rows.forEach((s, y) => { const sh = shift(y); for (let x = 0; x < s.length; x++) if (!sparse || (x + y) & 1) put(tg, X + (flip ? w - 1 - x : x) + sh, Y + y, s[x]); });
          const sp = Math.hypot(vx, vy); if (sp >= 9 && sp < 20 && w < 16) { if (w < 16) one(Math.round(ox - vx * 1.1), Math.round(oy + vy * 1.1), true); one(Math.round(ox - vx * .5), Math.round(oy + vy * .5), false); } if (ghost && home) one(Math.round(ox + (home[0] - ox - w / 2) * .3), Math.round(oy + (home[1] - oy - h / 2) * .3), true); one(ox, oy); } };
    };
    const act = sc.props.filter(o => active(o, bi)), world = act.filter(o => o.at === 'world'), mine = act.filter(o => o.at !== 'world');
    const kb = act.find(o => spr(o.s).keys != null); if (kb && /^key/.test(p.cel)) { p.ay = spr(kb.s).keys; } // 手的高度跟着键盘走
    const oxL = Math.round(W / 2 - 8 + p.x) - LX, oyL = GROUND - LG - p.y;
    const home = [LX + 8 + oxL, LG - 8 + oyL];
    const hit = T[t].landing || CELS[p.cel] && CELS[p.cel].up; // 落地、敲击时，旁边的小东西跟着弹 1 格
    for (const o of world) o.jog = hit && !o.path && o.z !== 'back' && Math.max(...spr(o.s).frames[0].map(q => q.length)) < 18 ? 1 : 0;
    const worldPlaced = new Map(world.map(o => [o, place(o, W / 2 - .5, GROUND - 1, false, home)]));
    const doFx = (back, anchors) => sc.fx.forEach((f, fi) => {
      const D = FX[f.t]; if (!!D.back !== back || !active(f, bi)) return;
      const cyc = Math.max(1, Math.round(N / (D.p * 2))), a = anchors(f.at);
      for (let i = 0; i < D.n; i++) { const q = ((t / N) * cyc + (D.scr ? hash(i + 20 + fi) : i / D.n)) % 1; D.f(g, Math.round(a[0] + f.dx), Math.round(a[1] - f.dy), q, i, f.color); }
    });
    doFx(true, () => [W / 2, GROUND]);
    world.forEach(o => { if (o.z === 'back') worldPlaced.get(o).draw(g); });

    let conv = () => [W / 2, GROUND - 20], an = null;
    p.eyeLock = mine.some(o => /hood|helmet|mask/.test(o.s)); // 面罩开口是固定的，蹲下时眼睛不往下掉
    if (!p.hide) {
      const L = grid(LW, LH), back = grid(LW, LH), placed = new Map(), want = {}, owners = {};
      const r4 = p.rot / 90;
      an = drawClawd(L, p, (A, step) => {
        if (step === 'aim') {
          for (const o of mine) { const m = o.at === 'handL' || (A.mir && o.at !== 'handR'), a = A[o.at], up = o.at === 'head' && !o.hands ? lift : 0; placed.set(o, place(o, a[0], a[1] - up, m, [LX + 8, LG - 8])); }
          for (const o of act) { if (!o.hands || o.from <= o.to && o.out !== 'cut' && starts[o.to + 1] - 1 - t < 4 || o.at === 'handL' || o.at === 'handR' || r4) continue;
            const S = spr(o.s), pl = placed.get(o) || worldPlaced.get(o), w = Math.max(...S.frames[0].map(r => r.length)), h = S.frames[0].length;
            const G = S.grip && S.grip.length ? S.grip : o.hands === 'both' ? [[0, Math.floor(h / 2)], [w - 1, Math.floor(h / 2)]] : [[Math.floor(w / 2), h - 1]];
            let P = G.map(v => { const c = pl.pt(v); if (placed.has(o)) return c; const yy = c[1] - oyL; return [c[0] - oxL - Math.round(p.lean * (LG - yy) / 16), yy]; }).sort((a, b) => a[0] - b[0]);
            const tp = i => o.tap && Math.floor(t / o.tap / 2 + i * .5) % 2 === (i ? 0 : 1) && hash(Math.floor(t / o.tap / 2) + i * 31) > .25 ? 2 : 0;
            const set = (k, c, i) => { if (want[k]) return; want[k] = { x: c[0], y: c[1] - tp(i), rest: o.rest, keep: !placed.has(o) && o.z !== 'back' }; owners[k] = { o, c }; };
            if (o.hands === 'both') { const turnd = p.yaw == null ? p.view !== 'front' && p.view !== 'back' : Math.abs(p.yaw) >= .5, same = P[0][0] > LX + 13 || P[P.length - 1][0] < LX + 2, sw = turnd && same; set('L', P[sw ? P.length - 1 : 0], 0); set('R', P[sw ? 0 : P.length - 1], 1); } else set(o.hands, o.hands === 'L' ? P[0] : P[P.length - 1], 0); }
          return want;
        }
        const z = step === 'hold' ? 'hold' : 'front';
        for (const o of mine) if (o.z === z) placed.get(o).draw(L);
        if (step === 'front') for (const o of mine) if (o.z === 'back') placed.get(o).draw(back);
      });
      if (sc.rim) { const d = { L: -1, R: 1, T: 0 }[sc.rim.side], u = sc.rim.side === 'T' ? -1 : 0, hit = []; for (let y = 1; y < LH; y++) for (let x = 1; x < LW - 1; x++) if (L[y * LW + x] === '#' && !L[(y + u) * LW + x + d]) hit.push(y * LW + x); hit.forEach(k => L[k] = sc.rim.color); }
      for (let i = 0; i < L.length; i++) if (!L[i] && back[i]) L[i] = back[i];
      const cx = LX + 7.5, cy = (an.top + LG - 1) / 2, half = r4 % 2 ? 8 : r4 === 2 ? (LG - an.top) / 2 : 0;
      const map = (x, y) => {
        if (r4) { const dx = x - cx, dy = y - cy; let nx, ny; if (r4 === 1) { nx = -dy; ny = dx; } else if (r4 === 2) { nx = -dx; ny = -dy; } else { nx = dy; ny = -dx; } x = Math.round(cx + nx); y = Math.round(LG - half - .5 + ny); }
        if (p.lean) x += Math.round(p.lean * (LG - y) / 16);
        return [x + oxL, y + oyL];
      };
      for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) { const c = L[y * LW + x]; if (c) { const q = map(x, y); put(g, q[0], q[1], c); } }
      conv = at => at === 'world' ? [W / 2, GROUND - 1] : map(...(an[at] || an.head).map(Math.round));
      world.forEach(o => { if (o.z !== 'back') worldPlaced.get(o).draw(g); });
      if (!mine.some(o => o.at === 'face') && p.armL !== 'cover' && p.armR !== 'cover' && p.view !== 'back' && p.eyes !== 'none') { let n = 0, k = 0, off = 0; for (let i = 0; i < L.length; i++) if (L[i] === '@' && Math.floor(i / LW) < an.top + 9) { const q = map(i % LW, Math.floor(i / LW)); if (q[0] < 0 || q[0] >= W || q[1] < 0 || q[1] >= H) { off++; continue; } n++; if (g[q[1] * W + q[0]] === '@') k++; } if (!p.hide && off <= n) { eyeN++; if (n < 2 || k < n * .6) eyeHid++; } /* 走出画面不算被挡住 */ }
      an.over.forEach(([x, y, c]) => { if (L[y * LW + x] === '@') return; const q = map(x, y); put(g, q[0], q[1], c); }); // 手压在前景道具上
      // 接触自检：手块离握点的距离
      for (const k in owners) { const { o, c } = owners[k], sx = k === 'L' ? LX : LX + 15, d = Math.hypot(c[0] - sx, c[1] - (an.top + 6)); contact.push({ t, s: o.s, k, gap: Math.max(0, Math.round(d - 20)) }); }
    } else { conv = at => at === 'world' || at === 'feet' ? [W / 2, GROUND - 1] : [W / 2, GROUND - 17]; world.forEach(o => { if (o.z !== 'back') worldPlaced.get(o).draw(g); }); }

    doFx(false, conv);
    if (say) {
      const n = [...say].length, bw = n * 4 + 5, a = conv('head');
      let bx = Math.round(a[0] + 3); if (bx + bw > W) bx = W - bw; if (bx < 0) bx = 0;
      const sinceSay = (() => { let k = 0; while (k < 4 && T[(t - k + N) % N].say === say) k++; return k; })(), grow = sinceSay < 3 && T[(t - sinceSay + N) % N].say !== say ? 3 - sinceSay : 0;
      const by = Math.max(0, a[1] - 13), y0 = grow * 2;
      for (let y = y0; y < 9; y++) for (let x = grow * 2; x < bw - grow * 2; x++) if (!((y === y0 || y === 8) && (x === grow * 2 || x === bw - 1 - grow * 2))) put(g, bx + x, by + y, 'b');
      const tx = Math.max(bx + 2, Math.min(bx + bw - 5, Math.round(a[0]) + 5)); put(g, tx, by + 9, 'b'); put(g, tx + 1, by + 9, 'b'); put(g, tx, by + 10, 'b');
      if (!grow) text(g, say, bx + 3, by + 2, 'k');
    }
    if (sc.ground) for (let x = 0; x < W; x++) for (let y = GROUND; y < H; y++) if (!g[y * W + x]) g[y * W + x] = '~';
    frames.push(g);
  }
  const far = {}; contact.forEach(c => { if (c.gap > 0) far[c.s] = Math.max(far[c.s] || 0, c.gap); });
  for (const k in far) warn.push(`${k} 离手太远，差 ${far[k]} 格`);
  const pal = { ...PAL, ...sc.colors }; if (sc.ground) pal['~'] = sc.ground;
  return { frames, pal, bg: sc.bg, title: sc.title, beatOf: T.map(o => o.bi), starts, script: sc, warn, W, H, fps: FPS, eyesHidden: eyeN ? eyeHid / eyeN : 0 };
}

// 合并相同帧，得到 [{g, n}]
function merge(frames) { const o = []; let key = null; for (const g of frames) { const k = g.join(','); if (k === key) o[o.length - 1].n++; else o.push({ g, n: 1 }); key = k; } return o; }

// ---------- GIF 编码（透明、无限循环、24 fps 按 4/4/5 厘秒分配） ----------
function gif(R, scale, bg) {
  const keys = Object.keys(R.pal), idx = {};
  const hex = h => {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(h || '').trim());
    if (!m) return [0, 0, 0];
    const s = m[1].length === 3 ? m[1].replace(/./g, c => c + c) : m[1];
    return [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16));
  };
  const bits = Math.max(2, Math.min(8, Math.ceil(Math.log2(Math.max(4, keys.length + 1))))), size = 1 << bits;
  keys.forEach((k, i) => { if (i + 1 < size) idx[k] = i + 1; });
  const out = []; const u16 = v => out.push(v & 255, v >> 8);
  out.push(...[...'GIF89a'].map(c => c.charCodeAt(0))); u16(R.W * scale); u16(R.H * scale); out.push(0x80 | 0x70 | (bits - 1), 0, 0);
  const pal = [bg ? hex(bg) : [255, 255, 255], ...keys.slice(0, size - 1).map(k => hex(R.pal[k]))]; while (pal.length < size) pal.push([0, 0, 0]);
  pal.forEach(c => out.push(...c));
  out.push(0x21, 0xff, 11, ...[...'NETSCAPE2.0'].map(c => c.charCodeAt(0)), 3, 1, 0, 0, 0);
  let t = 0;
  for (const { g, n } of merge(R.frames)) {
    const a = Math.round(t * 100 / FPS), b = Math.round((t + n) * 100 / FPS); t += n;
    out.push(0x21, 0xf9, 4, bg ? 4 : 9, 0, 0, 0, 0); out[out.length - 4] = (b - a) & 255; out[out.length - 3] = (b - a) >> 8;
    out.push(0x2c); u16(0); u16(0); u16(R.W * scale); u16(R.H * scale); out.push(0, bits);
    // LZW
    const clear = size, eoi = size + 1; let cs = bits + 1, next = eoi + 1, dict = new Map(), acc = 0, nb = 0, block = [];
    const flush = () => { if (block.length) { out.push(block.length); for (const v of block) out.push(v); block = []; } };
    const emit = c => { acc |= c << nb; nb += cs; while (nb >= 8) { block.push(acc & 255); acc >>>= 8; nb -= 8; if (block.length === 255) flush(); } };
    emit(clear); let cur = -1;
    for (let y = 0; y < R.H; y++) { const row = []; for (let x = 0; x < R.W; x++) { const v = g[y * R.W + x] ? idx[g[y * R.W + x]] || 0 : 0; for (let k = 0; k < scale; k++) row.push(v); }
      for (let k = 0; k < scale; k++) for (const v of row) {
        if (cur < 0) { cur = v; continue; }
        const key = cur * 256 + v, d = dict.get(key);
        if (d !== undefined) cur = d; else { emit(cur); if (next < 4096) { dict.set(key, next); if (next === 1 << cs && cs < 12) cs++; next++; } else { emit(clear); dict = new Map(); next = eoi + 1; cs = bits + 1; } cur = v; }
      } }
    emit(cur); emit(eoi); if (nb > 0) block.push(acc & 255); flush(); out.push(0);
  }
  out.push(0x3b);
  return new Uint8Array(out);
}
function svg(R, i, bg) {
  const by = {}; const g = R.frames[i];
  for (let y = 0; y < R.H; y++) for (let x = 0; x < R.W;) { const c = g[y * R.W + x]; let w = 1; if (!c) { x++; continue; } while (x + w < R.W && g[y * R.W + x + w] === c) w++; (by[c] = by[c] || []).push(`M${x} ${y}h${w}v1h-${w}z`); x += w; }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${R.W} ${R.H}" width="960" height="960" shape-rendering="crispEdges">${bg ? `<rect width="${R.W}" height="${R.H}" fill="${bg}"/>` : ''}${Object.keys(by).map(c => `<path fill="${R.pal[c]}" d="${by[c].join('')}"/>`).join('')}</svg>`;
}
const api = { render, normalize, expand, merge, gif, svg, PAL, PAL_DOC, EYES: [...Object.keys(EYES), ...Object.keys(wink)], ARMS: Object.keys(ARMS), VIEWS, LEGS, DO: Object.keys(DO), ENTER, FPS, FX: Object.keys(FX), SPR, W, H, GROUND };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Clawd = api;
})(typeof self !== 'undefined' ? self : globalThis);
