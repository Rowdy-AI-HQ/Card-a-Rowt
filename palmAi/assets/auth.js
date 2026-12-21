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
  var SITE_URL = 'https://rowdy-ai-hq.github.io/Card-a-Rowt/';
  var USER_KEY = 'palmai-auth-user';
  var SESSION_KEY = 'palmai-auth-session';
  var PROVIDERS = [
    { id: 'github', label: 'GitHub', icon: '<svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><path fill="#24292f" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>', secrets: 'GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET', callback: '/auth/github/callback' },
    { id: 'google', label: 'Google', icon: '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z"/></svg>', secrets: 'GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET', callback: '/auth/google/callback' }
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
  var api = { API_BASE: API_BASE, PROVIDERS: PROVIDERS, parseAuthReturn: parseAuthReturn, isConfigured: isConfigured, usageUserId: usageUserId, loginUrl: loginUrl, checkStatus: checkStatus, setupSteps: setupSteps, SITE_URL: SITE_URL };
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
  function setupSteps(p) {     var cb = API_BASE + '/auth/' + p.id + '/callback';     if (p.id === 'github') return '<ol><li>Ji: GitHub (Rowdy-AI-HQ) Settings, Developer settings, OAuth Apps, New OAuth App. Application name: palmAi. Homepage URL: ' + SITE_URL + ' Authorization callback URL: ' + cb + '</li><li>Register application, then Generate a new client secret. Never paste the secret in chat.</li><li>Cloudflare dashboard, Workers and Pages, palmai-api, Settings, Variables and Secrets: add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET (secret type), then deploy.</li><li>Make GET ' + API_BASE + '/auth/status return providers.github.configured=true only when those secrets are set. Reload palmAi and Continue with GitHub goes to real GitHub OAuth.</li></ol>';     return '<ol><li>Ji: Google Cloud Console, APIs and Services, OAuth consent screen (External, app name palmAi), then Credentials, Create credentials, OAuth client ID, Web application, name palmAi.</li><li>Authorized redirect URI: ' + cb + '</li><li>Cloudflare dashboard, Workers and Pages, palmai-api, Settings, Variables and Secrets: add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (secret type), then deploy. Never paste the secret in chat.</li><li>Make GET ' + API_BASE + '/auth/status return providers.google.configured=true only when those secrets are set. Reload palmAi and Continue with Google goes to real Google OAuth.</li></ol>';   }   function closeLogin() { var el = document.querySelector('.login-screen'); if (el) el.remove(); document.body.classList.remove('login-open'); }   function openLogin(focus) {     closeLogin();     var el = document.createElement('div'); el.className = 'login-screen'; el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label','Log in to palmAi');     el.innerHTML = '<button type="button" class="login-close" aria-label="Close">Close</button>' +       '<div class="login-brand"><div class="login-logo" aria-hidden="true">\uD83C\uDF34</div><div class="login-name">palmAi</div><p>What can I help with?</p></div>' +       '<div class="login-actions">' + PROVIDERS.map(function(p){ return '<button type="button" class="login-btn login-' + p.id + '" data-provider="' + p.id + '"><span class="auth-icon">' + p.icon + '</span><span>Continue with ' + p.label + '</span></button>'; }).join('') +       '<button type="button" class="login-btn login-email">Log in or sign up</button><div class="login-setup" hidden></div></div>';     document.body.appendChild(el); document.body.classList.add('login-open');     function showSetup(html) { var s = el.querySelector('.login-setup'); s.innerHTML = html; s.hidden = false; s.scrollIntoView({block:'nearest'}); }     el.querySelector('.login-close').addEventListener('click', closeLogin);     el.querySelectorAll('[data-provider]').forEach(function(btn){ btn.addEventListener('click', function(){ var p = PROVIDERS.filter(function(x){return x.id===btn.getAttribute('data-provider');})[0]; checkStatus().then(function(s){ if (s[p.id]) { var url = loginUrl(p.id, location.protocol === 'file:' ? SITE_URL : location.href.split('#')[0]); if (location.protocol === 'file:') window.open(url, '_blank'); else location.href = url; } else { showSetup('<strong>' + p.label + ' login is not configured yet (placeholder client ID verified).</strong>' + setupSteps(p)); } }); }); });     el.querySelector('.login-email').addEventListener('click', function(){ showSetup('<strong>Email login is not configured yet — no fake login.</strong><p>Use Continue with GitHub or Continue with Google after Ji finishes the OAuth setup above. Email sign-up needs a real mail/session service on palmai-api first.</p>'); });     var first = el.querySelector(focus === 'google' ? '.login-google' : '.login-github'); if (first) first.focus();   }   function setupDialog(p) {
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
    b.className = 'auth-btn auth-' + p.id; b.id = p.id + 'LoginBtn';
    b.innerHTML = '<span aria-hidden="true">' + p.icon + '</span> Sign in with ' + p.label;
    b.onclick = function () {
      openLogin(p.id); return; var old = b.innerHTML;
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
