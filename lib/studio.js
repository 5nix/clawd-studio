/* 一句话 -> 剧本 -> 文件。命令行用这里；网页的同一流程在 web/app.js。 */
const fs = require('fs'), path = require('path');
const C = require('../web/engine.js'), Life = require('../web/life.js'), Brain = require('../web/brain.js');
const { complete, parseScript } = require('./llm.js'), P = require('./png.js');
const WORKS = process.env.CLAWD_WORKS || path.join(__dirname, '..', 'works');

function check(script) { const R = C.render(script), m = Life.check(C, script); return { R, warn: R.warn, life: m.en, lifeZh: m.zh, seconds: m.sec, drawings: m.drawings }; }

async function generate(cfg, { req, cur, look, deep }, on = {}) {
  const ask = async (prompt, images, deep) => { const s = parseScript(await complete(cfg, { prompt, images, deep }, on)); C.render(s); return s; };
  if (look) return ask(Brain.buildPrompt(req, cur, true, check(cur).life), [P.contact(C.render(cur)).toString('base64')]);
  let s = await ask(Brain.buildPrompt(req, cur || null, false, null));
  if (deep && !cur) { // 自查：体检没过就带着问题重排一遍，更好才采用
    const a = check(s);
    if (a.life.length) { on.onPhase && on.onPhase('体检发现' + a.lifeZh.join('、') + '，正在重排'); try { const s2 = await ask(Brain.buildPrompt(req, s, true, a.life, true), undefined, true); if (check(s2).life.length <= a.life.length) s = s2; } catch (e) { if (e.code === 'cancelled') throw e; } }
  }
  return s;
}

const FORMATS = ['gif', 'png', 'svg', 'sheet', 'contact', 'json'];
function exportAll(script, base, { formats = ['gif', 'json'], size = 480, bg, frame } = {}) {
  const R = C.render(script), back = bg === undefined ? R.bg : bg, scale = Math.max(1, Math.round(size / R.W)), i = frame === undefined ? Math.floor(R.frames.length / 2) : Math.max(0, Math.min(R.frames.length - 1, frame));
  fs.mkdirSync(path.dirname(path.resolve(base)), { recursive: true });
  return formats.map(f => {
    const [ext, data] = { gif: () => ['gif', Buffer.from(C.gif(R, scale, back))], png: () => ['png', P.png(R, [R.frames[i]], { scale: 20, back })], svg: () => ['svg', C.svg(R, i, back)], sheet: () => ['sheet.png', P.strip(R, back)], contact: () => ['contact.png', P.contact(R)], json: () => ['json', JSON.stringify(script, null, 1)] }[f]();
    const file = `${base}.${ext}`; fs.writeFileSync(file, data); return file;
  });
}

// —— 作品：works/<id>.json，网页和命令行共用 ——
const okId = id => /^[\w-]{1,64}$/.test(id), fileOf = id => path.join(WORKS, id + '.json');
const works = {
  list() { if (!fs.existsSync(WORKS)) return []; return fs.readdirSync(WORKS).filter(f => f.endsWith('.json')).map(f => { try { const v = JSON.parse(fs.readFileSync(path.join(WORKS, f), 'utf8')); return { id: f.slice(0, -5), prompt: String(v.prompt || ''), script: typeof v.script === 'string' ? JSON.parse(v.script) : v.script, at: +v.at || 0 }; } catch { return null; } }).filter(w => w && w.script && Array.isArray(w.script.beats)).sort((a, b) => b.at - a.at); },
  save(prompt, script, id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at = Date.now()) { if (!okId(id)) throw new Error('作品编号不对'); fs.mkdirSync(WORKS, { recursive: true }); fs.writeFileSync(fileOf(id), JSON.stringify({ prompt: String(prompt).slice(0, 2000), at, script }, null, 1) + '\n'); return id; },
  remove(id) { if (!okId(id)) throw new Error('作品编号不对'); fs.rmSync(fileOf(id), { force: true }); },
};
module.exports = { generate, check, exportAll, works, FORMATS, WORKS };
