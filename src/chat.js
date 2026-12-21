// Pure chat helpers for Card-a-Rowt AI Mode.
// The local fallback is deliberately labeled: it is NOT Rowdy AI.

export const LOCAL_FALLBACK_LABEL = 'Local fallback — not AI';

export function sourceLabel(source) {
  if (source === 'APIv3') return 'Rowdy · APIv3';
  if (source === 'APIv2') return 'Rowdy · APIv2';
  if (source === 'local') return LOCAL_FALLBACK_LABEL;
  return 'Rowdy';
}

export function titleFromMessage(message) {
  const clean = String(message || '').replace(/\s+/g, ' ').trim();
  if (!clean) return 'New chat';
  return clean.length > 42 ? clean.slice(0, 42).trimEnd() + '…' : clean;
}

export function createChat(now = Date.now()) {
  return {
    id: 'chat-' + now.toString(36) + '-' + Math.random().toString(36).slice(2, 8),
    title: 'New chat',
    aiMode: true,
    createdAt: now,
    updatedAt: now,
    messages: []
  };
}

// Deterministic on-device replies used only when AI Mode is off, or when
// both APIv3 /chat and APIv2 /chat are unreachable. Always labeled local.
export function localFallbackReply(message) {
  const text = String(message || '').toLowerCase();
  if (/\b(hi|hello|hey|howdy)\b/.test(text)) {
    return 'Howdy! I am the on-device Card-a-Rowt helper. Rowdy AI is unreachable right now, so I can still help you draw a card or browse the deck.';
  }
  if (text.includes('draw') || text.includes('card')) {
    return 'Tap “Draw a card” in the deck panel (desktop: right side; mobile: Cards tab) and I will deal you one from the local deck.';
  }
  if (text.includes('suit')) {
    return 'The deck has four suits: Hearts ♥, Diamonds ♦, Clubs ♣ and Spades ♠ — 13 ranks each, 52 cards total.';
  }
  if (text.includes('help') || text.includes('what can you do')) {
    return 'Locally I can point you to the deck, explain suits, and keep your chats saved on this device. Turn AI Mode on and reconnect to chat with Rowdy via APIv3/APIv2.';
  }
  if (text.includes('offline') || text.includes('api')) {
    return 'This reply is local. AI Mode tries APIv3 /chat first, then APIv2 /chat; if both fail, you get this labeled local fallback instead of a fake AI answer.';
  }
  return 'I am running locally right now (not AI), so I cannot answer that like Rowdy would. Try asking about drawing a card or the suits, or retry AI Mode when you are back online.';
}

export function localFallbackMessage(message) {
  return { role: 'assistant', text: localFallbackReply(message), source: 'local', label: LOCAL_FALLBACK_LABEL };
}
