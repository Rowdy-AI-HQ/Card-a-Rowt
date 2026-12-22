/* palmAi Space web app. Original code. */
(function () {
  'use strict';
  var C = window.PalmChat;
  var $ = function (s) { return document.querySelector(s); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var S = window.PalmChatStore; var currentUser = null; var chats = []; // guest = session only; signed-in chats load in init() per account
  var activeId = null; function currentAccountUser() { try { if (window.PalmAuth && PalmAuth.currentUser) return PalmAuth.currentUser(); return JSON.parse(localStorage.getItem('palmai-auth-user') || localStorage.getItem('palmai-github-user') || 'null'); } catch (e) { return null; } } function updateSaveNotice() { var n = $('#saveNotice'); if (n) n.textContent = S ? S.notice(currentUser) : 'Chats are not saved without an account.'; }
  var mode = store.get('palmai-space-mode', 'palmai'); var rowdyModel = C.resolveRowdyModel(store.get('palmai-rowdy-model', C.DEFAULT_ROWDY_MODEL));
  var settings = store.get('palmai-space-settings', { apiKey: '' });
  var busy = false;
  function active() { return chats.find(function (c) { return c.id === activeId; }) || null; }
  function save() { if (S) S.save(localStorage, currentUser, chats, activeId); store.set('palmai-space-mode', mode); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  /* Usage backend (rowdy-usage.areturns13.workers.dev) is checked/counted in send() via C.checkUsage; no visible usage card. */
  function renderSidebar() {
    var list = $('#chatList'); list.innerHTML = '';
    if (!chats.length) list.appendChild(el('p', 'side-label', currentUser ? 'No saved chats yet — start one below.' : 'No chats yet — guest chats clear on reload or close.'));
    chats.forEach(function (c) {
      var row = el('div', 'chat-item' + (c.id === activeId ? ' active' : ''));
      var b = el('button'); b.style.cssText = 'flex:1;text-align:left;color:inherit;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
      b.textContent = c.title; b.title = c.title;
      b.onclick = function () { activeId = c.id; save(); renderAll(); closeSidebar(); };
      var d = el('button', 'del', '×'); d.title = 'Delete chat'; d.setAttribute('aria-label', 'Delete ' + c.title);
      d.onclick = function () { chats = chats.filter(function (x) { return x.id !== c.id; }); if (activeId === c.id) activeId = chats.length ? chats[0].id : null; save(); renderAll(); };
      row.appendChild(b); row.appendChild(d); list.appendChild(row);
    });
  }
  function renderThread() {
    var c = active(), has = c && c.messages.length;
    $('#hero').hidden = !!has; $('#thread').hidden = !has;
    $('#chips').style.display = has ? 'none' : 'flex';
    var thread = $('#thread'); thread.innerHTML = '';
    if (!has) return;
    c.messages.forEach(function (m) {
      var d = el('div', 'msg ' + m.role);
      if (m.role === 'assistant') {
        d.appendChild(el('span', 'src' + (m.source === 'local' ? ' local' : ''), m.label || (m.source === 'local' ? 'Local fallback' : 'PalmAI API')));
        if (m.note) d.appendChild(el('span', 'note', m.note));
      }
      d.appendChild(document.createTextNode(m.text));
      thread.appendChild(d);
    });
    $('#stage').scrollTop = $('#stage').scrollHeight;
  }
  function renderMode() { $('#modeLabel').textContent = C.modeById(mode).label; }
  function renderAll() { renderSidebar(); renderThread(); renderMode(); }
  function newChat() { activeId = null; save(); renderAll(); $('#composer').value = ''; autoGrow(); $('#composer').focus(); closeSidebar(); }
  function closeSidebar() { $('#sidebar').classList.remove('open'); $('#scrim').hidden = true; }
  function syncSend() { $('#sendBtn').disabled = busy || !$('#composer').value.trim(); }
  function autoGrow() { var t = $('#composer'); t.style.height = 'auto'; t.style.height = Math.min(160, t.scrollHeight) + 'px'; syncSend(); }
  function send(text) {
    text = (text != null ? text : $('#composer').value).trim();
    if (!text || busy) return;
    busy = true; syncSend();
    C.checkUsage({ storage: localStorage }).then(function (gate) {
      var c = active();
      if (!c) { c = { id: 'c' + Date.now(), title: C.titleFrom(text), messages: [] }; chats.unshift(c); activeId = c.id; }
      c.messages.push({ role: 'user', text: text });
      if (c.messages.length === 1) c.title = C.titleFrom(text);
      $('#composer').value = ''; autoGrow(); save(); renderAll();
      if (!gate.allowed) {
        c.messages.push({ role: 'assistant', text: gate.message || 'Weekly chat limit reached. Your usage resets soon.', source: 'local', label: 'Usage limit', note: 'Rowdy usage worker reported the weekly limit.' });
        busy = false; save(); renderAll(); syncSend(); return;
      }
      var wait = el('div', 'msg assistant typing', 'palmAi is thinking…');
      $('#thread').appendChild(wait); $('#stage').scrollTop = $('#stage').scrollHeight;
      C.sendChat({ prompt: text, mode: mode, model: rowdyModel, apiKey: settings.apiKey, keyName: 'palmAi Space web',
        onKey: function (k) { settings.apiKey = k; store.set('palmai-space-settings', settings); } })
      .then(function (r) {
        c.messages.push({ role: 'assistant', text: r.text, source: r.source, label: r.label, note: r.note });
        C.bumpLocalUsage(localStorage); busy = false; save(); renderAll(); syncSend(); $('#composer').focus();
      });
    });
  }
  function buildChips() {
    var wrap = $('#chips');
    C.CHIPS.forEach(function (chip) {
      var b = el('button', 'chip');
      b.appendChild(el('span', 'ic', chip.icon));
      b.appendChild(document.createTextNode(chip.label));
      b.onclick = function () { send(chip.prompt); };
      wrap.appendChild(b);
    });
  }
  function buildModes() {
    var menu = $('#modeMenu'); menu.innerHTML = '';
    C.MODES.forEach(function (m) {
      var b = el('button');
      b.appendChild(el('b', '', m.label + (m.id === mode ? '  ✓' : '')));
      b.appendChild(el('small', '', m.hint));
      b.onclick = function () { mode = m.id; save(); renderMode(); menu.hidden = true; buildModes(); };
      menu.appendChild(b);
    });
  }
  function init() {
    currentUser = currentAccountUser(); if (S) { var loaded = S.load(localStorage, currentUser); chats = loaded.chats; activeId = loaded.activeId; } updateSaveNotice(); buildChips(); buildModes(); renderAll(); autoGrow();
    $('#newChatBtn').onclick = newChat;
    $('#newChatTop').onclick = newChat;
    $('#sendBtn').onclick = function () { send(); };
    $('#composer').addEventListener('input', autoGrow);
    $('#composer').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
    $('#modeBtn').onclick = function (e) { e.stopPropagation(); var m = $('#modeMenu'); m.hidden = !m.hidden; };
    document.addEventListener('click', function (e) { if (!$('#modeMenu').contains(e.target)) $('#modeMenu').hidden = true; });
    $('#menuBtn').onclick = function () { $('#sidebar').classList.add('open'); $('#scrim').hidden = false; };
    $('#scrim').onclick = closeSidebar;
    $('#plusBtn').onclick = function () { $('#fileInput').click(); };
    $('#fileInput').addEventListener('change', function () {
      var f = this.files[0]; if (!f) return;
      f.text().then(function (t) { $('#composer').value = 'Summarize and explain this file (' + f.name + '):\n\n' + t.slice(0, 6000); autoGrow(); $('#composer').focus(); });
      this.value = '';
    });
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    $('#micBtn').onclick = function () {
      if (!SR) { $('#composer').placeholder = 'Voice input is not supported in this browser — type instead'; $('#composer').focus(); return; }
      var rec = new SR(); rec.lang = 'en-US';
      $('#micBtn').classList.add('listening');
      rec.onresult = function (e) { $('#composer').value += e.results[0][0].transcript; autoGrow(); };
      rec.onend = rec.onerror = function () { $('#micBtn').classList.remove('listening'); };
      rec.start();
    };
    var dlg = $('#settingsDlg');
    $('#infoBtn').onclick = function () { var i = $('#infoDlg'); if (i && i.showModal) i.showModal(); }; $('#settingsBtn').onclick = function () { $('#apiKeyInput').value = settings.apiKey || ''; if (dlg.showModal) dlg.showModal(); };
    $('#settingsSave').onclick = function () { settings.apiKey = $('#apiKeyInput').value.trim(); store.set('palmai-space-settings', settings); dlg.close(); };
    $('#shareBtn').onclick = function () {
      var c = active();
      var text = c ? c.messages.map(function (m) { return (m.role === 'user' ? 'You' : 'palmAi') + ': ' + m.text; }).join('\n\n') : 'palmAi Space — ' + location.href;
      if (navigator.share) navigator.share({ title: 'palmAi Space', text: text }).catch(function () {});
      else if (navigator.clipboard) { navigator.clipboard.writeText(text); $('#shareBtn').textContent = '✓'; setTimeout(function () { $('#shareBtn').textContent = '⤴'; }, 1500); }
    };
    $('#composer').focus();
  }
  function setupModelAndImage() { var picker = $('#modelPicker'); if (picker) { picker.value = rowdyModel; picker.onchange = function () { rowdyModel = C.resolveRowdyModel(picker.value); picker.value = rowdyModel; store.set('palmai-rowdy-model', rowdyModel); }; } var form = $('#imageForm'); if (form) form.onsubmit = function (event) { event.preventDefault(); var prompt = ($('#imagePrompt').value || '').trim(); if (!prompt) return; var status = $('#imageStatus'); var button = $('#imageButton'); status.textContent = 'Generating AI image with ' + rowdyModel + '…'; button.disabled = true; C.generateImage({ prompt: prompt, model: rowdyModel }).then(function (r) { var img = $('#generatedImage'); img.src = r.image; img.alt = 'AI-generated image: ' + prompt; $('#imageMeta').textContent = (r.modelLabel || r.model) + ' · ' + (r.baseModel || 'Workers AI'); var dl = $('#imageDownload'); dl.href = r.image; dl.download = 'rowdy-' + r.model + '-image.jpg'; $('#imageResult').hidden = false; status.textContent = 'AI-generated image ready (' + r.model + ').'; }).catch(function (err) { status.textContent = 'Image generation failed — no fake image shown. ' + String((err && err.message) || err); }).then(function () { button.disabled = false; }); }; } document.addEventListener('DOMContentLoaded', function () { init(); setupModelAndImage(); });
})();

/* Refresh usage identity when GitHub sign-in state changes (website). */
document.addEventListener('palmai-auth-change', function (e) {
  try {
    var id = e.detail && e.detail.user ? 'github:' + (e.detail.user.id || e.detail.user.login) : '';
    var prev = sessionStorage.getItem('palmai-auth-id');
    if (prev === null) { sessionStorage.setItem('palmai-auth-id', id); return; }
    if (prev !== id) { sessionStorage.setItem('palmai-auth-id', id); location.reload(); }
  } catch (err) {}
});
