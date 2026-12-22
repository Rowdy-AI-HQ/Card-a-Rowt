/* palmAi Space - shared chat core (web + Electron desktop). Original code.
   Chat order: Rowdy APIv2 server (github.com/Rowdy-AI-HQ/APIv2, apiv2.areturns13.workers.dev, Workers AI) first -> Rowdy APIv3 -> PalmAI-api -> labeled local fallback. Only ai:true replies are accepted.
   Usage backend only, no visible card: Rowdy usage worker https://rowdy-usage.areturns13.workers.dev/ (keyed to the GitHub user when signed in on the
   website, otherwise a device id), labeled local count if unreachable. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PalmChat = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var ROWDY_BASES = [
    { base: 'https://apiv2.areturns13.workers.dev', label: 'Rowdy · APIv2 · Workers AI' },
    { base: 'https://apiv3.areturns13.workers.dev', label: 'Rowdy · APIv3' }
  ];
  var PALMAI_API_BASE = 'https://palmai-api.areturns13.workers.dev';
  var USAGE_BASE = 'https://rowdy-usage.areturns13.workers.dev';
  var ROWDY_MODELS = [{ id: 'rowdy-1.0', label: 'Rowdy 1.0', description: 'Fast, brief, simple', temperature: 0.2, maxTokens: 256 }, { id: 'rowdy-1.5', label: 'Rowdy 1.5', description: 'Everyday friendly', temperature: 0.4, maxTokens: 384 }, { id: 'rowdy-2.0', label: 'Rowdy 2.0', description: 'Balanced, structured', temperature: 0.6, maxTokens: 512 }, { id: 'rowdy-2.5', label: 'Rowdy 2.5', description: 'Advanced, thorough', temperature: 0.75, maxTokens: 768 }, { id: 'rowdy-3.0', label: 'Rowdy 3.0', description: 'Highest/best (default)', temperature: 0.65, maxTokens: 1024, default: true }]; var DEFAULT_ROWDY_MODEL = 'rowdy-3.0'; function resolveRowdyModel(id) { return ROWDY_MODELS.some(function (m) { return m.id === id; }) ? id : DEFAULT_ROWDY_MODEL; } var DAILY_LOCAL_LIMIT = 50;
  var MODES = [
    { id: 'palmai', label: 'palmAi', hint: 'Everyday help, writing and planning', prefix: '' },
    { id: 'codex', label: 'palmAi Codex', hint: 'Code, prompts and debugging', prefix: 'You are palmAi Codex, a coding assistant. Answer with concrete steps and code where useful. Request: ' },
    { id: 'business', label: 'palmAi Business', hint: 'Plans, pricing and operations', prefix: 'You are palmAi Business. Answer like a practical small-business advisor with numbers and next steps. Request: ' },
    { id: 'simple', label: 'palmAi Simple', hint: 'Plain-language explanations', prefix: 'Explain simply, in plain language with short paragraphs. Request: ' }
  ];
  var CHIPS = [
    { label: 'Write a post', icon: '✎', prompt: 'Write a post announcing palmAi Space, our new dark AI chat app.' },
    { label: 'Codex prompt', icon: '</>', prompt: 'Write a strong Codex prompt to build a small feature with tests.' },
    { label: 'Business plan', icon: '▦', prompt: 'Draft a lean business plan outline for a local service business.' },
    { label: 'Compare trucks', icon: '▤', prompt: 'Compare two pickup trucks for towing, mpg, price and reliability.' },
    { label: 'Price a card', icon: '◆', prompt: 'Help me price a trading card: what should I check before listing it?' },
    { label: 'Explain simply', icon: '◎', prompt: 'Explain how AI chat works, simply, in a few short paragraphs.' }
  ];
  function clean(s) { return String(s == null ? '' : s).trim(); }
  function titleFrom(text) { var t = clean(text).replace(/\s+/g, ' '); return t.length > 42 ? t.slice(0, 42) + '…' : (t || 'New chat'); }
  function modeById(id) { return MODES.find(function (m) { return m.id === id; }) || MODES[0]; }
  function extractReply(data) {
    if (!data) return '';
    if (typeof data === 'string') return data;
    var d = data.reply || data.response || data.message || data.output || data.text || data.answer;
    if (typeof d === 'string' && d.trim()) return d;
    var c = data.choices && data.choices[0];
    if (c) { if (c.message && c.message.content) return c.message.content; if (c.text) return c.text; }
    return '';
  }
  function isPlaceholder(r) { return /^hello from palmai api!?$/i.test(clean(r)) || /Rowdy heard you/i.test(clean(r)); }
  function topicOf(p) {
    p = p.toLowerCase();
    if (/truck|pickup|towing/.test(p)) return 'trucks';
    if (/card/.test(p) && /price|sell|list|value/.test(p)) return 'card';
    if (/business plan|startup|lean plan/.test(p)) return 'business';
    if (/codex|prompt|code|bug|debug|function|app/.test(p)) return 'codex';
    if (/post|announce|caption|social/.test(p)) return 'post';
    if (/explain|simply|what is|how does/.test(p)) return 'explain';
    return 'general';
  }
  function localReply(prompt, mode) {
    var p = clean(prompt), topic = topicOf(p);
    var head = mode === 'simple' ? 'Here is the simple version:\n\n' : '';
    if (topic === 'post') return head + 'Meet palmAi Space 🌴\n\nA calm, dark place to think, write, plan and build — saved chats in the sidebar, quick-start chips, and modes for everyday help, Codex prompts, business and plain-language answers.\n\nTry it in your browser, or download the desktop app for Windows, macOS and Linux.\n\n#AI #Productivity #PalmyFlaskBusiness\n\nWant a shorter version, or one aimed at a different audience? Tell me who it is for.';
    if (topic === 'codex') return head + 'Copy-ready Codex prompt:\n\n"Goal: <one sentence outcome>. Context: <repo, files, stack>. Constraints: preserve existing files, no new dependencies unless needed, keep the change small. Steps: 1) inspect the current code, 2) implement the smallest working change, 3) add or update tests, 4) run the test suite, 5) report files changed and results. Acceptance: <how we will know it works>."\n\nFill in the brackets and it is ready to paste. Share your feature idea and I will fill it in for you.';
    if (topic === 'business') return head + 'Lean business plan outline:\n\n1. Offer — what you sell, in one sentence, and who it is for.\n2. Problem — the pain it removes and what customers do today.\n3. Pricing — your price, margin per sale, and break-even units per month.\n4. Channels — the 2–3 places customers will actually find you.\n5. Operations — delivery steps, tools, and who does what.\n6. 90-day plan — weeks 1–2 validate, 3–6 first sales, 7–12 repeat what worked.\n7. Risks — top three, with a cheap test for each.\n\nGive me the business type and city and I will turn this into numbers.';
    if (topic === 'trucks') return head + 'A fair truck comparison checks the same rows for both:\n\n• Towing & payload — rated capacity vs. what you actually haul\n• Engine & mpg — real-world fuel cost per 10,000 miles\n• Price — out-the-door, plus insurance and tires\n• Reliability — recalls, common repairs, parts cost\n• Cab & bed — seats, bed length, garage fit\n• Resale — typical value after 3–5 years\n\nName the two trucks (year, trim, miles, price) and I will score them row by row and pick a winner for your use.';
    if (topic === 'card') return head + 'Pricing a card, step by step:\n\n1. Identify it exactly — set, number, parallel/variant, rookie or insert.\n2. Grade honestly — corners, edges, surface, centering; raw vs. graded value differ a lot.\n3. Check sold listings (not asking prices) from the last 30–90 days.\n4. Use the median of 5+ comparable sales; ignore the highest outlier.\n5. Subtract fees and shipping to get your true net.\n6. List slightly above target if you accept offers, or at target for a fast sale.\n\nTell me the card and condition and I will walk through the comps logic with you.';
    if (topic === 'explain') return head + 'AI chat, simply:\n\nYou type a message. The app sends it to a model that has read a huge amount of text and learned patterns in how words follow each other. It predicts a helpful reply, one piece at a time, using your message and the conversation so far as context.\n\nIt does not "know" things the way a person does, so check important facts — prices, dates, medical or legal details — against a trusted source.';
    return head + 'Here is a clear way forward on "' + (p || 'your request') + '":\n\n1. Goal — state the outcome in one sentence.\n2. Facts — list what you already know and what is missing.\n3. Options — compare 2–3 realistic paths on cost, time and risk.\n4. Next step — pick the smallest action you can finish today.\n\nAdd a little detail — who it is for, your budget or deadline — and I will make this specific.';
  }
  function usageKey(d) { return 'palmai-usage-' + (d || new Date().toISOString().slice(0, 10)); }
  function getLocalUsage(storage, date) {
    var used = 0; try { used = parseInt(storage && storage.getItem(usageKey(date)), 10) || 0; } catch (e) {}
    return { used: used, limit: DAILY_LOCAL_LIMIT, remaining: Math.max(0, DAILY_LOCAL_LIMIT - used), source: 'local' };
  }
  function bumpLocalUsage(storage, date) {
    var u = getLocalUsage(storage, date);
    try { if (storage) storage.setItem(usageKey(date), String(u.used + 1)); } catch (e) {}
    return getLocalUsage(storage, date);
  }
  function deviceId(storage) {
    var id = null; try { id = storage && storage.getItem('palmai-device-id'); } catch (e) {}
    if (!id) { id = 'palmai-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); try { if (storage) storage.setItem('palmai-device-id', id); } catch (e) {} }
    return id;
  }
  function usageId(opts) { return clean(opts && opts.userId) || deviceId(opts && opts.storage); }
  function withTimeout(fetchImpl, url, opts, ms) {
    if (typeof AbortController === 'undefined') return fetchImpl(url, opts);
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms || 15000);
    return fetchImpl(url, Object.assign({}, opts, { signal: c.signal })).then(
      function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e; });
  }
  function postJson(fetchImpl, url, body, headers, ms) {
    return withTimeout(fetchImpl, url, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, headers || {}), body: JSON.stringify(body) }, ms)
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (data) { return { ok: res.ok, status: res.status, data: data }; }); });
  }
  function fetchUsage(opts) {
    opts = opts || {};
    var fetchImpl = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
    var local = function () { var u = getLocalUsage(opts.storage); return { source: 'local', headline: u.remaining + ' left', detail: u.used + ' of ' + u.limit + ' messages today (local count)', percentRemaining: Math.round(u.remaining / u.limit * 100), resetText: 'Resets daily · counted on this device' }; };
    if (!fetchImpl) return Promise.resolve(local());
    var id = usageId(opts);
    return withTimeout(fetchImpl, (opts.usageBase || USAGE_BASE) + '/usage?userId=' + encodeURIComponent(id), { headers: { 'x-rowdy-user-id': id } }, 8000)
      .then(function (res) { if (!res.ok) throw new Error('usage'); return res.json(); })
      .then(function (u) {
        var pct = Math.max(0, Math.min(100, Number(u.percentRemaining)));
        var reset = u.resetAt ? new Date(u.resetAt) : null;
        var who = id.indexOf('github:') === 0 ? ' · GitHub account' : '';
        return { source: 'rowdy-usage', headline: Math.round(pct) + '% left', detail: u.used + ' of ' + u.limit + ' chats used this week' + who, percentRemaining: pct, resetText: reset && !isNaN(reset) ? 'Resets ' + reset.toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '', warning: u.warning || null };
      }).catch(function () { return local(); });
  }
  function checkUsage(opts) {
    opts = opts || {};
    var fetchImpl = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
    if (!fetchImpl) return Promise.resolve({ allowed: true });
    var id = usageId(opts);
    return postJson(fetchImpl, (opts.usageBase || USAGE_BASE) + '/chat/check', { userId: id }, { 'x-rowdy-user-id': id }, 8000)
      .then(function (r) { return r.status === 429 ? { allowed: false, message: r.data.message } : { allowed: true }; })
      .catch(function () { return { allowed: true }; });
  }
  function sendChat(opts) {
    opts = opts || {};
    var prompt = clean(opts.prompt);
    var fetchImpl = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
    var message = modeById(opts.mode).prefix + prompt;
    var local = function (note) { return { text: localReply(prompt, opts.mode), source: 'local', label: 'Local fallback', note: note }; };
    if (!fetchImpl) return Promise.resolve(local('Local fallback — not AI. No network fetch is available.'));
    var bases = opts.rowdyBases || ROWDY_BASES;
    var tryRowdy = function (i) {
      if (i >= bases.length) return Promise.reject(new Error('rowdy_unavailable'));
      return postJson(fetchImpl, bases[i].base.replace(/\/$/, '') + '/chat', { message: message, model: resolveRowdyModel(opts.model) }, null, opts.timeoutMs || 30000)
        .then(function (r) {
          var reply = r.ok ? extractReply(r.data) : '';
          if (reply && r.data && r.data.ai === true && !isPlaceholder(reply)) return { text: reply, source: 'rowdy', label: bases[i].label + ' · ' + (r.data.model || resolveRowdyModel(opts.model)), model: r.data.model || resolveRowdyModel(opts.model), baseModel: r.data.baseModel || '', note: 'Answered by the ' + bases[i].label + ' API with ' + (r.data.model || resolveRowdyModel(opts.model)) + '.' };
          return tryRowdy(i + 1);
        }).catch(function () { return tryRowdy(i + 1); });
    };
    var tryPalmAiApi = function () {
      var base = (clean(opts.palmaiApiBase) || PALMAI_API_BASE).replace(/\/$/, '');
      var key = clean(opts.apiKey);
      var provision = key ? Promise.resolve(key) : postJson(fetchImpl, base + '/v1/keys', { name: opts.keyName || 'palmAi Space' }, null, 8000)
        .then(function (r) { var k = r.data && (r.data.key || r.data.api_key); if (k && opts.onKey) opts.onKey(k); return k || ''; })
        .catch(function () { return ''; });
      return provision.then(function (k) {
        return postJson(fetchImpl, base + '/v1/chat', { message: message, mode: opts.mode || 'palmai' }, k ? { Authorization: 'Bearer ' + k } : null, opts.timeoutMs);
      }).then(function (r) {
        var reply = r.ok ? extractReply(r.data) : '';
        if (reply && r.data && r.data.ai === true && !isPlaceholder(reply)) return { text: reply, source: 'palmai-api', label: 'PalmAI API', note: 'Answered by the PalmAI API.' };
        throw new Error(reply ? 'placeholder' : 'empty');
      });
    };
    return tryRowdy(0).catch(function () { return tryPalmAiApi(); }).catch(function (e) {
      return local(e && e.message === 'placeholder'
        ? 'Local fallback — not AI. Rowdy was unreachable and PalmAI API returned a placeholder, so this answer was generated on your device.'
        : 'Local fallback — not AI. Rowdy and PalmAI API could not be reached, so this answer was generated on your device.');
    });
  }
  function generateImage(opts) { opts = opts || {}; var prompt = clean(opts.prompt); var model = resolveRowdyModel(opts.model); var fetchImpl = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null); if (!prompt) return Promise.reject(new Error('prompt_required')); if (!fetchImpl) return Promise.reject(new Error('no_fetch_available')); var bases = opts.rowdyBases || ROWDY_BASES; var attempt = function (i) { if (i >= bases.length) return Promise.reject(new Error('image_generation_failed')); return postJson(fetchImpl, bases[i].base.replace(/\/$/, '') + '/image', { prompt: prompt, model: model }, null, opts.timeoutMs || 90000).then(function (r) { if (r.ok && r.data && r.data.image) return { image: r.data.image, label: r.data.label || 'AI-generated image', model: r.data.model || model, modelLabel: r.data.modelLabel || model, baseModel: r.data.baseModel || '', prompt: prompt, source: bases[i].label }; return attempt(i + 1); }).catch(function () { return attempt(i + 1); }); }; return attempt(0); } return { ROWDY_MODELS: ROWDY_MODELS, DEFAULT_ROWDY_MODEL: DEFAULT_ROWDY_MODEL, resolveRowdyModel: resolveRowdyModel, generateImage: generateImage, ROWDY_BASES: ROWDY_BASES, PALMAI_API_BASE: PALMAI_API_BASE, USAGE_BASE: USAGE_BASE, MODES: MODES, CHIPS: CHIPS,
    titleFrom: titleFrom, modeById: modeById, extractReply: extractReply, isPlaceholder: isPlaceholder, localReply: localReply,
    getLocalUsage: getLocalUsage, bumpLocalUsage: bumpLocalUsage, fetchUsage: fetchUsage, checkUsage: checkUsage, sendChat: sendChat };
});
