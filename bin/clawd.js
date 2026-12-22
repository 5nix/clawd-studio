#!/usr/bin/env node
const fs = require('fs'), path = require('path'), { parseArgs } = require('util');
const ROOT = path.join(__dirname, '..'), envFile = [path.join(process.cwd(), '.env'), path.join(ROOT, '.env')].find(f => fs.existsSync(f)); if (envFile) process.loadEnvFile(envFile);
const { config } = require('../lib/llm.js'), S = require('../lib/studio.js'), Brain = require('../web/brain.js'), PRE = require('../web/presets.js');
const HELP = `Clawd 片场

要模型（先配好 .env）
  clawd make "一句话"              生成，默认存 GIF 和剧本到 out/
  clawd edit 剧本.json "怎么改"     在原剧本上改
  clawd look 剧本.json             让模型看着分镜图自己挑毛病再改
  clawd serve [--port 5180]        打开网页版

不要模型（coding agent 用这些）
  clawd guide "一句话" [--from 剧本.json]   打印写剧本的完整说明书
  clawd kit                       列出现成素材：表演积木、配角、布景、道具
  clawd check 剧本.json            体检：手有没有碰到道具、哪里僵
  clawd render 剧本.json           把剧本导出成文件
  clawd local "一句话"             不用模型，按关键词拼一版
  clawd list                      列出示例和作品，编号可以代替“剧本.json”

选项
  -o, --out 路径      输出文件名，不带扩展名
  -f, --format 列表   ${S.FORMATS.join(',')}（默认 gif,json）
  --size 480          GIF 边长，取 48 的倍数
  --bg 颜色           如 #ffffff；写 none 强制透明
  --frame 10          png/svg 取第几帧（每秒 24 帧）
  --prompt "一句话"   render --save 时记下原话
  --no-deep           不自查（默认体检没过就重拍一遍）
  --save              render/local 时也存进“我的作品”（make/edit/look 默认存，--no-save 关掉）`;
const die = m => { console.error(m); process.exit(1); };

function load(ref) {
  if (!ref) die('缺少剧本文件或编号。');
  if (fs.existsSync(ref)) { let v; try { v = JSON.parse(fs.readFileSync(ref, 'utf8')); } catch (e) { die(`${ref} 不是有效的 JSON：${e.message}`); } const s = v.script ? (typeof v.script === 'string' ? JSON.parse(v.script) : v.script) : v; if (!Array.isArray(s.beats) || !s.beats.length) die(ref + ' 里没有 beats，不是剧本。'); return { script: s, prompt: v.prompt || s.title || '', name: path.basename(ref).replace(/\.json$/, '') }; }
  const w = /^\d+$/.test(ref) ? PRE[+ref] : S.works.list().find(w => w.id === ref); if (!w) die(`找不到 ${ref}。用 clawd list 看编号。`);
  return { script: w.script, prompt: w.prompt, name: w.script.title || ref };
}

