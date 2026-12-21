/* palmAi Space - GitHub AND Google sign-in for the app + website (NOT the
   usage dashboard). OAuth runs through PalmAI-api:
   GET /auth/github and GET /auth/google -> provider -> /auth/<provider>/callback.
   Readiness is probed at GET /auth/status. Until the OAuth secrets are set in
   Cloudflare (GITHUB_CLIENT_ID/SECRET, GOOGLE_CLIENT_ID/SECRET) and /auth/status
   reports that provider configured, its button shows an honest setup state -
   never a fake login. Verified 2026-12-21: both providers still use placeholder
   client IDs, so both buttons are in setup state.
   Callback contract: redirect back with
   #palmai_user=<urlencoded JSON {provider,id,login|email,name,avatar_url}>
   (optionally #palmai_session=<token>). Usage then keys to <provider>:<id>. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PalmAuth = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var API_BASE = 'https://palmai-api.areturns13.workers.dev';
  var SITE_URL = 'https://palmyflask.github.io/Card-a-Rowt/';
  var USER_KEY = 'palmai-auth-user';
  var SESSION_KEY = 'palmai-auth-session';
  var PROVIDERS = [
    { id: 'github', label: 'GitHub', icon: '🐙', secrets: 'GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET', callback: '/auth/github/callback' },
    { id: 'google', label: 'Google', icon: 'G', secrets: 'GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET', callback: '/auth/google/callback' }
  ];
  function parseAuthReturn(hash, search) {
    var out = { user: null, session: null };
    try {
      var h = new URLSearchParams(String(hash || '').replace(/^#/, ''));
      var q = new URLSearchParams(String(search || '').replace(/^\?/, ''));
      var raw = h.get('palmai_user') || q.get('palmai_user');
      if (raw) {
        var u = JSON.parse(raw);
        var login = u.login || u.email || '';
        if (u && (login || u.id || u.sub)) out.user = {
          provider: (u.provider === 'google' ? 'google' : 'github'),
          id: u.id || u.sub || null, login: login,
          name: u.name || login, avatar_url: u.avatar_url || u.picture || ''
        };
      }
      out.session = h.get('palmai_session') || q.get('palmai_session') || null;
    } catch (e) {}
    return out;
  }
  function isConfigured(status, provider) {
    if (!status || typeof status !== 'object') return false;
    if (status[provider + 'Configured'] === true) return true;
    if (status[provider] && status[provider].configured === true) return true;
    if (status.providers && status.providers[provider] && status.providers[provider].configured === true) return true;
    return false;
  }
  function usageUserId(user, deviceId) {
    if (user && (user.id || user.login)) return (user.provider || 'github') + ':' + (user.id || user.login);
    return deviceId || null;
  }
  function loginUrl(provider, returnTo) {
    return API_BASE + '/auth/' + provider + '?return_to=' + encodeURIComponent(returnTo || SITE_URL);
  }
  function checkStatus(fetchImpl) {
    var f = fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
    if (!f) return Promise.resolve({ github: false, google: false });
    return f(API_BASE + '/auth/status', { headers: { accept: 'application/json' } })
      .then(function (res) { if (!res.ok) throw new Error('status_' + res.status); return res.json(); })
      .then(function (data) { return { github: isConfigured(data, 'github'), google: isConfigured(data, 'google'), data: data }; })
      .catch(function () { return { github: false, google: false }; });
  }
  var api = { API_BASE: API_BASE, PROVIDERS: PROVIDERS, parseAuthReturn: parseAuthReturn, isConfigured: isConfigured, usageUserId: usageUserId, loginUrl: loginUrl, checkStatus: checkStatus };
  if (typeof document === 'undefined') return api;
  function storedUser() {
    try { return JSON.parse(localStorage.getItem(USER_KEY) || localStorage.getItem('palmai-github-user') || 'null'); } catch (e) { return null; }
  }
  function setUsageIdentity(user) {
    try {
      if (user) localStorage.setItem('palmai-device-id', usageUserId(user));
      else if (/^(github|google):/.test(localStorage.getItem('palmai-device-id') || '')) localStorage.removeItem('palmai-device-id');
    } catch (e) {}
  }
  function emit() { document.dispatchEvent(new CustomEvent('palmai-auth-change', { detail: { user: storedUser() } })); }
  api.currentUser = storedUser;
  api.logout = function () {
    try { localStorage.removeItem(USER_KEY); localStorage.removeItem(SESSION_KEY); localStorage.removeItem('palmai-github-user'); } catch (e) {}
    setUsageIdentity(null); render(); emit();
  };
  function consumeReturn() {
    var r = parseAuthReturn(location.hash, location.search);
    if (r.user) {
      try { localStorage.setItem(USER_KEY, JSON.stringify(r.user)); if (r.session) localStorage.setItem(SESSION_KEY, r.session); } catch (e) {}
      setUsageIdentity(r.user);
      history.replaceState(null, '', location.pathname);
    } else if (storedUser()) setUsageIdentity(storedUser());
  }
  function setupDialog(p) {
    var dlg = document.getElementById('authSetupDlg');
    if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'authSetupDlg'; document.body.appendChild(dlg); }
    dlg.innerHTML = '<h2>' + p.label + ' sign-in is being set up</h2>' +
      '<p>Sign-in will run through the PalmAI API (<code>/auth/' + p.id + '</code>), but the ' + p.label + ' OAuth secrets are not configured yet, so we will not send you to a broken login.</p>' +
      '<p><b>For the site owner:</b> create a ' + p.label + ' OAuth app with callback <code>' + API_BASE + p.callback + '</code>, set <code>' + p.secrets + '</code> in Cloudflare, and have <code>GET /auth/status</code> return <code>{"' + p.id + 'Configured":true}</code>. The callback should redirect back with <code>#palmai_user=…</code>. This button then activates automatically in the website and desktop app.</p>' +
      '<p>Until then, palmAi Space works fully without an account — chats stay on this device.</p>' +
      '<form method="dialog"><button class="btn">Got it</button></form>';
    if (dlg.showModal) dlg.showModal();
  }
  function providerButton(p) {
    var b = document.createElement('button');
    b.className = 'auth-btn'; b.id = p.id + 'LoginBtn';
    b.innerHTML = '<span aria-hidden="true">' + p.icon + '</span> Sign in with ' + p.label;
    b.onclick = function () {
      b.disabled = true; var old = b.innerHTML; b.textContent = 'Checking sign-in…';
      checkStatus().then(function (s) {
        if (s[p.id]) {
          var url = loginUrl(p.id, location.protocol === 'file:' ? SITE_URL : location.href.split('#')[0]);
          if (location.protocol === 'file:') window.open(url, '_blank'); else location.href = url;
          b.disabled = false; b.innerHTML = old;
        } else { b.disabled = false; b.innerHTML = old; setupDialog(p); }
      });
    };
    return b;
  }
  function render() {
    var user = storedUser();
    document.querySelectorAll('[data-auth-slot]').forEach(function (slot) {
      slot.innerHTML = '';
      if (user) {
        var wrap = document.createElement('span'); wrap.className = 'auth-user';
        if (user.avatar_url) { var img = document.createElement('img'); img.src = user.avatar_url; img.alt = ''; img.className = 'auth-avatar'; wrap.appendChild(img); }
        var name = document.createElement('span'); name.className = 'auth-name';
        name.textContent = user.name || user.login;
        name.title = (user.provider === 'google' ? 'Google' : 'GitHub') + ' · ' + user.login;
        var out = document.createElement('button'); out.className = 'auth-btn ghost'; out.textContent = 'Log out'; out.onclick = api.logout;
        wrap.appendChild(name); wrap.appendChild(out); slot.appendChild(wrap);
      } else {
        var box = document.createElement('span'); box.className = 'auth-buttons';
        PROVIDERS.forEach(function (p) { box.appendChild(providerButton(p)); });
        slot.appendChild(box);
      }
    });
  }
  function init() {
    consumeReturn();
    if (!document.querySelector('[data-auth-slot]')) {
      var host = document.querySelector('.site-nav .in') || document.querySelector('.topbar');
      if (host) { var s = document.createElement('span'); s.setAttribute('data-auth-slot', ''); host.appendChild(s); }
    }
    render(); emit();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  return api;
});
