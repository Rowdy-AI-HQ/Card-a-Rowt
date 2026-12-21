const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../assets/chat-core.js');

function jsonRes(body, ok = true, status = 200) {
  return Promise.resolve({ ok, status, json: () => Promise.resolve(body) });
}
function memStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

test('chips and modes match the palmAi Space UI', () => {
  assert.deepEqual(C.CHIPS.map((c) => c.label), ['Write a post', 'Codex prompt', 'Business plan', 'Compare trucks', 'Price a card', 'Explain simply']);
  assert.deepEqual(C.MODES.map((m) => m.label), ['palmAi', 'palmAi Codex', 'palmAi Business', 'palmAi Simple']);
});

test('local fallback answers each chip topic', () => {
  for (const chip of C.CHIPS) assert.ok(C.localReply(chip.prompt, 'palmai').length > 80, chip.label);
  assert.match(C.localReply('Compare trucks', 'palmai'), /Towing/);
  assert.match(C.localReply('Price a card to sell', 'palmai'), /sold listings/);
});

test('extractReply handles common shapes and placeholder detection', () => {
  assert.equal(C.extractReply({ reply: 'hi' }), 'hi');
  assert.equal(C.extractReply({ choices: [{ message: { content: 'yo' } }] }), 'yo');
  assert.equal(C.isPlaceholder('Hello from PalmAI API!'), true);
  assert.equal(C.isPlaceholder('A real answer'), false);
});

test('sendChat prefers Rowdy APIv2 Workers AI and labels it', async () => {
  const calls = [];
  const fetchImpl = (url) => { calls.push(url); return jsonRes({ reply: 'Rowdy says hi', ai: true }); };
  const r = await C.sendChat({ prompt: 'hello', fetchImpl });
  assert.equal(r.source, 'rowdy');
  assert.equal(r.label, 'Rowdy · APIv2 · Workers AI');
  assert.match(calls[0], /apiv2\.areturns13\.workers\.dev\/chat$/);
});

test('sendChat falls through APIv3, PalmAI placeholder, then labeled local', async () => {
  const fetchImpl = (url) => {
    if (url.includes('/v1/keys')) return jsonRes({ key: 'palm_test' });
    if (url.includes('/v1/chat')) return jsonRes({ reply: 'Hello from PalmAI API!' });
    return Promise.reject(new Error('down'));
  };
  const r = await C.sendChat({ prompt: 'Explain simply how chat works', mode: 'simple', fetchImpl });
  assert.equal(r.source, 'local');
  assert.equal(r.label, 'Local fallback');
  assert.match(r.note, /not AI/);
  assert.match(r.text, /simple version/);
});

test('usage card uses Rowdy usage worker, then local count', async () => {
  const storage = memStorage();
  const fetchImpl = () => jsonRes({ used: 3, limit: 20, percentRemaining: 85, resetAt: '2026-12-28T00:00:00Z' });
  const u = await C.fetchUsage({ fetchImpl, storage });
  assert.equal(u.source, 'rowdy-usage');
  assert.equal(u.headline, '85% left');
  const local = await C.fetchUsage({ fetchImpl: () => Promise.reject(new Error('down')), storage });
  assert.equal(local.source, 'local');
  C.bumpLocalUsage(storage);
  assert.equal(C.getLocalUsage(storage).used, 1);
});
