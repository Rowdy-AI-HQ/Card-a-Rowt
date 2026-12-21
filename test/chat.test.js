import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createApiClient, CHAT_BASE_URLS } from '../src/api-client.js';
import { createChat, titleFromMessage, sourceLabel, localFallbackReply, localFallbackMessage, LOCAL_FALLBACK_LABEL } from '../src/chat.js';
import { detectPlatform } from '../src/app.js';

const ok = (body) => ({ ok: true, status: 200, json: async () => body });
const fail = () => { throw new Error('network down'); };

test('AI Mode chat tries APIv3 /chat before APIv2 /chat', async () => {
  assert.match(CHAT_BASE_URLS[0].baseUrl, /apiv3/);
  assert.match(CHAT_BASE_URLS[1].baseUrl, /apiv2/);
  const calls = [];
  const api = createApiClient({ fetchImpl: async (url, init) => { calls.push(url); return ok({ reply: 'Howdy from Rowdy' }); } });
  const result = await api.chat('hi');
  assert.equal(calls.length, 1);
  assert.match(calls[0], /apiv3.*\/chat$/);
  assert.equal(result.source, 'APIv3');
  assert.equal(sourceLabel(result.source), 'Rowdy · APIv3');
});

test('AI Mode falls back to APIv2 when APIv3 fails', async () => {
  const calls = [];
  const api = createApiClient({ fetchImpl: async (url) => {
    calls.push(url);
    if (url.includes('apiv3')) fail();
    return ok({ reply: 'APIv2 answer' });
  } });
  const result = await api.chat('hi');
  assert.equal(calls.length, 2);
  assert.match(calls[1], /apiv2.*\/chat$/);
  assert.equal(result.reply, 'APIv2 answer');
  assert.equal(result.source, 'APIv2');
});

test('chat throws when both APIs fail so UI can label local fallback', async () => {
  const api = createApiClient({ fetchImpl: async () => fail() });
  await assert.rejects(() => api.chat('hi'), /chat_unavailable/);
  const local = localFallbackMessage('hello');
  assert.equal(local.source, 'local');
  assert.equal(local.label, LOCAL_FALLBACK_LABEL);
  assert.match(local.label, /not AI/);
});

test('local fallback answers deck questions without pretending to be AI', () => {
  assert.match(localFallbackReply('draw a card'), /Draw a card/);
  assert.match(localFallbackReply('what suits are there?'), /Hearts/);
  assert.match(localFallbackReply('anything else'), /not AI|locally/);
});

test('chats get titles from the first message', () => {
  const chat = createChat(123);
  assert.equal(chat.title, 'New chat');
  assert.equal(chat.aiMode, true);
  assert.equal(titleFromMessage('  Howdy   Rowdy  '), 'Howdy Rowdy');
  assert.ok(titleFromMessage('x'.repeat(80)).length <= 44);
});

test('desktop exe and mobile PWA are detected as different platforms', () => {
  assert.equal(detectPlatform({ queryPlatform: 'desktop' }), 'desktop');
  assert.equal(detectPlatform({ isElectron: true }), 'desktop');
  assert.equal(detectPlatform({ queryPlatform: 'mobile' }), 'mobile');
  assert.equal(detectPlatform({ standalone: true }), 'mobile');
  assert.equal(detectPlatform({ width: 390 }), 'mobile');
  assert.equal(detectPlatform({ width: 1440 }), 'web');
});

test('UI has sidebar chats, composer, messages and AI Mode button', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  for (const needle of ['id="sidebar"', 'id="chat-list"', 'id="composer"', 'id="composer-input"', 'id="thread"', 'AI Mode', 'New chat', 'Draw a card', 'bottom-nav', 'data-platform']) {
    assert.ok(html.includes(needle), 'index.html missing ' + needle);
  }
  const electron = await readFile(new URL('../electron/main.cjs', import.meta.url), 'utf8');
  assert.match(electron, /platform=desktop/);
  const manifest = JSON.parse(await readFile(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
  assert.match(manifest.start_url, /platform=mobile/);
  assert.equal(manifest.display, 'standalone');
  const docs = await readFile(new URL('../docs/DESKTOP-VS-MOBILE.md', import.meta.url), 'utf8');
  assert.match(docs, /Desktop app/);
  assert.match(docs, /Mobile app/);
});
