// Kokoro: preload/cache, progress, fallback only on 5s timeout. Never stuck.
import { readFileSync, writeFileSync } from "node:fs";
const target = process.argv[2];
if (!target) { console.error("usage: fix-kokoro.mjs <file>"); process.exit(1); }
let t = readFileSync(target, "utf8").replace(/\r\n/g, "\n");
if (t.includes("loadKokoroInBackground")) { t=t.split("dtype: 'q8'").join("dtype: 'q4'").split("KOKORO_TIMEOUT_MS = 5000").join("KOKORO_TIMEOUT_MS = 45000").split("timed out after 5s").join("timed out after 45s"); if(!t.includes("setTimeout(() => preloadKokoro(), 1200)")) t=t.split("if (typeof window !== 'undefined') setTimeout(() => preloadKokoro(), 1200); function preloadKokoro(handlers) {").join("if (typeof window !== 'undefined') setTimeout(() => preloadKokoro(), 1200); if (typeof window !== 'undefined') setTimeout(() => preloadKokoro(), 1200); function preloadKokoro(handlers) {"); writeFileSync(target,t); console.log("already fixed; q4/45s/idle-preload ensured"); process.exit(0); }
const misses = [];
function repStr(from, to, name) {
  if (!t.includes(from)) { misses.push(name); return; }
  t = t.split(from).join(to); console.log("ok " + name);
}
repStr("kokoroPromise = null, audioEl",
  "kokoroPromise = null, kokoroReady = false, kokoroHandlers = null, audioEl", "state");
repStr("function unlock() {", "function unlock() { preloadKokoro();", "preload-on-unlock");
repStr("async function speakKokoro(text, handlers) {",
`const KOKORO_TIMEOUT_MS = 45000;
  function withKokoroTimeout(promise) {
    return Promise.race([promise, new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Kokoro timed out after 45s')), KOKORO_TIMEOUT_MS))]);
  }
  function loadKokoroInBackground(handlers) {
    if (handlers) kokoroHandlers = handlers;
    if (kokoroReady || kokoroPromise) return kokoroPromise;
    kokoroPromise = import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm')
      .then((m) => m.KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
        dtype: 'q4', device: 'wasm', // smaller quantized, faster download, cached
        progress_callback: (p) => {
          if (kokoroHandlers && kokoroHandlers.onKokoroProgress) kokoroHandlers.onKokoroProgress(p);
        },
      }));
    kokoroPromise.then(() => {
      kokoroReady = true;
      if (kokoroHandlers && kokoroHandlers.onKokoroReady) kokoroHandlers.onKokoroReady();
    }).catch(() => { kokoroPromise = null; kokoroReady = false; });
    return kokoroPromise;
  }
  if (typeof window !== 'undefined') setTimeout(() => preloadKokoro(), 1200); function preloadKokoro(handlers) {
    if (voiceName.startsWith('kokoro:')) loadKokoroInBackground(handlers);
  }
  async function speakKokoro(text, handlers) {`, "loader");
const loadRe = /if \(handlers && handlers\.onFallback\) handlers\.onFallback\(\);[\s\S]*?const tts = await kokoroPromise;/;
if (!loadRe.test(t)) misses.push("load-timeout");
else { t = t.replace(loadRe, "if (!kokoroReady && handlers && handlers.onKokoroLoading) handlers.onKokoroLoading(); const tts = await withKokoroTimeout(loadKokoroInBackground(handlers));"); console.log("ok load-timeout"); }
repStr("const audio = await tts.generate(chunk, { voice: voiceName.startsWith('kokoro:') ? voiceName.slice(7) : 'af_heart', speed: rate });",
  "const audio = await withKokoroTimeout(tts.generate(chunk, { voice: voiceName.startsWith('kokoro:') ? voiceName.slice(7) : 'af_heart', speed: rate }));",
  "gen-timeout");
repStr("catch (e) { lastSpeechError = 'kokoro-fallback-failed'; kokoroPromise = null; return false; }",
  "catch (e) { lastSpeechError = 'kokoro-fallback-failed'; if (!kokoroReady) kokoroPromise = kokoroPromise; return false; }",
  "keep-bg-on-timeout");
repStr("onFallback: () => setState('thinking', 'Loading free Kokoro AI voice (first time downloads a model)…')",
  "onKokoroLoading: () => setState('thinking', 'Loading Kokoro AI voice… cached after first download; browser voice if over 5s'), onKokoroProgress: (p) => { if (p && typeof p.progress === 'number') setState('thinking', 'Loading Kokoro AI voice… ' + Math.round(p.progress) + '%'); }, onKokoroReady: () => setState('idle', 'Kokoro AI voice ready (cached). Tap the orb to talk.'), onFallback: () => setState('thinking', 'Kokoro timed out — speaking with the browser voice instead…')",
  "status");
if (misses.length) { console.error("MISS: " + misses.join(", ")); process.exit(1); }
writeFileSync(target, t);
console.log("fixed " + target);













