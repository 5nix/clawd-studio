/* 站在场记板上的 Clawd：眼睛跟着鼠标，戳一下会跳，没人理就睡着，合板时被震起来 */
window.ClawdPal = function (C, btn, still) {
const cv = btn.firstElementChild, x = cv.getContext('2d'), clip = {};
const make = beats => C.render({ title: 'pal', beats });
const get = (k, beats) => clip[k] || (clip[k] = make(beats));
const ACT = {
  hop: [{ ms: 120, crouch: 3, eyes: 'closed' }, { ms: 160, y: 9, arms: 'up', eyes: 'happy' }, { ms: 120, crouch: 2, eyes: 'happy' }, { ms: 420, eyes: 'happy' }],
  shock: [{ ms: 80, y: 6, arms: 'up', eyes: 'wide' }, { ms: 160, y: 13, arms: 'up', eyes: 'wide' }, { ms: 80, y: 5, arms: 'up', eyes: 'wide' }, { ms: 200, crouch: 4, eyes: 'closed' }, { ms: 500, eyes: 'wide' }],
  dizzy: [{ ms: 160, crouch: 4, eyes: 'x' }, { ms: 400, crouch: 4, eyes: 'x', tilt: 1 }, { ms: 400, crouch: 4, eyes: 'x', tilt: -1 }, { ms: 400, crouch: 3, eyes: 'x', tilt: 1 }, { ms: 300, eyes: 'closed' }],
  yay: [{ ms: 160, arms: 'up', eyes: 'happy', y: 4 }, { ms: 160, crouch: 2, eyes: 'happy' }, { ms: 160, arms: 'up', eyes: 'happy', y: 4 }, { ms: 160, crouch: 2, eyes: 'happy' }, { ms: 400, eyes: 'happy' }]
};
let lx = 0, ly = 0, act = null, f = 0, quiet = 0, wink = 0, pokes = 0, shown = '', lastK = '', lastR = null, lastI = 0, lastG = null;
function put(k, r, i, force) {
  const g = r.frames[i], id = k + ':' + i;
  if (!force && (id === shown || g === lastG)) return;
  shown = id; lastK = k; lastR = r; lastI = i; lastG = g;
  const W = r.W || C.W, H = r.H || C.H, s = cv.width / W, pal = r.pal;
  x.clearRect(0, 0, cv.width, cv.height);
  let cur = '';
  for (let py = 0; py < H; py++) {
    const row = py * W, y0 = py * s;
    for (let px = 0; px < W;) {
      const c = g[row + px];
      if (!c) { px++; continue; }
      let w = 1;
      while (px + w < W && g[row + px + w] === c) w++;
      const col = pal[c];
      if (col) { if (col !== cur) { x.fillStyle = col; cur = col; } x.fillRect(px * s, y0, w * s, s); }
      px += w;
    }
  }
}
function play(k) { act = k; f = 0; quiet = 0; }
addEventListener('pointermove', e => {
  const b = btn.getBoundingClientRect(), dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height / 3;
  lx = Math.abs(dx) < 50 ? 0 : dx > 0 ? 1 : -1; ly = Math.abs(dy) < 40 ? 0 : dy > 0 ? -1 : 1;
  if (quiet > 24 * 25) play('hop'); quiet = 0;
}, { passive: true });
addEventListener('keydown', () => { quiet = 0; });
btn.onclick = () => { pokes++; play(pokes % 5 ? 'hop' : 'dizzy'); };
const idle = (a, b, closed) => get(`i${a}${b}${closed}`, [{ ms: 200, lookX: a, lookY: b, eyes: closed ? 'closed' : 'normal' }]);
put('i', idle(0, 0, false), 0);
return { play, redraw() { if (lastR) put(lastK, lastR, lastI, true); }, tick() {
  if (still) return;
  if (act) { const r = get(act, ACT[act]); if (f >= r.frames.length) act = null; else { put(act, r, f++); return; } }
  if (++quiet > 24 * 25) { const r = get('nap', [{ ms: 1100, crouch: 5, eyes: 'closed' }, { ms: 1100, crouch: 4, eyes: 'closed' }]); put('nap', r, quiet % r.frames.length); return; }
  wink = (wink + 1) % 92; const c = wink < 3; put(`i${lx}${ly}${c}`, idle(lx, ly, c), 0);
} };
};
