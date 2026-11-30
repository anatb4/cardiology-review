// Background thread for the audio briefing: loads Kokoro-82M and turns text into audio
// without freezing the page. Model files are fetched through this site's /hf/ proxy.
const KOKORO = 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm';
const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const VOICE = 'af_heart';
const HF = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/';

const realFetch = self.fetch.bind(self);
self.fetch = (input, init) => {
  const u = typeof input === 'string' ? input : (input && input.url) || String(input);
  if (u.startsWith(HF)) input = self.location.origin + '/hf/' + u.slice('https://huggingface.co/'.length);
  return realFetch(input, init);
};

let tts = null, loading = null;
function load() {
  if (!loading) loading = (async () => {
    const { KokoroTTS } = await import(KOKORO);
    tts = await KokoroTTS.from_pretrained(MODEL, {
      dtype: 'q8', device: 'wasm',
      progress_callback: (p) => { if (p.status === 'progress' && p.total) self.postMessage({ type: 'load', v: p.loaded / p.total }); },
    });
  })();
  return loading;
}

self.onmessage = async (e) => {
  const { id, type, text } = e.data;
  try {
    await load();
    if (type === 'init') { self.postMessage({ id, type: 'ready' }); return; }
    const a = await tts.generate(text, { voice: VOICE });
    const audio = new Float32Array(a.audio);
    self.postMessage({ id, type: 'audio', audio, rate: a.sampling_rate || 24000 }, [audio.buffer]);
  } catch (err) {
    self.postMessage({ id, type: 'error', message: String((err && err.message) || err) });
  }
};
