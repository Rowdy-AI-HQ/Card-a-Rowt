import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildDeck, shuffleDeck, filterCards } from "../src/deck.js";
import { createApiClient, APIV2_BASE_URL } from "../src/api-client.js";
import { createCardApp } from "../src/app.js";
import { createCardServer } from "../src/server.js";

test("deck is a real 52-card deck", () => {
  const deck = buildDeck();
  assert.equal(deck.length, 52);
  assert.equal(new Set(deck.map((c) => c.id)).size, 52);
  assert.equal(deck[0].name, "Ace of Spades");
  assert.equal(filterCards(deck, { suit: "hearts" }).length, 13);
  assert.equal(filterCards(deck, { q: "ace" }).length, 4);
  const shuffled = shuffleDeck(deck, () => 0.5);
  assert.equal(new Set(shuffled.map((c) => c.id)).size, 52);
});

test("app state draws, deals, shuffles and resets", () => {
  const app = createCardApp({ random: () => 0 });
  assert.equal(app.remaining(), 52);
  assert.equal(app.draw(1).length, 1);
  assert.equal(app.draw(5).length, 5);
  assert.equal(app.hand.length, 6);
  assert.equal(app.remaining(), 46);
  app.shuffle();
  assert.equal(app.remaining(), 46);
  app.reset();
  assert.equal(app.remaining(), 52);
  assert.equal(app.hand.length, 0);
  assert.equal(app.browse({ suit: "clubs" }).length, 13);
});

test("api client calls health, cards and chat", async () => {
  const calls = [];
  const stub = async (url, init) => {
    calls.push({ url, method: (init && init.method) || "GET" });
    if (url.endsWith("/health")) return new Response(JSON.stringify({ ok: true, version: "0.2.0" }), { status: 200 });
    if (url.endsWith("/cards")) return new Response(JSON.stringify({ ok: true, count: 52, total: 52, cards: buildDeck() }), { status: 200 });
    if (url.endsWith("/chat")) return new Response(JSON.stringify({ ok: true, reply: "Howdy", source: "local" }), { status: 200 });
    return new Response("{}", { status: 404 });
  };
  const api = createApiClient({ fetchImpl: stub });
  assert.equal(api.baseUrl, APIV2_BASE_URL);
  assert.equal((await api.health()).ok, true);
  const deck = await api.cards();
  assert.equal(deck.cards.length, 52);
  assert.match(deck.source, /APIv2/);
  assert.equal((await api.chat("hello")).reply, "Howdy");
  assert.equal(calls[2].method, "POST");
});

test("api client falls back to built-in deck offline", async () => {
  const api = createApiClient({ fetchImpl: async () => { throw new Error("down"); } });
  const deck = await api.cards();
  assert.equal(deck.cards.length, 52);
  assert.match(deck.source, /built-in/);
  await assert.rejects(() => api.health());
});

test("server serves the app, modules and health", async () => {
  const server = createCardServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const base = "http://127.0.0.1:" + server.address().port;
    const home = await (await fetch(base + "/")).text();
    assert.match(home, /Card-a-Rowt/);
    assert.match(home, /Draw a card/);
    assert.equal((await (await fetch(base + "/health")).json()).ok, true);
    const appJs = await (await fetch(base + "/src/app.js")).text();
    assert.match(appJs, /createCardApp/);
    assert.equal((await fetch(base + "/package.json")).status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("packaging config covers exe, dmg, zip, AppImage, deb, tar.gz", async () => {
  const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  assert.deepEqual(pkg.build.win.target, ["nsis", "portable"]);
  assert.deepEqual(pkg.build.mac.target, ["dmg", "zip"]);
  assert.deepEqual(pkg.build.linux.target, ["AppImage", "deb", "tar.gz"]);
  assert.equal(pkg.main, "electron/main.cjs");
});
