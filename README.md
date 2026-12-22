# Card-a-Rowt

**Card-a-Rowt** is the Rowdy app, owned by Jayden Imel — chat with Rowdy
and deal from a real 52-card deck, on desktop, mobile, and the web.

**Downloads:** https://github.com/Rowdy-AI-HQ/Card-a-Rowt/releases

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
[Rowdy-AI-HQ/Rowdy-Cloudflare](https://github.com/Rowdy-AI-HQ/Rowdy-Cloudflare).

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


## Connected ecosystem (all 7 repos)

Shared config: [`config/ecosystem.json`](config/ecosystem.json) — the same ecosystem map lives in every repo.

**API flow:** Website/Card -> APIv3 -> APIv2 -> Rowdy. Rowdy-Website and Card-a-Rowt call the APIv3 gateway (`POST /chat`, `GET /health`) and fall back to APIv2 directly; APIv2 mirrors the Rowdy local logic (provider optional); APIv30 is the runner and also imports the Rowdy module directly; Rowdy-Cloudflare holds the Cloudflare deploy code/config.

- [Rowdy](https://github.com/Rowdy-AI-HQ/Rowdy) — AI module · [README](https://github.com/Rowdy-AI-HQ/Rowdy#readme) · [config](https://github.com/Rowdy-AI-HQ/Rowdy/blob/main/config/ecosystem.json)
- [Rowdy-Website](https://github.com/Rowdy-AI-HQ/Rowdy-Website) — Website · [README](https://github.com/Rowdy-AI-HQ/Rowdy-Website#readme) · [config](https://github.com/Rowdy-AI-HQ/Rowdy-Website/blob/main/config/ecosystem.json)
- [APIv30](https://github.com/Rowdy-AI-HQ/APIv30) — Runner · [README](https://github.com/Rowdy-AI-HQ/APIv30#readme) · [config](https://github.com/Rowdy-AI-HQ/APIv30/blob/main/config/ecosystem.json)
- [APIv3](https://github.com/Rowdy-AI-HQ/APIv3) — Gateway · [README](https://github.com/Rowdy-AI-HQ/APIv3#readme) · [config](https://github.com/Rowdy-AI-HQ/APIv3/blob/main/config/ecosystem.json)
- [Rowdy-Cloudflare](https://github.com/Rowdy-AI-HQ/Rowdy-Cloudflare) — Cloudflare deploy · [README](https://github.com/Rowdy-AI-HQ/Rowdy-Cloudflare#readme) · [config](https://github.com/Rowdy-AI-HQ/Rowdy-Cloudflare/blob/main/config/ecosystem.json)
- [APIv2](https://github.com/Rowdy-AI-HQ/APIv2) — API service · [README](https://github.com/Rowdy-AI-HQ/APIv2#readme) · [config](https://github.com/Rowdy-AI-HQ/APIv2/blob/main/config/ecosystem.json)
- [Card-a-Rowt](https://github.com/Rowdy-AI-HQ/Card-a-Rowt) — App · [README](https://github.com/Rowdy-AI-HQ/Card-a-Rowt#readme) · [config](https://github.com/Rowdy-AI-HQ/Card-a-Rowt/blob/main/config/ecosystem.json)

**Live / health dashboard:** [Ecosystem health](https://rowdy-ai-hq.github.io/Rowdy-Website/ecosystem.html) · [Website](https://rowdy-ai-hq.github.io/Rowdy-Website/) · [Usage dashboard](https://rowdy-usage.areturns13.workers.dev/) · [APIv3 health](https://apiv3.areturns13.workers.dev/health) · [APIv2 health](https://apiv2.areturns13.workers.dev/health) · [Website through gateway](https://apiv3.areturns13.workers.dev/site/) · [Card-a-Rowt live](https://rowdy-ai-hq.github.io/Card-a-Rowt/)

**Runner (APIv30):** `npm install && node src/index.js all` (also `gateway`, `health`, `chat "hello"`, `serve --port 3001`). **Cloudflare deploy:** from [Rowdy-Cloudflare](https://github.com/Rowdy-AI-HQ/Rowdy-Cloudflare) (`docs/DEPLOY.md`) or `npx wrangler deploy` in APIv2/APIv3, then verify `/health`.
