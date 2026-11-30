// Audio briefing: pick papers or topics, then create a downloadable spoken summary.
// The script (script.js) is built only from the site's own data: titles and abstract-based summaries.
// Speech is generated in the browser with Kokoro-82M (Apache-2.0) in a background worker (tts-worker.js).

import { buildScript, speakable } from './script.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const panel = $('#podcast');
if (panel) init();

function init() {
  const picks = new Set();
  const bar = $('#pod-bar');
  const count = $('#pod-count'), barCount = $('#pod-bar-count');
  const createBtn = $('#pod-create'), clearBtn = $('#pod-clear');
  const listCopy = $('#list-copy'), listOpen = $('#list-open');
  let listUrl = '';
  const status = $('#pod-status'), prog = $('#pod-progress'), out = $('#pod-out');
  let data = null, tts = null, busy = false;

  let panelInView = false;
  if ('IntersectionObserver' in window) new IntersectionObserver((es) => { panelInView = es[0].isIntersecting; sync(); }).observe(panel);
  const sync = () => {
    $$('input[data-pod]').forEach((c) => { c.checked = picks.has(c.dataset.pod); });
    $$('input[data-pod-topic]').forEach((c) => {
      const ids = $$(`input[data-pod][data-f="${c.dataset.podTopic}"]`).map((x) => x.dataset.pod);
      c.checked = ids.length > 0 && ids.every((id) => picks.has(id));
    });
    const n = picks.size;
    const txt = n === 0 ? 'No papers selected yet.' : `${n} paper${n === 1 ? '' : 's'} selected.`;
    count.textContent = txt;
    barCount.textContent = `${n} selected`;
    bar.hidden = n === 0 || busy || panelInView;
    createBtn.disabled = n === 0 || busy;
    const ids = $$('input[data-pod]').map((c) => c.dataset.pod).filter((id, i, a) => picks.has(id) && a.indexOf(id) === i);
    listUrl = new URL('/news/list/#' + ids.join(','), location.href).href;
    listCopy.disabled = n === 0;
    listOpen.href = n ? listUrl : '/news/list/';
    listOpen.setAttribute('aria-disabled', n ? 'false' : 'true');
    clearBtn.disabled = n === 0 || busy;
  };

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('input[data-pod]')) { t.checked ? picks.add(t.dataset.pod) : picks.delete(t.dataset.pod); sync(); }
    if (t.matches('input[data-pod-topic]')) {
      $$(`input[data-pod][data-f="${t.dataset.podTopic}"]`).forEach((x) => (t.checked ? picks.add(x.dataset.pod) : picks.delete(x.dataset.pod)));
      sync();
    }
  });
  clearBtn.addEventListener('click', () => { picks.clear(); sync(); });
  listCopy.addEventListener('click', () => {
    const done = () => say('Reading-list link copied — paste it in an email or chat.');
    if (navigator.clipboard) navigator.clipboard.writeText(listUrl).then(done, () => prompt('Copy this link:', listUrl)); else prompt('Copy this link:', listUrl);
  });
  $('#pod-bar-go').addEventListener('click', () => { panel.scrollIntoView({ behavior: 'smooth' }); createBtn.focus({ preventScroll: true }); });

  let lastUrl = '';

  createBtn.addEventListener('click', async () => {
    if (busy || !picks.size) return;
    busy = true; sync(); out.hidden = true; prog.hidden = false; prog.value = 0;
    try {
      if (!data) { say('Loading paper data…'); data = await (await fetch('/news/papers.json')).json(); }
      const byId = new Map(data.papers.map((p) => [p.id, p]));
      const order = $$('input[data-pod]').map((c) => c.dataset.pod);
      const chosen = [...new Set(order)].filter((id) => picks.has(id)).map((id) => byId.get(id)).filter(Boolean);
      const issueRange = panel.dataset.range;
      const segments = buildScript(chosen, issueRange);
      const scriptText = segments.map((s) => s.join(' ')).join('\n\n');

      if (!tts) {
        say('Loading the voice model (about 90 MB, only the first time)…');
        tts = makeWorker((v) => { prog.value = v * 0.3; });
        await tts.call({ type: 'init' });
      }
      const sentences = [];
      segments.forEach((seg, si) => seg.forEach((s, i) => sentences.push({ text: speakable(s), pause: i === seg.length - 1 && si < segments.length - 1 ? 0.75 : 0.28 })));
      const parts = []; let rate = 24000;
      for (let i = 0; i < sentences.length; i++) {
        say(`Recording ${i + 1} of ${sentences.length}… (you can keep reading while it works)`);
        prog.value = 0.3 + 0.7 * (i / sentences.length);
        const a = await tts.call({ type: 'say', text: sentences[i].text });
        rate = a.rate || rate;
        parts.push(a.audio, new Float32Array(Math.round(rate * sentences[i].pause)));
      }
      prog.value = 1;
      const wav = encodeWav(parts, rate);
      const url = URL.createObjectURL(wav);
      const stamp = (panel.dataset.issue || 'briefing');
      $('#pod-audio').src = url;
      const dl = $('#pod-download'); dl.href = url; dl.download = `cardiology-review-issue-${stamp}-briefing.wav`;
      const txt = $('#pod-script-dl'); txt.href = URL.createObjectURL(new Blob([scriptText], { type: 'text/plain' })); txt.download = `cardiology-review-issue-${stamp}-script.txt`;
      $('#pod-script').textContent = scriptText;
      const mins = Math.max(1, Math.round(parts.reduce((n, p) => n + p.length, 0) / rate / 60));
      say(`Ready: about ${mins} minute${mins === 1 ? '' : 's'}, ${chosen.length} paper${chosen.length === 1 ? '' : 's'}.`);
      out.hidden = false;
    } catch (err) {
      console.error(err);
      say('Sorry, the audio could not be created in this browser. Try an up-to-date Chrome, Edge or Safari on a computer. (Details: ' + String((err && err.message) || err).slice(0, 200) + (lastUrl ? ' — ' + lastUrl.slice(0, 160) : '') + ')');
    } finally {
      busy = false; prog.hidden = true; sync();
    }
  });

  function say(t) { status.textContent = t; }
  sync();
  // Self-test: /news/#podtest selects the first paper and creates the audio.
  if (location.hash === '#podtest') { const c = $('input[data-pod]'); if (c) { picks.add(c.dataset.pod); sync(); createBtn.click(); } }
}

// ---------- background worker wrapper ----------
function makeWorker(onLoad) {
  const w = new Worker('/news/assets/tts-worker.js', { type: 'module' });
  let n = 0; const waiting = new Map();
  w.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'load') { onLoad(m.v); return; }
    const p = waiting.get(m.id); if (!p) return; waiting.delete(m.id);
    m.type === 'error' ? p.reject(new Error(m.message)) : p.resolve(m);
  };
  w.onerror = (e) => { waiting.forEach((p) => p.reject(new Error(e.message || 'worker error'))); waiting.clear(); };
  return { call: (msg) => new Promise((resolve, reject) => { const id = ++n; waiting.set(id, { resolve, reject }); w.postMessage({ ...msg, id }); }) };
}

// ---------- script (only the site's own fields) ----------
// ---------- 16-bit PCM WAV ----------
function encodeWav(chunks, rate) {
  const len = chunks.reduce((n, c) => n + c.length, 0);
  const buf = new ArrayBuffer(44 + len * 2), v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, len * 2, true);
  let o = 44;
  for (const c of chunks) for (let i = 0; i < c.length; i++, o += 2) { const s = Math.max(-1, Math.min(1, c[i])); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  return new Blob([buf], { type: 'audio/wav' });
}
