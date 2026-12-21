// Card-a-Rowt API client — talks to APIv2 (or the APIv3 gateway).
import { buildDeck } from "./deck.js";
export const APIV2_BASE_URL = "https://apiv2.areturns13.workers.dev";
export const APIV3_BASE_URL = "https://apiv3.areturns13.workers.dev";

export function createApiClient(options) {
  const opts = options || {};
  const baseUrl = (opts.baseUrl || APIV2_BASE_URL).replace(/\/$/, "");
  const fetchImpl = opts.fetchImpl || (typeof fetch !== "undefined" ? fetch : null);
  const timeoutMs = opts.timeoutMs || 8000;
  async function request(path, init) {
    if (!fetchImpl) throw new Error("no_fetch_available");
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetchImpl(baseUrl + path, {
        ...(init || {}),
        signal: controller ? controller.signal : undefined,
        headers: { accept: "application/json", ...((init && init.headers) || {}) },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error("api_status_" + res.status + (body.error ? ":" + body.error : ""));
      return body;
    } finally { if (timer) clearTimeout(timer); }
  }
  return {
    baseUrl,
    health: () => request("/health"),
    version: () => request("/version"),
    async cards(filter) {
      const params = new URLSearchParams();
      if (filter && filter.suit) params.set("suit", filter.suit);
      if (filter && filter.q) params.set("q", filter.q);
      const query = params.toString() ? "?" + params.toString() : "";
      try {
        const body = await request("/cards" + query);
        return { cards: body.cards || [], count: body.count, total: body.total, source: "APIv2 " + baseUrl + "/cards" };
      } catch (err) {
        if (query) throw err;
        return { cards: buildDeck(), count: 52, total: 52, source: "built-in deck (API unreachable)" };
      }
    },
    card: (id) => request("/cards/" + encodeURIComponent(id)),
    chat: (message) => request("/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message }),
    }),
  };
}
export default createApiClient;
