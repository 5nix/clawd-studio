/* 一句话 -> 剧本。buildPrompt 给 Claude；local 是不联网的关键词拼装。 */
(function (root) {
const C = root.Clawd || require('./engine.js'), KIT = root.ClawdKit || require('./kit.js'), PRE = root.CLAWD_PRESETS || require('./presets.js');

function doc() {
  const M = KIT.menu(), actors = Object.entries(C.SPR).filter(([, v]) => v.cast), lib = Object.entries(C.SPR).filter(([, v]) => !v.cast).map(([k, v]) => { const r = v.frames[0]; return `${k} (${Math.max(...r.map(s => s.length))}x${r.length}, ${v.at}): ${v.doc}`; }).join('\n');
  const ex = [4, 10, 12].map(i => `Request: ${PRE[i].prompt}\n${JSON.stringify(PRE[i].script)}`).join('\n\n');
  // 创作优先：积木放在最后当备用。2026-12 用真实模型对比过，放在开头会让它只会拼装
  return `You are the pixel animator for Clawd, the little orange block mascot of Claude Code. Turn the request into one animation script in JSON. A renderer draws Clawd himself from official measurements; you direct him, place props, and draw any prop that is missing.

WHOSE WORLD THIS IS
Clawd lives inside the screen. There are no humans in his world: never draw a person, a face with skin, a hand with an arm, a family, a boss or a customer. The one human is the viewer, outside the screen, looking in. So Clawd plays to us: he glances at us, gets caught by us, shows off to us. When the viewer acts, show only the trace of it: a cone of light landing on him ("beam", dark bg), a mouse arrow that pokes, drags or drops things ("cursor"), a hand pointer that pets him ("pethand"), always at his side or above, never over his eyes, a dialog window ("popup"). What the story says must be on screen: if our light finds him, the beam prop is there for exactly those beats and gone afterwards.
When the request names a person, translate it: "caught by the boss / the owner" = our light finds him; "a customer, a fan" = he offers it to us, towards the viewer; "somebody steals it" = a small masked critter, or our cursor drags it away. 
Choose who Clawd is playing with; both kinds are equally good, and you may mix them:
- WITH US: whenever the story has a role for somebody who looks for him, catches him, watches, teases, feeds, helps, rewards, orders or interrupts him, that somebody is the viewer. Play it boldly and make it the engine of the joke, not a decoration: the light sweeps, misses him, comes back; the arrow is stolen, ridden, bribed, hugged; he hands us the second controller. "I" or "me" in the request is always the viewer.
- WITH A THING: whenever the trouble comes from an object, food, weather, a sport or his own clumsiness, that thing is his partner: it gets the acting, the twist and the last laugh (the swing comes back for him, the dumpling hops away with him inside). He may still glance at us.
Other creatures: at most one companion, always a small non-human creature, and only when the joke needs it.

STAGE
48x48 pixels. Holds are pose to pose; everything is drawn at 12 fps; the renderer adds the one or two in-betweens, the crouch before a jump, the landing and the follow-through of props by itself. x=0 is the stage centre, up is positive y and dy. The ground is 4 px above the bottom edge. Clawd is 24 wide with arms (body 16) and 16 tall, so there are 12 px free on each side and 28 px above him. Text and props outside the stage are cut off.

STYLE (official, do not break)
- Clawd is always orange, and his face is only two black eyes. Never draw a mouth, nose, blush, eyebrows, pincers or an outline on him. Eating means food going to the front of his face; talking means "say"; feelings come from eyes, pose, motion and fx.
- Flat blocks, no gradients, whole pixels. Light comes from the upper right, shade on the left and bottom, one shade step per colour. Rim light (q) only on a dark bg, one pixel wide. Shade reds with u, blues with m, oranges with O: shadows shift hue, they do not go grey. Props are chunky: 3-10 px in the hand, 16 px wide for hats, up to 30 px for scenery.
- Movement is pose to pose: wind up (crouch 160-250 ms), snap (80 ms), hold the key pose (330-900 ms), settle. Travel frames 80 ms. Calm loops of 1-3 s, stories of 3-7 s. Vary the holds; an even rhythm looks dead. Include a blink (eyes "closed", 80 ms) in quiet moments.
- Look exactly like the official films. Measured there: his body is always 16 wide and 11-13 tall. He never gets wider, thinner, flatter or bent. A crouch only pulls the legs in; a jump only lengthens them. A tilt is one pixel. In a held pose nothing moves except a blink.
- The boldness is elsewhere: in the idea, in a prop that arrives half-formed from behind him and unfolds in three drawings, in a helmet that swallows his eyes, in him leaving the frame, in timing (a 900 ms freeze after an 80 ms snap). Restraint in the body, surprise in the staging.
- Vary the micro-shapes: raise one arm and not the other, dip one leg, tilt 1 before a turn, eyes closed on the wind-up and open on the pop. Never repeat the same silhouette and the same hold length in two neighbouring beats.
- ACT IT FIRST. Before any beat, decide in "acting" what he wants, what goes wrong or surprises him, and what each part of him does. A living film has these, a dead one skips them:
  1 thought: his eyes go to the thing, or he winks (windup), before the body moves.
  2 wind-up: the opposite way, lopsided, one arm high and one low.
  3 arrival: a prop comes in folded or smeared and changes shape 2-4 times before it is itself. Draw 3-4 frames for it (seq, every 2), do not scale one picture.
  4 reaction: 80-160 ms of delight, fright or pride (yay, eyes big) before he gets to work.
  5 commitment: the whole body takes the job's posture: legs "dig" and a turn for effort, tiptoe (bob 2) for reaching, a slump for boredom. Never do a job standing at attention.
  6 work loop: 3 uneven drawings, not A-B-A-B; the hands take turns; the thing answers every touch (jumps 1 px, sheds a crumb, flickers, gets smaller).
  7 a break in the pattern: a pause, a glance at us, a slip.
  8 way out: he puts it away or uses it up; it does not blink out of existence.
  Use the ones the idea needs. Legs and eyes must act as much as the arms.
- READABILITY, learned from failed takes:
  Name the one moment the request is about and stage it big: at least 400 ms, nothing in front of it, the cause touching the effect (a spray starts at the bottle mouth and ends ON his face, drawn as one sprite at "face" in 2-3 frames; not a generic fx beside him).
  A thrown thing is 6-7 px, high contrast, and takes 250-420 ms to cross the stage. Things that matter are never under 5 px.
  A costume must change his silhouette or cover a real area of him (a hood, a full hat, a cape), not lie as a strip on top of his head. To dress the forehead or face draw a sprite 16-18 wide, at "head" with "dy" negative so that it overlaps the top rows; keep rows 2-4 of his body open for the eyes.
  Baskets, trays and bags hang at handL/handR by their handle or stay lower than 6 px below the eyes; tall things never sit at "belly".
  Desks, decks and counters: at most 9 px high, or lift him behind them with y 4-6. With headphones or a big hat show a raised arm with "raise", not "up".
  If the idea truly needs another one, make it one small critter (see CAST) and let it react to him.
  A gag needs a payoff: the thing comes back, lands on somebody, or was the wrong thing.
- Heavy things move late and slowly and push his legs in; light things lead and flutter.
- The loop must close: the last beat leads into the first (same position, or off-stage).
- Be witty and specific: give the idea a small story with a beginning, a surprise and a reaction.

SCRIPT
{"acting": one or two sentences in Chinese per your plan above (what he wants, the turn, how legs, eyes and the prop play along), "title": short Chinese title, "bg": optional palette key or #hex (use "k" for night or space, otherwise leave out for transparent), "ground": optional palette key for a floor strip,
 "colors": optional {"0".."9": "#hex"} for extra colours,
 "rim": optional {"side":"L"|"R"|"T","color":palette key} light edge on Clawd for night scenes,
 "sprites": {"name": [frame, frame...]} or {"name": {"frames": [...], "grip": [[x,y]]}}, each frame is an array of equal-length strings, one character per pixel,
 "beats": [...], "props": [...], "fx": [...]}

BEAT: {"ms":160, pose...}. A pose field stays in force until a later beat changes it, so reset what you changed.
 do: ready-made official motion: ${C.DO.join(', ')}. With "times" (1-12). walk/run/hop travel from the previous x to this beat's x and face that way. wave, jump, peek and laptop play once. laptop is the whole official scene: he winks, gropes behind his back, flings a laptop open over his head, cheers, pounces, types ("times" = typing length), stuffs it away; add no laptop prop to it. type is only the hunched typing loop, for a desk or an open laptop prop; it also serves any other busy-hands job in front of him (kneading, polishing, sorting, digging). windup = the sly one-eye wink while one hand gropes behind him, use it before he pulls out ANY prop. yay = a quick cheer, use it right after the prop appears. Pose fields in the same beat override the motion.
 x (-60..60), y height off the ground (0..28), view: ${C.VIEWS.join(', ')} (right/left are three-quarter turns; use them for anything facing a prop)
 arms, or armL / armR (screen left / right): ${C.ARMS.join(', ')}
   side=default, low, down, mid=diagonal up, up=both straight over the head, raise=hand high beside the head (hold a tall thing), fwd=forward at waist (type, hold), reach=long point, shrug, hip, chin=thinking, belly=hugging something, cover=hands over eyes
 eyes: ${C.EYES.join(', ')}
 legs: ${C.LEGS.join(', ')}
 crouch 0..5 (legs shorter; 2=wind-up, 4=legs gone), stretch 0..3 (1=body one taller, more=longer legs), bob 0..2 (longer legs), tilt -1..1 (that side of the head up), lean -2..2, lookX -2..2, lookY -1..3, rot 0|90|180|270 (lying down, handstand; arms "up" + rot 180 + y 4 is a handstand), hide true (not on stage)
 tween:true glides x,y,lean,crouch over this beat instead of snapping. say: "HI!" blue speech bubble, up to 9 of A-Z 0-9 !?.+-/:<>*♥ ; "" removes it. Every word inside the picture is English, whatever language the request is in: bubbles, and also signs, screens, labels and books you draw (a sign reads DON'T PRESS). Translate the idea into one or two short words; "title" and "acting" stay in the language of the request.

PROP: {"s": sprite name, "at": anchor, "dx","dy", "z": "front"|"hold"|"back", "from","to": beat indexes (0-based, inclusive), "flip", "rot": 90 steps, "every": ticks per sprite frame, "seq": [frame order], "path": [[beatPosition,dx,dy],...] moves it (these ARE its positions: leave out "dx","dy" when you give a path), linear between keys, beatPosition may be fractional, "arc": px of hop between keys, "enter": ${C.ENTER.join("|")} and "exit": pop|cut (how it appears; default is toss from behind him),
 "hands": "L"|"R"|"both"|"none" (his arms reach out and hold it), "tap": 1-4 (hands type or drum on it)}
 CONTACT: whatever he uses must touch his hands. Things at handL/handR sit in the fist by their grip. Two-handed library things (barbell, guitar, book, gift, cake, bouquet...) already pull both arms to them, also when they move along a path, so do not set arms for them. For your own sprites give the grip pixels: "sprites":{"cello":{"frames":[...],"grip":[[x,y],[x,y]]}} (pixel inside the sprite from its top left; two points for two hands) and "hands":"both" on the prop. An arm reaches about 15 px from the shoulder; keep things closer than that. Use "hands":"none" for beats where he lets go.
 Anchors: head (bottom of a hat sits on top of the head), face (eyes), belly, body, feet, handL, handR follow Clawd; world is fixed to the ground at the stage centre. A sprite is placed by its bottom centre unless it is in the library. The stage is 48 wide, so at "world" dx runs from -24 to 24: a 12 px wide thing is fully visible up to dx 17, a companion stands well at dx 12 to 15. Library sprites know their own anchor, so usually write only {"s":"crown"}. To make something fly or move by itself use at:"world" with a path. To hand it over, end one prop and start another on the next beat.
 Never cover his eyes, except with glasses or a mask.

FX: "name" or {"t": name, "at": anchor, "dx","dy","from","to","color": palette key}: ${C.FX.join(', ')}. Use one or two, only while they mean something.

PALETTE: ${C.PAL_DOC}

LIBRARY (name (size, anchor): what)
${lib}

CAST, ready actors with idle 0, walk 1-2, happy 3 and startled 4 frames, facing left: ${actors.map(([k, v]) => `${k} (${v.doc})`).join(', ')}. Place them like props at "world" and switch drawings with seq, e.g. {"s":"pup","at":"world","dx":15,"seq":[1,0,2,0],"path":[...]}. Use one only when the story cannot work with Clawd and the viewer alone.

Draw the heart of the scene yourself, in the states the story needs (closed, opening, open; raw, done; small wave, huge wave), even if something similar is in the library. A library thing is for the side roles. For anything not in the library: clear silhouette first, 2-4 colours, a light and a shade tone, two frames if it should flicker or move. Count the characters so rows are equal.

SPARE PARTS (optional, usually zero or one per script)
Finished generic clips for a passage that is NOT what the request is about: a quick entrance, a sulk at the end. Put {"use": name, "prop", "who", "say"} in "beats" where a beat would stand; from/to/path indexes then count it as one beat. They look the same in every film, so they can never be the main moment, the joke or the payoff, and a script made mostly of them is a failed take. First direct the film as if they did not exist; then replace a passage only if a clip does exactly that. ${M.blocks.map(b => `${b.name} (${b.doc}${b.need === 'prop' ? '; needs prop' : b.need === 'who' ? '; needs who' : ''})`).join('; ')}.
"set": one word for a stock background (${M.sets.map(s => s.name).join(', ')}). Only when that place is really where it happens; an indoor scene is better served by a bg colour and one object you draw. No set and a transparent background is the official look.

EXAMPLES
${ex}

Known characters: hint at them with a prop or a colour on original costume pieces; do not copy a copyrighted costume exactly.
Reply with only the JSON object.`;
}
function buildPrompt(req, cur, look, notes, blind) {
  const nt = notes && notes.length ? ` Measured on the rendered frames against the official films: ${notes.map((n, i) => `(${i + 1}) ${n}`).join('; ')}. Fix each one through acting that suits the story, not by adding random twitches.` : '';
  if (look && blind) return doc() + `\n\nCURRENT SCRIPT\n${JSON.stringify(cur)}\n\nThis is a first pass for the request: ${JSON.stringify(req)}. Direct it again so that it comes alive.${nt} Keep what works. Return the whole script.`;
  let s = doc() + '\n\n';
  if (cur) s += `CURRENT SCRIPT\n${JSON.stringify(cur)}\n\n`;
  if (look) return s + `The attached image is a contact sheet of the current script, frames in reading order, for the request: ${JSON.stringify(req)}. Look at it as a strict pixel-art director. Find what does not read: eyes covered, props floating or detached from the hand, neighbouring poses that look alike, a body that moves while it should hold still, muddy silhouettes, things cut off by the edge, key poses too short, a dull idea. Fix those.${nt} Return the whole improved script.`;
  return s + (cur ? `Change the current script as asked and keep everything else: ${JSON.stringify(req)}. Return the whole script.` : `Request: ${JSON.stringify(req)}`);
}

// —— 离线拼装 ——
const ACT = [
  [/跳舞|舞蹈|蹦迪|dance/i, { beats: [{ do: 'dance', eyes: 'happy' }] }],
  [/睡|困|打盹|sleep/i, { beats: [{ ms: 1000, crouch: 3, eyes: 'closed', arms: 'low' }, { ms: 1000, crouch: 4 }], fx: ['zzz'] }],
  [/笔记本|掏电脑|laptop/i, { beats: [{ ms: 332, x: -5 }, { do: 'laptop', times: 5 }, { ms: 166 }] }],
  [/敲代码|编程|写代码|打字|电脑|工作|加班|上班|code|typing/i, { beats: [{ do: 'type', times: 6, x: -12 }, { ms: 330, view: 'right', eyes: 'closed' }, { do: 'type', times: 4, eyes: 'normal' }], props: [{ s: 'desk', dx: 5, every: 4 }] }],
  [/飞|超人|超级英雄|fly/i, { beats: [{ ms: 330, y: 12, view: 'right', lean: 2, armR: 'reach', armL: 'low', legs: 'dangle' }, { ms: 330, y: 14 }, { ms: 330, y: 15 }, { ms: 330, y: 14 }], fx: ['warp'] }],
  [/倒立|handstand/i, { beats: [{ ms: 250, rot: 180, y: 4, arms: 'up' }, { ms: 250, lean: 1 }, { ms: 250, lean: 0 }, { ms: 250, lean: -1 }] }],
  [/翻跟头|空翻|后空翻|flip/i, { beats: [{ ms: 330 }, { ms: 160, crouch: 2 }, { ms: 80, crouch: 0, y: 8, arms: 'up' }, { ms: 80, y: 13, rot: 90 }, { ms: 80, y: 15, rot: 180 }, { ms: 80, y: 11, rot: 270 }, { ms: 80, y: 4, rot: 0 }, { ms: 160, y: 0, crouch: 3, arms: 'low' }, { ms: 750, crouch: 0, arms: 'up', eyes: 'happy' }], fx: [{ t: 'burst', from: 8, to: 8 }] }],
  [/转圈|旋转|spin/i, { beats: [{ do: 'spin', times: 2 }, { ms: 500 }] }],
  [/跑|冲|追|run/i, { beats: [{ do: 'run', times: 6 }], fx: ['warp', 'dust'] }],
  [/散步|走路|走|逛|walk/i, { beats: [{ do: 'walk', times: 6 }] }],
  [/探头|偷看|躲|peek/i, { beats: [{ do: 'peek' }] }],
  [/跳|蹦|jump/i, { beats: [{ ms: 330 }, { do: 'jump' }, { ms: 330 }] }],
  [/挥手|打招呼|你好|再见|hello|wave/i, { beats: [{ ms: 330 }, { do: 'wave' }, { ms: 660 }] }],
  [/想|思考|疑惑|think/i, { beats: [{ ms: 750, armR: 'chin', tilt: 1, lookY: -1 }, { ms: 80, eyes: 'closed' }, { ms: 750, eyes: 'normal', tilt: -1 }], fx: ['question'] }],
  [/灵感|点子|idea/i, { beats: [{ ms: 750, armR: 'chin' }, { ms: 80, crouch: 1 }, { ms: 1000, crouch: 0, armR: 'raise', eyes: 'happy' }], props: [{ s: 'bulb', from: 2, to: 2, dy: 2 }], fx: [{ t: 'sparkle', from: 2, to: 2 }] }],
  [/摇头|拒绝|不要|no\b/i, { beats: [{ do: 'shake', times: 3 }, { ms: 400 }] }],
  [/点头|同意|yes/i, { beats: [{ do: 'nod', times: 3 }, { ms: 400 }] }],
  [/举重|杠铃|举铁|weightlift/i, JSON.parse(JSON.stringify(PRE.find(p => /^举重/.test(p.prompt)).script))],
  [/冷|发抖|害怕|怕|cold/i, { beats: [{ do: 'shiver', times: 8, arms: 'belly', eyes: 'squint' }] }],
  [/庆祝|胜利|成功|加油|欢呼|cheer/i, { beats: [{ do: 'cheer', times: 5 }], fx: ['confetti'] }],
  [/摇滚|甩头|rock/i, { beats: [{ do: 'headbang', times: 5 }], fx: ['notes'] }],
  [/喝醉|晕|头晕|dizzy/i, { beats: [{ ms: 250, eyes: 'x', lean: 2 }, { ms: 250, lean: 0 }, { ms: 250, lean: -2 }, { ms: 250, lean: 0 }], fx: ['dizzy'] }],
];
const WEAR = [[/圣诞(?!树)|santa/i, 'santahat'], [/厨师|做饭|炒菜|烹饪/, 'chefhat'], [/皇冠|国王|女王|王子|公主/, 'crown'], [/魔法|巫师|法师|魔术/, 'wizardhat'], [/礼帽|绅士/, 'tophat'], [/棒球帽|鸭舌帽/, 'cap'], [/毛线帽|冬天/, 'beanie'], [/牛仔/, 'cowboy'], [/毕业|博士|学士/, 'gradcap'], [/安全帽|工地|施工/, 'hardhat'], [/宇航|太空|航天|月球/, 'helmet'], [/天使/, 'halo'], [/天使|翅膀/, 'wings'], [/恶魔|魔鬼/, 'horns'], [/兔/, 'bunnyears'], [/猫耳|猫娘|装猫/, 'catears'], [/耳机|听歌|音乐/, 'headphones'], [/墨镜|太阳镜|酷/, 'sunglasses'], [/眼镜|学者|老师/, 'glasses'], [/海盗/, 'eyepatch'], [/超人|英雄|披风/, 'cape'], [/超级英雄|面具/, 'mask'], [/围巾/, 'scarf'], [/领结/, 'bowtie'], [/发芽|小草|盆栽/, 'sprout'], [/生日|派对/, 'partyhat']];
const HOLD = [[/咖啡|喝茶|热茶/, 'coffee'], [/看书|读书|学习|阅读/, 'book', 'low'], [/论文|报纸|文件/, 'paper', 'low'], [/手机/, 'phone'], [/吉他/, 'guitar', 'fwd'], [/唱歌|麦克风|K歌/i, 'mic', 'chin'], [/花束|表白|求婚/, 'bouquet', 'belly'], [/送花|拿花|一朵花/, 'flower'], [/气球/, 'balloon'], [/伞/, 'umbrella', 'raise'], [/剑|骑士|勇士/, 'sword', 'raise'], [/魔法|魔杖|法师/, 'wand', 'raise'], [/仙女棒|烟花/, 'sparkler', 'raise'], [/旗/, 'flag', 'raise'], [/放大镜|侦探|搜索|寻找/, 'magnifier'], [/锤/, 'hammer', 'raise'], [/煎|炒|做饭|厨师/, 'pan', 'fwd'], [/披萨/, 'pizza'], [/汉堡/, 'burger'], [/奶茶/, 'boba'], [/冰淇淋|雪糕/, 'icecream'], [/哑铃|健身/, 'dumbbell', 'raise'], [/画画|画家/, 'paintbrush'], [/钓鱼/, 'fishingrod'], [/礼物/, 'gift', 'low'], [/蛋糕|生日/, 'cake', 'low']];
const PLACE = [[/足球|踢球/, { s: 'ball', dx: 17, every: 3 }], [/云/, { s: 'cloud', dy: -3 }, { y: 10, legs: 'tuck' }], [/火箭/, { s: 'rocket', dy: -4 }, { y: 12, legs: 'none', view: 'right' }], [/滑板/, { s: 'skateboard' }, { y: 4, view: 'right' }], [/赛车|开车|卡丁车/, { s: 'kart', at: 'world', every: 1 }, { y: 2, x: -3, legs: 'none', view: 'right' }], [/沙发/, { s: 'sofa' }, { y: 2, legs: 'sit' }], [/床|被子/, { s: 'bed' }], [/圣诞树/, { s: 'xmastree', dx: 15, every: 5 }], [/海边|沙滩|椰/, { s: 'palm', dx: -14 }], [/森林|公园|树下/, { s: 'tree', dx: 15 }], [/篝火|露营|烤火/, { s: 'campfire', dx: 17 }], [/南瓜|万圣/, { s: 'pumpkin', dx: 17 }], [/小猫|猫咪|撸猫/, { s: 'cat', dx: 18 }], [/鸭/, { s: 'duck', dx: 18 }], [/bug|虫/i, { s: 'bug', dx: 17, every: 2 }], [/鱼/, { s: 'fish', dx: 17 }], [/太空|月球|宇航/, { s: 'planet', dx: -13, dy: 31 }], [/终端|terminal/i, { s: 'terminal', dy: 8 }]];
const MOOD = [[/开心|高兴|快乐|幸福|笑/, 'happy'], [/难过|伤心|哭|委屈|失恋/, 'sad', 'tears'], [/生气|愤怒|怒/, 'angry', 'steam'], [/惊讶|震惊|吓/, 'big', 'exclaim'], [/累|疲惫|无语/, 'half', 'sweat'], [/享受|陶醉/, 'bliss'], [/眨眼/, 'winkR', 'sparkle']];
const FXR = [[/爱心|喜欢|爱|表白|求婚/, 'hearts'], [/雨/, 'rain'], [/雪|圣诞|冬/, 'snow'], [/樱花|花瓣|春/, 'petals'], [/落叶|秋/, 'leaves'], [/星空|太空|宇航|夜|月球/, 'stars'], [/彩带|生日|派对/, 'confetti'], [/唱歌|音乐|吉他|听歌/, 'notes'], [/泡泡|洗澡/, 'bubbles'], [/着火|燃烧|火焰/, 'fire'], [/金币|发财|有钱|暴富/, 'coins'], [/黑客|矩阵/, 'code'], [/闪亮|闪闪|魔法/, 'sparkle'], [/汗|紧张/, 'sweat']];
function local(req) {
  const hit = PRE.find(p => p.prompt === req); if (hit) return JSON.parse(JSON.stringify(hit.script));
  const near = KIT.story(req); if (near) return { ...JSON.parse(JSON.stringify(near.script)), known: true };
  const s = { title: req.replace(/[，。,.!！?？].*$/, '').slice(0, 12), beats: null, props: [], fx: [] };
  const a = ACT.find(r => r[0].test(req)); let known = !!a;
  if (a) { const c = JSON.parse(JSON.stringify(a[1])); s.beats = c.beats; s.props = c.props || []; s.fx = c.fx || []; }
  else s.beats = [{ do: 'bounce', times: 3 }, { ms: 80, eyes: 'closed' }, { ms: 580, eyes: 'normal' }];
  const base = {};
  const head = new Set(['head']); let hatted = false;
  for (const [r, n] of WEAR) if (r.test(req)) { const at = C.SPR[n].at; if (at === 'head') { if (hatted) continue; hatted = true; } s.props.push({ s: n }); known = true; }
  for (const [r, n, arm] of HOLD) if (r.test(req)) { s.props.push({ s: n }); base.armR = arm || 'side'; if (arm === 'low' || arm === 'belly') base.armL = arm; known = true; break; }
  for (const [r, p, pose] of PLACE) if (r.test(req)) { s.props.push({ ...p }); Object.assign(base, pose || (p.dx > 0 && !a ? { x: -7, view: 'right' } : {})); known = true; }
  for (const [r, e, fx] of MOOD) if (r.test(req)) { base.eyes = e; if (fx) s.fx.push(fx); known = true; break; }
  for (const [r, f] of FXR) if (r.test(req)) { if (!s.fx.some(x => (x.t || x) === f)) s.fx.push(f); known = true; }
  if (/夜|星空|太空|宇航|月球|黑客|矩阵/.test(req)) s.bg = 'k';
  const say = req.match(/说\s*[“"「:：]?\s*([A-Za-z0-9!? ]{1,9})/); if (say) { base.say = say[1].trim(); known = true; }
  s.beats[0] = { ...s.beats[0], ...base }; if (base.eyes) s.beats.forEach((b, i) => { if (i && b.eyes === 'normal') b.eyes = base.eyes; });
  s.known = known; return s;
}
const api = { doc, buildPrompt, local };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Brain = api;
})(typeof self !== 'undefined' ? self : globalThis);