async function main() {
  let a; try { a = parseArgs({ allowPositionals: true, allowNegative: true, options: { out: { type: 'string', short: 'o' }, format: { type: 'string', short: 'f' }, size: { type: 'string' }, bg: { type: 'string' }, frame: { type: 'string' }, from: { type: 'string' }, prompt: { type: 'string' }, port: { type: 'string' }, deep: { type: 'boolean' }, save: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } }); } catch (e) { die(e.message + '\n\n' + HELP); }
  const o = a.values, [cmd, x, y] = a.positionals; if (!cmd || o.help || cmd === 'help') return console.log(HELP);
  const formats = o.format ? o.format.split(',').map(s => s.trim()) : undefined, bad = (formats || []).filter(f => !S.FORMATS.includes(f)); if (bad.length) die(`不认识的格式：${bad.join('、')}`);
  if (o.bg && o.bg !== 'none' && !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(o.bg)) die('颜色写成 #ffffff 这样。');
  const num = k => { if (o[k] === undefined) return; const n = +o[k]; if (!Number.isInteger(n) || n < 0) die(`--${k} 要写整数。`); return n; };
  const finish = (script, prompt, save) => {
    const base = o.out ? o.out.replace(/\.(gif|png|svg|json)$/, '') : path.join('out', (script.title || 'clawd').replace(/[\\/:*?"<>|\s]+/g, '-'));
    for (const f of S.exportAll(script, base, { formats, size: num('size'), bg: o.bg === 'none' ? null : o.bg, frame: num('frame') })) console.log(f);
    const c = S.check(script), notes = [...c.warn, ...c.lifeZh]; if (notes.length) console.error('体检：' + notes.join('；'));
    if (save) console.error('已存进“我的作品”：' + S.works.save(prompt, script));
  };
  const model = async (job, prompt) => {
    const cfg = config(); if (!cfg.ready) die(cfg.why); let last = 0; const t0 = Date.now(), tty = process.stderr.isTTY;
    console.error(`${cfg.model} 正在写剧本…`);
    const s = await S.generate(cfg, { ...job, deep: o.deep !== false }, { onPhase: m => console.error(m), onText: t => { if (tty && Date.now() - last > 300) { last = Date.now(); process.stderr.write(`\r已写 ${t.length} 字符，${Math.round((last - t0) / 1000)} 秒 `); } } });
    if (tty) process.stderr.write('\n'); finish(s, prompt, o.save !== false);
  };
  switch (cmd) {
    case 'make': if (!x) die('先写一句话，例如：clawd make "骑着扫把送信"'); return model({ req: x }, x);
    case 'edit': { const w = load(x); if (!y) die('再写一句要怎么改。'); return model({ req: y, cur: w.script }, w.prompt + '；' + y); }
    case 'look': { const w = load(x); return model({ req: w.prompt, cur: w.script, look: true }, w.prompt); }
    case 'guide': if (!x) die('先写一句话。'); return console.log(Brain.buildPrompt(x, o.from ? load(o.from).script : null));
    case 'kit': { const C = require('../web/engine.js'), K = require('../web/kit.js'), M = K.menu(), row = (n, t) => console.log('  ' + n.padEnd(14) + t), needs = { prop: '（要写 prop）', who: '（要写 who）', held: '（手里要有东西，或写 prop）' };
      console.log('表演积木  {"use":"名字"}'); M.blocks.forEach(b => row(b.name, b.zh + (needs[b.need] || ''))); console.log('布景  "set":"名字"'); M.sets.forEach(s => row(s.name, s.zh));
      console.log('配角  "who":"名字"'); Object.entries(C.SPR).filter(([, v]) => v.cast).forEach(([k, v]) => row(k, v.doc)); console.log('道具  "prop":"名字"\n  ' + Object.keys(C.SPR).filter(k => !C.SPR[k].cast).join(' ')); console.log('现成小故事'); K.STORIES.forEach(s => console.log('  ' + s.prompt)); return; }
    case 'check': { const c = S.check(load(x).script); console.log(JSON.stringify({ seconds: c.seconds, drawings: c.drawings, contact: c.warn, life: c.life, ok: !c.warn.length && !c.life.length }, null, 1)); return; }
    case 'render': { const w = load(x); if (!o.out && fs.existsSync(x)) o.out = path.join('out', w.name); return finish(w.script, o.prompt || w.prompt, o.save); }
    case 'local': { if (!x) die('先写一句话。'); const s = Brain.local(x), k = s.known; delete s.known; if (!k) console.error('没认出关键词，先让他站着。'); return finish(s, x, o.save); }
    case 'list': console.log('示例'); PRE.forEach((p, i) => console.log(`  ${i}\t${p.script.title}\t${p.prompt}`)); console.log('我的作品'); S.works.list().forEach(w => console.log(`  ${w.id}\t${w.script.title}\t${w.prompt}`)); return;
    case 'serve': { const cfg = config(), port = num('port') ?? 5180; const srv = await require('../lib/server.js').serve(cfg, { port }).catch(e => die(e.code === 'EADDRINUSE' ? `端口 ${port} 被占用，换一个：clawd serve --port ${port + 1}` : e.message)); console.log(`打开 http://localhost:${srv.address().port}`); console.log(cfg.ready ? `模型：${cfg.model}（${cfg.kind} 协议）` : `${cfg.why} 现在只能播示例、手改剧本和按关键词拼装。`); return; }
    default: die(`不认识的命令：${cmd}\n\n${HELP}`);
  }
}
main().catch(e => die(e.detail || e.message));
