/* 第二批素材：会演的配角 + 更多道具和布景。格式同 props.js。
   配角默认面朝左（站在 Clawd 右边看着他），五帧固定：0 站 1 走 2 走 3 高兴 4 吓到。 */
(function (root) {
const N = {}, rows = t => t.trim().split('\n').map(r => r.trim());
/* top 不含腿；legs 是 [站, 走a, 走b] 三行组；up 是举手时替换的上半身（可省）；eye 是眼睛字符 */
function actor(name, doc, top, legs, { up, eye = 'k', scared } = {}) {
  const T = rows(top), U = up ? rows(up) : T, L = legs.map(rows), w = Math.max(...T.map(r => r.length), ...U.map(r => r.length)), H = T.length + 3, blank = '.'.repeat(w);
  const mk = (body, leg, lift = 0) => { const a = [...body, ...leg].map(r => r.padEnd(w, '.')); for (let i = 0; i < lift; i++) a.push(blank); while (a.length < H + 2) a.unshift(blank); return a; };
  const wide = scared ? rows(scared) : T.map((r, y) => y && T[y + 1] ? [...r].map((c, x) => T[y + 1][x] === eye && 'wlygbiBrpPcveEGtnohV'.includes(c) ? eye : c).join('') : r); // 惊吓：眼睛拉长一格
  N[name] = { at: 'world', cast: true, doc, seq: [0], f: [mk(T, L[0]), mk(T, L[1], 1), mk(T, L[2]), mk(U, L[1], 2), mk(wide, L[2], 1)].map(a => '\n' + a.join('\n')) };
}
actor('pup', 'brown puppy', `
..NN........
.ntttt......
.tkttNN....n
kttttNN...nn
.wwtttttttn.
..wwttttttn.
..wttttttnn.`, [`..tn.tn.tn..\n..ww.ww.ww..`, `.tn..tn..tn.\n.ww.....ww..`, `...tntn.tn..\n...wwww..ww.`]);
actor('kitty', 'grey cat, walks', `
g...g.......
gg.gg.....gg
gggggg.....g
gkggkg.....g
gpgggggggggg
.wwggdggdgg.
..wggggggggd`, [`..gg.gd.gd..\n..ww.ww.ww..`, `.gg..gd..gd.\n.ww.....ww..`, `...gggd.gd..\n...wwww..ww.`]);
actor('chick', 'yellow chick', `
...yyyy...
..yyyyyY..
..kyyyyyy.
OOyyyyyyy.
..yyyyOOyy
..yyyyyOy.
...yyyyO..`, [`...O.O....\n..OO.OO...`, `..O...O...\n.OO.......`, `...OO.....\n..OOOO....`]);
actor('penguin', 'penguin', `
...BBBB...
..BBBBBB..
..kwBBBBB.
OOwwwBBBB.
..wwwwBBB.
.BwwwwBBB.
.BwwwwBBBB
..wwwwBBB.
...wwBBB..`, [`..OO.OO...`, `..OO......`, `.....OO...`]);
actor('mouse', 'little grey mouse', `
.gg.gg......
gPggPg......
.ggggg.....p
.kggggg...p.
pgggggggg.p.
.lgggggggp..`, [`..pp..pp....`, `.pp..pp.....`, `...pp..pp...`]);
actor('ghost', 'small white ghost, floats', `
...wwwww...
..wwwwwww..
.wwwwwwwwl.
.wkwwkwwwl.
.wkwwkwwwl.
.wwwwwwwwl.
wwwwwwwwwll
.wwwwwwwwl.
.wwwwwwwwl.`, [`.ww.ww.wl..\n...........`, `..ww.ww.wl.\n...........`, `.w.www.wwl.\n...........`]);
actor('robot', 'boxy robot', `
.....r.....
.....g.....
..lllllll..
..lMMMMMg..
..lMiMiMg..
..lMMMMMg..
...ggggg...
.lllllllgg.
gl.lrlyg.gd
gl.llllg.gd
...ggggg...`, [`...gg.gg...\n..ddd.ddd..`, `..gg...gg..\n.ddd.......`, `....ggg....\n...ddddd...`], { eye: 'i' });
actor('thief', 'little masked bandit critter, white ears, blue shirt', `
..w...w....
.wlw.wlg...
.wlllllg...
.BBBBBBBm..
BwkBBwkBm..
.glllllg...
.lbbbbbmm..
llbBbbbmm..
..lbbbbb...`, [`...gb.bg...\n...gb.bg...\n..ll..ll...`, `..gb...bg..\n.gb.....bg.\n.ll.....ll.`, `....gbg....\n....bbg....\n...llll....`], { up: `
..w...w....
.wlw.wlg...
.wlllllg...
.BBBBBBBm..
BwkBBwkBm..
.glllllg.l.
lbbbbbbmml.
.lbBbbbmm..
..lbbbbb...` });
actor('dino', 'small green dinosaur', `
..eeeee.....
.eeeeeee....
.ekeeeeeG...
eeeeeeeeG...
.wwweeeee...
...eeeeeG..e
..GGeeeeG.ee
.eGGeeeeeeeE
..GGGeeeeeE.`, [`...ee.eE....\n..EE..EE....`, `..ee...eE...\n.EE.........`, `....eeE.....\n...EEEE.....`]);
actor('alien', 'little purple alien', `
..y....y...
...V..V....
.VVVVVVVV..
VVwwVVwwVV.
VVkwVVkwVm.
VVVVVVVVVm.
.VVVVVVVm..
..VVVVVm...
.V.VVVm.V..`, [`...VV.Vm...\n...m...m...`, `..VV...Vm..\n..m........`, `....VVm....\n....m.m....`]);
actor('slime', 'wobbling green slime', `
.....GG.....
...GGGGGe...
..GwGGGGee..
.GGGGGGGGee.
.GkGGGkGGGe.
GGkGGGkGGGee
GGGGGGGGGGee`, [`eeeeeeeeeeEE`, `.eeeeeeeeEE.`, `eeeeeeeeeeEE`]);
actor('pal', 'blue Clawd-shaped friend, half size', `
..bbbbbbbb..
..bbbbbbbb..
..bkbbbbkb..
bbbbbbbbbbbb
bbbbbbbbbbbb
..bbbbbbbb..`, [`..b.b..b.b..\n..b.b..b.b..`, `..b.b..b.b..\n..b......b..`, `..b.b..b.b..\n....b..b....`], { up: `
b.bbbbbbbb.b
b.bbbbbbbb.b
b.bkbbbbkb.b
bbbbbbbbbbbb
..bbbbbbbb..
..bbbbbbbb..` });

const add = (name, at, doc, f, o = {}) => { N[name] = { at, doc, f: (Array.isArray(f) ? f : [f]).map(t => '\n' + rows(t).join('\n')), ...o }; };
const hand = (name, doc, f, grip, o) => add(name, 'handR', doc, f, { grip: [grip], ...o }), place = (name, doc, f, o) => add(name, 'world', doc, f, o);
// —— 屏幕外的“我”：光、鼠标。世界里没有人类 ——
place('beam', 'the viewer looks for him: cone of light from above, full stage height, put behind him (z back); frame 0 thin, 1 wide', [9, 17].map(r => { const g = []; for (let y = 0; y < 44; y++) { const h = 3 + (r - 3) * y / 43, d = (y - 41) / 3; let t = ''; for (let x = -17; x < 17; x++) { const u = Math.abs(x + .5); t += y > 38 && (u / r) ** 2 + d * d < 1.02 ? 'h' : u < h ? 'm' : '.'; } g.push(t); } return g.join('\n'); }), { z: 'back', seq: [1] });
place('cursor', 'the viewer\'s mouse arrow, its tip is the anchor; frame 1 is a click', [`
............
..k.........
..kk........
..kwk.......
..kwwk......
..kwwwk.....
..kwwwwk....
..kwwwwwk...
..kwwwwwwk..
..kwwwwkkkk.
..kwwkwk....
..kwk.kwk...
..kk..kwk...
..k....kwk..
.......kk...`, `
y...y...y...
.y.....y....
..k.........
..kk........
y.kwk.y.....
..kwwk......
..kwwwk.....
..kwwwwk....
..kwwwwwk...
..kwwwkkkk..
..kwkwk.....
..kk.kwk....
..k..kwk....
......kk....
............`], { a: [2, 1], seq: [0] });
place('handcursor', 'the viewer\'s hand pointer, for pointing or clicking, fingertip is the anchor', `
...kk.......
..kwwk......
..kwwk......
..kwwkkk....
..kwwkwwkk..
..kwwkwwkwk.
kkkwwwwwwwwk
kwwwwwwwwwwk
.kwwwwwwwwwk
..kwwwwwwwk.
...kwwwwwwk.
...kkkkkkkk.`, { a: [3, 0] });
place('pethand', 'the viewer\'s hand pointer reaching down from above to stroke his head, fingertip is the anchor', `
...kkkkkkkk.
...kwwwwwwk.
..kwwwwwwwk.
.kwwwwwwwwwk
kwwwwwwwwwwk
kkkwwwwwwwwk
..kwwkwwkwk.
..kwwkwwkk..
..kwwkkk....
..kwwk......
..kwwk......
...kk.......`, { a: [3, 11] });
place('popup', 'small dialog window with a close button', `
bbbbbbbbbbbbbbwrw
bbbbbbbbbbbbbbrwr
bbbbbbbbbbbbbbwrw
wwwwwwwwwwwwwwwww
wwyywwggggggggwww
wyyyywwwwwwwwwwww
wyyyywgggggwwwwww
wwyywwwwwwwwwwwww
wwwwwwwwbbbbbbwww
wwwwwwwwbbbbbbwww
lllllllllllllllll`);
// —— 拿在手里 ——
hand('redpacket', 'Chinese New Year red envelope', [`
rrrrrrrr
RrrrrrrR
rRrrrrRr
rrRyyRrr
rrryYrru
rrryyrru
rrrrrrru
rryyyyru
rrrrrrru
rrrrrrru
uuuuuuuu`], [0, 6]);
hand('cola', 'glass cola bottle', `
..rr..
..ww..
..iN..
.iNNN.
iNNNNK
rrrrru
rwwwwu
rrwwru
wrrrru
iNNNNK
iNNNNK
.KKKK.`, [1, 6]);
hand('letter', 'sealed letter', `
wwwwwwwwwww
wlwwwwwwwlw
wwlwwwwwlww
wwwlwrwlwww
wwwwrrrwwwl
wwwwwrwwwwl
wwwwwwwwwwl
.lllllllll.`, [0, 5]);
hand('trophy', 'gold trophy', `
yYyyyyyyO
y.Yyyyy.O
y.Yyyyy.O
.yYyyyyO.
..Yyyyy..
...yyO...
....y....
...yyO...
..NNNNN..
..nnnnN..`, [4, 7]);
hand('coin', 'big gold coin', [`
..yyyy..
.yYYyyy.
yYyOOyyO
yYyOyyyO
yyyyOyyO
yyyOOyyO
.yyyyyO.
..OOOO..`, `
...yy...
..yYyO..
..yYyO..
..yYyO..
..yYyO..
..yYyO..
..yYyO..
...OO...`, `
...yy...
...YO...
...YO...
...YO...
...YO...
...YO...
...YO...
...OO...`], [0, 4]);
hand('apple', 'red apple', `
....ne..
...nee..
.rrnrrr.
rwrrrrru
rwrrrrru
rrrrrrru
rrrrrruu
.rrrruu.`, [0, 5]);
hand('watermelon', 'slice of watermelon', `
rrrrrrrrrrr
rrkrrrkrrkr
wrrrkrrrrrw
Gwrrrrkrrwe
eGwwrrrwwee
.eeGwwwGee.
...eeeee...`, [1, 4]);
hand('dumpling', 'plump dumpling', `
...w.w.w...
..wlwlwlw..
.wwwwwwwww.
wwwwwwwwwwl
wwwwwwwwwwl
.lllllllll.`, [0, 4]);
hand('mooncake', 'mooncake', `
..OOOOOO..
.OtOttOtO.
OtOOttOOtn
OttOttOttn
OtOOttOOtn
OOtttttOnn
nnnnnnnnnn
.NNNNNNNN.`, [0, 5]);
hand('popcorn', 'bucket of popcorn', `
..ww.w..
.wYwwYw.
wwwwYwww
rwwrrwwr
rwwrrwwr
.rwrrwr.
.rwrrwr.`, [1, 5]);
hand('gamepad', 'game controller', `
..dd...dd..
.ggggggggg.
gKgggggrggd
KKKgggyggbd
gKgggggeggd
ggggddggggd
ggd.....ggd`, [0, 4]);
hand('camera', 'photo camera', `
...ddd.....
.KKKKKKKrK.
gggggggggg.
KKKlllKKKKK
KKlMMMlKKKK
KKlMiMlKKKK
KKKlllKKKKK
.KKKKKKKKK.`, [0, 5]);
hand('broom', 'broom, bristles down', `
...n...
...n...
...n...
...n...
...n...
...n...
...n...
...n...
...n...
..rrr..
.OyyyO.
.yOyOy.
yyOyOyy
yOyyyOy`, [3, 5], { stiff: true });
hand('wateringcan', 'watering can', `
.....bbb....
....b...b...
B..bbbbbbb..
bB.bbbbbbbb.
.bBbbbbbbB.b
..bbbbbbbB.b
...bbbbbbBb.
...bbbbbbB..
...BBBBBBB..`, [10, 5]);
hand('shield', 'round shield', `
..lllllll..
.lbbbybbbg.
lbbbbybbbbg
lbbbyyybbBg
lyyyyyyyyyg
lbbbyyybbBg
lbbbbybbBBg
.gbbbybBBg.
..ggggggg..`, [5, 5]);
hand('bomb', 'round bomb with lit fuse', [`
......y..
.....nO..
....n....
..KKKK...
.KgKKKK..
KgKKKKKk.
KKKKKKKk.
KKKKKKkk.
.KKKKkk..
..kkkk...`, `
.....yYy.
.....ny..
....n....
..KKKK...
.KgKKKK..
KgKKKKKk.
KKKKKKKk.
KKKKKKkk.
.KKKKkk..
..kkkk...`], [0, 6]);
hand('snowball', 'snowball', `
..www..
.wwwww.
wwwwwwl
wwwwwil
wwwwiil
.wwiil.
..lll..`, [1, 4]);
hand('shuriken', 'spinning throwing star', [`
...w...
...l...
..lgK..
wlgKgKK
..lgK..
...K...
...K...`, `
w.....K
.l...K.
..lgK..
..gKg..
..lgK..
.l...K.
w.....K`], [1, 3]);
hand('key', 'golden key', `
.yyy......
yY.yyyyyyy
y..yOOOyOy
yyyO...y.y
.OO.......`, [2, 3]);
hand('lollipop', 'swirl lollipop', `
..pppp..
.pwwwPp.
pwPPPwPp
pwPwPwPp
pwPwwwPp
pPwPPPPp
.pPwwPp.
..pppp..
...w....
...w....
...w....
...w....`, [3, 10]);
// —— 放在地上 ——
place('box', 'cardboard box, closed; frame 1 open', [`
..............
.tttttttttttt.
tttttttttttttn
nnnnnowwonnnnN
ttttttwwtttttn
ttttttwwtttttn
tttttttttttttn
tttttttttttttn
nnnnnnnnnnnnnN`, `
tt..........nn
.tt........nn.
..NNNNNNNNNN..
nnnnnnnnnnnnnN
ttttttwwtttttn
ttttttwwtttttn
tttttttttttttn
tttttttttttttn
nnnnnnnnnnnnnN`], { seq: [0] });
place('alarmclock', 'alarm clock; frames alternate while ringing', [`
.rr....rr.
rrr.kk.rrr
...rrrr...
..rwwwwr..
.rwwkwwwr.
.rwwkkwwu.
.rwwwwwwu.
..rwwwwu..
...uuuu...
..k....k..`, `
rr......rr
rr..kk..rr
...rrrr...
..rwwwwr..
.rwwkwwwr.
.rwwkkwwu.
.rwwwwwwu.
..rwwwwu..
..kuuuuk..
..........`], { seq: [0] });
place('silverlaptop', 'open silver laptop with a glowing screen, for dark scenes', [`
.........gl
........gil
.......gibl
......gibgl
.....gibigl
lllllllllg.
ggggggggg..`, `
.........gl
........gbl
.......giil
......gbigl
.....giibgl
lllllllllg.
ggggggggg..`]);
place('tv', 'old television', [`
...d.....d...
....d...d....
KKKKKKKKKKKKK
KMMMMMMMMMMMK
KMMiiMMMMMMMK
KMMMMMMyyMMMK
KMMMMMyyyyMMK
KeeeeeeeeeeeK
KKKKKKKKKrKyK
..K.......K..`, `
...d.....d...
....d...d....
KKKKKKKKKKKKK
KMMMMMMMMMMMK
KMMMMMiiMMMMK
KMMyyMMMMMMMK
KMyyyyMMMMMMK
KeeeeeeeeeeeK
KKKKKKKKKrKyK
..K.......K..`]);
place('snowman', 'snowman', `
....KKKK....
....KKKK....
..KKKKKKKK..
...wwwwww...
...wkwwkwl..
...wwOOwwl..
....wwwwl...
...rrrrrr...
n.wwwwrwwl.n
.nwwwkrwwln.
.wwwwwwwwwl.
.wwwwkwwwwl.
.wwwwwwwwll.
..llllllll..`);
place('pottedplant', 'plant in a pot; frames 0 sprout, 1 leaves, 2 flower', [`
..........
..........
..........
..........
..........
..........
....G.....
...eG.....
....e.....
.nnnnnnnn.
..nttttn..
..nttttN..
...nnnN...`, `
..........
..........
..........
..........
...GG..GG.
..GeeGGee.
...eeeee..
.GG..e....
..eeee....
.nnnnnnnn.
..nttttn..
..nttttN..
...nnnN...`, `
....pp....
..pppppp..
..ppYYpp..
..ppYYpp..
..pppppp..
....pp....
.GG.e..GG.
..eeeeee..
....e.....
.nnnnnnnn.
..nttttn..
..nttttN..
...nnnN...`], { seq: [2] });
place('treasure', 'treasure chest; frame 1 open with gold', [`
..............
..............
.nnnnnnnnnnnn.
nntnnnnnnnntnn
nntnnnyynnntnN
yyyyyyYyyyyyyO
nntnnnyynnntnN
nntnnnnnnnntnN
nntnnnnnnnntnN
NNNNNNNNNNNNNN`, `
.nnnnnnnnnnnn.
nNNNNNNNNNNNNn
nNNNNNNNNNNNNn
..yYy.yyYy.y..
.yyyYyyyyYyyy.
yyyyyyYyyyyyyO
nntnnnyynnntnN
nntnnnnnnnntnN
nntnnnnnnnntnN
NNNNNNNNNNNNNN`], { seq: [0] });
place('puddle', 'water puddle', `
...bbbbbbbbbb...
.bbbiiibbbbbbbb.
bbbbbbbbbbiibbbb
..BBBBBBBBBBBB..`);
place('bananapeel', 'banana peel', `
....yy....
...yYyy...
..yyYyyO..
yyy.Yy.yOO`);
place('signpost', 'blank wooden sign', `
nnnnnnnnnnnnnn
ntttttttttttnN
ntnnnnttnnntnN
ntttttttttttnN
ntnnnnnnntttnN
nNNNNNNNNNNNNN
......nN......
......nN......
......nN......`);
place('mailbox', 'red mailbox', `
..rrrrrr..
.rrrrrrrr.
rwrrrrrrru
rrkkkkkrru
rrrrrrrrru
rrwwwwwrru
rrwwwwwrru
rrrrrrrruu
...ddd....
...ddd....
...ddd....
..kkkkk...`);
place('spaceship', 'flying saucer', [`
......iiiii......
.....iwiiiib.....
.....iiiiiib.....
..lllllllllllgg..
llllllllllllllggg
.yggggrggggygggd.
...ddddddddddd...`, `
......iiiii......
.....iwiiiib.....
.....iiiiiib.....
..lllllllllllgg..
llllllllllllllggg
.rggggyggggrgggd.
...ddddddddddd...`]);
// —— 布景 ——
place('lantern', 'red paper lantern, hangs (dy about 31)', [`
.....y.....
...yyyyy...
..rrRrRrr..
.rrRrrrRru.
rrRrryrrRru
rrRryyyrRru
rrRrryrrRru
.rrRrrrRuu.
..rrRrRuu..
...yyyyy...
.....y.....
....y.y....
....y.y....`, `
.....y.....
...yyyyy...
..rrRrRrr..
.rrRrrrRru.
rrRrryrrRru
rrRryyyrRru
rrRrryrrRru
.rrRrrrRuu.
..rrRrRuu..
...yyyyy...
......y....
.....y.y...
.....y..y..`], { z: 'back' });
place('streetlamp', 'street lamp, lit', `
..KKKKKK..
.KyyyyyyK.
.KyYYYYyK.
.KyYYYYyK.
.KyyyyyyK.
..KKKKKK..
....KK....
....KK....
....KK....
....KK....
....KK....
....KK....
....KK....
....KK....
....KK....
....KK....
....KK....
....KK....
...KKKK...
..KKKKKK..`, { z: 'back' });
place('house', 'small house with lit window', `
........rr..........
......rrrrrr..KK....
....rrrrrrrrrrKK....
..rrrrrrrrrrrrrr....
rrrrrrrrrrrrrrrrrr..
RRRRRRRRRRRRRRRRRRRR
.hhhhhhhhhhhhhhhhht.
.hhyyyyhhhhnnnnhhht.
.hhyKyyhhhhnnnnhhht.
.hhKKKKhhhhnnnnhhht.
.hhyKyyhhhhnnnyhhht.
.hhyyyyhhhhnnnnhhht.
.hhhhhhhhhhnnnnhhht.
.tttttttttnnnnnnttt.`, { z: 'back' });
place('pine', 'snowy pine tree', `
......ww......
.....wwwe.....
....wweeeE....
...weeeeeEE...
.....wweE.....
...wwweeeE....
..wweeeeeEE...
.weeeeeeeeEE..
....wwweeE....
..wwweeeeeE...
.wweeeeeeeEE..
weeeeeeeeeeEE.
......nN......
......nN......`, { z: 'back' });
place('mountains', 'far mountains, full width', `
.........VV.....................................
........VwwV..............VV....................
.......VwwwwV............VwwV...................
......VVwwVVVV..........VwwwwV..........VV......
.....VVVVVVVVVV........VVVwwVVVV.......VVVV.....
....VVVVVVVVVVVV.....VVVVVVVVVVVV....VVVVVVVV...
..VVVVVVVVVVVVVVVV.VVVVVVVVVVVVVVVVVVVVVVVVVVVV.
VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV
mmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmm`, { z: 'back' });
place('skyline', 'night city skyline with lit windows, full width', `
..........mm....................................
..........mm..............mmmmmm................
......mmmmmmmmmm..........mmymmm..........mmmm..
......mmymmymmmm..........mmmmym..........mymm..
.mmmmmmmmmmmmymm...mmmmmm.mymmmm.mmmmmmm..mmmm..
.mymmymmmymmmmmmmm.mymmym.mmmmym.mmymmym..mmym..
.mmmmmmmmmmmymmmym.mmmmmm.mymmmm.mmmmmmmmmmmmmm.
.mmymmmmymmmmmmmmm.mmmmym.mmmmmm.mymmmmmmymmymm.
.mmmmymmmmmymmmymm.mymmmmmmmymmm.mmmmymmmmmmmmm.
mmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmm`, { z: 'back' });
place('sea', 'sea with moving foam, full width', [`
wwww....wwwwww......wwww.....wwwww......wwww....
bbbbwwwwbbbbbbwwwwwwbbbbwwwwwbbbbbwwwwwwbbbbwwww
bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
bbbiiibbbbbbbbbbbbiiiibbbbbbbbbbbiiibbbbbbbbbbbb
BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB`, `
..wwww....wwwwww......wwww.....wwwww......wwww..
wwbbbbwwwwbbbbbbwwwwwwbbbbwwwwwbbbbbwwwwwwbbbbww
bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
bbbbbiiibbbbbbbbbbbbiiiibbbbbbbbbbbiiibbbbbbbbbb
BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB`], { z: 'back' });
place('curtains', 'open red stage curtains, full stage', (() => { const g = []; for (let y = 0; y < 44; y++) { let r = ''; for (let x = 0; x < 48; x++) { const e = Math.min(x, 47 - x), w = y < 26 ? 8 - (y > 18 ? (y - 18) / 3 | 0 : 0) : 6 + ((y - 26) / 9 | 0), f = 'rrrRrruR'[e % 8]; r += y < 5 && y < 4 + (x % 12 > 3 && x % 12 < 9) ? (y === 3 + (x % 12 > 3 && x % 12 < 9) ? 'y' : 'rrRr'[x % 4]) : e < w ? f : '.'; } g.push(r); } return g.join('\n'); })(), { z: 'back' });
place('window', 'window with night sky, hangs (dy about 18)', `
nnnnnnnnnnnnnnn
nMMMMMMnMMMMMMn
nMyMMMMnMMYYMMn
nMMMMMMnMYYYYMn
nMMMMyMnMMYYMMn
nnnnnnnnnnnnnnn
nMMMMMMnMMMMMMn
nMMyMMMnMMMyMMn
nMMMMMMnMMMMMMn
nnnnnnnnnnnnnnn
NNNNNNNNNNNNNNN`, { z: 'back' });

if (typeof module !== 'undefined' && module.exports) module.exports = N; else Object.assign(root.CLAWD_PROPS, N);
})(typeof self !== 'undefined' ? self : globalThis);
