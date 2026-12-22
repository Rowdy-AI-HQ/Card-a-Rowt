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

/* Clean chat: model picker + image generation live in + Tools, explanations in Info. */
document.addEventListener('DOMContentLoaded',function(){try{var picker=document.getElementById('modelPicker');if(!picker||document.getElementById('toolsBtn'))return;var section=picker.closest('section');var info=document.getElementById('infoDlg');if(section&&info){section.querySelectorAll('p').forEach(function(p){if(p.id!=='imageStatus'&&p.textContent.trim()){var q=document.createElement('p');q.textContent=p.textContent;info.appendChild(q);}});}var btn=document.createElement('button');btn.type='button';btn.id='toolsBtn';btn.className='mode-btn';btn.textContent='+ Tools';btn.setAttribute('aria-haspopup','true');btn.setAttribute('aria-expanded','false');btn.title='Model, image and tools';var panel=document.createElement('div');panel.id='toolsPanel';panel.hidden=true;panel.setAttribute('aria-label','Rowdy model and AI image tools');panel.style.cssText='position:fixed;top:58px;left:8px;right:8px;max-width:430px;margin:0 auto;max-height:75vh;overflow:auto;background:#171a21;color:#f3f4f6;border:1px solid #333a47;border-radius:18px;box-shadow:0 18px 50px rgba(0,0,0,.45);padding:14px;z-index:60;display:grid;gap:10px';var label=picker.closest('label')||picker;label.style.cssText='display:grid;gap:6px;font-size:14px';picker.style.cssText='width:100%;padding:10px;border-radius:12px';panel.appendChild(label);['imageForm','imageStatus','imageResult'].forEach(function(id){var n=document.getElementById(id);if(n)panel.appendChild(n);});var form=document.getElementById('imageForm');if(form){form.style.cssText='display:flex;gap:8px;flex-wrap:wrap';var inp=document.getElementById('imagePrompt');if(inp){inp.placeholder='Describe an image';inp.style.cssText='flex:1;min-width:170px;padding:10px;border-radius:12px';}}var attach=document.createElement('button');attach.type='button';attach.textContent='Attach text file';attach.style.cssText='justify-self:start;padding:8px 12px;border-radius:999px';attach.onclick=function(){var f=document.getElementById('fileInput');if(f)f.click();};panel.appendChild(attach);var spacer=document.querySelector('.topbar .spacer');if(spacer){spacer.parentNode.insertBefore(btn,spacer);}document.body.appendChild(panel);function toggle(open){panel.hidden=open===undefined?!panel.hidden:!open;btn.setAttribute('aria-expanded',String(!panel.hidden));}btn.onclick=function(e){e.stopPropagation();toggle();};document.addEventListener('click',function(e){if(!panel.hidden&&!panel.contains(e.target)&&e.target!==btn)toggle(false);});var plus=document.getElementById('plusBtn');if(plus){plus.title='Tools: model, image, attach';plus.setAttribute('aria-label','Open tools menu');plus.addEventListener('click',function(e){e.preventDefault();e.stopImmediatePropagation();toggle();},true);}if(section)section.remove();}catch(e){console.warn('tools menu',e);}});

document.addEventListener('DOMContentLoaded',function(){setTimeout(function(){var p=document.getElementById('toolsPanel');if(!p)return;p.style.display='none';function sync(){setTimeout(function(){p.style.display=p.hidden?'none':'grid';},0);}var b=document.getElementById('toolsBtn');if(b)b.addEventListener('click',sync);var plus=document.getElementById('plusBtn');if(plus)plus.addEventListener('click',sync);document.addEventListener('click',sync);},0);});

/* Clean chat UI: no API badge / Answered-by in thread (moved to Info),
   user dark-blue bubble right, assistant plain white text left, working actions. */
