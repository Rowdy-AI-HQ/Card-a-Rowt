// Card-a-Rowt app logic and browser UI wiring.
// Owner: Jayden Imel <palmyflask@outlook.com>
// Deck data comes from APIv2 GET /cards through src/api-client.js,
// with the built-in deck in src/deck.js as an offline fallback.
import { buildDeck, shuffleDeck, filterCards } from "./deck.js";
import { createApiClient } from "./api-client.js";

export function createCardApp(options) {
  const opts = options || {};
  const allCards = (opts.cards && opts.cards.length ? opts.cards : buildDeck()).slice();
  const random = opts.random;
  let deck = shuffleDeck(allCards, random);
  let hand = [];
  return {
    get allCards() { return allCards.slice(); },
    get deck() { return deck.slice(); },
    get hand() { return hand.slice(); },
    remaining() { return deck.length; },
    draw(count) {
      const n = Math.max(1, Math.min(count || 1, deck.length));
      const drawn = deck.splice(0, n);
      hand = hand.concat(drawn);
      return drawn;
    },
    shuffle() { deck = shuffleDeck(deck, random); return deck.slice(); },
    reset() { deck = shuffleDeck(allCards, random); hand = []; return deck.slice(); },
    browse(filter) { return filterCards(allCards, filter); },
  };
}

function cardElement(documentRef, card) {
  const el = documentRef.createElement("div");
  el.className = "playing-card" + (card.color === "red" ? " red" : "");
  const label = documentRef.createElement("div");
  label.className = "label";
  label.textContent = card.label || card.name;
  const name = documentRef.createElement("div");
  name.textContent = card.name;
  el.append(label, name);
  return el;
}

export async function initBrowserApp(documentRef, client) {
  const api = client || createApiClient();
  const statusEl = documentRef.getElementById("status");
  const sourceEl = documentRef.getElementById("source-note");
  const countEl = documentRef.getElementById("deck-count");
  const handEl = documentRef.getElementById("hand");
  const gridEl = documentRef.getElementById("grid");
  const suitEl = documentRef.getElementById("suit-filter");
  const searchEl = documentRef.getElementById("search");
  let app = createCardApp();
  function renderHand() {
    handEl.replaceChildren();
    if (!app.hand.length) handEl.textContent = "No cards yet — draw one.";
    for (const card of app.hand) handEl.append(cardElement(documentRef, card));
    countEl.textContent = app.remaining() + " cards in deck · " + app.hand.length + " in hand";
  }
  function renderGrid() {
    gridEl.replaceChildren();
    const cards = app.browse({ suit: suitEl.value, q: searchEl.value });
    for (const card of cards) gridEl.append(cardElement(documentRef, card));
    if (!cards.length) gridEl.textContent = "No cards match.";
  }
  async function checkHealth() {
    statusEl.textContent = "Checking APIv2...";
    statusEl.className = "pill";
    try {
      const health = await api.health();
      statusEl.textContent = "APIv2 healthy · version " + (health.version || "?");
      statusEl.className = "pill ok";
      return true;
    } catch {
      statusEl.textContent = "APIv2 unreachable — using built-in deck";
      statusEl.className = "pill bad";
      return false;
    }
  }
  documentRef.getElementById("check").addEventListener("click", checkHealth);
  documentRef.getElementById("draw").addEventListener("click", () => { app.draw(1); renderHand(); });
  documentRef.getElementById("deal").addEventListener("click", () => { app.draw(5); renderHand(); });
  documentRef.getElementById("shuffle").addEventListener("click", () => { app.shuffle(); renderHand(); });
  documentRef.getElementById("reset").addEventListener("click", () => { app.reset(); renderHand(); });
  suitEl.addEventListener("change", renderGrid);
  searchEl.addEventListener("input", renderGrid);
  const chatLog = documentRef.getElementById("chat-log");
  documentRef.getElementById("chat-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const input = documentRef.getElementById("chat-input");
    const message = input.value.trim();
    if (!message) return;
    input.value = "";
    const mine = documentRef.createElement("div");
    mine.className = "msg me"; mine.textContent = message;
    chatLog.append(mine);
    const reply = documentRef.createElement("div");
    reply.className = "msg"; reply.textContent = "Rowdy is thinking...";
    chatLog.append(reply);
    try {
      const res = await api.chat(message);
      reply.textContent = res.reply;
    } catch {
      reply.textContent = "Rowdy could not reach the API just now. Try Draw a card instead.";
    }
  });
  renderHand();
  renderGrid();
  const healthy = await checkHealth();
  if (healthy) {
    try {
      const { cards, source } = await api.cards();
      if (cards.length === 52) {
        app = createCardApp({ cards });
        sourceEl.textContent = "Deck source: " + source;
        renderHand(); renderGrid();
      }
    } catch { sourceEl.textContent = "Deck source: built-in"; }
  } else {
    sourceEl.textContent = "Deck source: built-in";
  }
  return app;
}

if (typeof document !== "undefined") {
  initBrowserApp(document).catch(() => {});
}
