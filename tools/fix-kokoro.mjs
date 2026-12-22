// Kokoro in website: preload/cache, progress, fallback only on 5s timeout.
// Never stuck: speak waits max 5s for Kokoro load/generate, then browser voice.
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
rep(/let kokoroPromise = null;/,
  "let kokoroPromise = null; let kokoroReady = false; let kokoroHandlers = null;",
  "state");
rep(/function unlock\(\) \{/,
  "function unlock() { preloadKokoro();",
  "preload-on-unlock");
rep(/async function speakKokoro\(text, handlers\) \{/,
  `const KOKORO_TIMEOUT_MS = 5000;
  function withKokoroTimeout(promise) {
    return Promise.race([promise, new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Kokoro timed out after 5s')), KOKORO_TIMEOUT_MS))]);
  }
  function loadKokoroInBackground(handlers) {
    if (handlers) kokoroHandlers = handlers;
    if (kokoroReady || kokoroPromise) return kokoroPromise;
    kokoroPromise = (async () => {
      const { KokoroTTS } = await import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js');
      // Model files are cached by the browser (Cache Storage) after first
      // download, so preloads after the first visit start fast.
      return KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
        dtype: 'q8', device: 'wasm',
        progress_callback: (p) => {
          if (kokoroHandlers && kokoroHandlers.onKokoroProgress) kokoroHandlers.onKokoroProgress(p);
        },
      });
    })();
    kokoroPromise.then(() => {
      kokoroReady = true;
      if (kokoroHandlers && kokoroHandlers.onKokoroReady) kokoroHandlers.onKokoroReady();
    }).catch(() => { kokoroPromise = null; kokoroReady = false; });
    return kokoroPromise;
  }
  function preloadKokoro(handlers) {
    if (voiceName.startsWith('kokoro:')) loadKokoroInBackground(handlers);
  }
  async function speakKokoro(text, handlers) {`,
  "loader");
rep(/if \(handlers && handlers\.onFallback\) handlers\.onFallback\(\);\s*if \(!kokoroPromise\) kokoroPromise = \(async \(\) => \{[\s\S]*?const tts = await kokoroPromise;/,
  `if (!kokoroReady && handlers && handlers.onKokoroLoading) handlers.onKokoroLoading();
      const tts = await withKokoroTimeout(loadKokoroInBackground(handlers));`,
  "load-timeout");
rep(/const audio = await tts\.generate\(chunk, \{ voice: voiceName\.slice\(7\), speed: rate \}\);/,
  "const audio = await withKokoroTimeout(tts.generate(chunk, { voice: voiceName.slice(7), speed: rate }));",
  "gen-timeout");
rep(/catch \(e\) \{ kokoroPromise = null; return false; \}/,
  "catch (e) { if (!/timed out/.test(String(e && e.message))) kokoroPromise = null; return false; }",
  "keep-bg-on-timeout");
rep(/onFallback: \(\) => setStatus\('Loading Kokoro AI voice[^']*'\),/,
  `onKokoroLoading: () => setStatus('Loading Kokoro AI voice… (cached after first download; browser voice if it takes over 5s)'),
      onKokoroProgress: (p) => {
        const pct = p && typeof p.progress === 'number' ? Math.round(p.progress) : null;
        if (pct !== null) setStatus('Loading Kokoro AI voice… ' + pct + '%');
      },
      onKokoroReady: () => setStatus('Kokoro AI voice ready (cached for next time).'),
      onFallback: () => setStatus('Kokoro timed out — speaking with the browser voice instead.'),`,
  "status");
if (misses.length) { console.error("MISS: " + misses.join(", ")); process.exit(1); }
writeFileSync(target, t);
console.log("fixed " + target);
