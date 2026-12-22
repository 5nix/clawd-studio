/* 站在场记板上的 Clawd：眼睛跟着鼠标，戳一下会跳，没人理就睡着，合板时被震起来 */
window.ClawdPal = function (C, btn, still) {
const cv = btn.firstElementChild, x = cv.getContext('2d'), clip = {}, img = x.createImageData(C.W, C.H);
const make = beats => C.render({ title: 'pal', beats });
const get = (k, beats) => clip[k] || (clip[k] = make(beats));
const ACT = {
  hop: [{ ms: 120, crouch: 3, eyes: 'closed' }, { ms: 160, y: 9, arms: 'up', eyes: 'happy' }, { ms: 120, crouch: 2, eyes: 'happy' }, { ms: 420, eyes: 'happy' }],
  shock: [{ ms: 80, y: 6, arms: 'up', eyes: 'wide' }, { ms: 160, y: 13, arms: 'up', eyes: 'wide' }, { ms: 80, y: 5, arms: 'up', eyes: 'wide' }, { ms: 200, crouch: 4, eyes: 'closed' }, { ms: 500, eyes: 'wide' }],
  dizzy: [{ ms: 160, crouch: 4, eyes: 'x' }, { ms: 400, crouch: 4, eyes: 'x', tilt: 1 }, { ms: 400, crouch: 4, eyes: 'x', tilt: -1 }, { ms: 400, crouch: 3, eyes: 'x', tilt: 1 }, { ms: 300, eyes: 'closed' }],
  yay: [{ ms: 160, arms: 'up', eyes: 'happy', y: 4 }, { ms: 160, crouch: 2, eyes: 'happy' }, { ms: 160, arms: 'up', eyes: 'happy', y: 4 }, { ms: 160, crouch: 2, eyes: 'happy' }, { ms: 400, eyes: 'happy' }]
};
let lx = 0, ly = 0, act = null, f = 0, quiet = 0, wink = 0, pokes = 0, shown = '';
function put(k, r, i) {
  const id = k + i; if (id === shown) return; shown = id;
  const g = r.frames[i]; img.data.fill(0);
  g.forEach((c, n) => { if (c) { const h = r.pal[c]; img.data.set([1, 3, 5].map(j => parseInt(h.substr(j, 2), 16)).concat(255), n * 4); } });
  x.putImageData(img, 0, 0);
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
return { play, tick() {
  if (still) return;
  if (act) { const r = get(act, ACT[act]); if (f >= r.frames.length) act = null; else { put(act, r, f++); return; } }
  if (++quiet > 24 * 25) { const r = get('nap', [{ ms: 1100, crouch: 5, eyes: 'closed' }, { ms: 1100, crouch: 4, eyes: 'closed' }]); put('nap', r, quiet % r.frames.length); return; }
  wink = (wink + 1) % 92; const c = wink < 3; put(`i${lx}${ly}${c}`, idle(lx, ly, c), 0);
} };
};
