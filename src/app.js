// Card-a-Rowt app logic and browser UI wiring.
// Owner: Jayden Imel <palmyflask@outlook.com>
// ChatGPT-like original layout: sidebar chats, message thread, composer.
// AI Mode chats with Rowdy via APIv3 /chat, then APIv2 /chat; if both are
// unreachable the reply is a clearly labeled local fallback (src/chat.js).
// Desktop (Electron, ?platform=desktop) gets the full three-column layout;
// mobile/PWA gets a drawer sidebar, bottom nav and a separate Cards view.
import { buildDeck, shuffleDeck, filterCards } from './deck.js';
import { createApiClient } from './api-client.js';
import { createChat, titleFromMessage, sourceLabel, localFallbackMessage } from './chat.js';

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
    browse(filter) { return filterCards(allCards, filter); }
  };
}

export function detectPlatform(env) {
  const e = env || {};
  if (e.queryPlatform === 'desktop' || e.queryPlatform === 'mobile') return e.queryPlatform;
  if (e.isElectron) return 'desktop';
  if (e.standalone || (e.width && e.width <= 820)) return 'mobile';
  return 'web';
}

function initBrowserUi() {
  const $ = (id) => document.getElementById(id);
  const api = createApiClient();
  const params = new URLSearchParams(location.search);
  const platform = detectPlatform({
    queryPlatform: params.get('platform'),
    isElectron: /Electron/.test(navigator.userAgent),
    standalone: window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
    width: window.innerWidth
  });
  document.body.dataset.platform = platform;
  const platformText = { desktop: 'Desktop app · Electron', mobile: 'Mobile app · PWA', web: 'Web app' }[platform];
  $('platform-label').textContent = platformText;
  $('platform-badge').textContent = { desktop: '🖥 Desktop', mobile: '📱 Mobile', web: '🌐 Web' }[platform];

  // --- Chat state (saved only on this device) ---
  const STORE_KEY = 'cardarowt.chats.v1';
  let chats = [];
  try { chats = JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); } catch { chats = []; }
  if (!Array.isArray(chats) || !chats.length) chats = [createChat()];
  let activeId = chats[0].id;
  let sending = false;
  const activeChat = () => chats.find((c) => c.id === activeId) || chats[0];
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(chats.slice(0, 50))); } catch { /* private mode */ } }

  function renderChatList() {
    const q = $('search-chats').value.trim().toLowerCase();
    const list = $('chat-list');
    list.innerHTML = '';
    const shown = chats.filter((c) => !q || c.title.toLowerCase().includes(q));
    if (!shown.length) {
      const p = document.createElement('p');
      p.textContent = 'No chats match.';
      p.style.cssText = 'color:#9db3a4;padding:.4rem .65rem;margin:0';
      list.appendChild(p);
      return;
    }
    for (const chat of shown) {
      const item = document.createElement('div');
      item.className = 'chat-item' + (chat.id === activeId ? ' active' : '');
      const title = document.createElement('button');
      title.type = 'button';
      title.className = 't';
      title.style.cssText = 'background:none;border:0;color:inherit;text-align:left;padding:0';
      title.textContent = (chat.aiMode ? '✦ ' : '💬 ') + chat.title;
      title.addEventListener('click', () => { activeId = chat.id; setView('chat'); renderAll(); });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'del';
      del.textContent = '✕';
      del.setAttribute('aria-label', 'Delete chat ' + chat.title);
      del.addEventListener('click', () => {
        chats = chats.filter((c) => c.id !== chat.id);
        if (!chats.length) chats = [createChat()];
        if (activeId === chat.id) activeId = chats[0].id;
        save(); renderAll();
      });
      item.append(title, del);
      list.appendChild(item);
    }
  }

  function messageEl(msg) {
    const wrap = document.createElement('div');
    wrap.className = 'msg' + (msg.role === 'user' ? ' me' : '');
    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.textContent = msg.role === 'user' ? 'You'[0] : '♠';
    const body = document.createElement('div');
    body.className = 'body';
    const who = document.createElement('div');
    who.className = 'who';
    who.textContent = msg.role === 'user' ? 'You' : 'Rowdy';
    const text = document.createElement('div');
    text.textContent = msg.text;
    body.append(who, text);
    if (msg.role === 'assistant' && msg.source) {
      const badge = document.createElement('span');
      badge.className = 'source' + (msg.source === 'local' ? ' local' : '');
      badge.textContent = msg.label || sourceLabel(msg.source);
      body.appendChild(badge);
    }
    wrap.append(avatar, body);
    return wrap;
  }

  function renderThread() {
    const chat = activeChat();
    const thread = $('thread');
    thread.innerHTML = '';
    $('empty-state').style.display = chat.messages.length ? 'none' : '';
    for (const msg of chat.messages) thread.appendChild(messageEl(msg));
    $('messages').scrollTop = $('messages').scrollHeight;
  }

  function renderAiMode() {
    const on = activeChat().aiMode !== false;
    for (const id of ['ai-mode-btn', 'ai-mode-pill']) $(id).setAttribute('aria-pressed', String(on));
    $('ai-mode-state').textContent = on ? 'On' : 'Off';
    $('model-subtitle').textContent = on ? 'AI Mode · APIv3 → APIv2' : 'Local helper · AI Mode off';
    $('composer-input').placeholder = on ? 'Message Rowdy…' : 'Message the local helper…';
  }

  function renderAll() { renderChatList(); renderThread(); renderAiMode(); save(); }

  function newChat() {
    const chat = createChat();
    chats.unshift(chat);
    activeId = chat.id;
    setView('chat');
    renderAll();
    $('composer-input').focus();
  }

  function setView(view) {
    document.body.dataset.view = view;
    document.body.classList.remove('sidebar-open');
    document.querySelectorAll('[data-nav]').forEach((b) => {
      const key = b.dataset.nav;
      b.setAttribute('aria-pressed', String(key === view || (key === 'ai' && view === 'chat' && activeChat().aiMode)));
    });
  }

  async function sendMessage(raw) {
    const text = String(raw || '').trim();
    if (!text || sending) return;
    const chat = activeChat();
    sending = true;
    chat.messages.push({ role: 'user', text });
    if (chat.title === 'New chat') chat.title = titleFromMessage(text);
    chat.updatedAt = Date.now();
    renderAll();
    const typing = document.createElement('div');
    typing.className = 'msg';
    typing.innerHTML = '<div class="avatar">♠</div><div class="body"><div class="who">Rowdy</div><div class="typing"><i></i><i></i><i></i></div></div>';
    $('thread').appendChild(typing);
    $('messages').scrollTop = $('messages').scrollHeight;
    let reply;
    if (chat.aiMode === false) {
      reply = localFallbackMessage(text);
    } else {
      try {
        const result = await api.chat(text); // APIv3 /chat, then APIv2 /chat
        reply = { role: 'assistant', text: result.reply, source: result.source, label: sourceLabel(result.source) };
      } catch {
        reply = localFallbackMessage(text); // labeled: not AI
      }
    }
    chat.messages.push(reply);
    chat.updatedAt = Date.now();
    sending = false;
    renderAll();
  }

  // --- Composer ---
  const input = $('composer-input');
  function syncComposer() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 180) + 'px';
    $('send-btn').disabled = !input.value.trim() || sending;
  }
  input.addEventListener('input', syncComposer);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); $('composer').requestSubmit(); }
  });
  $('composer').addEventListener('submit', (event) => {
    event.preventDefault();
    const text = input.value;
    input.value = '';
    syncComposer();
    sendMessage(text);
  });
  document.querySelectorAll('[data-prompt]').forEach((b) => b.addEventListener('click', () => sendMessage(b.dataset.prompt)));

  // --- Sidebar / navigation ---
  $('new-chat').addEventListener('click', newChat);
  $('new-chat-top').addEventListener('click', newChat);
  $('search-chats').addEventListener('input', renderChatList);
  $('menu-btn').addEventListener('click', () => document.body.classList.add('sidebar-open'));
  $('scrim').addEventListener('click', () => document.body.classList.remove('sidebar-open'));
  $('cards-btn').addEventListener('click', () => setView(window.innerWidth <= 820 ? 'cards' : 'chat'));
  function toggleAiMode() {
    const chat = activeChat();
    chat.aiMode = chat.aiMode === false;
    setView('chat');
    renderAll();
    input.focus();
  }
  $('ai-mode-btn').addEventListener('click', toggleAiMode);
  $('ai-mode-pill').addEventListener('click', toggleAiMode);
  document.querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.nav === 'cards') setView('cards');
    else if (b.dataset.nav === 'ai') { if (activeChat().aiMode === false) toggleAiMode(); else setView('chat'); }
    else { document.body.classList.add('sidebar-open'); }
  }));
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === 'o') { event.preventDefault(); newChat(); }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); document.body.classList.add('sidebar-open'); $('search-chats').focus(); }
    if (event.key === 'Escape') document.body.classList.remove('sidebar-open');
  });

  // --- Deck panel (desktop inspector / mobile Cards view) ---
  let app = createCardApp();
  function renderCards(cards) {
    const grid = $('grid');
    grid.innerHTML = '';
    for (const card of cards) {
      const el = document.createElement('div');
      el.className = 'playing-card' + (card.color === 'red' ? ' red' : '');
      const label = document.createElement('div');
      label.className = 'label';
      label.textContent = card.label || card.name;
      const name = document.createElement('small');
      name.textContent = card.name;
      el.append(label, name);
      grid.appendChild(el);
    }
    $('cards-count').textContent = cards.length + ' cards · ' + app.remaining() + ' left to draw';
  }
  async function loadCards() {
    const suit = $('suit-filter').value.toLowerCase();
    const q = $('card-search').value.trim();
    const result = await api.cards({ suit, q });
    if (!suit && !q) app = createCardApp({ cards: result.cards });
    renderCards(result.cards);
    return result;
  }
  $('draw-btn').addEventListener('click', () => {
    if (!app.remaining()) app.reset();
    const [card] = app.draw(1);
    $('drawn').textContent = card ? 'You drew the ' + card.name + ' ' + (card.label || '') : '';
    renderCards(app.browse({ suit: $('suit-filter').value, q: $('card-search').value }));
  });
  $('suit-filter').addEventListener('change', loadCards);
  let searchTimer;
  $('card-search').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(loadCards, 250); });

  // --- Status, PWA install, service worker (mobile/PWA) ---
  (async () => {
    try {
      const health = await api.health();
      $('status').textContent = '● APIv2 ' + (health.status || 'ok');
      $('status').classList.add('ok');
    } catch {
      $('status').textContent = '● Offline · local deck & fallback';
      $('status').classList.add('bad');
    }
    await loadCards().catch(() => renderCards(app.allCards));
  })();
  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    if (platform !== 'desktop') $('install-btn').hidden = false;
  });
  $('install-btn').addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice.catch(() => {});
    installPrompt = null;
    $('install-btn').hidden = true;
  });
  if ('serviceWorker' in navigator && platform !== 'desktop') {
    navigator.serviceWorker.register('/public/sw.js', { scope: '/' }).catch(() => {});
  }

  renderAll();
  syncComposer();
}

if (typeof document !== 'undefined' && document.getElementById('composer')) {
  initBrowserUi();
}
