/* 浏览器端适配器：
   1. 在 claude.ai 页面里打开时 window.claude 已存在，本文件什么都不做。
   2. 在纯静态网页或本地服务运行时，支持用户在浏览器里配置自己的 API Key（BYOK 直连），
      未配置浏览器 Key 时自动回退到本地服务（.env）。 */
(function () {
  if (window.claude) return;

  const IS_HTTP = location.protocol === 'http:' || location.protocol === 'https:';
  const STORE_KEY = 'clawd-byok-v1';
  const PKCE_KEY = 'clawd-or-pkce';
  const H = { 'content-type': 'application/json', 'x-clawd': '1' };

  const EFFORTS = [
    { id: '', label: '默认' },
    { id: 'none', label: '关闭' },
    { id: 'low', label: '低' },
    { id: 'medium', label: '中' },
    { id: 'high', label: '高' },
    { id: 'xhigh', label: '极高' },
    { id: 'max', label: '最大' },
  ];
  const EFFORT_IDS = new Set(EFFORTS.map(e => e.id));

  const PRESETS = [
    {
      id: 'deepseek',
      name: 'DeepSeek',
      kind: 'openai',
      base: 'https://api.deepseek.com/v1',
      model: 'deepseek-flash',
      models: ['deepseek-flash', 'deepseek-v4-pro', 'deepseek-chat', 'deepseek-reasoner'],
      vision: true,
      keyUrl: 'https://platform.deepseek.com/api_keys',
      keyHint: 'sk-...',
      note: 'deepseek-flash 即 V4.1-Flash-1214，自动命中前缀缓存，单张约 ¥0.02~0.04',
    },
    {
      id: 'openrouter',
      name: 'OpenRouter',
      kind: 'openai',
      base: 'https://openrouter.ai/api/v1',
      model: 'deepseek/deepseek-v4.1-flash-1214',
      models: [
        'deepseek/deepseek-v4.1-flash-1214',
        'anthropic/claude-sonnet-5.6',
        'anthropic/claude-opus-5.6',
        'google/gemini-helium',
        'google/gemini-4-neon',
        'openai/gpt-6.3-astra',
      ],
      vision: true,
      oauth: true,
      liveModels: true,
      keyUrl: 'https://openrouter.ai/keys',
      keyHint: 'sk-or-v1-...',
      note: '支持一键 OAuth 授权免粘贴，统一透传各家最新模型与思考等级',
    },
    {
      id: 'anthropic',
      name: 'Claude',
      kind: 'anthropic',
      base: 'https://api.anthropic.com',
      model: 'claude-sonnet-5-6',
      models: ['claude-sonnet-5-6', 'claude-opus-5-6', 'claude-haiku-5-5', 'claude-fable-5-2'],
      vision: true,
      keyUrl: 'https://console.anthropic.com/settings/keys',
      keyHint: 'sk-ant-...',
      note: '说明书按 Claude 调优，自动开启官方直连、自适应思考与 Prompt Caching',
    },
    {
      id: 'openai',
      name: 'OpenAI',
      kind: 'openai',
      base: 'https://api.openai.com/v1',
      model: 'gpt-6.3-astra',
      models: ['gpt-6.3-astra', 'gpt-6.2-astra-pro', 'gpt-6.2-sol', 'gpt-6.2-cyber'],
      vision: true,
      keyUrl: 'https://platform.openai.com/api-keys',
      keyHint: 'sk-...',
      note: '原生支持浏览器直连与 reasoning_effort 思考等级',
    },
    {
      id: 'gemini',
      name: 'Gemini',
      kind: 'openai',
      base: 'https://generativelanguage.googleapis.com/v1beta/openai',
      model: 'gemini-helium',
      models: ['gemini-helium', 'gemini-4-neon', 'gemini-4-carbon', 'gemini-4-hydrogen'],
      vision: true,
      keyUrl: 'https://aistudio.google.com/apikey',
      keyHint: 'AIza...',
      note: '通过 Google OpenAI 兼容接口直连',
    },
    {
      id: 'custom',
      name: '自定义',
      kind: 'openai',
      base: '',
      model: '',
      models: [],
      vision: true,
      keyUrl: '',
      keyHint: '可选（如本地 Ollama 可留空）',
      note: '任意兼容 OpenAI 或 Anthropic 的接口与端口（需允许浏览器 CORS）',
    },
  ];
  const presetOf = id => PRESETS.find(p => p.id === id) || PRESETS[0];
  const trim = u => String(u || '').trim().replace(/\/+$/, '');
  const normalizeBase = (u, kind) => {
    const s = trim(u);
    if (!s) return '';
    return kind === 'anthropic'
      ? s.replace(/\/v1\/messages$/i, '').replace(/\/messages$/i, '').replace(/\/v1$/i, '')
      : s.replace(/\/chat\/completions$/i, '');
  };
  const fail = (code, detail) => Object.assign(new Error(detail || code), { code, detail });

  // —— 本地存储（支持 localStorage / sessionStorage，按服务商分槽记忆） ——
  function readStore() {
    let raw = null, sessionOnly = false;
    try {
      raw = sessionStorage.getItem(STORE_KEY);
      if (raw) sessionOnly = true;
      else raw = localStorage.getItem(STORE_KEY);
    } catch {}
    if (!raw) return { active: '', sessionOnly: false, profiles: {} };
    try {
      const v = JSON.parse(raw);
      return {
        active: typeof v.active === 'string' ? v.active : '',
        sessionOnly: !!v.sessionOnly || sessionOnly,
        profiles: v.profiles && typeof v.profiles === 'object' ? v.profiles : {},
      };
    } catch {
      return { active: '', sessionOnly: false, profiles: {} };
    }
  }
  function writeStore(st) {
    try {
      localStorage.removeItem(STORE_KEY);
      sessionStorage.removeItem(STORE_KEY);
      const target = st.sessionOnly ? sessionStorage : localStorage;
      target.setItem(STORE_KEY, JSON.stringify(st));
    } catch {}
  }

  let store = readStore();
  const listeners = new Set();
  const notify = () => listeners.forEach(fn => { try { fn(); } catch {} });

  function getProfile(id) {
    const p = presetOf(id);
    const saved = store.profiles[p.id] || {};
    return {
      id: p.id,
      kind: saved.kind === 'anthropic' || saved.kind === 'openai' ? saved.kind : p.kind,
      base: saved.base !== undefined ? saved.base : p.base,
      model: saved.model !== undefined ? saved.model : p.model,
      deepModel: saved.deepModel || '',
      effort: EFFORT_IDS.has(saved.effort) ? saved.effort : '',
      key: saved.key || '',
      vision: saved.vision !== undefined ? !!saved.vision : p.vision,
    };
  }
  function isReadyProfile(cfg) {
    if (!cfg || !trim(cfg.base) || !String(cfg.model || '').trim()) return false;
    if (cfg.id === 'custom') return true; // 自定义接口允许本地 Ollama 无密钥
    return !!String(cfg.key || '').trim();
  }
  function activeConfig() {
    if (!store.active) return null;
    const cfg = getProfile(store.active);
    return isReadyProfile(cfg) ? cfg : null;
  }

  // —— 本地服务探测（存在 npm start 后端时自动作为兜底与作品库） ——
  const api = async (p, o) => {
    const r = await fetch(p, o);
    const ct = r.headers.get('content-type') || '';
    const v = ct.includes('application/json') ? await r.json().catch(() => null) : null;
    if (!r.ok) throw new Error((v && v.detail) || r.status);
    if (v === null) throw new Error('服务返回的不是有效的 JSON');
    return v;
  };
  const probeServer = async () => {
    if (!IS_HTTP) return null;
    try {
      const r = await fetch('/api/status', { headers: { accept: 'application/json' } });
      if (!r.ok) return null;
      const ct = r.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return null;
      const v = await r.json();
      return v && typeof v === 'object' ? v : null;
    } catch {
      return null;
    }
  };
  const serverStatus = probeServer();
  let resolvedServer = null;
  serverStatus.then(s => { resolvedServer = s; notify(); });

  // —— 浏览器直连 LLM 协议（复用与 lib/llm.js 一致的 Anthropic / OpenAI SSE 解析） ——
  function buildRequest(cfg, { prompt, images = [], deep, stream = true, maxTokens, ignoreEffort = false }) {
    const base = normalizeBase(cfg.base, cfg.kind);
    const model = (deep && cfg.deepModel) ? cfg.deepModel.trim() : cfg.model.trim();
    const key = String(cfg.key || '').trim();
    const effort = ignoreEffort ? '' : cfg.effort && EFFORT_IDS.has(cfg.effort) ? cfg.effort : cfg.kind === 'anthropic' && /^claude-(opus|sonnet|haiku|fable)-5/.test(model) ? 'high' : ''; // 没选就让 Claude 多想一会儿：想得浅，剧本就单薄
    if (cfg.kind === 'anthropic') {
      const head = window.Brain && typeof window.Brain.doc === 'function' ? window.Brain.doc() : '';
      const split = head && prompt.startsWith(head);
      const text = split
        ? [{ type: 'text', text: head, cache_control: { type: 'ephemeral' } }, { type: 'text', text: prompt.slice(head.length) }]
        : [{ type: 'text', text: prompt }];
      const pics = images.map(data => ({ type: 'image', source: { type: 'base64', media_type: 'image/png', data } }));
      const body = { model, max_tokens: maxTokens || 32000, stream, messages: [{ role: 'user', content: [...text, ...pics] }] };
      if (effort) {
        if (effort === 'none') {
          body.thinking = { type: 'disabled' };
        } else if (/claude-(?:3|4\.[0-6]|(?:sonnet|opus|haiku)-4-[0-6])/i.test(model)) {
          const budgets = { low: 2048, medium: 6144, high: 12288, xhigh: 20480, max: 24576 };
          body.thinking = { type: 'enabled', budget_tokens: budgets[effort] || 6144 };
        } else {
          body.thinking = { type: 'adaptive' };
          body.output_config = { effort: effort === 'xhigh' ? 'max' : effort };
        }
      }
      return {
        url: base + '/v1/messages',
        headers: {
          'content-type': 'application/json',
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
          ...(key ? { 'x-api-key': key } : {}),
        },
        body,
      };
    }
    const content = images.length
      ? [{ type: 'text', text: prompt }, ...images.map(d => ({ type: 'image_url', image_url: { url: 'data:image/png;base64,' + d } }))]
      : prompt;
    const isOpenRouter = /openrouter\.ai/i.test(base);
    const isDeepSeek = /deepseek\.com/i.test(base);
    const isGemini = /generativelanguage\.googleapis\.com/i.test(base);
    const isOpenAI = /^https:\/\/api\.openai\.com/i.test(base);
    const body = { model, stream, messages: [{ role: 'user', content }] };
    if (maxTokens) body[isOpenAI ? 'max_completion_tokens' : 'max_tokens'] = maxTokens;
    if (effort) {
      if (isOpenRouter) {
        body.reasoning = effort === 'none' ? { enabled: false } : { effort };
      } else if (isDeepSeek) {
        if (effort === 'none') body.thinking = { type: 'disabled' };
        else { body.thinking = { type: 'enabled' }; body.reasoning_effort = effort; }
      } else if (isGemini) {
        body.reasoning_effort = effort === 'none' ? 'none' : (effort === 'xhigh' || effort === 'max' ? 'high' : effort);
      } else {
        body.reasoning_effort = effort === 'max' ? 'xhigh' : effort;
      }
    }
    return {
      url: base + '/chat/completions',
      headers: {
        'content-type': 'application/json',
        ...(key ? { authorization: 'Bearer ' + key } : {}),
        ...(isOpenRouter ? { 'HTTP-Referer': location.origin || 'https://clawd-studio.local', 'X-Title': 'Clawd Studio' } : {}),
      },
      body,
    };
  }

  function parseScript(text) {
    const t = text.replace(/<think>[\s\S]*?<\/think>/g, ''), a = t.indexOf('{'), b = t.lastIndexOf('}');
    let s;
    try { s = JSON.parse(t.slice(a, b + 1)); } catch { throw fail('invalid_json', '模型写的剧本不是完整的 JSON，请再试一次。'); }
    if (!s || !Array.isArray(s.beats) || !s.beats.length) throw fail('invalid_json', '模型写的剧本里没有动作，请再试一次。');
    return s;
  }

  async function completeDirect(cfg, { prompt, images = [], deep, signal, onText }) {
    const q = buildRequest(cfg, { prompt, images, deep, stream: true });
    let res, text = '', stop = '';
    try {
      res = await fetch(q.url, { method: 'POST', headers: q.headers, body: JSON.stringify(q.body), signal });
      if (!res.ok) {
        const raw = (await res.text()).slice(0, 2000);
        let m = raw;
        try { const j = JSON.parse(raw); m = j.error?.message || j.message || raw; } catch {}
        m = `${res.status}：${String(m).slice(0, 260)}`;
        throw res.status === 401 || res.status === 403
          ? fail('bad_key', '密钥无效或没有权限，' + m)
          : res.status === 429
            ? fail('rate_limited', '请求太频繁或额度用完了，' + m)
            : fail('api_error', '模型接口报错 ' + m);
      }
      const ctype = res.headers.get('content-type') || '';
      if (!ctype.includes('text/event-stream') && ctype.includes('application/json')) {
        const j = await res.json();
        text = cfg.kind === 'anthropic'
          ? (j.content || []).map(x => x.text || '').join('')
          : j.choices?.[0]?.message?.content || '';
        stop = cfg.kind === 'anthropic' ? j.stop_reason : j.choices?.[0]?.finish_reason;
        if (text && onText) onText({ text, delta: text });
      } else {
        const rd = res.body.getReader(), dec = new TextDecoder();
        let buf = '';
        const handleLine = line => {
          if (!line.startsWith('data:')) return;
          const d = line.slice(5).trim();
          if (!d || d === '[DONE]') return;
          let e;
          try { e = JSON.parse(d); } catch { return; }
          if (e.error) throw fail(e.error.type === 'overloaded_error' ? 'rate_limited' : 'api_error', '模型接口中途报错：' + (e.error.message || JSON.stringify(e.error)).slice(0, 260));
          const deltaObj = cfg.kind === 'anthropic' ? null : e.choices?.[0]?.delta;
          const delta = cfg.kind === 'anthropic'
            ? (e.type === 'content_block_delta' && e.delta?.text) || ''
            : deltaObj?.content || '';
          const reasoning = cfg.kind === 'anthropic'
            ? (e.type === 'content_block_delta' && e.delta?.type === 'thinking_delta' && e.delta?.thinking) || ''
            : deltaObj?.reasoning_content || deltaObj?.reasoning || '';
          stop = (cfg.kind === 'anthropic' ? e.delta?.stop_reason : e.choices?.[0]?.finish_reason) || stop;
          if (delta) { text += delta; onText && onText({ text, delta }); }
          else if (reasoning && !text) { onText && onText({ text, delta: '', thinking: true }); }
        };
        for (;;) {
          const { value, done } = await rd.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf('\n')) >= 0) {
            handleLine(buf.slice(0, i).trim());
            buf = buf.slice(i + 1);
          }
        }
        if (buf.trim()) handleLine(buf.trim());
      }
    } catch (e) {
      if (signal && signal.aborted) throw fail('cancelled', '已停止。');
      if (e && e.code && e.detail) throw e;
      let host = q.url;
      try { host = new URL(q.url).host; } catch {}
      throw fail('network', `连不上 ${host}：可能是网络问题或该接口不支持浏览器直连（CORS）。`);
    }
    if (stop === 'refusal' || stop === 'content_filter') throw fail('refused', '模型不方便画这个，换个说法试试。');
    if (stop === 'max_tokens' || stop === 'length') throw fail('invalid_json', '剧本太长被截断了，请再试一次。');
    if (!text.trim()) throw fail('empty_completion', '模型没有返回内容。');
    return parseScript(text);
  }

  async function testConnection(cfg) {
    if (!trim(cfg.base)) throw fail('api_error', '请先填写接口地址（Base URL）。');
    if (!/^https?:\/\//i.test(trim(cfg.base))) throw fail('api_error', '接口地址需以 http:// 或 https:// 开头。');
    if (!String(cfg.model || '').trim()) throw fail('api_error', '请先填写模型名称。');
    if (cfg.id !== 'custom' && !String(cfg.key || '').trim()) throw fail('bad_key', '请先填写 API Key。');
    const t0 = performance.now();
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 15000);
    const q = buildRequest(cfg, { prompt: 'Reply OK', stream: false, maxTokens: 16, ignoreEffort: true });
    try {
      const res = await fetch(q.url, { method: 'POST', headers: q.headers, body: JSON.stringify(q.body), signal: ac.signal });
      if (!res.ok) {
        const raw = (await res.text()).slice(0, 1000);
        let m = raw;
        try { const j = JSON.parse(raw); m = j.error?.message || j.message || raw; } catch {}
        throw fail(res.status === 401 || res.status === 403 ? 'bad_key' : 'api_error', `${res.status}：${String(m).slice(0, 220)}`);
      }
      return { ms: Math.round(performance.now() - t0) };
    } catch (e) {
      if (ac.signal.aborted) throw fail('network', '连接超时（15 秒），请检查网络或接口地址。');
      if (e && e.code && e.detail) throw e;
      throw fail('network', '浏览器无法直连该地址，请检查网络或该服务是否开启 CORS。');
    } finally {
      clearTimeout(timer);
    }
  }

  // —— OpenRouter OAuth PKCE 一键授权（纯前端，免复制 Key） ——
  const b64url = buf => {
    let s = '';
    for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  async function startOpenRouterOAuth() {
    if (!IS_HTTP || !crypto || !crypto.subtle) throw fail('api_error', '一键授权需要在 HTTPS 或 localhost 页面下使用，请手动粘贴 Key。');
    const arr = new Uint8Array(32);
    crypto.getRandomValues(arr);
    const verifier = b64url(arr);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    const challenge = b64url(digest);
    try { sessionStorage.setItem(PKCE_KEY, verifier); } catch { throw fail('api_error', '浏览器禁用了会话存储，无法使用一键授权，请手动粘贴 Key。'); }
    const u = new URL('https://openrouter.ai/auth');
    u.searchParams.set('callback_url', location.origin + location.pathname);
    u.searchParams.set('code_challenge', challenge);
    u.searchParams.set('code_challenge_method', 'S256');
    location.href = u.toString();
  }
  async function finishOpenRouterOAuth() {
    if (!IS_HTTP) return null;
    const params = new URLSearchParams(location.search);
    const code = params.get('code');
    const oauthErr = params.get('error');
    const verifier = (() => { try { return sessionStorage.getItem(PKCE_KEY); } catch { return null; } })();
    if (!verifier) return null;
    if (!code && !oauthErr) return null;
    try { sessionStorage.removeItem(PKCE_KEY); } catch {}
    const oauthErrDesc = params.get('error_description');
    params.delete('code');
    params.delete('error');
    params.delete('error_description');
    const qs = params.toString();
    history.replaceState({}, document.title, location.pathname + (qs ? '?' + qs : '') + location.hash);
    if (oauthErr || !code) {
      throw fail('api_error', 'OpenRouter 授权未完成：' + (oauthErrDesc || oauthErr || '未收到授权码'));
    }
    let res;
    try {
      res = await fetch('https://openrouter.ai/api/v1/auth/keys', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
      });
    } catch {
      throw fail('network', '连不上 OpenRouter 授权接口，请检查网络后重试或手动粘贴密钥。');
    }
    if (!res.ok) {
      const raw = await res.text().catch(() => '');
      let detail = '';
      try { const j = JSON.parse(raw); detail = j.error?.message || j.message || ''; } catch {}
      throw fail('api_error', `OpenRouter 授权换取密钥失败（${res.status}${detail ? '：' + String(detail).slice(0, 120) : ''}）`);
    }
    let data;
    try { data = await res.json(); } catch { throw fail('api_error', 'OpenRouter 返回的数据格式异常，请重试或手动粘贴密钥。'); }
    const key = data && (data.key || data.data?.key);
    if (!key) throw fail('api_error', 'OpenRouter 未返回密钥');
    const cur = getProfile('openrouter');
    saveProfile({ ...cur, id: 'openrouter', key }, store.sessionOnly);
    return key;
  }

  function saveProfile(cfg, sessionOnly) {
    const p = presetOf(cfg.id);
    const kind = cfg.kind === 'anthropic' ? 'anthropic' : 'openai';
    store = {
      active: p.id,
      sessionOnly: !!sessionOnly,
      profiles: {
        ...store.profiles,
        [p.id]: {
          kind,
          base: normalizeBase(cfg.base, kind),
          model: String(cfg.model || '').trim(),
          deepModel: String(cfg.deepModel || '').trim(),
          effort: EFFORT_IDS.has(cfg.effort) ? cfg.effort : '',
          key: String(cfg.key || '').trim(),
          vision: !!cfg.vision,
        },
      },
    };
    writeStore(store);
    notify();
  }
  function clearProfile(id) {
    const target = id || store.active;
    if (target && store.profiles[target]) delete store.profiles[target].key;
    if (!id || store.active === target) store = { ...store, active: '' };
    else store = { ...store, profiles: { ...store.profiles } };
    writeStore(store);
    notify();
  }
  function clearActive() { clearProfile(); }
  function clearAll() {
    store = { active: '', sessionOnly: false, profiles: {} };
    try { localStorage.removeItem(STORE_KEY); sessionStorage.removeItem(STORE_KEY); } catch {}
    notify();
  }

  // —— 统一 sample 工厂：优先浏览器直连 BYOK，其次本地 .env 服务 ——
  const blob64 = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(b); });

  async function resolveSample() {
    const direct = activeConfig();
    if (direct) {
      window.clawdHint = '';
      return {
        limits: async () => ({ images: direct.vision ? { maxCount: 4 } : null }),
        async json(prompt, o = {}) {
          const images = direct.vision ? await Promise.all((o.images || []).map(blob64)) : [];
          return completeDirect(direct, { prompt, images, deep: o.modelTier === 'complex', signal: o.signal, onText: o.onText });
        },
      };
    }
    const s = await serverStatus;
    if (s && s.ready) {
      window.clawdHint = '';
      return {
        limits: async () => ({ images: s.images ? { maxCount: 4 } : null }),
        async json(prompt, o = {}) {
          let r;
          try {
            r = await fetch('/api/generate', { method: 'POST', headers: H, signal: o.signal, body: JSON.stringify({ prompt, deep: o.modelTier === 'complex', images: await Promise.all((o.images || []).map(blob64)) }) });
            const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', text = '';
            for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i;
              while ((i = buf.indexOf('\n')) >= 0) { const v = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); if (v.error) throw v.error; if (v.script) return v.script; if (v.add) { text += v.add; o.onText && o.onText({ text, delta: v.add }); } } }
            throw { code: 'network', detail: '本地服务中断了，请再试一次。' };
          } catch (e) { if (o.signal && o.signal.aborted) throw { code: 'cancelled' }; throw e && e.code && e.detail ? e : { code: 'network', detail: '连不上本地服务，它还在运行吗？' }; }
        },
      };
    }
    window.clawdHint = '还没配置 API 密钥，点右上角菜单配置自己的密钥即可直连大模型。';
    return null;
  }

  const make = {
    sample: resolveSample,
    async downloads() { return { async save({ filename, data }) { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } }; },
    async user() { return (await serverStatus) && { id: async () => 'local' }; },
    async db() {
      if (!await serverStatus) return null; let cb = null;
      const pull = async () => { const L = await api('/api/works'); cb && cb({ metadata: { fromCache: false }, docs: L.map(w => ({ id: w.id, data: () => ({ prompt: w.prompt, script: JSON.stringify(w.script), at: w.at }) })) }); };
      document.addEventListener('visibilitychange', () => { if (!document.hidden) pull().catch(() => {}); });
      const id = p => p.split('/').pop();
      return { doc: p => ({ async set(v) { await api('/api/works/' + id(p), { method: 'PUT', headers: H, body: JSON.stringify({ ...v, script: JSON.parse(v.script) }) }); await pull(); }, async delete() { await api('/api/works/' + id(p), { method: 'DELETE', headers: H }); await pull(); } }), collection: () => ({ onSnapshot(f, bad) { cb = f; pull().catch(bad || (() => {})); return () => { cb = null; }; } }) };
    },
  };

  let orModelsCache = null;
  async function fetchOpenRouterModels() {
    if (orModelsCache) return orModelsCache;
    const res = await fetch('https://openrouter.ai/api/v1/models');
    if (!res.ok) throw fail('api_error', `拉取 OpenRouter 模型列表失败（${res.status}）`);
    const j = await res.json();
    const list = (j.data || [])
      .filter(m => m && m.id && !/:batch$/i.test(m.id))
      .sort((a, b) => (b.created || 0) - (a.created || 0))
      .map(m => m.id);
    orModelsCache = list;
    return list;
  }

  window.claude = { use: async n => make[n] ? make[n]() : null };
  window.ClawdBYOK = {
    PRESETS,
    EFFORTS,
    presetOf,
    getProfile,
    activeConfig,
    getStore: () => store,
    getServer: () => resolvedServer,
    saveProfile,
    clearProfile,
    clearActive,
    clearAll,
    testConnection,
    fetchOpenRouterModels,
    startOpenRouterOAuth,
    finishOpenRouterOAuth,
    canOAuth: () => IS_HTTP && !!(crypto && crypto.subtle),
    onChange: fn => { listeners.add(fn); return () => listeners.delete(fn); },
  };
})();
