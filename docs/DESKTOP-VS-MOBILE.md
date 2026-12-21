# Card-a-Rowt — Desktop app vs Mobile app

By Jayden Imel. Both versions share the same chats, deck, and AI Mode
logic, but they are **different apps with different layouts**. They are
not the same page squeezed to two sizes.

## Desktop app (the .exe / .dmg / AppImage)

- Built with Electron (`electron/main.cjs`), packaged by electron-builder:
  Windows `.exe`, macOS `.dmg`/`.zip`, Linux AppImage/`.deb`/`.tar.gz`.
- Opens `/?platform=desktop` in a large window (1320×860, minimum
  1024×640) with a native menu bar.
- **Full three-column layout, always visible:**
  1. Chat sidebar (New chat, ✦ AI Mode button, search, chat list)
  2. Message thread with the composer at the bottom
  3. Deck inspector on the right (Draw a card, suit filter, card grid)
- Keyboard shortcuts: `Ctrl/Cmd+Shift+O` new chat, `Ctrl/Cmd+K` search
  chats, `Enter` send, `Shift+Enter` new line, `Esc` close drawer.
- No bottom navigation, no install prompt, no service worker — it is
  already installed and works offline with the built-in deck.

## Mobile app (responsive web / installable PWA)

- Entry point `/?platform=mobile` (`public/manifest.webmanifest`,
  `display: standalone`, portrait), installable to the home screen.
- **Single-column layout made for thumbs:**
  - Chat sidebar becomes a slide-over drawer (☰ button, tap outside or
    `Esc` to close)
  - Bottom navigation bar: **Chats · ✦ AI Mode · Cards**
  - The deck is its own full-screen **Cards** view, not a side panel
  - Composer sticks above the bottom nav and respects the phone
    safe-area inset
- Service worker (`public/sw.js`) caches the app shell, so the mobile
  app opens offline; API calls are never cached.
- An **Install app** button appears in the sidebar when the browser
  offers PWA installation.

## Shared behavior

- **AI Mode button** (sidebar, composer pill, and mobile bottom nav)
  turns Rowdy chat on/off per chat.
- AI Mode sends `POST /chat` to **APIv3** first
  (`https://apiv3.areturns13.workers.dev/chat`), then **APIv2**
  (`https://apiv2.areturns13.workers.dev/chat`). Each reply is labeled
  with the API that answered.
- If both APIs are unreachable — or AI Mode is off — the reply comes
  from the on-device helper and is labeled **“Local fallback — not
  AI.”** Local replies are never presented as Rowdy AI answers.
- Chats are stored only on the device (`localStorage`); cards come from
  APIv2 with a built-in 52-card deck fallback.

## Which download do I want?

| You are on… | Get… |
| --- | --- |
| Windows | `Card-a-Rowt-Setup-<version>.exe` from Releases |
| Mac | `Card-a-Rowt-<version>.dmg` (or `.zip`) from Releases |
| Linux | `Card-a-Rowt-<version>.AppImage` / `.deb` / `.tar.gz` |
| Phone/tablet | Open the website and **Install app** (PWA), or use it in the browser |
| Any computer, no install | `card-a-rowt-website-<version>.zip`, then `npm start` |
