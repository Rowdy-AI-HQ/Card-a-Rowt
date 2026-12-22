// Vendored copy of Rowdy-AI-HQ/Rowdy rowdy-voice/rowdy-voice.js — keep in sync.
// Rowdy Voice — AI voice, not a real human. Most human-like free voice by default.
// Speech in:  Web Speech API SpeechRecognition (incl. webkitSpeechRecognition).
// Brain:      Rowdy APIv2  POST {message} -> {reply, ai:true, ...}
// Speech out: free Kokoro AI voice (af_heart) by default; browser speechSynthesis fallback.
// No keys in source. Honest support: recognition is NOT in every browser
// (Chrome/Edge and Safari expose it; Firefox generally does not), it needs
// a secure context (https:// or localhost) and microphone permission, and
// in Chrome the audio is processed by the browser vendor's speech service.
// Synthesis support is separate and wider. Nothing here fakes a transcript
// or a reply: unsupported/denied states are shown, with a typed fallback.

export const APIV2_BASE = 'https://apiv2.areturns13.workers.dev'; export const KOKORO_VOICES = [['af_heart', 'Kokoro Heart — most human-like (AI, free)'], ['af_bella', 'Kokoro Bella (AI, free)'], ['af_nicole', 'Kokoro Nicole (AI, free)'], ['af_sarah', 'Kokoro Sarah (AI, free)'], ['am_michael', 'Kokoro Michael (AI, free)'], ['bf_emma', 'Kokoro Emma, British (AI, free)'], ['bm_george', 'Kokoro George, British (AI, free)']]; export const DEFAULT_VOICE = 'kokoro:af_heart'; export const NATURAL_RATE = 0.96; export const NATURAL_PITCH = 1; export const ROWDY_VOICE_PROTOCOL = Object.freeze({ name: 'rowdy-voice', version: 1, label: 'AI voice — not a real human', api: Object.freeze({ base: APIV2_BASE, chatPath: '/chat', method: 'POST', request: Object.freeze({ message: 'string' }), replyFields: Object.freeze(['reply', 'response', 'message', 'text']) }), voice: Object.freeze({ engine: 'kokoro', model: 'onnx-community/Kokoro-82M-v1.0-ONNX', dtype: 'q4', device: 'wasm', voice: 'af_heart', rate: NATURAL_RATE, pitch: NATURAL_PITCH, fallback: 'browser speechSynthesis, human-like voices first' }), pausesMs: Object.freeze({ period: 320, question: 420, exclamation: 420, semicolon: 220, colon: 220, comma: 160, default: 120 }), clients: Object.freeze(['js', 'ts', 'python', 'rust', 'go', 'java', 'kotlin', 'swift', 'csharp', 'php']), jsFile: 'rowdy-voice.js', bridge: 'js/bridge.html' }); export function humanVoiceScore(v, want) { const n = String((v && v.name) || '').toLowerCase(); const l = String((v && v.lang) || '').toLowerCase(); let s = l.startsWith('en') ? 20 : 0; if (l === 'en-us') s += 10; if (want && l === String(want).toLowerCase()) s += 25; for (const pair of [['natural', 60], ['neural', 55], ['premium', 50], ['enhanced', 45], ['siri', 45], ['google us english', 40], ['aria', 35], ['jenny', 35], ['samantha', 30], ['microsoft', 15], ['google', 15]]) if (n.includes(pair[0])) s += pair[1]; if (/compact|espeak|robot|fred|zarvox|trinoids|whisper|bells|bad news|good news/.test(n)) s -= 60; return s; } export function sortHumanVoices(vs, want) { return [...(vs || [])].sort((a, b) => humanVoiceScore(b, want) - humanVoiceScore(a, want) || String(a.name).localeCompare(String(b.name))); } export function sentencePauseMs(t) { const c = String(t || '').trim().slice(-1); return c === '?' || c === '!' ? 420 : c === '.' ? 320 : c === ';' || c === ':' ? 220 : c === ',' ? 160 : 120; }

export function extractReply(data) {
  if (!data || typeof data !== 'object') return '';
  for (const k of ['reply', 'response', 'message', 'output', 'text', 'answer']) {
    if (typeof data[k] === 'string' && data[k].trim()) return data[k].trim();
  }
  return '';
}

export function voiceSupport(env) {
  const w = env || (typeof window !== 'undefined' ? window : {});
  const recognition = !!(w.SpeechRecognition || w.webkitSpeechRecognition);
  const synthesis = !!(w.speechSynthesis && w.SpeechSynthesisUtterance);
  const secure = w.isSecureContext !== false;
  return { recognition, synthesis, secure,
    note: !secure ? 'Voice needs a secure page (https:// or localhost).'
      : !recognition ? 'Speech recognition is not supported in this browser (try Chrome, Edge, or Safari). You can still type below and hear the reply if speech synthesis is available.'
      : !synthesis ? 'Speech recognition is available, but speech synthesis is not in this browser — replies will be shown as text only.'
      : 'Tap the orb and talk. Microphone permission is asked by your browser.' };
}

