/* 调大模型。两种协议：Anthropic Messages、OpenAI Chat Completions。都用流式，零依赖，方便接各种兼容服务。 */
const { doc } = require('../web/brain.js');
const OFFICIAL = 'https://api.anthropic.com', trim = u => u.replace(/\/+$/, '');

function config(env = process.env) {
  const ant = env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN, oai = env.OPENAI_API_KEY || env.OPENAI_BASE_URL;
  const kind = (env.CLAWD_PROVIDER || (ant ? 'anthropic' : oai ? 'openai' : '')).toLowerCase();
  if (!kind) return { ready: false, why: '还没配置模型。复制 .env.example 为 .env，填上 API 密钥。' };
  if (!['anthropic', 'openai'].includes(kind)) return { ready: false, why: 'CLAWD_PROVIDER 只能是 anthropic 或 openai。' };
  const base = trim(kind === 'anthropic' ? env.ANTHROPIC_BASE_URL || OFFICIAL : env.OPENAI_BASE_URL || 'https://api.openai.com/v1');
  const official = base.replace(/\/v1$/, '') === OFFICIAL, model = env.CLAWD_MODEL || (kind === 'anthropic' && official ? 'claude-opus-5-6' : '');
  if (kind === 'anthropic' && !ant) return { ready: false, why: '缺少 ANTHROPIC_API_KEY。' };
  if (kind === 'openai' && !oai) return { ready: false, why: '缺少 OPENAI_API_KEY。' };
  if (!model) return { ready: false, why: '还没写模型名，请在 .env 里设置 CLAWD_MODEL。' };
  return { ready: true, kind, base, official, model, deep: env.CLAWD_MODEL_DEEP || model, key: kind === 'anthropic' ? env.ANTHROPIC_API_KEY || '' : env.OPENAI_API_KEY || '', token: env.ANTHROPIC_API_KEY ? '' : env.ANTHROPIC_AUTH_TOKEN || '', max: +env.CLAWD_MAX_TOKENS || 32000, maxSet: !!env.CLAWD_MAX_TOKENS, images: env.CLAWD_VISION !== '0', effort: env.CLAWD_EFFORT || (kind === 'anthropic' && official && /^claude-(opus|sonnet|haiku|fable)-5/.test(model) ? 'high' : '') }; // 想得浅，剧本就单薄
}
const fail = (code, detail) => Object.assign(new Error(detail || code), { code, detail });

function request(c, { prompt, images = [], deep }) {
  const model = deep ? c.deep : c.model;
  if (c.kind === 'anthropic') {
    const head = doc(), split = c.official && prompt.startsWith(head); // 说明书每次都一样，单独成块，官方接口可以缓存
    const text = split ? [{ type: 'text', text: head, cache_control: { type: 'ephemeral' } }, { type: 'text', text: prompt.slice(head.length) }] : [{ type: 'text', text: prompt }];
    const pics = images.map(data => ({ type: 'image', source: { type: 'base64', media_type: 'image/png', data } }));
    return { url: c.base.replace(/\/v1$/, '') + '/v1/messages', headers: { 'anthropic-version': c.official ? '2026-10-21' : '2023-06-01', ...(c.token ? { authorization: 'Bearer ' + c.token } : { 'x-api-key': c.key }) },
      body: { model, max_tokens: c.max, stream: true, ...(c.effort ? { output_config: { effort: c.effort } } : {}), messages: [{ role: 'user', content: [...text, ...pics] }] } };
  }
  const content = images.length ? [{ type: 'text', text: prompt }, ...images.map(d => ({ type: 'image_url', image_url: { url: 'data:image/png;base64,' + d } }))] : prompt;
  return { url: c.base + '/chat/completions', headers: c.key ? { authorization: 'Bearer ' + c.key } : {},
    body: { model, stream: true, ...(c.effort ? { reasoning_effort: c.effort } : {}), messages: [{ role: 'user', content }], ...(c.maxSet ? { [/^https:\/\/api\.openai\.com/.test(c.base) ? 'max_completion_tokens' : 'max_tokens']: c.max } : {}) } };
}

async function* events(body) { // SSE -> JSON
  const dec = new TextDecoder(); let buf = '';
  const parse = line => { if (!line.startsWith('data:')) return; const d = line.slice(5).trim(); if (d && d !== '[DONE]') { try { return JSON.parse(d); } catch { /* 忽略心跳等杂行 */ } } };
  for await (const chunk of body) { buf += dec.decode(chunk, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { const v = parse(buf.slice(0, i).trim()); buf = buf.slice(i + 1); if (v) yield v; } }
  const v = parse(buf.trim()); if (v) yield v;
}

/* 返回模型写出的全文。onText 收到的是到目前为止的全文。 */
async function complete(c, input, { onText, signal } = {}) {
  if (!c.ready) throw fail('no_config', c.why);
  const q = request(c, input); let res, text = '', stop = '';
  try {
    res = await fetch(q.url, { method: 'POST', headers: { 'content-type': 'application/json', ...q.headers }, body: JSON.stringify(q.body), signal });
    if (!res.ok) {
      const raw = (await res.text()).slice(0, 2000); let m = raw; try { const j = JSON.parse(raw); m = j.error?.message || j.message || raw; } catch { /* 不是 JSON */ }
      m = `${res.status}：${String(m).slice(0, 300)}`;
      throw res.status === 401 || res.status === 403 ? fail('bad_key', '密钥无效或没有权限，' + m) : res.status === 429 ? fail('rate_limited', '请求太频繁或额度用完了，' + m) : fail('api_error', '模型接口报错 ' + m);
    }
    for await (const e of events(res.body)) {
      if (e.error) throw fail(e.error.type === 'overloaded_error' ? 'rate_limited' : 'api_error', '模型接口中途报错：' + (e.error.message || JSON.stringify(e.error)).slice(0, 300));
      const d = c.kind === 'anthropic' ? (e.type === 'content_block_delta' && e.delta?.text) || '' : e.choices?.[0]?.delta?.content || '';
      stop = (c.kind === 'anthropic' ? e.delta?.stop_reason : e.choices?.[0]?.finish_reason) || stop;
      if (d) { text += d; onText && onText(text); }
    }
  } catch (e) {
    if (signal?.aborted) throw fail('cancelled', '已停止。');
    if (e.code && e.detail) throw e;
    throw fail('network', `连不上 ${new URL(q.url).host}：${e.cause?.message || e.message}`);
  }
  if (stop === 'refusal' || stop === 'content_filter') throw fail('refused', '模型不方便画这个，换个说法试试。');
  if (stop === 'max_tokens' || stop === 'length') throw fail('invalid_json', '剧本太长被截断了，把 CLAWD_MAX_TOKENS 调大再试。');
  if (!text.trim()) throw fail('empty_completion', '模型没有返回内容。');
  return text;
}

function parseScript(text) { // 容忍前后多余的话和代码围栏
  const t = text.replace(/<think>[\s\S]*?<\/think>/g, ''), a = t.indexOf('{'), b = t.lastIndexOf('}');
  let s; try { s = JSON.parse(t.slice(a, b + 1)); } catch { throw fail('invalid_json', '模型写的剧本不是完整的 JSON，请再试一次。'); }
  if (!s || !Array.isArray(s.beats) || !s.beats.length) throw fail('invalid_json', '模型写的剧本里没有动作，请再试一次。');
  return s;
}
module.exports = { config, complete, parseScript, request, fail };