document.addEventListener('DOMContentLoaded',function(){
 var style=document.createElement('style');
 style.textContent='.msg.user{margin-left:auto;background:#1e3a5f;color:#fff;border-radius:18px 18px 4px 18px;padding:10px 14px;max-width:82%;width:fit-content}.msg.assistant{background:transparent;color:#fff;padding:6px 2px;max-width:92%}.msg .src,.msg .note{display:none!important}.msg-actions{display:flex;gap:4px;margin-top:6px}.msg-actions button{background:transparent;border:0;color:#a3a3a3;cursor:pointer;font-size:15px;padding:6px;border-radius:8px}.msg-actions button:hover,.msg-actions button.on{color:#fff;background:#262626}';
 document.head.appendChild(style);
 var info=document.getElementById('infoDlg');
 if(info&&!info.dataset.answeredBy){info.dataset.answeredBy='1';var p=document.createElement('p');p.textContent='Answered by Rowdy API (APIv3 gateway -> APIv2 -> Workers AI). Model details are in + Tools; source badges are kept here in Info, not in the chat thread.';info.appendChild(p);}
 function textOf(msg){var c=msg.cloneNode(true);c.querySelectorAll('.src,.note,.msg-actions').forEach(function(n){n.remove();});return c.textContent.trim();}
 function enhance(msg){
  if(!msg.classList||!msg.classList.contains('assistant')||msg.querySelector('.msg-actions'))return;
  var bar=document.createElement('div');bar.className='msg-actions';
  function btn(icon,label,fn){var b=document.createElement('button');b.type='button';b.textContent=icon;b.title=label;b.setAttribute('aria-label',label);b.onclick=function(){fn(b);};bar.appendChild(b);return b;}
  btn('⧉','Copy',function(b){navigator.clipboard&&navigator.clipboard.writeText(textOf(msg));b.textContent='✓';setTimeout(function(){b.textContent='⧉';},1200);});
  btn('👍','Good response',function(b){b.classList.toggle('on');try{localStorage.setItem('palmai-feedback',JSON.stringify({t:Date.now(),v:b.classList.contains('on')?'up':'none'}));}catch(e){}});
  btn('👎','Bad response',function(b){b.classList.toggle('on');try{localStorage.setItem('palmai-feedback',JSON.stringify({t:Date.now(),v:b.classList.contains('on')?'down':'none'}));}catch(e){}});
  btn('🔊','Speak',function(){try{var u=new SpeechSynthesisUtterance(textOf(msg));speechSynthesis.cancel();speechSynthesis.speak(u);}catch(e){}});
  btn('⤴','Share',function(){var t=textOf(msg);if(navigator.share)navigator.share({text:t}).catch(function(){});else if(navigator.clipboard)navigator.clipboard.writeText(t);});
  btn('…','More',function(){var d=document.getElementById('infoDlg');if(d&&d.showModal)d.showModal();});
  msg.appendChild(bar);
 }
 function scan(){document.querySelectorAll('.msg.assistant').forEach(enhance);}
 scan();
 var thread=document.getElementById('thread');
 if(thread)new MutationObserver(scan).observe(thread,{childList:true,subtree:true});
});

/* Settings screen (black): X, Settings, info, Account, Switch account,
   Upgrade palmAi Plus (no fake payment), Customize, General, Notifications,
   Voice, Safety, Security and login, Remote control, Storage, Data controls,
   Ads controls, Log out. Each opens a real panel. Bottom blue Chat pill + avatar. */
