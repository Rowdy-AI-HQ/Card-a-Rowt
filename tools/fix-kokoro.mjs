// Fix: Kokoro loading stuck (iPhone). Never wait for Kokoro first:
// speak with the browser voice immediately, load Kokoro in the
// background (optional), 5s timeout fallback, clear status.
// Usage: node tools/fix-kokoro.mjs <path-to-rowdy-voice.js>
import { readFileSync, writeFileSync } from "node:fs";
const target = process.argv[2];
if (!target) { console.error("usage: fix-kokoro.mjs <file>"); process.exit(1); }
let t = readFileSync(target, "utf8").replace(/\r\n/g, "\n");
if (t.includes("loadKokoroInBackground")) { console.log("already fixed: " + target); process.exit(0); }
const misses = [];
function rep(pattern, replacement, name) {
  if (!pattern.test(t)) { misses.push(name); return; }
  t = t.replace(pattern, replacement);
  console.log("ok " + name);
}
rep(/let kokoroPromise\s*=\s*null;/,
  "let kokoroPromise = null;\n  let kokoroReady = false; // never block speech on Kokoro (iPhone fix)",
  "state");
rep(/(\s*)async function speakKokoro\(text, handlers\) \{/,
  `$1const KOKORO_TIMEOUT_MS = 5000;
  function withKokoroTimeout(promise) {
    return Promise.race([promise, new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Kokoro timed out after 5s')), KOKORO_TIMEOUT_MS))]);
  }
  function loadKokoroInBackground(handlers) {
    if (kokoroReady || kokoroPromise) return kokoroPromise;
    kokoroPromise = (async () => {
      const { KokoroTTS } = await import(KOKORO_CDN);
      return KokoroTTS.from_pretrained(KOKORO_MODEL, { dtype: 'q8', device: 'wasm' });
    })();
    kokoroPromise.then(() => {
      kokoroReady = true;
      if (handlers && handlers.onKokoroReady) handlers.onKokoroReady();
    }).catch(() => { kokoroPromise = null; kokoroReady = false; });
    return kokoroPromise;
  }

  async function speakKokoro(text, handlers) {`,
  "loader");
rep(/if \(!kokoroPromise\) \{[\s\S]*?const tts = await kokoroPromise;/,
  "const tts = await withKokoroTimeout(loadKokoroInBackground(handlers));",
  "load-timeout");
rep(/const audio = await tts\.generate\(chunk,/,
  "const audio = await withKokoroTimeout(tts.generate(chunk,",
  "gen-timeout-start");
rep(/(speed: rate \}\));/,
  "$1);",
  "gen-timeout-end");
rep(/if \(selectedVoice\.startsWith\('kokoro:'\)\) \{\s*const ok = await speakKokoro\(text, handlers\);\s*if \(ok\) return true;\s*if \(handlers && handlers\.onFallback\) handlers\.onFallback\(\);\s*\}/,
  `if (selectedVoice.startsWith('kokoro:')) {
        if (kokoroReady) {
          const ok = await speakKokoro(text, handlers);
          if (ok) return true;
          if (handlers && handlers.onFallback) handlers.onFallback();
        } else {
          // iPhone fix: do not wait for Kokoro. Speak with the browser
          // voice right now; Kokoro loads in the background (optional)
          // and is used for later replies once ready.
          loadKokoroInBackground(handlers);
          if (handlers && handlers.onKokoroLoading) handlers.onKokoroLoading();
          else if (handlers && handlers.onFallback) handlers.onFallback();
        }
      }`,
  "speak-now");
rep(/onFallback: \(\) => setStatus\('Kokoro unavailable[^']*'\),/,
  `onFallback: () => setStatus('Speaking now with the browser voice — Kokoro is optional and loads in the background.'),
      onKokoroLoading: () => setStatus('Speaking now with the browser voice — Kokoro loading in the background (optional, 5s timeout)…'),
      onKokoroReady: () => setStatus('Kokoro AI voice ready for the next reply.'),`,
  "status");
if (misses.length) { console.error("MISS: " + misses.join(", ")); process.exit(1); }
writeFileSync(target, t);
console.log("fixed " + target);
