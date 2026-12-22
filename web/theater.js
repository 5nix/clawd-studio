/* 生成时的小剧场：每个状态一段（或几段轮换），全部用同一套引擎演。 */
(function (root) {
const S = t => { const r = t.trim().split('\n').map(x => x.trim()), w = Math.max(...r.map(x => x.length)); return r.map(x => x.padEnd(w, '.')); };
const ball = [S(`.ww.\nwwlw\nlwwl\n.ll.`), S(`.wl.\nwlww\nwwwl\n.ll.`)];
const heap = [S(`....ww.....\n..wwlwww...\n.wlwwwlwww.\nlwwllwwlwwl`)];
const page = [S(`.wwwwwww.\n.wggggww.\n.wwwwwww.\n.wgggwww.\n.wwwwwww.\n.wggggww.\n.wwwwwww.\n.lllllll.`)];
const easel = n => { // 画布上一点点画出一颗星
  const star = ['....y....', '...yYy...', 'yyyYYyyyy', '.yyyyyyy.', '..yyyyy..', '.yyy.yyy.', '.yy...yy.'], r = ['nnnnnnnnnnnnn', 'nwwwwwwwwwwwn'];
  star.forEach((l, i) => r.push('nw' + [...l].map(c => c === '.' || i >= n ? 'w' : c).join('') + 'wn')); r.push('nwwwwwwwwwwwn', 'nnnnnnnnnnnnn', '..N...n...N..', '..N...n...N..', '.N....n....N.', '.N....n....N.', 'N.....n.....N'); return r; };
const brush = [S(`.rr..\nrrrr.\n.rrg.\n..gn.\n...n.\n...nn\n....n`)];
const clapO = S(`........ww...\n.....wwKKww..\n..wwKKwwKK...\nKKwwKK.......\nKKKKKKKKKKKKK\nKwwKKwwKKwwKK\nKKKKKKKKKKKKK\nKwwwwwwwKwwwK\nKKKKKKKKKKKKK\nKwwwwKwwwwwwK\nKKKKKKKKKKKKK`);
const clapC = S(`.............\n.............\n.............\nwwKKwwKKwwKKw\nKKKKKKKKKKKKK\nKwwKKwwKKwwKK\nKKKKKKKKKKKKK\nKwwwwwwwKwwwK\nKKKKKKKKKKKKK\nKwwwwKwwwwwwK\nKKKKKKKKKKKKK`);
const tv = k => { const g = [['MMMMMMMMMMM', 'MMMMMMMMMMM', 'MM#####MMMM', 'MM@##@#MMMM', 'MM#####MMMM', 'MM#.#.#MMMM'.replace(/\./g, 'M'), 'eeeeeeeeeee'], ['MMMMMMMMMMM', 'MMMM#####MM', 'MMMM@##@#MM', 'MMMM#####MM', 'MMMM#M#M#MM', 'MMMMMMMMMMM', 'eeeeeeeeeee'], ['MMMMMMMMMMM', 'MMMMMMMMMMM', 'MMMM#####MM', 'MMMM#@##@MM', 'MMMM#####MM', 'MMMM#M#M#MM', 'eeeeeeeeeee']][k];
  return ['...d.....d...', '....d...d....', 'KKKKKKKKKKKKKKK'.slice(0, 13), ...g.map(l => 'K' + l + 'K'), 'KKKKKKKKKrKyK', '..K.......K..']; };
const popcorn = [S(`..ww.w..\n.wYwwYw.\nwwwwYwww\nrwwrrwwr\nrwwrrwwr\n.rwrrwr.\n.rwrrwr.`)];
const megaphone = [S(`......rr\n....rrrr\nllwwwwrr\nllwwwwrr\n....rrrr\n.n....rr`), S(`......rr\n....rrrr\nllwwwwrr\nllwwwwrr\n....rrrr\n.n....rr`)];
const plug = [S(`KKKKKKKKKK....\n.........KKKgg\n.........KKK..\n.........KKKgg`)], sock = [S(`wwwwww\nwKwwKw\nwKwwKw\nwwwwww\nwwllww\nllllll`)];
const battery = [S(`..kkk..\nkkkkkkk\nkwwwwwk\nkwwwwwk\nkwwwwwk\nkwwwwwk\nkrrrrrk\nkkkkkkk`), S(`..kkk..\nkkkkkkk\nkwwwwwk\nkwwwwwk\nkwwwwwk\nkwwwwwk\nkwwwwwk\nkkkkkkk`)];
const ribbon = [S(`.................\nrr.............rr\nrrrrrrrrrrrrrrrrr`)];

const SC = {
  // 构思：踱步、托腮、把不满意的点子揉成团往后扔
  think: [
    { beats: [{ do: 'walk', times: 2, x: 9, eyes: 'half' }, { ms: 750, view: 'front', armR: 'chin', tilt: 1, lookY: -1, eyes: 'normal' }, { ms: 250, tilt: 0, lookY: 0, eyes: 'closed' }, { do: 'walk', times: 3, x: -9, armR: 'side', eyes: 'half' }, { ms: 660, view: 'front', armL: 'chin', tilt: -1, lookY: -1, eyes: 'normal' }, { ms: 170, tilt: 0, lookY: 0, crouch: 2, eyes: 'closed' }, { ms: 170, crouch: 0, armL: 'side', armR: 'raise', bob: 1, eyes: 'tall', legs: 'kickL' }, { ms: 660, bob: 0, legs: 'stand', eyes: 'happy' }, { ms: 500, armR: 'side', eyes: 'half', tilt: 1 }, { ms: 250, tilt: 0, x: 0, eyes: 'closed' }],
      props: [{ s: 'bulb', from: 6, to: 7, dy: 2 }], fx: [{ t: 'question', from: 1, to: 1 }, { t: 'question', from: 4, to: 4 }, { t: 'sparkle', from: 7, to: 7 }] },
    { sprites: { ball, heap, page: { frames: page, grip: [[0, 5], [8, 5]] } }, beats: [{ ms: 660, x: 6, lookY: 1, eyes: 'half' }, { ms: 330, tilt: 1, eyes: 'squint' }, { ms: 80, tilt: 0, crouch: 1, legs: 'walk1', eyes: 'angry' }, { ms: 80, crouch: 2, legs: 'walk3' }, { ms: 80, crouch: 1, legs: 'walk1' }, { ms: 170, crouch: 3, armL: 'low', armR: 'low', legs: 'dig', eyes: 'closed' }, { ms: 420, crouch: 0, armL: 'raise', armR: 'side', legs: 'kickR', eyes: 'half', lookX: 1 }, { ms: 420, armL: 'side', legs: 'stand', eyes: 'normal', lookX: 0, crouch: 1 }],
      props: [{ s: 'heap', at: 'world', dx: -17 }, { s: 'page', at: 'belly', hands: 'both', z: 'hold', dy: -5, from: 0, to: 2, exit: 'cut' }, { s: 'ball', at: 'belly', hands: 'both', z: 'hold', from: 3, to: 5, every: 1, enter: 'cut', exit: 'cut' }, { s: 'ball', at: 'world', from: 6, to: 7, every: 1, enter: 'cut', exit: 'cut', path: [[6, -4, 22], [6.5, -12, 28], [7, -17, 4], [7.2, -17, 7], [7.4, -19, 0], [8, -22, 0]] }] }],
  // 设计表演：拿着剧本排练，一个姿势一个姿势试
  act: [{ sprites: { page: { frames: page, grip: [[1, 5]] } }, beats: [{ ms: 580, x: -3, lookX: 1, lookY: 1, eyes: 'half' }, { ms: 170, crouch: 2, eyes: 'closed', lookX: 0, lookY: 0 }, { ms: 500, crouch: 0, armL: 'raise', legs: 'kickL', eyes: 'winkL', tilt: -1 }, { ms: 420, armL: 'side', legs: 'stand', tilt: 0, lookX: 1, lookY: 1, eyes: 'half' }, { ms: 170, crouch: 3, legs: 'dig', eyes: 'closed', lookX: 0, lookY: 0 }, { ms: 170, crouch: 0, y: 7, armL: 'up', legs: 'splay', eyes: 'tall' }, { ms: 250, y: 0, armL: 'side', legs: 'stand', eyes: 'closed' }, { ms: 500, armL: 'hip', tilt: 1, eyes: 'bliss' }, { ms: 330, tilt: 0, armL: 'side', eyes: 'normal' }], props: [{ s: 'page', at: 'handR' }], fx: [{ t: 'dust', at: 'feet', from: 6, to: 6 }] }],
  // 画道具：站在画架前一笔一笔画，退后端详
  draw: [{ sprites: { easel: [0, 1, 2, 3, 4, 5, 6, 7].map(easel), brush: { frames: brush, grip: [[4, 5]] } }, beats: [{ ms: 330, x: -11, view: 'right', armR: 'fwd', eyes: 'normal' }, { ms: 170, armR: 'mid', eyes: 'squint', legs: 'dig' }, { ms: 170, armR: 'fwd', crouch: 1 }, { ms: 170, armR: 'low', crouch: 2 }, { ms: 170, armR: 'fwd', crouch: 0, bob: 1, legs: 'stand' }, { ms: 170, armR: 'mid', eyes: 'half' }, { ms: 170, armR: 'fwd', bob: 0, crouch: 1, legs: 'dig' }, { ms: 170, armR: 'low' }, { ms: 500, crouch: 0, x: -13, armR: 'side', armL: 'hip', legs: 'walk1', eyes: 'winkL', tilt: 1 }, { ms: 660, tilt: -1, eyes: 'bliss', legs: 'stand' }, { ms: 250, tilt: 0, armL: 'side', eyes: 'closed', crouch: 1 }],
    props: [{ s: 'easel', at: 'world', dx: 12, seq: [0], from: 0, to: 1, enter: 'cut', exit: 'cut' }, ...[2, 3, 4, 5, 6, 7].map(i => ({ s: 'easel', at: 'world', dx: 12, seq: [i - 1], from: i, to: i, enter: 'cut', exit: 'cut' })), { s: 'easel', at: 'world', dx: 12, seq: [7], from: 8, to: 10, enter: 'cut', exit: 'cut' }, { s: 'brush', at: 'handR' }], fx: [{ t: 'sparkle', at: 'world', dx: 12, dy: 12, from: 9, to: 9 }] }],
  // 排拍子：打板，喊第几拍，自己蹦进去演
  beats: [{ sprites: { clapO: { frames: [clapO], grip: [[1, 7]] }, clapC: { frames: [clapC], grip: [[1, 7]] } }, beats: [{ ms: 330, x: -5, eyes: 'normal', crouch: 1 }, { ms: 80, crouch: 0, eyes: 'closed', legs: 'walk1' }, { ms: 500, eyes: 'happy', legs: 'stand', say: '#' }, { ms: 170, say: '', armR: 'low', crouch: 2, eyes: 'closed' }, { ms: 170, crouch: 0, y: 5, arms: 'up', legs: 'kickR', eyes: 'happy' }, { ms: 170, y: 0, arms: 'mid', legs: 'stand', crouch: 1 }, { ms: 170, crouch: 0, y: 5, arms: 'up', legs: 'kickL' }, { ms: 330, y: 0, arms: 'side', legs: 'stand', eyes: 'winkR', tilt: 1 }, { ms: 170, tilt: 0, eyes: 'normal', crouch: 1 }],
    props: [{ s: 'clapO', at: 'handR', from: 0, to: 0, exit: 'cut' }, { s: 'clapC', at: 'handR', from: 1, to: 2, enter: 'cut' }], fx: [{ t: 'shock', at: 'handR', dx: 6, from: 1, to: 1 }] }],
  // 看回放：坐着吃爆米花看自己演，看到不对的地方猛地凑近
  watch: [{ sprites: { tv: [0, 1, 2].map(tv), popcorn: { frames: popcorn, grip: [[1, 5]] } }, beats: [{ ms: 500, x: -11, y: 2, legs: 'sit', view: 'right', eyes: 'half' }, { ms: 170, armL: 'low', eyes: 'happy' }, { ms: 170, armL: 'side', tilt: 1 }, { ms: 500, tilt: 0, eyes: 'normal' }, { ms: 170, y: 6, legs: 'kickR', eyes: 'tall', armL: 'mid' }, { ms: 750, y: 0, x: -8, legs: 'dig', lean: 1, eyes: 'squint', armL: 'side' }, { ms: 420, armL: 'chin', lean: 0, legs: 'stand', eyes: 'half' }, { ms: 250, armL: 'side', x: -11, y: 2, legs: 'sit', eyes: 'closed' }],
    props: [{ s: 'tv', at: 'world', dx: 16, every: 3 }, { s: 'popcorn', at: 'handR' }], fx: [{ t: 'exclaim', from: 4, to: 4 }] }],
  // 重排：觉得不行，扔本子跺脚，冷静一下重来
  redo: [{ sprites: { mega: { frames: megaphone, grip: [[1, 4]] } }, beats: [{ ms: 420, x: -4, eyes: 'sad', tilt: -1 }, { ms: 170, tilt: 0, legs: 'walk1', eyes: 'angry', crouch: 1 }, { ms: 170, legs: 'walk3', crouch: 0 }, { ms: 170, legs: 'walk1', crouch: 1 }, { ms: 420, crouch: 3, legs: 'dig', eyes: 'closed' }, { ms: 750, crouch: 0, bob: 1, legs: 'stand', armL: 'hip', view: 'right', eyes: 'angry', say: 'AGAIN!' }, { ms: 330, bob: 0, say: '', view: 'front', armL: 'side', eyes: 'half' }, { ms: 250, eyes: 'happy', crouch: 1 }], props: [{ s: 'mega', at: 'handR' }], fx: [{ t: 'steam', from: 1, to: 3 }] }],
  // 做完：拉开幕布前的一鞠躬
  done: [{ beats: [{ ms: 170, crouch: 2, eyes: 'closed', legs: 'dig' }, { ms: 170, crouch: 0, y: 6, arms: 'up', legs: 'splay', eyes: 'happy' }, { ms: 660, y: 0, arms: 'mid', legs: 'stand', eyes: 'winkR' }], fx: [{ t: 'confetti', from: 1, to: 2 }] }],
  // 用量到了：没电了，慢慢瘪下去
  tired: [{ sprites: { battery }, beats: [{ ms: 420, x: -6, eyes: 'half' }, { ms: 420, crouch: 1, tilt: 1, arms: 'low' }, { ms: 420, crouch: 3, tilt: 0 }, { ms: 1400, crouch: 4, eyes: 'closed' }], props: [{ s: 'battery', at: 'world', dx: 14, every: 6 }], fx: [{ t: 'zzz', from: 3, to: 3 }] }],
  // 出错：绊到电线，插头掉了
  oops: [{ sprites: { plug, sock }, beats: [{ ms: 330, x: -12, view: 'right', legs: 'walk1', eyes: 'happy' }, { ms: 170, x: -7, legs: 'walk3' }, { ms: 170, x: -3, y: 4, legs: 'kickR', lean: 2, eyes: 'tall', arms: 'mid' }, { ms: 750, x: 0, y: 0, view: 'front', lean: 0, crouch: 4, legs: 'splay', arms: 'low', eyes: 'x' }, { ms: 1000, crouch: 0, legs: 'stand', arms: 'shrug', eyes: 'sad' }],
    props: [{ s: 'sock', at: 'world', dx: 20, dy: 5 }, { s: 'plug', at: 'world', dx: 11, dy: 4, from: 0, to: 1, exit: 'cut' }, { s: 'plug', at: 'world', from: 2, to: 4, enter: 'cut', path: [[2, 9, 4], [2.6, 4, 9], [3.2, 6, 0], [5, 6, 0]] }], fx: [{ t: 'shock', at: 'world', dx: 18, dy: 6, from: 2, to: 2 }, { t: 'dizzy', from: 3, to: 3 }] }],
  // 喊停：立刻定住，耸肩走人
  cut: [{ beats: [{ ms: 170, crouch: 2, eyes: 'closed', arms: 'low' }, { ms: 660, crouch: 0, eyes: 'tall', arms: 'mid', legs: 'splay', say: 'CUT!' }, { ms: 500, say: '', arms: 'shrug', legs: 'stand', eyes: 'half', tilt: 1 }] }],
};
/* 换场规则：同一幕至少演 1.6 秒再换；同一状态有多幕时演完一遍换下一幕；第几拍写在气泡里 */
function Theater(C) {
  let key = '', idx = 0, r = null, f = 0, want = '', num = '';
  const load = () => { const L = SC[key], s = JSON.parse(JSON.stringify(L[idx % L.length]).replace('"#"', JSON.stringify(num ? 'NO.' + num : 'GO!'))); r = C.render(s); f = 0; };
  return {
    to(k, n) { want = SC[k] ? k : 'think'; if (n) num = String(n); },
    reset(k) { key = want = k; idx = 0; num = ''; load(); },
    tick() { // 返回 {r, i}；一格
      if (!r) this.reset(want || 'think');
      const over = f >= r.frames.length;
      if (want !== key && (f >= 38 || over)) { key = want; idx = 0; load(); } else if (over) { idx++; load(); }
      return { r, i: f++ };
    },
    clip(k) { return C.render(SC[k][0]); },
  };
}
const api = { Theater, SC };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ClawdTheater = api;
})(typeof self !== 'undefined' ? self : globalThis);
