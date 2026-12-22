/* 道具库：字符画，颜色字符见 engine.js 的 PAL。at/z 是默认挂点，a 是锚点像素（默认底边中点）。 */
(function (root) {
const P = {
// —— 头上 ——
partyhat: { at: 'head', doc: 'striped party cone', f: [`
....w....
...www...
....w....
...byb...
...ybb...
..bbybb..
..bybby..
.ybbybbb.
.bbybbyb.`] },
santahat: { at: 'head', doc: 'Santa hat', f: [`
....rrrrr.......
..rrrrrrrrr.....
.rrrrrrrrrrrr...
.rRrrrrrrrrrrr..
wwRrrrrrrrrrrr..
wwwwwwwwwwwwwwww
wllwwllwwllwwllw`] },
chefhat: { at: 'head', doc: 'tall chef hat', f: [`
...wwww..wwww...
.wwwwwwwwwwwwww.
wwwwwwwwwwwwwwww
wwwwwwwwwwwwwwwl
.wwwlwwwwwlwwwl.
..wwlwwwwwlwwl..
..wwwwwwwwwwwl..
..llllllllllll..
..wwwwwwwwwwwl..`] },
crown: { at: 'head', doc: 'gold crown with jewels', f: [`
y....y....y
yy..yyy..yy
yyyyyyyyyyy
yryybbbyyry
OOOOOOOOOOO`] },
wizardhat: { at: 'head', doc: 'purple wizard hat with stars', f: [`
..........VV....
.......VVVV.....
......VVVV......
.....VVYVV......
.....VYYYVV.....
....VVVYVVV.....
....VVVVVVVY....
...VVYVVVVVVV...
...yyyyyyyyyy...
.VVVVVVVVVVVVVV.
VVVVVVVVVVVVVVVV`] },
tophat: { at: 'head', doc: 'black top hat', f: [`
..KKKKKKKKKK..
..KdKKKKKKKK..
..KdKKKKKKKK..
..KdKKKKKKKK..
..KdKKKKKKKK..
..rrrrrrrrrr..
KKKKKKKKKKKKKK`] },
cap: { at: 'head', doc: 'blue baseball cap', f: [`
...bbbbbbbb.....
..bbbbwwbbbb....
.bbbbbwwbbbbb...
.bbbbbbbbbbbb...
.BBBBBBBBBBBBBBB`] },
beanie: { at: 'head', doc: 'winter knit beanie', f: [`
......ww......
.....wwww.....
...rrrrrrrr...
..rrPrrPrrPr..
.rrrrrrrrrrrr.
.RrRrRrRrRrRr.
.wlwlwlwlwlwl.`] },
cowboy: { at: 'head', doc: 'cowboy hat', f: [`
.....nnn..nnn.....
.....nnnnnnnn.....
....nnnnnnnnnn....
n...NNNNNNNNNN...n
nnnnnnnnnnnnnnnnnn
.nnnnnnnnnnnnnnnn.`] },
gradcap: { at: 'head', doc: 'graduation cap', f: [`
.......KK.......
....KKKKKKKK....
KKKKKKKKKKKKKKKK
y...KKKKKKKK....
y..KKKKKKKKKK...
y..KKKKKKKKKK...`] },
hardhat: { at: 'head', doc: 'yellow construction helmet', f: [`
.....yyyyyy.....
...yyyYYYYyyy...
..yyyyYyyYyyyy..
..yyyyYyyYyyyy..
.yyyyyyyyyyyyyy.
OOOOOOOOOOOOOOOO`] },
helmet: { at: 'head', a: [10, 6], doc: 'glass astronaut helmet around the whole head', f: [`
......lllllllll......
....llwwwww....ll....
...lwww..........l...
..lww.............l..
.lw................l.
.lw................l.
.l.................l.
l...................l
l...................l
l...................l
l...................l
l...................l
.l.................l.
.lllllllllllllllllll.
..ggggggggggggggggg..`] },
halo: { at: 'head', a: [5, 5], doc: 'angel halo', f: [`
..yyyyyyy..
yy.......yy
..yyyyyyy..
...........`] },
horns: { at: 'head', doc: 'little devil horns', f: [`
r............r
rr..........rr
.rrr......rrr.`] },
ninjahood: { at: 'head', a: [10, 1], doc: 'navy ninja hood and mask, only the eyes show, knot tails flutter behind', f: [`
...BBBBBBBBBBBBBB...
..BBbbBBBBBBBBBBBB..
..BbBBBBBBBBBBBBBB..
..mm..............B.
B.mm..............B.
BBmm..............B.
.BmmmBBBBBBBBBBBBB..
B..mmBBBBBBBBBBBBB..`,`
...BBBBBBBBBBBBBB...
..BBbbBBBBBBBBBBBB..
..BbBBBBBBBBBBBBBB..
B.mm..............B.
BBmm..............B.
..mm..............B.
BBmmmBBBBBBBBBBBBB..
...mmBBBBBBBBBBBBB..`] },
bunnyears: { at: 'head', doc: 'bunny ears', f: [`
.ww......ww.
wPPw....wPPw
wPPw....wPPw
wPPw....wPPw
wPPw....wPPw
wwww....wwww
.ww......ww.`] },
catears: { at: 'head', doc: 'cat ears', f: [`
..K..........K..
.KKK........KKK.
.KPKK......KKPK.
KKPPK......KPPKK`] },
flowerhead: { at: 'head', doc: 'small flower on the head', f: [`
.pp.pp.
pppYppp
.pYYYp.
pppYppp
.pp.pp.
...e...
.eee...`] },
sprout: { at: 'head', doc: 'two-leaf sprout', f: [`
ee...ee
eEe.eEe
.eeeee.
...e...
...e...`] },
headphones: { at: 'head', z: 'hold', a: [10, 3], doc: 'navy headphones', f: [`
....BBBBBBBBBBBBB....
..BBB...........BBB..
..B...............B..
..B...............B..
.BB...............BB.
BBBB.............BBBB
BBBB.............BBBB
BBBB.............BBBB
BBBB.............BBBB
.BB...............BB.`] },
// —— 脸上 ——
glasses: { at: 'face', a: [9, 2], doc: 'black square glasses', f: [`
kkkkkkk....kkkkkkk
k.....kkkkkk.....k
k.....k....k.....k
k.....k....k.....k
kkkkkkk....kkkkkkk`] },
sunglasses: { at: 'face', a: [8, 1], doc: 'cool sunglasses', f: [`
kkkkkkkkkkkkkkkkk
.kwkkkk...kwkkkk.
.kkkkkk...kkkkkk.
..kkkk.....kkkk..`] },
eyepatch: { at: 'face', a: [8, 3], doc: 'pirate eyepatch', f: [`
kk..............
..kkk...........
.....kkk........
........kkkkk.kk
........kkkkkk..
.........kkkk...`] },
mask: { at: 'face', a: [8, 1], doc: 'red superhero eye mask', f: [`
.rrrrrr..rrrrrr.
rr....rrrr....rr
rr....rrrr....rr
.rrrrrr..rrrrrr.`] },
scarf: { at: 'belly', a: [8, 2], z: 'hold', doc: 'striped winter scarf', f: [`
rrwwrrwwrrwwrrwwr
RRllRRllRRllRRllR
...........rrr...
...........www...
...........rrr...`] },
bowtie: { at: 'belly', a: [3, 1], doc: 'red bow tie', f: [`
rr...rr
rrrRrrr
rr...rr`] },
cape: { at: 'belly', a: [12, 8], z: 'back', doc: 'navy hero cape flowing behind him', f: [`
....BBBBBBBBBBBBBBBBB....
...BBBBBBBBBBBBBBBBBBB...
...BBBBBBBBBBBBBBBBBBB...
...BBBBBBBBBBBBBBBBBBB...
..BBBBBBBBBBBBBBBBBBBBB..
..BBBBBBBBBBBBBBBBBBBBB..
..BBBBBBBBBBBBBBBBBBBBB..
..BBBBBBBBBBBBBBBBBBBBB..
.BBBBBBBBBBBBBBBBBBBBBBB.
.BBBBBBBBBBBBBBBBBBBBBBB.
.BBBBBBBBBBBBBBBBBBBBBBB.
BBBBBBBBBBBBBBBBBBBBBBBBB
BbBBBbBBBBBbBBBBBbBBBbBBB`,`
....BBBBBBBBBBBBBBBBB....
...BBBBBBBBBBBBBBBBBBB...
...BBBBBBBBBBBBBBBBBBB...
..BBBBBBBBBBBBBBBBBBBB...
..BBBBBBBBBBBBBBBBBBBB...
.BBBBBBBBBBBBBBBBBBBBBB..
.BBBBBBBBBBBBBBBBBBBBBB..
BBBBBBBBBBBBBBBBBBBBBBB..
BBBBBBBBBBBBBBBBBBBBBBBB.
BBBBBBBBBBBBBBBBBBBBBBBB.
BBBBBBBBBBBBBBBBBBBBBBBBB
.BBBBBBBBBBBBBBBBBBBBBBBB
.BBbBBBbBBBBBbBBBBbBBBbBB`] },
wings: { at: 'belly', a: [15, 11], z: 'back', doc: 'white flapping wings', f: [`
.www.......................www.
wwwwww...................wwwwww
wlwwwwww...............wwwwwwlw
.wlwwwwww.............wwwwwwlw.
..wlwwwww.............wwwwwlw..
...wlwwww.............wwwwlw...`,`
...............................
...............................
...wwwwww.............wwwwww...
.wwwwwwww.............wwwwwwww.
wwwlwwwww.............wwwwwlwww
wwlwlwwww.............wwwwlwlww
.wl.wlwww.............wwwlw.lw.`] },
// —— 手里 ——
coffee: { at: 'handR', a: [1, 4], grip: [[0, 2]], stiff: 1, doc: 'white coffee mug', f: [`
wwwwww..
wnnnnwll
wwwwww.l
wwwwwwll
lwwwww..`] },
book: { at: 'belly', a: [7, 2], z: 'hold', hands: 'both', grip: [[0, 5], [13, 5]], doc: 'open book held in front', f: [`
BBBBBBBBBBBBBB
BwwwwwBBwwwwwB
BwlllwBBwlllwB
BwwwwwBBwwwwwB
BwlllwBBwlllwB
BwwwwwBBwwwwwB
BBBBBBBBBBBBBB`] },
paper: { at: 'belly', a: [4, 3], z: 'hold', hands: 'both', grip: [[0, 5], [8, 5]], doc: 'sheet of paper with text', f: [`
wwwwwwwl.
wgggwwwwl
wwwwwwwww
wggggggww
wwwwwwwww
wgggggwww
wwwwwwwww
wggggwwww
wwwwwwwww`] },
phone: { at: 'handR', a: [1, 5], grip: [[0, 3]], stiff: 1, doc: 'smartphone', f: [`
kkkkk
kbbbk
kbibk
kbbbk
kbbbk
kkkkk`] },
laptop: { at: 'world', a: [0, 5], keys: 0, doc: 'thin black laptop seen from the side, already open on the floor. Clawd at x -5 with do "type", laptop at dx 4. (do "laptop" brings its own)', f: [`
.........@
........@@
.......@@.
......@@..
.....@@...
@@@@@@....`] },
desk: { at: 'world', a: [10, 16], keys: -3, doc: 'desk with keyboard and monitor to his right; use do "type". Put Clawd at x -12 and the desk at dx 5', f: [`
...........KKKKKKKKKKKKKK
...........KmmmmmmmmmmmMK
...........KmbiiMGGGMMMMK
...........KmMMMMMMMMMMMK
...........KmMpPPMiiiMMMK
...........KmMMyyyyMMMMMK
...........KmMMMMMMMMMMMK
...........KmbiMGGGGGMMMK
...........KMMMMMMMMMMMMK
...........dKKKKKKKKKKKKK
................KdK......
..wlwlwlwl.....KKKKK.....
otttttttttttttttttttttttn
nnnnnnnnnnnnnnnnnnnnnnnnN
.NnN................NnN..
..nN................nN...
..nN................nN...
..NN................NN...`,`
...........KKKKKKKKKKKKKK
...........KmmmmmmmmmmmMK
...........KmMpPPMiiiMMMK
...........KmMMyyyyMMMMMK
...........KmMMMMMMMMMMMK
...........KmbiMGGGGGMMMK
...........KmMMMMMMMMMMMK
...........KmbiiiMyyMwMMK
...........KMMMMMMMMMMMMK
...........dKKKKKKKKKKKKK
................KdK......
..lwlwlwlw.....KKKKK.....
otttttttttttttttttttttttn
nnnnnnnnnnnnnnnnnnnnnnnnN
.NnN................NnN..
..nN................nN...
..nN................nN...
..NN................NN...`] },
guitar: { at: 'belly', a: [8, 6], z: 'hold', hands: 'both', tap: 2, stiff: 1, grip: [[5, 7], [16, 3]], doc: 'acoustic guitar across the belly; one hand strums, the other holds the neck', f: [`
...................NN.
..................NKNK
.................nN.K.
...............onN....
.............onN......
..yyyo..yyo.nN........
.yYyyyoyyyyoNo........
.yyyyyyNNNyoO.........
.yyyynNkkNooO.........
.oyyyyyNNyoO..........
..ooyyyyooO...........
...OOOOOO.............`] },
mic: { at: 'handR', a: [1, 5], z: 'hold', grip: [[1, 4]], stiff: 1, doc: 'microphone', f: [`
.ddd
dgdd
.ddd
.KK.
.KK.
.KK.`] },
flower: { at: 'handR', z: 'hold', grip: [[3, 11]], doc: 'pink flower on a stem', f: [`
..PP...
.PPpPP.
PpPYppP
.pYYOpp
PppOppu
.pp.pu.
...e...
.G.e...
GGee.G.
..EeGG.
...e...
...e...
...e...
...E...`] },
bouquet: { at: 'belly', a: [5, 3], z: 'hold', hands: 'both', grip: [[1, 6], [9, 6]], doc: 'flower bouquet held in front', f: [`
..pp..yy...
.pPpryyYy..
.pppRrryybb
rrrpprrbbib
.rryyprrbb.
..eepppee..
...ttttt...
....ttt....
...ttttt...`] },
balloon: { at: 'handR', a: [3, 16], z: 'hold', grip: [[3, 14]], doc: 'red balloon on a string', f: [`
..rrrr..
.rrwrrr.
rrwrrrrr
rrrrrrrr
rrrrrrrr
.rrrrrr.
..rrrr..
...RR...
...g....
...g....
....g...
....g...
...g....
...g....
...g....
...g....
...g....`] },
umbrella: { at: 'handR', z: 'hold', grip: [[9, 16]], doc: 'big open umbrella, shaft in the fist (use armR raise)', f: [`
.........g.........
......iiibbbB......
....iiibbbbbbBB....
...iibbbbbbbbbBB...
..iibbbbibbbbbbBB..
.iibbbbibbbBbbbbBB.
.ibbbbbibbbBbbbbBB.
ibbbbbbibbbBbbbbbBB
ib.bbbb.bgb.bbBB.BB
b...bb...g...BB...B
.........g.........
.........g.........
.........g.........
.........d.........
.........g.........
.........g.........
.........d.........
.........n.........
.........n.........
.........n.n.......
.........NN........`] },
sword: { at: 'handR', z: 'hold', grip: [[3, 15]], stiff: 1, doc: 'raised steel sword', f: [`
...w...
..wwl..
..wwg..
..wig..
..wig..
..wig..
..wig..
..wig..
..wig..
..wig..
..wig..
..wig..
.ywlgO.
yYyyyOO
...n...
...N...
...n...
...N...
..yOO..`] },
wand: { at: 'handR', z: 'hold', grip: [[3, 11]], stiff: 1, doc: 'magic wand with star', f: [`
...Y...
...Y...
.yYwYy.
YYwwwYO
.yYwYO.
..yYO..
..O.O..
...k...
...k...
...m...
...k...
...k...
...m...
...w...`] },
sparkler: { at: 'handR', a: [3, 9], z: 'hold', grip: [[3, 8]], stiff: 1, doc: 'burning sparkler', f: [`
...y...
.y...y.
...w...
y.wYw.y
...w...
.y.k.y.
...k...
...k...
...k...
...k...`,`
.......
..y.y..
.y.w.y.
..wYw..
.y.w.y.
..yky..
...k...
...k...
...k...
...k...`] },
flag: { at: 'handR', a: [0, 15], z: 'hold', grip: [[0, 13]], stiff: 1, doc: 'waving orange flag on a pole', f: [`
g.###.......
g######..###
g###########
g###w#w#####
g####w######
g###w#w#####
g######..###
g.###.......
g...........
g...........
g...........
g...........
g...........
g...........
g...........
g...........`,`
g......###..
g##..#######
g###########
g####w#w####
g#####w#####
g####w#w####
g##..#######
g......###..
g...........
g...........
g...........
g...........
g...........
g...........
g...........
g...........`] },
magnifier: { at: 'handR', z: 'hold', grip: [[2, 12]], stiff: 1, doc: 'magnifying glass', f: [`
.....KKKK....
...KKiiiiKK..
..KiiwwiiibK.
..KiwwiiiibK.
.KiiwiiiiibbK
.KiiiiiiiibbK
..KiiiiiibbK.
..KiiiibbbK..
...KKbbbKK...
...ddKKK.....
..on.........
.oon.........
onn..........
nnN..........
nN...........`] },
hammer: { at: 'handR', z: 'hold', grip: [[4, 10]], stiff: 1, doc: 'hammer', f: [`
.lllllll..
lggggggdd.
ggggggdddd
.dddddKK..
...on.....
...on.....
...on.....
...on.....
...onN....
...onN....
...onN....
...rrN....
...rrN....`] },
pan: { at: 'handR', a: [0, 2], z: 'hold', grip: [[1, 2]], stiff: 1, doc: 'frying pan with egg', f: [`
......wwyyww..
......wwyyww..
nnnnkkkkkkkkkk
.....kkkkkkkk.`] },
pizza: { at: 'handR', a: [1, 4], grip: [[0, 3]], stiff: 1, doc: 'pizza slice', f: [`
tttttttt
tyyryyyt
.yyyyry.
.yryyy..
..yyy...
...y....`] },
burger: { at: 'handR', a: [2, 4], grip: [[0, 3]], stiff: 1, doc: 'hamburger', f: [`
..ttttt..
.ttYtttt.
eeeeeeeee
NNNNNNNNN
yyyyyyyyy
.ttttttt.`] },
boba: { at: 'handR', a: [1, 6], grip: [[0, 5]], stiff: 1, doc: 'bubble tea', f: [`
....p..
....p..
wwwwwww
ltttttl
ltttttl
ltttttl
lkttktl
.lktkl.
.lllll.`] },
icecream: { at: 'handR', a: [2, 8], z: 'hold', grip: [[3, 7]], doc: 'ice cream cone', f: [`
..PPP..
.PPwPP.
.PPPPP.
wwwwwww
.wwwww.
.ttttt.
..tnt..
..ttt..
...t...`] },
dumbbell: { at: 'handR', a: [6, 3], z: 'hold', grip: [[6, 2]], stiff: 1, doc: 'dumbbell', f: [`
.KK.......KK.
KKK.......KKK
KKKgggggggKKK
KKK.......KKK
.KK.......KK.`] },
barbell: { at: 'head', a: [16, 5], z: 'hold', hands: 'both', stiff: 1, grip: [[7, 4], [25, 4]], doc: 'heavy barbell; both hands hold the bar. On the floor use at world dy 0; overhead dy 19 (the arms follow by themselves)', f: [`
..rPu.......................rPu..
..rru.......................rru..
Kdrru.......................rruKd
KKrru.......................rruKK
KKrruddlllllllllllllllllllddrruKK
KKrruggddddddddddddddddddddgrruKK
KKrru.......................rruKK
..rru.......................rru..
..ruu.......................ruu..`] },
paintbrush: { at: 'handR', a: [1, 8], z: 'hold', grip: [[1, 6]], stiff: 1, doc: 'paint brush', f: [`
.bb
bbb
bbb
.gg
.nn
.nn
.nn
.nn
.nn`] },
fishingrod: { at: 'handR', a: [0, 12], z: 'hold', grip: [[1, 11]], stiff: 1, doc: 'fishing rod with line', f: [`
..............n.
...........nnn.g
.........nn....g
.......nn......g
......n........g
.....n.........g
....n..........g
...n...........g
..n............g
.n.............g
.n.............g
n..............g
n.............rr
..............ww`] },
gift: { at: 'belly', z: 'hold', hands: 'both', a: [5, 4], grip: [[0, 6], [11, 6]], doc: 'wrapped gift box', f: [`
..YY..yy....
.Yy.YyO.O...
..yyyyOO....
iibbYybbbbBB
ibbbYybbbbbB
YYYYYyyyyyOO
ibbbYybbbbbB
ibbbYybbbbbB
bbbbyObbbbBB
BBBBOOBBBBBm`] },
cake: { at: 'belly', a: [7, 4], z: 'hold', hands: 'both', grip: [[0, 6], [14, 6]], seq: [0, 1], doc: 'birthday cake held in front; frames 0,1 burning (default), 2 flames blown sideways, 3 candles out: switch with seq', f: [`
...y...y...y...
...w...b...w...
...w...b...w...
.wwwwwwwwwwwww.
.wPPwwPPwwPPww.
.PPPPPPPPPPPPP.
.wwwwwwwwwwwww.
.PPPPPPPPPPPPP.
lllllllllllllll`,`
...O...y...O...
...w...b...w...
...w...b...w...
.wwwwwwwwwwwww.
.wPPwwPPwwPPww.
.PPPPPPPPPPPPP.
.wwwwwwwwwwwww.
.PPPPPPPPPPPPP.
lllllllllllllll`,`
.....yO..yO.yO.
...w...b...w...
...w...b...w...
.wwwwwwwwwwwww.
.wPPwwPPwwPPww.
.PPPPPPPPPPPPP.
.wwwwwwwwwwwww.
.PPPPPPPPPPPPP.
lllllllllllllll`,`
...l...l...l...
...K...K...K...
...w...b...w...
.wwwwwwwwwwwww.
.wPPwwPPwwPPww.
.PPPPPPPPPPPPP.
.wwwwwwwwwwwww.
.PPPPPPPPPPPPP.
lllllllllllllll`] },
// —— 场景 ——
ball: { at: 'world', doc: 'soccer ball', f: [`
..www..
.wkkww.
wwkkwww
kwwwwkk
kwwwwkw
.wwkww.
..lll..`,`
..www..
.wwwkw.
kkwwwww
kwwkkww
wwwkkwk
.kwwww.
..lll..`] },
cloud: { at: 'feet', z: 'front', doc: 'flying cloud he stands on', f: [`
..........wwwww.............
...wwww.wwwwwwwwwwww........
..wwbbbwwwwbbbbwwwwwww......
.wwbwwwbwwbwwwwbwwwwwwww....
.wwbwbwbwwbwbbwbwwwiiwwww...
wwwwwbbwwwwwbwwbwwwwwiiwwww.
wwiiwwwwwiiwwbbwwiiwwwwwiiww
.iiiiiiiiiiiiiiiiiiiiiiiiii.
...bbbbbbbbbbbbbbbbbbbbb....`,`
.........wwwwww.............
....www.wwwwwwwwwww.........
..wwbbbwwwwbbbbwwwwwwww.....
.wwbwwwbwwbwwwwbwwwwwwwww...
wwwbwbwbwwbwbbwbwwiiwwwww...
.wwwwbbwwwwwbwwbwwwwiiwwwww.
wwwiiwwwwwiiwbbwwwiiwwwwiiww
.iiiiiiiiiiiiiiiiiiiiiiiiii.
....bbbbbbbbbbbbbbbbbbbb....`] },
rocket: { at: 'feet', a: [9, 2], doc: 'small rocket he rides (use y for height)', f: [`
rr.................
rrwwwwwwwwwwwww....
.rwwwwwwwwwbbwwrr..
.OwwwwwwwwwbbwwrrrR
.rllllllllllllllrr.
rrlllllllllllll....
rr.................`] },
skateboard: { at: 'feet', a: [10, -1], doc: 'skateboard under his feet (set y:4)', f: [`
B...................B
.BBBBBBBBBBBBBBBBBBB.
...ww...........ww...
...ww...........ww...`] },
kart: { at: 'feet', a: [15, 8], doc: 'race kart in front of him, official racing-gif style', hands: 'R', grip: [[24, 2]], stiff: 1, f: [`
..........................KK....
........................KK......
www...............wwww..KK......
www####ww########wwwwwwwwwww....
www####www#w#wwwwwwwwwwwww##ww..
.kkkk#####w#wwwwwwwkkkkww##wwww.
kdKKdk####wwwwwwwwkdKKdk#wwwwwww
kKwwKkddddddddddddkKwwKkdddddddd
kKwwKk............kKwwKk........
.kkkk..............kkkk.........`,`
..........................KK....
........................KK......
www...............wwww..KK......
www####ww########wwwwwwwwwww....
www####www#w#wwwwwwwwwwwww##ww..
.kkkk#####w#wwwwwwwkkkkww##wwww.
kKwKdk####wwwwwwwwkKwKdk#wwwwwww
kdKKwkddddddddddddkdKKwkdddddddd
kwKKdk............kwKKdk........
.kkkk..............kkkk.........`] },
sofa: { at: 'world', z: 'back', doc: 'sofa behind him', f: [`
...BBBBBBBBBBBBBBBBBBBBBBBB...
..BBbbbbbbbbbbbBbbbbbbbbbbBB..
..BBbbbbbbbbbbbBbbbbbbbbbbBB..
..BBbbbbbbbbbbbBbbbbbbbbbbBB..
BBBBbbbbbbbbbbbBbbbbbbbbbbBBBB
BbbBbbbbbbbbbbbBbbbbbbbbbbBbbB
BbbBBBBBBBBBBBBBBBBBBBBBBBBbbB
BbbBbbbbbbbbbbbbbbbbbbbbbbBbbB
BBBBBBBBBBBBBBBBBBBBBBBBBBBBBB
.NN........................NN.`] },
bed: { at: 'world', doc: 'blanket and bed end covering his lower body', f: [`
..bbbbbbbbbbbbbbbbbbbbbbbbb...
.bbbibbbbibbbbibbbbibbbbibbb..
.bbbbbbbbbbbbbbbbbbbbbbbbbbb..
nbbibbbbibbbbibbbbibbbbibbbbnn
nnnnnnnnnnnnnnnnnnnnnnnnnnnnnn
NNNNNNNNNNNNNNNNNNNNNNNNNNNNNN
nn..........................nn`] },
tree: { at: 'world', z: 'back', doc: 'round tree', f: [`
.....eeeeee.....
...eeeeeeeeee...
..eeeEeeeeeeee..
.eeeeeeeeeEeeee.
eeeeeeeeeeeeeeee
eeeEeeeeEeeeeeee
.eeeeeeeeeeeEee.
.EEeeeeeeeeeEEE.
...EEEEEEEEEE...
......nnN.......
......nnN.......
......nnN.......
......nnN.......
......nnN.......`] },
xmastree: { at: 'world', z: 'back', doc: 'Christmas tree with blinking lights', f: [`
.......y.......
......yyy......
.......y.......
......eee......
.....eereE.....
....eeeeeeE....
.....eeeee.....
....eyeeeeE....
...eeeeebeeE...
..eeeeeeeeeeE..
....eeereee....
...eeeeeeeeE...
..ebeeeeeyeeE..
.eeeeereeeeeeE.
EEEEEEEEEEEEEEE
......nnN......
......nnN......`,`
.......w.......
......yyy......
.......w.......
......eee......
.....eeyeE.....
....eeeeeeE....
.....eeeee.....
....ereeeeE....
...eeeeeyeeE...
..eeeeeeeeeeE..
....eeebeee....
...eeeeeeeeE...
..eyeeeeereeE..
.eeeeebeeeeeeE.
EEEEEEEEEEEEEEE
......nnN......
......nnN......`] },
palm: { at: 'world', z: 'back', doc: 'palm tree', f: [`
...eee...eee....
.eeeeee.eeeeee..
ee..eeeeeee..ee.
e..eeeeeeeee..e.
..eee.nnneee....
..ee..nNn..ee...
..e...nn....e...
......nN........
.....nn.........
.....nN.........
.....nn.........
....nnN.........
....nn..........
....nN..........
....nnN.........
...nnnN.........
...nnnNN........`] },
campfire: { at: 'world', doc: 'campfire', f: [`
....r....
...rO....
...OOr...
..rOyOr..
..OyYyO..
..OyYyO..
.NnnyNnn.
nnNNnnNNn`,`
.....r...
....Or...
...rOO...
..rOyOO..
..OyyyO..
..OYYyr..
.NnnyNnn.
nnNNnnNNn`] },
pumpkin: { at: 'world', doc: 'jack-o-lantern', f: [`
.....EE.....
..OOOEEOOO..
.OOrOOOOrOO.
OOYYOOOOYYOO
OOYYOOOOYYOO
OOrOOYYOOrOO
OOYOOOOOOYOO
OOOYYYYYYOOO
.OOrOYYOrOO.
..OOOOOOOO..`] },
moon: { at: 'world', z: 'back', doc: 'crescent moon (use dx/dy to put it in the sky)', f: [`
...YYYY..
..YYY....
.YYY.....
.YYY.....
.YYY.....
.YYYY...Y
..YYYYYY.
...YYYY..`] },
sun: { at: 'world', z: 'back', doc: 'sun (use dx/dy)', f: [`
.....y.....
.y.......y.
...yyyyy...
..yyYYyyy..
..yYYyyyy..
y.yYyyyyy.y
..yyyyyyy..
..yyyyyyy..
...yyyyy...
.y.......y.
.....y.....`] },
planet: { at: 'world', z: 'back', doc: 'ringed planet (use dx/dy)', f: [`
......VVVV....y
....VVvvVVVVyy.
...VvvVVVVVyV..
...VvVVVVyyVV..
...VVVVyyVVVV..
...VVyyVVVVVV..
..yyVVVVVVVV...
.y...VVVVVV....`] },
star: { at: 'world', z: 'back', doc: 'gold star', f: [`
....y....
....y....
...yYy...
yyyYYyyyy
.yyyyyyy.
..yyyyy..
..yy.yy..
.yy...yy.`] },
heart: { at: 'world', doc: 'big pixel heart', f: [`
..ppp...ppp..
.pPPpp.ppppp.
pPPppppppppRp
pPpppppppppRp
pppppppppppRp
.ppppppppppp.
..ppppppppp..
...ppppppp...
....ppppp....
.....ppp.....
......p......`] },
gravehill: { at: 'world', z: 'back', doc: 'round moon surface / hill he stands on', f: [`
..............llllllllllllllllllll..............
........llllllllllgggglllllllllllllllll.........
....lllllllllllllllggllllllllllggggglllllll.....
.llllllgggllllllllllllllllllllllggglllllllllll..
llllllllllllllllllllllllllllllllllllllllllllllll`] },
fish: { at: 'world', doc: 'blue fish', f: [`
...bbbb...b
.bbbbbbb.bb
bkbbiibbbb.
bbbbiibbbb.
.bbbbbbb.bb
...bbbb...b`] },
cat: { at: 'world', doc: 'small grey cat sitting', f: [`
g..g......
gggg......
kgkg.....g
gggg.....g
.ggggggg.g
.gggggggg.
.gggggggg.
.gg.gg.gg.`] },
duck: { at: 'world', doc: 'rubber duck', f: [`
..yyy....
.yykyy...
OOyyyy..y
..yyy..yy
.yyyyyyyy
.yyyYYyyy
.yyyyyyy.
..OOOOO..`] },
bug: { at: 'world', doc: 'little software bug', f: [`
.k....k.
..kKKk..
k.KKKK.k
.KrKKrK.
kKKKKKKk
.KrKKrK.
k.KKKK.k`,`
..k..k..
..kKKk..
.kKKKKk.
kKrKKrKk
.KKKKKK.
kKrKKrKk
..KKKK..`] },
terminal: { at: 'world', z: 'back', doc: 'big dark terminal window, stands behind him', f: [`
kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk
krkykekkkkkkkkkkkkkkkkkkkkkkkkkk
kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk
k#kkwwwwkwwkkkkkkkkkkkkkkkkkkkkk
kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk
kkkkeeekeeeeekkkkkkkkkkkkkkkkkkk
kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk
kkkkgggggkggkgggkkkkkkkkkkkkkkkk
kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk
k#kkbbbbkkkkkkkkkkkkkkkkkkkkkkkk
kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk
kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk
kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk`] },
bulb: { at: 'head', a: [4, 12], doc: 'lit light bulb above the head', f: [`
...yyy...
..yYwYy..
.yYwYYyy.
.yYYYYyy.
.yyYYyyy.
..yyyyy..
...ggg...
...ddd...
....d....`] },
};
if (typeof module !== 'undefined' && module.exports) module.exports = P; else root.CLAWD_PROPS = P;
})(typeof self !== 'undefined' ? self : globalThis);
