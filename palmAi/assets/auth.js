/* palmAi Space - GitHub sign-in for the WEBSITE (not the usage dashboard).
   OAuth runs through PalmAI-api: GET /auth/github -> GitHub -> /auth/github/callback.
   Readiness is probed at GET /auth/status. Until the OAuth app secrets are set
   in Cloudflare (GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET) and /auth/status reports
   githubConfigured:true, the button shows an honest setup state - never a fake login.
   Callback contract: redirect back to the site with
   #palmai_user=<urlencoded JSON {id,login,name,avatar_url}> (and optionally
   #palmai_session=<token>). Usage then keys to github:<id>. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PalmAuth = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var API_BASE = 'https://palmai-api.areturns13.workers.dev';
  var USER_KEY = 'palmai-github-user';
  var SESSION_KEY = 'palmai-github-session';
  function parseAuthReturn(hash, search) {
    var out = { user: null, session: null };
    try {
      var h = new URLSearchParams(String(hash || '').replace(/^#/, ''));
      var q = new URLSearchParams(String(search || '').replace(/^\?/, ''));
      var raw = h.get('palmai_user') || q.get('palmai_user');
      if (raw) { var u = JSON.parse(raw); if (u && (u.login || u.id)) out.user = { id: u.id || null, login: u.login || '', name: u.name || u.login || '', avatar_url: u.avatar_url || '' }; }
      out.session = h.get('palmai_session') || q.get('palmai_session') || null;
    } catch (e) {}
    return out;
  }
  function isConfigured(status) {
    if (!status || typeof status !== 'object') return false;
    if (status.githubConfigured === true) return true;
    if (status.github && status.github.configured === true) return true;
    if (status.providers && status.providers.github && status.providers.github.configured === true) return true;
    return false;
  }
  function usageUserId(user, deviceId) {
    if (user && (user.id || user.login)) return 'github:' + (user.id || user.login);
    return deviceId || null;
  }
  function loginUrl(returnTo) {
    return API_BASE + '/auth/github?return_to=' + encodeURIComponent(returnTo || '');
  }
  function checkStatus(fetchImpl) {
    var f = fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
    if (!f) return Promise.resolve({ configured: false, reason: 'no_fetch' });
    return f(API_BASE + '/auth/status', { headers: { accept: 'application/json' } })
      .then(function (res) { if (!res.ok) throw new Error('status_' + res.status); return res.json(); })
      .then(function (data) { return { configured: isConfigured(data), data: data }; })
      .catch(function () { return { configured: false, reason: 'not_configured' }; });
  }
  var api = { API_BASE: API_BASE, parseAuthReturn: parseAuthReturn, isConfigured: isConfigured, usageUserId: usageUserId, loginUrl: loginUrl, checkStatus: checkStatus };
  if (typeof document === 'undefined') return api;
  /* ---- browser UI ---- */
  function storedUser() { try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch (e) { return null; } }
  function emit() { document.dispatchEvent(new CustomEvent('palmai-auth-change', { detail: { user: storedUser() } })); }
  api.currentUser = storedUser;
  api.logout = function () { try { localStorage.removeItem(USER_KEY); localStorage.removeItem(SESSION_KEY); } catch (e) {} render(); emit(); };
  function consumeReturn() {
    var r = parseAuthReturn(location.hash, location.search);
    if (r.user) {
      try { localStorage.setItem(USER_KEY, JSON.stringify(r.user)); if (r.session) localStorage.setItem(SESSION_KEY, r.session); } catch (e) {}
      history.replaceState(null, '', location.pathname);
    }
  }
  function setupDialog() {
    var dlg = document.getElementById('authSetupDlg');
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.id = 'authSetupDlg';
      dlg.innerHTML = '<h2>GitHub sign-in is being set up</h2>' +
        '<p>Sign-in will run through the PalmAI API (<code>/auth/github</code>), but the GitHub OAuth app secrets are not configured yet, so we will not send you to a broken login.</p>' +
        '<p><b>For the site owner:</b> create a GitHub OAuth app with callback <code>https://palmai-api.areturns13.workers.dev/auth/github/callback</code>, set <code>GITHUB_CLIENT_ID</code> and <code>GITHUB_CLIENT_SECRET</code> in Cloudflare, and have <code>GET /auth/status</code> return <code>{"githubConfigured":true}</code>. The callback should redirect back here with <code>#palmai_user=…</code>. This button then activates automatically.</p>' +
        '<p>Until then, palmAi Space works fully without an account — chats stay on this device.</p>' +
        '<form method="dialog"><button class="btn">Got it</button></form>';
      document.body.appendChild(dlg);
    }
    if (dlg.showModal) dlg.showModal();
  }
  function render() {
    var user = storedUser();
    document.querySelectorAll('[data-auth-slot]').forEach(function (slot) {
      slot.innerHTML = '';
      if (user) {
        var wrap = document.createElement('span'); wrap.className = 'auth-user';
        if (user.avatar_url) { var img = document.createElement('img'); img.src = user.avatar_url; img.alt = ''; img.className = 'auth-avatar'; wrap.appendChild(img); }
        var name = document.createElement('span'); name.className = 'auth-name'; name.textContent = user.name || user.login; name.title = '@' + user.login;
        var out = document.createElement('button'); out.className = 'auth-btn ghost'; out.textContent = 'Log out'; out.onclick = api.logout;
        wrap.appendChild(name); wrap.appendChild(out); slot.appendChild(wrap);
      } else {
        var b = document.createElement('button'); b.className = 'auth-btn'; b.id = 'githubLoginBtn';
        b.innerHTML = '<span aria-hidden="true">🐙</span> Sign in with GitHub';
        b.onclick = function () {
          b.disabled = true; b.textContent = 'Checking sign-in…';
          checkStatus().then(function (s) {
            if (s.configured) { location.href = loginUrl(location.href.split('#')[0]); }
            else { b.disabled = false; b.innerHTML = '<span aria-hidden="true">🐙</span> Sign in with GitHub'; setupDialog(); }
          });
        };
        slot.appendChild(b);
      }
    });
  }
  function init() {
    consumeReturn();
    /* Auto-place a slot in the site nav / app topbar if the page has none. */
    if (!document.querySelector('[data-auth-slot]')) {
      var host = document.querySelector('.site-nav .in') || document.querySelector('.topbar');
      if (host) { var s = document.createElement('span'); s.setAttribute('data-auth-slot', ''); host.appendChild(s); }
    }
    render(); emit();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  return api;
});