export function recognitionErrorMessage(code) {
  return {
    'not-allowed': 'Microphone permission was denied. Allow the microphone for this site in your browser settings, then try again — or type below.',
    'service-not-allowed': 'The browser speech service is not allowed here. Try Chrome, Edge, or Safari over https:// — or type below.',
    'no-speech': 'No speech was heard. Tap the orb and try again.',
    'audio-capture': 'No microphone was found or it could not be opened.',
    'network': 'The browser speech service could not be reached (network error). Check your connection or type below.',
    'aborted': 'Listening stopped.',
  }[code] || ('Speech recognition error: ' + (code || 'unknown'));
}

export function chunkText(text, max) { max = max || 220; const clean = String(text || '').replace(/\s+/g, ' ').trim(); if (!clean) return []; const chunks = []; for (const p of clean.split(/(?<=[.!?])\s+/)) { let rest = p; while (rest.length > max) { let cut = rest.lastIndexOf(',', max); if (cut < max * 0.5) cut = rest.lastIndexOf(' ', max); if (cut <= 0) cut = max; chunks.push(rest.slice(0, rest[cut] === ',' ? cut + 1 : cut).trim()); rest = rest.slice(cut + 1).trim(); } if (rest) chunks.push(rest); } return chunks; } export function createRowdyVoice(opts) {
  opts = opts || {};
  const w = opts.window || (typeof window !== 'undefined' ? window : {});
  const Recognition = opts.recognitionCtor || w.SpeechRecognition || w.webkitSpeechRecognition;
  const synthesis = opts.synthesis || w.speechSynthesis;
  const Utterance = opts.utteranceCtor || w.SpeechSynthesisUtterance;
  const fetchImpl = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null);
  const apiBase = (opts.apiBase || APIV2_BASE).replace(/\/$/, '');
  let lang = opts.lang || 'en-US'; let voiceName = opts.voiceName || ''; let volume = opts.volume != null ? opts.volume : 1; let rate = opts.rate != null ? opts.rate : NATURAL_RATE; let pitch = opts.pitch != null ? opts.pitch : NATURAL_PITCH; try { voiceName = voiceName || localStorage.getItem('rowdy-voice-name') || ((opts.synthesis || opts.utteranceCtor) ? 'browser:auto' : DEFAULT_VOICE); const sv = parseFloat(localStorage.getItem('rowdy-voice-volume')); if (opts.volume == null && !isNaN(sv)) volume = sv; const sr = parseFloat(localStorage.getItem('rowdy-voice-rate')); if (opts.rate == null && !isNaN(sr)) rate = Math.max(0.8, Math.min(1.15, sr)); const sp = parseFloat(localStorage.getItem('rowdy-voice-pitch')); if (opts.pitch == null && !isNaN(sp)) pitch = Math.max(0.9, Math.min(1.1, sp)); } catch (e) { if (!voiceName) voiceName = (opts.synthesis || opts.utteranceCtor) ? 'browser:auto' : DEFAULT_VOICE; }
  let recognition = null, controller = null, stopped = false, lastSpeechError = null, kokoroPromise = null, kokoroReady = false, kokoroHandlers = null, audioEl = null; const pause = (ms) => new Promise((r) => setTimeout(r, stopped ? 0 : ms));

  function stop() {
    stopped = true;
    if (recognition) { try { recognition.abort(); } catch (e) {} recognition = null; }
    if (controller) { try { controller.abort(); } catch (e) {} controller = null; }
    if (synthesis) { try { synthesis.cancel(); } catch (e) {} } if (audioEl) { try { audioEl.pause(); audioEl.removeAttribute('src'); } catch (e) {} }
  }

  function listen(onInterim) {
    stopped = false;
    if (!Recognition) return Promise.reject(new Error(voiceSupport(w).note));
    return new Promise((resolve, reject) => {
      const rec = new Recognition();
      recognition = rec;
      rec.lang = lang; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
      let finalText = '', settled = false;
      const done = (fn, v) => { if (!settled) { settled = true; if (recognition === rec) recognition = null; fn(v); } };
      rec.onresult = (e) => {
        let interim = '';
        for (let i = e.resultIndex || 0; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript;
        }
        if (onInterim) onInterim((finalText + interim).trim(), !!finalText);
      };
      rec.onerror = (e) => done(reject, new Error(recognitionErrorMessage(e && e.error)));
      rec.onend = () => finalText.trim() ? done(resolve, finalText.trim())
        : done(reject, new Error(stopped ? 'Listening stopped.' : 'No speech was heard. Tap the orb and try again.'));
      try { rec.start(); } catch (e) { done(reject, e); }
    });
  }

  async function ask(message) {
    const text = String(message || '').trim();
    if (!text) throw new Error('Say or type something first.');
    if (!fetchImpl) throw new Error('No network fetch is available in this browser.');
    controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), opts.timeoutMs || 30000) : null;
    try {
      const res = await fetchImpl(apiBase + '/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
        signal: controller ? controller.signal : undefined,
      });
      const data = await res.json().catch(() => ({}));
      const reply = extractReply(data);
      if (!res.ok || !reply) throw new Error('Rowdy APIv2 did not return a reply (HTTP ' + res.status + ').');
      return { text: reply, ai: data.ai === true, model: data.model || null, source: 'Rowdy · APIv2' };
    } catch (e) {
      if (e && e.name === 'AbortError') throw new Error(stopped ? 'Stopped.' : 'Rowdy APIv2 took too long to reply.');
      throw e;
    } finally { if (timer) clearTimeout(timer); controller = null; }
  }

  function speakOneChunk(text, voice, handlers) {
    const clean = String(text || '').trim();
    if (!clean || !synthesis || !Utterance) { lastSpeechError = 'unsupported'; return Promise.resolve(false); }
    /* no immediate cancel here: iOS Safari drops utterances spoken right after cancel() */
    return new Promise((resolve) => {
      const u = new Utterance(clean);
      u.lang = lang; u.volume = volume; u.rate = rate; u.pitch = pitch; let started = false; const watchdog = setTimeout(() => { if (!started) { lastSpeechError = 'synthesis-timeout'; try { synthesis.cancel(); } catch (e) {} resolve(false); } }, 6000); u.onstart = () => { started = true; clearTimeout(watchdog); if (handlers && handlers.onStart) handlers.onStart(); };
      const voices = synthesis.getVoices ? synthesis.getVoices() : [];
      const picked = voice || pickVoice(voices);
      if (picked) u.voice = picked;
      u.onend = () => { clearTimeout(watchdog); lastSpeechError = null; resolve(true); };
      u.onerror = (e) => { clearTimeout(watchdog); lastSpeechError = (e && e.error) || 'synthesis-failed'; resolve(false); };
      if (synthesis.resume) synthesis.resume(); synthesis.speak(u);
    });
  }

  function pickVoice(voices) { const list = voices || (synthesis && synthesis.getVoices ? synthesis.getVoices() : []); if (voiceName) { const sel = list.find(v => v.name === voiceName); if (sel) return sel; } return sortHumanVoices(list, lang)[0] || null; } function unlock() { preloadKokoro(); try { const AC = w.AudioContext || w.webkitAudioContext; if (AC) { if (!unlock._ctx) unlock._ctx = new AC(); if (unlock._ctx.state === 'suspended') unlock._ctx.resume(); const buf = unlock._ctx.createBuffer(1, 1, 22050); const src = unlock._ctx.createBufferSource(); src.buffer = buf; src.connect(unlock._ctx.destination); src.start(0); } } catch (e) {} try { if (!audioEl && typeof Audio !== 'undefined') { audioEl = new Audio(); audioEl.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='; audioEl.volume = 1; const p = audioEl.play(); if (p && p.catch) p.catch(() => {}); } } catch (e) {} if (!synthesis || !Utterance) return !!audioEl; try { if (synthesis.resume) synthesis.resume(); if (synthesis.getVoices) synthesis.getVoices(); const u = new Utterance(' '); u.lang = lang; u.volume = 0; const v = pickVoice(); if (v) u.voice = v; u.onerror = () => {}; synthesis.speak(u); if (synthesis.resume) synthesis.resume(); return true; } catch (e) { return false; } } const KOKORO_TIMEOUT_MS = 45000;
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
  async function speakKokoro(text, handlers) { if (!kokoroReady && handlers && handlers.onKokoroLoading) handlers.onKokoroLoading(); const tts = await withKokoroTimeout(loadKokoroInBackground(handlers)); const kChunks = chunkText(text, 220); for (let ki = 0; ki < kChunks.length; ki++) { const chunk = kChunks[ki]; if (stopped) return false; const audio = await withKokoroTimeout(tts.generate(chunk, { voice: voiceName.startsWith('kokoro:') ? voiceName.slice(7) : 'af_heart', speed: rate })); if (handlers && handlers.onStart) handlers.onStart(); if (audio && audio.toBlob && typeof Audio !== 'undefined') { if (!audioEl) audioEl = new Audio(); const url = URL.createObjectURL(audio.toBlob()); audioEl.src = url; audioEl.volume = volume; audioEl.playbackRate = 1; await audioEl.play(); await new Promise((res, rej) => { audioEl.onended = res; audioEl.onerror = rej; }); URL.revokeObjectURL(url); } else if (audio && audio.play) await audio.play(); else throw new Error('kokoro-no-audio'); if (ki < kChunks.length - 1) await pause(sentencePauseMs(chunk)); } lastSpeechError = null; return true; } catch (e) { lastSpeechError = 'kokoro-fallback-failed'; if (!kokoroReady) kokoroPromise = kokoroPromise; return false; } } async function speak(text, handlers) { const chunks = chunkText(text); if (!chunks.length) return false; stopped = false; if (voiceName.startsWith('kokoro:')) { const okK = await speakKokoro(text, handlers); if (okK || stopped) return okK; if (!synthesis || !Utterance) return false; } else if (!synthesis || !Utterance) { lastSpeechError = 'unsupported'; return speakKokoro(text, handlers); } if (synthesis.speaking || synthesis.pending) { synthesis.cancel(); await new Promise(r => setTimeout(r, 300)); } if (synthesis.resume) synthesis.resume(); const voice = pickVoice(); const keepAlive = setInterval(() => { if (synthesis.paused && synthesis.resume) synthesis.resume(); }, 5000); try { for (let ci = 0; ci < chunks.length; ci++) { if (stopped) return false; const ok = await speakOneChunk(chunks[ci], voice, handlers); if (!ok) return (stopped || lastSpeechError === 'canceled' || lastSpeechError === 'interrupted' || voiceName.startsWith('kokoro:')) ? false : speakKokoro(text, handlers); if (ci < chunks.length - 1) await pause(sentencePauseMs(chunks[ci])); } return true; } finally { clearInterval(keepAlive); } } async function talk(handlers) {
    handlers = handlers || {};
    const transcript = await listen(handlers.onTranscript);
    if (handlers.onAsking) handlers.onAsking(transcript);
    const reply = await ask(transcript);
    if (handlers.onReply) handlers.onReply(reply);
    const spoke = await speak(reply.text);
    return { transcript, reply, spoke };
  }

  return { listen, ask, speak, unlock, talk, stop, lastSpeechError: () => lastSpeechError, setLang: (l) => { lang = l; }, setVoice: (n) => { voiceName = n || ''; try { localStorage.setItem('rowdy-voice-name', voiceName); } catch (e) {} }, setVolume: (v) => { volume = Math.max(0, Math.min(1, Number(v))); try { localStorage.setItem('rowdy-voice-volume', String(volume)); } catch (e) {} }, getVolume: () => volume, getVoice: () => voiceName, setRate: (v) => { rate = Math.max(0.8, Math.min(1.15, Number(v) || NATURAL_RATE)); try { localStorage.setItem('rowdy-voice-rate', String(rate)); } catch (e) {} }, getRate: () => rate, setPitch: (v) => { pitch = Math.max(0.9, Math.min(1.1, Number(v) || NATURAL_PITCH)); try { localStorage.setItem('rowdy-voice-pitch', String(pitch)); } catch (e) {} }, getPitch: () => pitch, getVoices: () => { try { return synthesis && synthesis.getVoices ? synthesis.getVoices() : []; } catch (e) { return []; } },
    support: () => voiceSupport(w), apiBase };
}

// --- Voice screen: black, blue/white orb, top menu/settings, bottom pill --
const VOICE_CSS = `
#rowdyVoiceScreen{position:fixed;inset:0;z-index:9999;background:#000;color:#fff;display:none;flex-direction:column;font-family:system-ui,-apple-system,sans-serif}
#rowdyVoiceScreen .rv-top{display:flex;align-items:center;gap:8px;padding:16px 20px}
#rowdyVoiceScreen .rv-top .rv-spacer{flex:1}
#rowdyVoiceScreen .rv-icon{background:transparent;border:0;color:#fff;font-size:24px;width:48px;height:48px;border-radius:50%;cursor:pointer}
#rowdyVoiceScreen .rv-icon:hover{background:rgba(255,255,255,.12)}
#rowdyVoiceScreen .rv-title{font-size:18px;font-weight:600;letter-spacing:.02em}
#rowdyVoiceScreen .rv-main{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:0 24px;text-align:center;min-height:0}
#rowdyVoiceOrb{width:min(300px,62vw);aspect-ratio:1;border-radius:50%;border:0;cursor:pointer;position:relative;
 background:radial-gradient(circle at 38% 32%,#ffffff 0%,#cfe6ff 18%,#6db3ff 42%,#1f6bff 68%,#0a2a8f 100%);
 box-shadow:0 0 60px 18px rgba(60,140,255,.55),0 0 140px 50px rgba(30,90,255,.35),inset -18px -24px 60px rgba(0,20,90,.55),inset 14px 18px 44px rgba(255,255,255,.65);
 animation:rvBreathe 3.6s ease-in-out infinite}
#rowdyVoiceOrb::after{content:'';position:absolute;inset:-26px;border-radius:50%;border:2px solid rgba(120,190,255,.35);animation:rvRing 3.6s ease-out infinite}
#rowdyVoiceScreen[data-state=listening] #rowdyVoiceOrb{animation:rvListen .9s ease-in-out infinite}
#rowdyVoiceScreen[data-state=speaking] #rowdyVoiceOrb{animation:rvSpeak .55s ease-in-out infinite}
#rowdyVoiceScreen[data-state=thinking] #rowdyVoiceOrb{animation:rvThink 1.4s linear infinite}
#rowdyVoiceScreen[data-muted=true] #rowdyVoiceOrb{filter:grayscale(.75) brightness(.65)}
@keyframes rvBreathe{0%,100%{transform:scale(1)}50%{transform:scale(1.045)}}
@keyframes rvListen{0%,100%{transform:scale(1.03)}50%{transform:scale(1.12)}}
@keyframes rvSpeak{0%,100%{transform:scale(1.02) }30%{transform:scale(1.09)}60%{transform:scale(.99)}}
@keyframes rvThink{0%{transform:scale(1) rotate(0)}50%{transform:scale(1.06)}100%{transform:scale(1) rotate(360deg)}}
@keyframes rvRing{0%{transform:scale(.92);opacity:.8}100%{transform:scale(1.18);opacity:0}}
@media (prefers-reduced-motion:reduce){#rowdyVoiceOrb,#rowdyVoiceOrb::after{animation:none!important}}
#rowdyVoiceStatus{margin:0;opacity:.85;max-width:620px}
#rowdyVoiceTranscript{margin:0;font-size:21px;min-height:28px;max-width:680px}
#rowdyVoiceReply{margin:0;font-size:18px;opacity:.94;max-width:680px;white-space:pre-wrap;overflow-y:auto}
#rowdyVoiceScreen .rv-panel{display:none;position:absolute;top:72px;background:#14161c;border:1px solid #333;border-radius:16px;padding:16px;max-width:min(360px,88vw);z-index:2;text-align:left;font-size:15px;line-height:1.5}
#rowdyVoiceScreen .rv-panel button,#rowdyVoiceScreen .rv-panel select{display:block;width:100%;margin:8px 0;padding:10px;border-radius:10px;border:1px solid #444;background:#1e212b;color:#fff;cursor:pointer;text-align:left}
#rowdyVoiceScreen .rv-bottom{display:flex;align-items:center;gap:12px;padding:18px 20px 26px;max-width:820px;width:100%;margin:0 auto;box-sizing:border-box}
#rowdyVoiceScreen .rv-pill{flex:1;display:flex;align-items:center;gap:8px;background:#17191f;border:1px solid #333;border-radius:999px;padding:6px 6px 6px 20px}
#rowdyVoiceText{flex:1;background:transparent;border:0;outline:0;color:#fff;font-size:17px;min-width:0}
#rowdyVoiceText::placeholder{color:#9aa0aa}
#rowdyVoiceScreen .rv-send{background:#fff;color:#000;border:0;border-radius:50%;width:42px;height:42px;font-size:19px;cursor:pointer;flex:none}
#rowdyVoiceMute{background:#17191f;border:1px solid #333;color:#fff;border-radius:50%;width:54px;height:54px;font-size:23px;cursor:pointer;flex:none}
#rowdyVoiceScreen[data-muted=true] #rowdyVoiceMute{background:#e5484d;border-color:#e5484d}
`;

export function mountRowdyVoice(opts) {
  opts = opts || {};
  const doc = opts.document || (typeof document !== 'undefined' ? document : null);
  if (!doc || doc.getElementById('rowdyVoiceScreen')) return null;
  const voice = opts.voice || createRowdyVoice(opts);
  const support = voice.support();
  const el = (tag, text, cls) => { const n = doc.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
  const style = el('style', VOICE_CSS); style.id = 'rowdyVoiceStyle'; doc.head.appendChild(style);

  const screen = el('div'); screen.id = 'rowdyVoiceScreen';
  screen.setAttribute('role', 'dialog'); screen.setAttribute('aria-modal', 'true');
  screen.setAttribute('aria-label', 'Rowdy Voice'); screen.dataset.state = 'idle'; screen.dataset.muted = 'false';

  const top = el('div', null, 'rv-top');
  const menuBtn = el('button', '☰', 'rv-icon'); menuBtn.id = 'rowdyVoiceMenu'; menuBtn.type = 'button'; menuBtn.title = 'Menu'; menuBtn.setAttribute('aria-label', 'Voice menu');
  const settingsBtn = el('button', '⚙', 'rv-icon'); settingsBtn.id = 'rowdyVoiceSettings'; settingsBtn.type = 'button'; settingsBtn.title = 'Settings'; settingsBtn.setAttribute('aria-label', 'Voice settings');
  const title = el('span', 'Rowdy Voice · AI voice — not a real human', 'rv-title'); title.id = 'rowdyVoiceTitle';
  const spacer = el('span', null, 'rv-spacer');
  const closeBtn = el('button', '✕', 'rv-icon'); closeBtn.id = 'rowdyVoiceClose'; closeBtn.type = 'button'; closeBtn.title = 'Close'; closeBtn.setAttribute('aria-label', 'Close voice');
  top.append(menuBtn, title, spacer, settingsBtn, closeBtn);

  const menuPanel = el('div', null, 'rv-panel'); menuPanel.id = 'rowdyVoiceMenuPanel'; menuPanel.style.left = '16px';
  const clearBtn = el('button', 'Clear transcript & reply'); clearBtn.type = 'button';
  const supportBtn = el('button', 'Browser support'); supportBtn.type = 'button';
  const stopBtn = el('button', '⏹ Stop listening / speaking'); stopBtn.id = 'rowdyVoiceStop'; stopBtn.type = 'button';
  menuPanel.append(clearBtn, supportBtn, stopBtn,
    el('p', 'Voice in: browser speech recognition. Brain: Rowdy APIv2. Voice out: AI voice (not a real human) — free Kokoro Heart by default, browser voice fallback.'));

  const settingsPanel = el('div', null, 'rv-panel'); settingsPanel.id = 'rowdyVoiceSettingsPanel'; settingsPanel.style.right = '16px';
  const speakLabel = el('label', ' Speak replies aloud ');
  const speakToggle = el('input'); speakToggle.type = 'checkbox'; speakToggle.checked = true; speakToggle.id = 'rowdyVoiceSpeakToggle';
  speakLabel.prepend(speakToggle);
  const langLabel = el('label', 'Language');
  const langSelect = el('select'); langSelect.id = 'rowdyVoiceLang';
  for (const [v, t] of [['en-US', 'English (US)'], ['en-GB', 'English (UK)'], ['es-ES', 'Español'], ['fr-FR', 'Français'], ['de-DE', 'Deutsch']]) {
    const o = el('option', t); o.value = v; langSelect.appendChild(o);
  }
  langLabel.appendChild(langSelect);
  const speakTestBtn = el('button', '🔊 Speak test'); speakTestBtn.id = 'rowdyVoiceSpeakTest'; speakTestBtn.type = 'button'; const voiceLabel = el('label', 'Voice '); const voiceSelect = el('select'); voiceSelect.id = 'rowdyVoicePicker'; voiceLabel.append(voiceSelect); voiceSelect.setAttribute('aria-label', 'Voice — AI voices first, not a real human'); const volumeLabel = el('label', 'Volume '); const volumeInput = el('input'); volumeInput.id = 'rowdyVoiceVolume'; volumeInput.type = 'range'; volumeInput.min = '0'; volumeInput.max = '1'; volumeInput.step = '0.05'; volumeInput.value = String(voice.getVolume()); volumeLabel.append(volumeInput); const rateLabel = el('label', 'Rate (natural 0.96) '); const rateInput = el('input'); rateInput.id = 'rowdyVoiceRate'; rateInput.type = 'range'; rateInput.min = '0.8'; rateInput.max = '1.15'; rateInput.step = '0.01'; rateInput.value = String(voice.getRate ? voice.getRate() : NATURAL_RATE); rateLabel.append(rateInput); const pitchLabel = el('label', 'Pitch (natural 1.00) '); const pitchInput = el('input'); pitchInput.id = 'rowdyVoicePitch'; pitchInput.type = 'range'; pitchInput.min = '0.9'; pitchInput.max = '1.1'; pitchInput.step = '0.01'; pitchInput.value = String(voice.getPitch ? voice.getPitch() : NATURAL_PITCH); pitchLabel.append(pitchInput); function fillVoices() { const vs = sortHumanVoices(voice.getVoices(), langSelect.value); const cur = voiceSelect.value; voiceSelect.textContent = ''; const kg = el('optgroup'); kg.label = '★ Most human-like — free AI voices'; for (const pair of KOKORO_VOICES) { const o = el('option', '★ ' + pair[1]); o.value = 'kokoro:' + pair[0]; kg.append(o); } voiceSelect.append(kg); const bg = el('optgroup'); bg.label = 'Browser voices (human-like first)'; const auto = el('option', 'Auto browser voice (most human-like first)'); auto.value = 'browser:auto'; bg.append(auto); for (const v of vs) { const o = el('option', (humanVoiceScore(v, langSelect.value) >= 45 ? '★ ' : '') + v.name + ' (' + v.lang + ')'); o.value = v.name; bg.append(o); } voiceSelect.append(bg); try { voiceSelect.value = cur || localStorage.getItem('rowdy-voice-name') || DEFAULT_VOICE; if (!voiceSelect.value) voiceSelect.value = DEFAULT_VOICE; } catch (e) { voiceSelect.value = DEFAULT_VOICE; } } fillVoices(); if (window.speechSynthesis) window.speechSynthesis.addEventListener('voiceschanged', fillVoices); voiceSelect.onchange = () => { voice.unlock(); voice.setVoice(voiceSelect.value); voice.speak('Hi, I am Rowdy. This is my AI voice, not a real human.'); }; volumeInput.oninput = () => voice.setVolume(volumeInput.value); volumeInput.onchange = () => { voice.unlock(); voice.speak('Volume test.'); }; rateInput.oninput = () => { if (voice.setRate) voice.setRate(rateInput.value); rateLabel.firstChild.textContent = 'Rate (' + Number(rateInput.value).toFixed(2) + ') '; }; rateInput.onchange = () => { voice.unlock(); voice.speak('Natural rate test. How does this sound?'); }; pitchInput.oninput = () => { if (voice.setPitch) voice.setPitch(pitchInput.value); pitchLabel.firstChild.textContent = 'Pitch (' + Number(pitchInput.value).toFixed(2) + ') '; }; pitchInput.onchange = () => { voice.unlock(); voice.speak('Natural pitch test. How does this sound?'); }; const providersDetails = el('details'); providersDetails.id = 'rowdyVoiceProviders'; const providersSummary = el('summary', 'Voice providers (10) — Kokoro AI voice is default'); const providersList = el('div', 'Open to load provider status…'); providersDetails.append(providersSummary, providersList); providersDetails.addEventListener('toggle', async () => { if (!providersDetails.open) return; try { const m = await import('./providers.js'); providersList.textContent = ''; providersList.append(el('p', 'Default: free Kokoro Heart AI voice (not a real human). Browser voice = fallback, human-like voices first. Others need server/model/key as listed — not running on static Pages.')); for (const p of m.providerStatus()) { const item = el('p'); const a = el('a', p.name); a.href = p.repo; a.target = '_blank'; a.rel = 'noopener'; item.append(a, document.createTextNode(' (' + p.kind + ', ' + p.license + ', ' + p.runsOn + '): ' + p.label)); providersList.append(item); } } catch (e) { providersList.textContent = 'Providers failed to load: ' + e.message; } }); const pipecatBtn = el('button', '🥧 Connect Pipecat (realtime)'); pipecatBtn.id = 'rowdyVoicePipecat'; pipecatBtn.type = 'button'; const pipecatStatusEl = el('p', 'Pipecat realtime: setup needed — no server endpoint configured. Kokoro AI voice is active.'); pipecatStatusEl.id = 'rowdyVoicePipecatStatus'; settingsPanel.append(speakLabel, el('p', 'AI voice — not a real human. Default: free Kokoro Heart, the most human-like voice here. First use downloads the model; browser voice is the fallback.'), langLabel, voiceLabel, volumeLabel, rateLabel, pitchLabel, speakTestBtn, pipecatBtn, pipecatStatusEl, providersDetails,
    el('p', 'API: ' + voice.apiBase + '/chat (APIv2). No key is stored in this page. On iPhone, if you hear nothing, turn off Silent Mode and turn the volume up, then tap Speak test.'));

  const main = el('div', null, 'rv-main');
  const orb = el('button'); orb.id = 'rowdyVoiceOrb'; orb.type = 'button';
  orb.title = 'Tap and talk to Rowdy'; orb.setAttribute('aria-label', 'Tap and talk to Rowdy');
  const status = el('p', support.note); status.id = 'rowdyVoiceStatus'; status.setAttribute('aria-live', 'polite');
  const transcript = el('p', ''); transcript.id = 'rowdyVoiceTranscript';
  const reply = el('p', ''); reply.id = 'rowdyVoiceReply'; reply.setAttribute('aria-live', 'polite');
  main.append(orb, status, transcript, reply);

  const bottom = el('div', null, 'rv-bottom');
  const form = el('form', null, 'rv-pill');
  const input = el('input'); input.id = 'rowdyVoiceText'; input.placeholder = 'Ask Rowdy';
  input.setAttribute('aria-label', 'Ask Rowdy');
  const sendBtn = el('button', '↑', 'rv-send'); sendBtn.type = 'submit'; sendBtn.title = 'Ask Rowdy'; sendBtn.setAttribute('aria-label', 'Ask Rowdy');
  form.append(input, sendBtn);
  const muteBtn = el('button', '🎙', ''); muteBtn.id = 'rowdyVoiceMute'; muteBtn.type = 'button';
  muteBtn.title = 'Mute microphone'; muteBtn.setAttribute('aria-label', 'Mute microphone'); muteBtn.setAttribute('aria-pressed', 'false');
  bottom.append(form, muteBtn);
  screen.append(top, menuPanel, settingsPanel, main, bottom);
  doc.body.appendChild(screen);

  let busy = false, muted = false;
  const setState = (s, msg) => { screen.dataset.state = s; if (msg) status.textContent = msg; };
  const togglePanel = (p) => { const show = p.style.display !== 'block';
    menuPanel.style.display = 'none'; settingsPanel.style.display = 'none';
    p.style.display = show ? 'block' : 'none'; };
  menuBtn.onclick = () => togglePanel(menuPanel);
  settingsBtn.onclick = () => togglePanel(settingsPanel);
  clearBtn.onclick = () => { transcript.textContent = ''; reply.textContent = ''; togglePanel(menuPanel); };
  supportBtn.onclick = () => { status.textContent = support.note + ' Recognition: ' + (support.recognition ? 'yes' : 'no') + ' · Synthesis: ' + (support.synthesis ? 'yes' : 'no') + ' · Secure context: ' + (support.secure ? 'yes' : 'no') + '.'; togglePanel(menuPanel); };
  langSelect.onchange = () => voice.setLang(langSelect.value); pipecatBtn.onclick = async () => { voice.unlock(); try { const m = await import('./pipecat-client.js'); const st = m.pipecatStatus(m.resolvePipecatEndpoint({ endpoint: opts.pipecatEndpoint })); pipecatStatusEl.textContent = st.message; if (!st.configured) { setState('idle', st.message); return; } setState('thinking', 'Connecting to Pipecat…'); await m.connectPipecat({ endpoint: opts.pipecatEndpoint, callbacks: { onBotReady: () => setState('speaking', 'Pipecat connected — talk to Rowdy.'), onDisconnected: () => setState('idle', 'Pipecat disconnected. Kokoro AI voice is available.'), onError: (e) => setState('idle', 'Pipecat error: ' + ((e && e.message) || e)) } }); setState('speaking', 'Pipecat connected — talk to Rowdy.'); } catch (e) { pipecatStatusEl.textContent = (e && e.message) || String(e); setState('idle', ((e && e.message) || String(e)) + ' Kokoro AI voice is available.'); } }; speakTestBtn.onclick = async () => { voice.unlock(); setState('speaking', 'Speaking test…'); const ok = await voice.speak('Hi, I am Rowdy. This is my AI voice, not a real human. How natural does this sound?', { onStart: () => setState('speaking', 'Speaking test…'), onKokoroLoading: () => setState('thinking', 'Loading Kokoro AI voice… cached after first download; browser voice if over 5s'), onKokoroProgress: (p) => { if (p && typeof p.progress === 'number') setState('thinking', 'Loading Kokoro AI voice… ' + Math.round(p.progress) + '%'); }, onKokoroReady: () => setState('idle', 'Kokoro AI voice ready (cached). Tap the orb to talk.'), onFallback: () => setState('thinking', 'Kokoro timed out — speaking with the browser voice instead…') }); setState('idle', ok ? 'Speak test finished. Tap the orb to talk.' : 'Speak test failed' + (voice.lastSpeechError() ? ' (' + voice.lastSpeechError() + ')' : '') + '. On iPhone check Silent Mode and volume, then try again.'); };
  stopBtn.onclick = () => { voice.stop(); busy = false; setState('idle', 'Stopped.'); togglePanel(menuPanel); };

  async function runAsk(text) {
    busy = true; setState('thinking', 'Asking Rowdy (APIv2)…'); reply.textContent = '';
    try {
      const r = await voice.ask(text);
      reply.textContent = 'Rowdy: ' + r.text;
      if (!muted && speakToggle.checked && support.synthesis) {
        setState('speaking', 'Rowdy is speaking…');
        const spoke = await voice.speak(r.text, { onStart: () => setState('speaking', 'Rowdy is speaking…'), onKokoroLoading: () => setState('thinking', 'Loading Kokoro AI voice… cached after first download; browser voice if over 5s'), onKokoroProgress: (p) => { if (p && typeof p.progress === 'number') setState('thinking', 'Loading Kokoro AI voice… ' + Math.round(p.progress) + '%'); }, onKokoroReady: () => setState('idle', 'Kokoro AI voice ready (cached). Tap the orb to talk.'), onFallback: () => setState('thinking', 'Kokoro timed out — speaking with the browser voice instead…') });
        setState('idle', spoke ? 'Tap the orb to talk again.' : 'Reply shown above — speech failed' + (voice.lastSpeechError() ? ' (' + voice.lastSpeechError() + ')' : '') + '. On iPhone check Silent Mode/volume, then ⚙ → Speak test.');
      } else setState('idle', muted ? 'Muted — reply shown above.' : 'Reply shown above. Tap the orb to talk again.');
    } catch (e) { setState('idle', e.message || String(e)); }
    busy = false;
  }
  orb.onclick = async () => { voice.unlock();
    if (busy) { voice.stop(); busy = false; setState('idle', 'Stopped.'); return; }
    if (muted) { setState('idle', 'Microphone is muted — tap the mic button at the bottom to unmute.'); return; }
    if (!support.recognition || !support.secure) { status.textContent = support.note; input.focus(); return; }
    transcript.textContent = ''; reply.textContent = '';
    busy = true; setState('listening', 'Listening… speak now. Tap the orb to stop.');
    try {
      const heard = await voice.listen((t) => { transcript.textContent = 'You: ' + t; });
      transcript.textContent = 'You: ' + heard;
      busy = false;
      await runAsk(heard);
    } catch (e) { busy = false; setState('idle', e.message || String(e)); }
  };
  muteBtn.onclick = () => {
    muted = !muted; screen.dataset.muted = String(muted);
    muteBtn.textContent = muted ? '🔇' : '🎙';
    muteBtn.title = muted ? 'Unmute microphone' : 'Mute microphone';
    muteBtn.setAttribute('aria-label', muteBtn.title);
    muteBtn.setAttribute('aria-pressed', String(muted));
    if (muted) { voice.stop(); busy = false; setState('idle', 'Muted.'); }
    else { voice.unlock(); setState('idle', 'Unmuted. Tap the orb and talk.'); }
  };
  const open = () => { screen.style.display = 'flex'; setState('idle', support.note); orb.focus(); };
  const close = () => { voice.stop(); busy = false; screen.style.display = 'none'; setState('idle'); };
  closeBtn.onclick = close;
  screen.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  form.onsubmit = (e) => { e.preventDefault(); voice.unlock(); const t = input.value.trim();
    if (t && !busy) { transcript.textContent = 'You: ' + t; input.value = ''; runAsk(t); } };

  const trigger = opts.trigger || doc.querySelector('[data-rowdy-voice]') || doc.getElementById('micBtn');
  if (trigger) {
    trigger.title = 'Talk to Rowdy (voice)';
    trigger.setAttribute('aria-label', 'Talk to Rowdy (voice)');
    trigger.addEventListener('click', (e) => { e.stopImmediatePropagation(); voice.unlock(); open(); }, true); // capture: win over any dictation handler the host page binds later
  }
  return { screen, open, close, voice };
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.RowdyVoice = { APIV2_BASE, ROWDY_VOICE_PROTOCOL, KOKORO_VOICES, DEFAULT_VOICE, NATURAL_RATE, NATURAL_PITCH, humanVoiceScore, sortHumanVoices, sentencePauseMs, extractReply, voiceSupport, recognitionErrorMessage, chunkText, createRowdyVoice, mountRowdyVoice };
  if (document.readyState === 'loading' || document.readyState === 'interactive') document.addEventListener('DOMContentLoaded', () => mountRowdyVoice());
  else mountRowdyVoice();
}
