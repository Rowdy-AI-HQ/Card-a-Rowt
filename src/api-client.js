// Card-a-Rowt API client.
// Cards/health use APIv2. AI Mode chat tries APIv3 /chat first, then
// APIv2 /chat. If both fail, chat() throws and the UI shows a clearly
// labeled local fallback (see src/chat.js) — never a fake AI reply.
import { buildDeck } from './deck.js';

export const APIV2_BASE_URL = 'https://apiv2.areturns13.workers.dev';
export const APIV3_BASE_URL = 'https://apiv3.areturns13.workers.dev';
export const CHAT_BASE_URLS = [
  { source: 'APIv3', baseUrl: APIV3_BASE_URL },
  { source: 'APIv2', baseUrl: APIV2_BASE_URL }
];

export function extractReply(body) {
  if (!body || typeof body !== 'object') return '';
  const value = body.reply || body.message || body.text || body.response || '';
  return typeof value === 'string' ? value.trim() : '';
}

export function createApiClient(options) {
  const opts = options || {};
  const baseUrl = (opts.baseUrl || APIV2_BASE_URL).replace(/\/$/, '');
  const fetchImpl = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
  const timeoutMs = opts.timeoutMs || 8000;
  const chatTimeoutMs = opts.chatTimeoutMs || 15000;
  const chatBases = (opts.chatBaseUrls || CHAT_BASE_URLS).map((entry) =>
    typeof entry === 'string'
      ? { source: entry.includes('apiv3') ? 'APIv3' : 'APIv2', baseUrl: entry.replace(/\/$/, '') }
      : { source: entry.source, baseUrl: String(entry.baseUrl).replace(/\/$/, '') }
  );

  async function request(path, init, overrideBase, overrideTimeout) {
    if (!fetchImpl) throw new Error('no_fetch_available');
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), overrideTimeout || timeoutMs) : null;
    try {
      const res = await fetchImpl((overrideBase || baseUrl) + path, {
        ...(init || {}),
        signal: controller ? controller.signal : undefined,
        headers: { accept: 'application/json', ...((init && init.headers) || {}) }
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error('api_status_' + res.status + (body.error ? ':' + body.error : ''));
      return body;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  return {
    baseUrl,
    chatBaseUrls: chatBases,
    health: () => request('/health'),
    version: () => request('/version'),
    async cards(filter) {
      const params = new URLSearchParams();
      if (filter && filter.suit) params.set('suit', filter.suit);
      if (filter && filter.q) params.set('q', filter.q);
      const query = params.toString() ? '?' + params.toString() : '';
      try {
        const body = await request('/cards' + query);
        if (Array.isArray(body.cards) && body.cards.length) return { cards: body.cards, source: 'api' };
        throw new Error('empty_cards');
      } catch {
        let cards = buildDeck();
        if (filter && filter.suit) cards = cards.filter((c) => c.suit === filter.suit);
        if (filter && filter.q) {
          const q = String(filter.q).toLowerCase();
          cards = cards.filter((c) => (c.rank + ' of ' + c.suit).toLowerCase().includes(q));
        }
        return { cards, source: 'local' };
      }
    },
    // AI Mode: APIv3 /chat -> APIv2 /chat -> throw (UI labels local fallback).
    async chat(message) {
      const errors = [];
      for (const target of chatBases) {
        try {
          const body = await request('/chat', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ message })
          }, target.baseUrl, chatTimeoutMs);
          const reply = extractReply(body);
          if (!reply) throw new Error('empty_reply');
          return { ...body, reply, source: target.source, baseUrl: target.baseUrl };
        } catch (error) {
          errors.push(target.source + ': ' + (error && error.message ? error.message : 'failed'));
        }
      }
      throw new Error('chat_unavailable (' + errors.join('; ') + ')');
    }
  };
}