document.addEventListener('DOMContentLoaded',function(){
 var dlg=document.getElementById('settingsDlg');if(!dlg||dlg.dataset.blackSettings)return;dlg.dataset.blackSettings='1';
 var style=document.createElement('style');
 style.textContent='#settingsDlg{background:#000;color:#fff;border:0;border-radius:22px;width:min(520px,94vw);max-height:92vh;padding:0}#settingsDlg::backdrop{background:rgba(0,0,0,.7)}.set-head{display:flex;align-items:center;gap:12px;padding:18px}.set-head h2{flex:1;text-align:center;margin:0;font-size:20px}.set-x{background:#1c1c1e;color:#fff;border:0;border-radius:50%;width:38px;height:38px;font-size:18px;cursor:pointer}.set-list{padding:0 14px 90px;overflow:auto;max-height:76vh}.set-row{display:flex;width:100%;align-items:center;gap:12px;background:transparent;border:0;border-bottom:1px solid #1c1c1e;color:#fff;padding:16px 4px;font-size:16px;text-align:left;cursor:pointer}.set-row span{flex:1}.set-panel{background:#111;border:1px solid #262626;border-radius:16px;padding:14px;margin:10px 0;color:#d4d4d4;line-height:1.5}.set-panel button,.set-panel a.btn{background:#262626;color:#fff;border:0;border-radius:999px;padding:9px 14px;cursor:pointer;text-decoration:none;display:inline-block;margin:4px 4px 4px 0}.set-bottom{position:sticky;bottom:0;display:flex;gap:10px;align-items:center;justify-content:center;padding:14px;background:#000}.chat-pill{background:#2563eb;color:#fff;border:0;border-radius:999px;padding:13px 34px;font-size:16px;cursor:pointer}.avatar-btn{width:46px;height:46px;border-radius:50%;border:0;background:#374151;color:#fff;font-size:20px;cursor:pointer}';
 document.head.appendChild(style);
 var user=null;try{user=JSON.parse(localStorage.getItem('palmai-auth-user')||'null');}catch(e){}
 var name=(user&&(user.login||user.name))||'Guest';
 var panels={
  'Account':'<b>'+name+'</b><br>'+(user?'Signed in with GitHub.':'Guest session — chats may clear on reload.')+'<br><button data-act="account-refresh">Refresh account</button>',
  'Switch account':'Sign out locally, then sign in with another GitHub account.<br><button data-act="switch">Switch account</button>',
  'Upgrade palmAi Plus':'palmAi Plus is not sold here yet — <b>no payment is taken in this app</b>. Rowdy 3.0 remains the highest/best default model for everyone.<br><button data-act="plus">Notify me later</button> <span id="plusMsg"></span>',
  'Customize palmAi':'Model picker and image generation are in <b>+ Tools</b> at the top. Current model: '+(localStorage.getItem('palmai-rowdy-model')||'rowdy-3.0')+'<br><button data-act="tools">Open + Tools</button>',
  'General':'Language: en-US. Theme: dark. Enter sends, Shift+Enter for a new line.<br><label><input type="checkbox" data-pref="enterSend" checked> Enter to send</label>',
  'Notifications':'Browser notifications for replies.<br><button data-act="notify">Enable notifications</button> <span>'+(window.Notification?Notification.permission:'unsupported')+'</span>',
  'Voice':'Rowdy Voice with Kokoro (af_heart) and browser fallback. Tap the mic to talk, 🔊 on a reply to hear it.<br><button data-act="voice-test">Test voice</button>',
  'Safety':'palmAi can make mistakes — check important information. Images are labeled AI-generated. Remote shell is never public or unauthenticated.',
  'Security and login':'Login uses GitHub. API keys stay on your device; never put keys or tokens in a page.<br><button data-act="clear-key">Clear saved API key</button>',
  'Remote control':'Linux server terminal / Remote with Rowdy-Shell terminal pane.<br><a class="btn" href="remote.html">Open Remote</a>',
  'Storage':'Local data used by palmAi in this browser: <span id="storageSize">…</span><br><button data-act="storage">Measure</button><button data-act="clear-cache">Clear cache</button>',
  'Data controls':'Export or delete your local chats and settings.<br><button data-act="export">Export data</button><button data-act="delete-data">Delete local data</button>',
  'Ads controls':'No ads are shown in palmAi. Personalized ads: <label><input type="checkbox" data-pref="ads"> allow (off by default)</label>'
 };
 var rows=['Account','Switch account','Upgrade palmAi Plus','Customize palmAi','General','Notifications','Voice','Safety','Security and login','Remote control','Storage','Data controls','Ads controls'];
 dlg.innerHTML='<div class="set-head"><button class="set-x" id="setClose" aria-label="Close settings">✕</button><h2>Settings</h2><button class="set-x" id="setInfo" aria-label="Info">ⓘ</button></div>'
  +'<div class="set-list">'+rows.map(function(r){return '<button class="set-row" data-row="'+r+'"><span>'+r+'</span><span aria-hidden="true">›</span></button><div class="set-panel" hidden id="panel-'+r.replace(/[^a-z]/gi,'')+'">'+panels[r]+'</div>';}).join('')
  +'<button class="set-row" id="setLogout" style="color:#f87171"><span>Log out</span></button></div>'
  +'<div class="set-bottom"><button class="chat-pill" id="setChat">Chat</button><button class="avatar-btn" id="setAvatar" aria-label="Account">'+name.slice(0,1).toUpperCase()+'</button></div>';
 function close(){dlg.close();}
 dlg.querySelector('#setClose').onclick=close;
 dlg.querySelector('#setChat').onclick=close;
 dlg.querySelector('#setInfo').onclick=function(){var i=document.getElementById('infoDlg');if(i&&i.showModal)i.showModal();};
 dlg.querySelector('#setAvatar').onclick=function(){var p=dlg.querySelector('#panel-Account');if(p)p.hidden=false;};
 dlg.querySelectorAll('[data-row]').forEach(function(b){b.onclick=function(){var p=dlg.querySelector('#panel-'+b.dataset.row.replace(/[^a-z]/gi,''));if(p)p.hidden=!p.hidden;};});
 dlg.querySelector('#setLogout').onclick=function(){try{localStorage.removeItem('palmai-auth-user');sessionStorage.removeItem('palmai-auth-id');}catch(e){}location.reload();};
 dlg.addEventListener('click',function(e){
  var act=e.target.dataset&&e.target.dataset.act;if(!act)return;
  if(act==='switch'){localStorage.removeItem('palmai-auth-user');location.reload();}
  if(act==='plus'){var m=dlg.querySelector('#plusMsg');if(m)m.textContent='Saved — no payment taken.';localStorage.setItem('palmai-plus-interest','1');}
  if(act==='tools'){close();var t=document.getElementById('toolsBtn');if(t)t.click();}
  if(act==='notify'&&window.Notification)Notification.requestPermission();
  if(act==='voice-test'){var u=new SpeechSynthesisUtterance('Hello from Rowdy Voice.');speechSynthesis.speak(u);}
  if(act==='clear-key'){try{var s=JSON.parse(localStorage.getItem('palmai-space-settings')||'{}');s.apiKey='';localStorage.setItem('palmai-space-settings',JSON.stringify(s));}catch(err){}e.target.textContent='Cleared ✓';}
  if(act==='storage'){var n=0;for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);n+=(localStorage.getItem(k)||'').length;}var el=dlg.querySelector('#storageSize');if(el)el.textContent=Math.round(n/102.4)/10+' KB';}
  if(act==='clear-cache'){if(window.caches)caches.keys().then(function(ks){ks.forEach(function(k){caches.delete(k);});});e.target.textContent='Cleared ✓';}
  if(act==='export'){var data={};for(var j=0;j<localStorage.length;j++){var key=localStorage.key(j);if(key.indexOf('palmai')===0)data[key]=localStorage.getItem(key);}var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='palmai-data.json';a.click();}
  if(act==='delete-data'){if(confirm('Delete local palmAi chats and settings?')){Object.keys(localStorage).filter(function(k){return k.indexOf('palmai')===0;}).forEach(function(k){localStorage.removeItem(k);});location.reload();}}
  if(act==='account-refresh')location.reload();
 });
 dlg.querySelectorAll('[data-pref]').forEach(function(c){var k='palmai-pref-'+c.dataset.pref;c.checked=localStorage.getItem(k)==='1'||(c.dataset.pref==='enterSend'&&localStorage.getItem(k)!=='0');c.onchange=function(){localStorage.setItem(k,c.checked?'1':'0');};});
});
