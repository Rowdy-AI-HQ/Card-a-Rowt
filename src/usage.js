// Weekly chat usage client for Card-a-Rowt AI Mode.
// Talks to the rowdy-usage Worker (Rowdy-Cloudflare repo):
//   GET  /usage       percent remaining for the dark usage card
//   POST /chat/check  count a chat (HTTP 429 at 100% used)
//   POST /chat/refund give a failed chat back (failed chats don't count)
// Identity is a stable device ID in localStorage — no passwords/keys.

export const USAGE_BASE_URL = 'https://rowdy-usage.areturns13.workers.dev';
const DEVICE_KEY = 'cardarowt.deviceId';

export function getDeviceId(storage) {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  let id = store ? store.getItem(DEVICE_KEY) : null;
  if (!id) {
    id = 'device-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    if (store) { try { store.setItem(DEVICE_KEY, id); } catch { /* private mode */ } }
  }
  return id;
}

// View model for the dark rounded usage card:
// small gray "Usage remaining", large white "74% left" (dynamic),
// used/limit and reset date/time smaller, percent bar, warnings.
export function usageCardModel(usage) {
  if (!usage) {
    return {
      label: 'Usage remaining',
      headline: '—% left',
      detail: 'Weekly usage unavailable right now',
      resetText: '',
      percentUsed: 0,
      percentRemaining: null,
      warning: null,
      warningLevel: 'none',
      limitReached: false
    };
  }
  const percentRemaining = Math.max(0, Math.min(100, Number(usage.percentRemaining)));
  const reset = usage.resetAt ? new Date(usage.resetAt) : null;
  const resetText = reset && !Number.isNaN(reset.getTime())
    ? 'Resets ' + reset.toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '';
  return {
    label: 'Usage remaining',
    headline: Math.round(percentRemaining) + '% left',
    detail: usage.used + ' of ' + usage.limit + ' chats used this week',
    resetText,
    percentUsed: Number(usage.percentUsed) || 0,
    percentRemaining,
    warning: usage.warning || null,
    warningLevel: usage.warningLevel || 'none',
    limitReached: percentRemaining <= 0 || usage.warningLevel === 'full'
  };
}

export function createUsageClient(options) {
  const opts = options || {};
  const baseUrl = (opts.baseUrl || USAGE_BASE_URL).replace(/\/$/, '');
  const fetchImpl = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
  const deviceId = opts.deviceId || getDeviceId(opts.storage);
  async function call(path, init) {
    if (!fetchImpl) throw new Error('no_fetch_available');
    const res = await fetchImpl(baseUrl + path, {
      ...(init || {}),
      headers: { 'content-type': 'application/json', 'x-rowdy-user-id': deviceId, ...((init && init.headers) || {}) }
    });
    const body = await res.json().catch(() => ({}));
    return { status: res.status, ok: res.ok, body };
  }
  return {
    baseUrl,
    deviceId,
    async fetchUsage() {
      const { ok, body } = await call('/usage');
      if (!ok) throw new Error('usage_unavailable');
      return body;
    },
    // Returns { allowed, usage, message } — allowed:false at 100%.
    async checkChat() {
      const { status, body } = await call('/chat/check', { method: 'POST', body: JSON.stringify({ userId: deviceId }) });
      if (status === 429) return { allowed: false, usage: body, message: body.message };
      if (!body || body.ok === false) throw new Error('usage_check_failed');
      return { allowed: true, usage: body };
    },
    async refundChat() {
      const { body } = await call('/chat/refund', { method: 'POST', body: JSON.stringify({ userId: deviceId }) });
      return body;
    }
  };
}
