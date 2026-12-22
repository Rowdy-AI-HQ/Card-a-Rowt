const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../assets/chat-store.js');

function fakeStorage(seed) {
  const m = new Map(Object.entries(seed || {}));
  return { getItem: k => (m.has(k) ? m.get(k) : null),
           setItem: (k, v) => m.set(k, String(v)),
           removeItem: k => m.delete(k), _map: m };
}
const alice = { provider: 'github', id: 1, login: 'alice' };
const bob = { provider: 'google', id: 2, email: 'bob@example.com' };
const chat = { id: 'c1', title: 'Hi', messages: [{ role: 'user', text: 'hi' }] };

test('guest: chats are not saved and legacy saved chats do not restore', () => {
  const st = fakeStorage({ [S.LEGACY_CHATS]: JSON.stringify([chat]), [S.LEGACY_ACTIVE]: '"c1"' });
  assert.equal(S.save(st, null, [chat], 'c1'), false);
  const loaded = S.load(st, null);
  assert.deepEqual(loaded, { chats: [], activeId: null, saved: false });
  assert.equal(st.getItem(S.LEGACY_CHATS), null);
  assert.match(S.notice(null), /not saved.*session only.*cleared on reload or close/i);
});

test('signed in: chats save per account and restore, isolated from other accounts', () => {
  const st = fakeStorage();
  assert.equal(S.save(st, alice, [chat], 'c1'), true);
  assert.ok(st.getItem('palmai-space-chats:github:1'));
  const back = S.load(st, alice);
  assert.equal(back.saved, true);
  assert.deepEqual(back.chats, [chat]);
  assert.equal(back.activeId, 'c1');
  assert.deepEqual(S.load(st, bob).chats, []);
  assert.deepEqual(S.load(st, null).chats, []);
  // Guest load must not delete the signed-in account's saved chats.
  assert.deepEqual(S.load(st, alice).chats, [chat]);
  assert.match(S.notice(alice), /Signed in as alice: chats are saved/);
});

test('signed in: legacy chats migrate once into the account', () => {
  const st = fakeStorage({ [S.LEGACY_CHATS]: JSON.stringify([chat]), [S.LEGACY_ACTIVE]: '"c1"' });
  const loaded = S.load(st, alice);
  assert.deepEqual(loaded.chats, [chat]);
  assert.equal(st.getItem(S.LEGACY_CHATS), null);
  assert.deepEqual(S.load(st, bob).chats, []);
});
