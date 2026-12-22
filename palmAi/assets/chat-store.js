/* palmAi chat saving, account-aware.
   No account  -> chats live in memory for this session only. Nothing is
                  written to localStorage, and any pre-account legacy chat
                  keys are removed, so a reload/close clears guest chats.
   Signed in   -> chats are saved in this browser's localStorage under a
                  per-account key (provider:id from the existing PalmAuth
                  state) and restored on return. This is browser-local
                  saving, not cloud sync. OAuth itself is handled by
                  auth.js, which honestly shows setup-needed until the
                  provider secrets are configured — no fake login here. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PalmChatStore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var LEGACY_CHATS = 'palmai-space-chats';
  var LEGACY_ACTIVE = 'palmai-space-active';

  function accountId(user) {
    if (!user) return null;
    var id = user.id || user.login || user.email;
    if (!id) return null;
    return String(user.provider || 'account') + ':' + String(id);
  }
  function keys(user) {
    var id = accountId(user);
    if (!id) return null;
    return { chats: LEGACY_CHATS + ':' + id, active: LEGACY_ACTIVE + ':' + id };
  }
  function read(storage, key, fallback) {
    try { var v = storage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function write(storage, key, value) {
    try { storage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }
  function remove(storage, key) { try { storage.removeItem(key); } catch (e) {} }

  function load(storage, user) {
    var k = keys(user);
    if (!k) {
      // Guest: session only. Drop legacy saved chats so they cannot restore.
      remove(storage, LEGACY_CHATS); remove(storage, LEGACY_ACTIVE);
      return { chats: [], activeId: null, saved: false };
    }
    var chats = read(storage, k.chats, null);
    var activeId = read(storage, k.active, null);
    if (!Array.isArray(chats)) {
      // One-time migration of pre-account chats into this account, then the
      // shared legacy keys are removed so guests/other accounts can't see them.
      var legacy = read(storage, LEGACY_CHATS, null);
      chats = Array.isArray(legacy) ? legacy : [];
      if (activeId == null) activeId = read(storage, LEGACY_ACTIVE, null);
      if (chats.length) { write(storage, k.chats, chats); write(storage, k.active, activeId); }
    }
    remove(storage, LEGACY_CHATS); remove(storage, LEGACY_ACTIVE);
    if (!chats.some(function (c) { return c && c.id === activeId; })) {
      activeId = chats.length ? chats[0].id : null;
    }
    return { chats: chats, activeId: activeId, saved: true };
  }

  function save(storage, user, chats, activeId) {
    var k = keys(user);
    if (!k) return false; // guest: deliberately not saved anywhere
    write(storage, k.chats, chats || []);
    write(storage, k.active, activeId || null);
    return true;
  }

  function notice(user) {
    var id = accountId(user);
    if (!id) return 'Not signed in: chats are not saved. This session only — cleared on reload or close. Sign in to save chats to your account in this browser.';
    var name = user.login || user.email || user.name || id;
    return 'Signed in as ' + name + ': chats are saved in this browser for your account and restored when you return.';
  }

  return { accountId: accountId, keys: keys, load: load, save: save, notice: notice,
           LEGACY_CHATS: LEGACY_CHATS, LEGACY_ACTIVE: LEGACY_ACTIVE };
});
