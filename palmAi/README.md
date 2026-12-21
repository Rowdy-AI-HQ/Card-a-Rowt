# 🌴 palmAi Space

Dark AI chat **website + Electron desktop app** by **Palmy Flask Business** (Jayden Imel), living in the `palmAi/` folder of [Card-a-Rowt](../README.md). Card-a-Rowt itself is unchanged — palmAi Space is a separate app that shares the Rowdy API and usage system.

- **Website:** https://palmyflask.github.io/Card-a-Rowt/ — Home (chat), [Features](https://palmyflask.github.io/Card-a-Rowt/features.html), [Download](https://palmyflask.github.io/Card-a-Rowt/download.html), [About](https://palmyflask.github.io/Card-a-Rowt/about.html), [Contact](https://palmyflask.github.io/Card-a-Rowt/contact.html)
- **Desktop downloads:** [GitHub Releases](https://github.com/palmyflask/Card-a-Rowt/releases) — look for the `palmAi-v*` release. Windows `palmAi-Space-Setup-*.exe` + `palmAi-Space-Portable-*.exe`, macOS `.dmg`/`.zip`, Linux `.AppImage`/`.deb`/`.tar.gz`. **Unsigned builds** — SmartScreen/Gatekeeper may warn.

## What it looks like

Top `palmAi ⌄` mode dropdown + new chat, center **“What can I help with?”**, a pill composer (`Message palmAi`, +, mic, send), quick-start chips — **Write a post · Codex prompt · Business plan · Compare trucks · Price a card · Explain simply** — saved sidebar chats, and a **Usage remaining** card. The desktop app uses a distinct layout: icon rail + chats + thread + inspector.

Modes: **palmAi**, **palmAi Codex**, **palmAi Business**, **palmAi Simple**.

## How chat works (honest labels)

1. **Rowdy APIv3** — `POST https://apiv3.areturns13.workers.dev/chat`
2. **Rowdy APIv2** — `POST https://apiv2.areturns13.workers.dev/chat`
3. **PalmAI API** — `POST https://palmai-api.areturns13.workers.dev/v1/chat` (a free browser-local key is provisioned via `/v1/keys` if you have not pasted your own in Settings)
4. **Local fallback — not AI** — an on-device answer, clearly labeled, if no API answers (including when PalmAI API returns its placeholder reply)

Usage comes from the Rowdy usage worker (`/usage`, `/chat/check`); if it is unreachable the card shows a labeled local daily count.

## Develop

```bash
cd palmAi
npm install
npm run check   # syntax check
npm test        # node:test suite
npm start       # run the Electron desktop app
npm run dist:win    # Setup + Portable .exe
npm run dist:mac    # .dmg + .zip
npm run dist:linux  # AppImage + .deb + .tar.gz
```

The website is plain HTML/CSS/JS — open `index.html` or serve this folder with any static server.

## Layout

| Path | What |
|---|---|
| `index.html` `features.html` `download.html` `about.html` `contact.html` | Website (GitHub Pages) |
| `assets/chat-core.js` | Shared chat/usage core (web + desktop, unit-tested) |
| `assets/app.js`, `assets/style.css` | Web app UI |
| `desktop/index.html` | Distinct desktop UI |
| `electron/main.cjs`, `electron/preload.cjs` | Electron shell |
| `test/` | Tests |
| `../.github/workflows/palmAi-ci.yml` | CI (check + test) |
| `../.github/workflows/palmAi-pages.yml` | GitHub Pages deploy of this folder |
| `../.github/workflows/palmAi-release.yml` | Release build on `palmAi-v*` tags (separate from Card-a-Rowt `v*` releases) |

Original code. MIT license (see repository).

## Sign in with GitHub or Google (app + website, not dashboard)

Both buttons appear in the website and desktop app (`assets/auth.js`), with avatar/name/logout once signed in, and usage keyed to `github:<id>` / `google:<id>`. OAuth runs through PalmAI-api (`/auth/github`, `/auth/google`).

**Current state (verified 2026-12-21): setup needed, no fake login.** Both providers still use placeholder client IDs in the worker, so each button opens an honest setup dialog instead of a broken OAuth page. To activate: create GitHub + Google OAuth apps with callbacks `https://palmai-api.areturns13.workers.dev/auth/github/callback` and `.../auth/google/callback`, set `GITHUB_CLIENT_ID/SECRET` and `GOOGLE_CLIENT_ID/SECRET` in Cloudflare, implement the callbacks to redirect back with `#palmai_user=<urlencoded JSON>`, and have `GET /auth/status` return `{"githubConfigured":true,"googleConfigured":true}`. Buttons then activate automatically.
