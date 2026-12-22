// Vendored copy of Rowdy-AI-HQ/Rowdy rowdy-voice/providers.js — keep in sync.
// 10 external voice repos; free Kokoro Heart AI voice (not a real human) is the default, browser voice is
// the wired TTS fallback, Pipecat has client code, the rest need the
// server/model in `needs` — not running on static GitHub Pages alone.
export const DEFAULT_PROVIDER = 'kokoro';
export const VOICE_PROVIDERS = [
  { id: 'pipecat', name: 'Pipecat', kind: 'realtime agent framework', repo: 'https://github.com/pipecat-ai/pipecat', license: 'BSD-2-Clause', runsOn: 'Python server + WebRTC', status: 'setup-needed', config: 'pipecat.endpoint', needs: 'Python Pipecat server (HTTPS /start + WebRTC/UDP) and STT/TTS/LLM keys on the server, or self-hosted models. Client code: pipecat-client.js.' },
  { id: 'livekit-agents', name: 'LiveKit Agents', kind: 'realtime agent framework', repo: 'https://github.com/livekit/agents', license: 'Apache-2.0', runsOn: 'Python server + LiveKit', status: 'setup-needed', config: 'livekit.url', needs: 'LiveKit server or LiveKit Cloud, agent worker (Python), and STT/TTS/LLM provider keys on the server.' },
  { id: 'livekit-client', name: 'LiveKit Client (JS)', kind: 'WebRTC client', repo: 'https://github.com/livekit/client-sdk-js', license: 'Apache-2.0', runsOn: 'browser (needs server)', status: 'setup-needed', config: 'livekit.tokenEndpoint', needs: 'LiveKit server URL plus a token endpoint that mints room tokens server-side. Never put the LiveKit API secret in the page.' },
  { id: 'whisper', name: 'Whisper (Web / transformers.js)', kind: 'speech recognition', repo: 'https://github.com/xenova/whisper-web', license: 'transformers.js Apache-2.0; whisper-web no license file', runsOn: 'browser WASM/WebGPU or server', status: 'not-wired', config: 'whisper.model', needs: 'Model download in browser, heavy/slow on iPhone; or a server running Whisper. No key for self-hosted.' },
  { id: 'kokoro', name: 'Kokoro (kokoro-js)', kind: 'text-to-speech', repo: 'https://github.com/hexgrad/kokoro', license: 'Apache-2.0', runsOn: 'browser WASM', status: 'active-default', config: 'kokoro.voice', needs: 'No server, no key. First use downloads the 82M ONNX model; WASM can be slow on iPhone. Wired as fallback when native speechSynthesis fails.' },
  { id: 'coqui', name: 'Coqui TTS', kind: 'text-to-speech', repo: 'https://github.com/coqui-ai/TTS', license: 'MPL-2.0 (model licenses vary)', runsOn: 'Python server/GPU', status: 'setup-needed', config: 'coqui.endpoint', needs: 'Python Coqui server (GPU recommended) exposing an HTTPS TTS endpoint; check each model license.' },
  { id: 'piper', name: 'Piper TTS (Web)', kind: 'text-to-speech', repo: 'https://github.com/Mintplex-Labs/piper-tts-web', license: 'no license file in web repo; check Piper/model licenses', runsOn: 'browser WASM or server', status: 'not-wired', config: 'piper.voice', needs: 'Voice model download in browser (or Piper server). No key.' },
  { id: 'silero', name: 'Silero (VAD/TTS/STT models)', kind: 'VAD + TTS/STT models', repo: 'https://github.com/snakers4/silero-models', license: 'see repo/model (VAD MIT; TTS models have own terms)', runsOn: 'server or ONNX in browser', status: 'not-wired', config: 'silero.endpoint', needs: 'Python/ONNX runtime + model files; best as VAD inside a Pipecat/LiveKit server pipeline.' },
  { id: 'deepspeech', name: 'Mozilla DeepSpeech', kind: 'speech recognition', repo: 'https://github.com/mozilla/DeepSpeech', license: 'MPL-2.0', runsOn: 'server/native', status: 'not-wired', config: 'deepspeech.endpoint', needs: 'Native/server install + model + scorer downloads. Archived/unmaintained — prefer Whisper/Vosk. No key.' },
  { id: 'vosk', name: 'Vosk', kind: 'speech recognition', repo: 'https://github.com/alphacep/vosk-api', license: 'Apache-2.0', runsOn: 'server or WASM', status: 'not-wired', config: 'vosk.modelUrl', needs: 'Language model download (small ~50 MB) for WASM, or a Vosk server endpoint. No key.' },
];
export function providerStatus(config) {
  config = config || (typeof window !== 'undefined' ? window.ROWDY_VOICE_PROVIDERS : null) || {};
  return VOICE_PROVIDERS.map((p) => {
    const [group, key] = p.config.split('.');
    const value = config[group] && config[group][key];
    const configured = !!(value && String(value).trim());
    return { ...p, configured, label: p.status === 'active-default' ? 'active default — Kokoro Heart AI voice, not a real human (free)' : p.status === 'active-fallback' ? 'active fallback (browser)' : configured ? 'configured: ' + value : p.status + ' — ' + p.needs };
  });
}
