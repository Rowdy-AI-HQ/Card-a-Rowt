# Card-a-Rowt

**Card-a-Rowt** is the Rowdy app, owned by Jayden Imel — a real card app
for the web and desktop: draw, deal, shuffle and browse a 52-card deck,
check APIv2 health, and chat with Rowdy.

**Downloads:** https://github.com/palmyflask/Card-a-Rowt/releases

## What it does

- Deals from the live deck at APIv2 `GET /cards`
  (https://apiv2.areturns13.workers.dev/cards), with a built-in 52-card
  deck as an offline fallback — the UI labels the deck source.
- Draw a card, deal 5, shuffle, reset; browse/filter the deck by suit
  and search.
- API status pill from APIv2 `GET /health`.
- Rowdy chat through APIv2 `POST /chat`.

## Run it

```sh
npm start          # web app at http://localhost:3000 (no install needed)
npm test           # deck, API client, app state and server tests
npm install        # desktop + packaging dependencies (Electron)
npm run desktop    # desktop app
```

## Releases

Release builds are produced by `.github/workflows/release.yml`
(tag push `v*` or manual dispatch with a version + channel) and
published to GitHub Releases:

- **Windows:** `.exe` installer (NSIS) and portable `.exe`
- **macOS:** `.dmg` and `.zip`
- **Linux:** `.AppImage`, `.deb` and `.tar.gz`
- **Website zips:** `card-a-rowt-website-alpha.zip`, `-beta.zip`,
  `-rc.zip` and `-stable.zip` (the web app per release channel, each
  with a `CHANNEL.txt` manifest)

Builds are unsigned (no code-signing certificate configured), so
Windows SmartScreen / macOS Gatekeeper may warn on first launch.

Local packaging: `npm run dist:win`, `npm run dist:mac`,
`npm run dist:linux` (electron-builder config lives in `package.json`).

## Layout

- `public/index.html` — app UI
- `src/app.js` — app state + UI wiring
- `src/deck.js` — deck building, shuffling, filtering
- `src/api-client.js` — APIv2 client (health, version, cards, chat)
- `src/server.js` — static web server (`npm start`)
- `electron/main.cjs` — desktop entry point
- `test/card.test.js` — tests
- `docs/app.md` — app documentation

## Rowdy ecosystem

- Website: [Rowdy-Website](https://github.com/palmyflask/Rowdy-Website) · [Live site](https://palmyflask.github.io/Rowdy-Website/)
- App: [Card-a-Rowt](https://github.com/palmyflask/Card-a-Rowt)
- Cloudflare service: [APIv2](https://github.com/palmyflask/APIv2)
- Gateway: [APIv3](https://github.com/palmyflask/APIv3)
- Runner: [APIv30](https://github.com/palmyflask/APIv30)
- AI module: [Rowdy](https://github.com/palmyflask/Rowdy)

## Owner

Jayden Imel · [github.com/palmyflask](https://github.com/palmyflask) · palmyflask@outlook.com
