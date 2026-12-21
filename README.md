# Card-a-Rowt

**Card-a-Rowt** is the Rowdy app, owned by Jayden Imel — chat with Rowdy
and deal from a real 52-card deck, on desktop, mobile, and the web.

**Downloads:** https://github.com/palmyflask/Card-a-Rowt/releases

## The UI

An original ChatGPT-like layout (no copied branding):

- **Sidebar chats** — New chat, search, and your saved conversations
  (stored only on your device), each deletable.
- **Messages** — a clean thread with Rowdy/You avatars, typing
  indicator, and a source label on every Rowdy reply.
- **Composer** — auto-growing message box, `Enter` to send,
  `Shift+Enter` for a new line, and suggestion cards on an empty chat.
- **✦ AI Mode button** — in the sidebar, the composer, and the mobile
  bottom nav. Turns Rowdy AI chat on/off per chat.

## AI Mode

With AI Mode on, sending a message calls:

1. `POST https://apiv3.areturns13.workers.dev/chat` (APIv3 gateway)
2. `POST https://apiv2.areturns13.workers.dev/chat` (APIv2, if v3 fails)

Each reply is labeled `Rowdy · APIv3` or `Rowdy · APIv2`. If both APIs
are unreachable — or AI Mode is off — you get an on-device helper reply
labeled **“Local fallback — not AI.”** Local replies are never passed
off as AI answers.

The Cloudflare workers behind APIv2/APIv3 live in
[palmyflask/Rowdy-Cloudflare](https://github.com/palmyflask/Rowdy-Cloudflare).

## Desktop app ≠ Mobile app

They share chats, deck, and AI Mode logic, but the layouts are
different on purpose — see
[docs/DESKTOP-VS-MOBILE.md](docs/DESKTOP-VS-MOBILE.md).

- **Desktop (.exe/.dmg/AppImage, Electron):** full three-column layout
  — always-open chat sidebar, messages, and a deck inspector on the
  right — in a large window with a native menu and shortcuts
  (`Ctrl/Cmd+Shift+O` new chat, `Ctrl/Cmd+K` search).
- **Mobile (responsive/PWA):** single column, slide-over chat drawer,
  bottom navigation (**Chats · ✦ AI Mode · Cards**), the deck as its
  own Cards view, installable to the home screen, offline app shell
  via service worker.

## Cards

Deals from the live deck at APIv2 `GET /cards`, with a built-in 52-card
deck as an offline fallback. Draw a card, filter by suit, and search.
API status comes from APIv2 `GET /health`.

## Run it

```sh
npm start          # web app at http://localhost:3000 (no install needed)
npm test           # deck, API, AI Mode fallback, desktop vs mobile tests
npm run check      # syntax check
npm run desktop    # Electron desktop app (needs npm install)
npm run dist:win   # build Windows .exe (also dist:mac, dist:linux)
```

Open `http://localhost:3000/?platform=desktop` for the desktop layout
or `/?platform=mobile` for the mobile layout in a browser.

## Releases

The **Release** workflow (Actions → Release → Run workflow) tests the
app, then publishes a GitHub Release with the Windows `.exe`, macOS
`.dmg`/`.zip`, Linux AppImage/`.deb`/`.tar.gz`, and a
`card-a-rowt-website-<version>.zip` of the website.

## 🌴 palmAi Space (in `palmAi/`)

A separate dark AI chat app by Palmy Flask Business lives in the [`palmAi/`](palmAi/) folder — Card-a-Rowt above is unchanged.

- **Website (GitHub Pages):** https://palmyflask.github.io/Card-a-Rowt/ — Home chat, Features, Download, About, Contact
- **Desktop app:** distinct Electron layout (icon rail + chats + inspector), released under `palmAi-v*` tags with Windows **Setup + Portable `.exe`**, macOS `.dmg`/`.zip`, and Linux AppImage/`.deb`/`.tar.gz` (**unsigned** builds)
- **Chat:** top `palmAi ⌄` mode dropdown (palmAi / Codex / Business / Simple), “What can I help with?”, pill composer with mic, quick-start chips, sidebar chats, and a Usage remaining card. Answers run Rowdy APIv3 → APIv2 → PalmAI API → clearly labeled **Local fallback — not AI**.
- **Docs:** [`palmAi/README.md`](palmAi/README.md)
