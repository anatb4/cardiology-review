// Audio briefing: pick papers or topics, then create a downloadable spoken summary.
// The script is built only from the site's own data (titles, journals, experts, abstract-based summaries).
// Speech is generated in the browser with Kokoro-82M (Apache-2.0); nothing is sent to a server.
const KOKORO = 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm';
const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const VOICE = 'af_heart';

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
  const realFetch = window.fetch.bind(window);
  // Route the voice-model downloads through this site's own /hf/ proxy (see worker.js).
  window.fetch = (input, init) => {
    let u = typeof input === 'string' ? input : (input && input.url) || String(input);
    if (u.startsWith('https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/')) { u = '/hf/' + u.slice('https://huggingface.co/'.length); input = u; }
    return realFetch(input, init).catch((e) => { lastUrl = u; throw e; });
  };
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
        const { KokoroTTS } = await import(KOKORO);
        tts = await KokoroTTS.from_pretrained(MODEL, {
          dtype: 'q8', device: 'wasm',
          progress_callback: (p) => { if (p.status === 'progress' && p.total) { prog.value = (p.loaded / p.total) * 0.3; } },
        });
      }
      const sentences = [];
      segments.forEach((seg, si) => seg.forEach((s, i) => sentences.push({ text: speakable(s), pause: i === seg.length - 1 && si < segments.length - 1 ? 0.75 : 0.28 })));
      const parts = []; let rate = 24000;
      for (let i = 0; i < sentences.length; i++) {
        say(`Recording ${i + 1} of ${sentences.length}…`);
        prog.value = 0.3 + 0.7 * (i / sentences.length);
        const a = await tts.generate(sentences[i].text, { voice: VOICE });
        rate = a.sampling_rate || rate;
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

// ---------- script (only the site's own fields) ----------
function buildScript(papers, range) {
  const n = papers.length;
  const segs = [[
    'Welcome to the Cardiology Literature Review audio briefing, from the Leviev Heart Center at Sheba Medical Center.',
    `In this briefing: ${n} ${n === 1 ? 'paper' : 'papers'}${range ? ` from the week of ${range}` : ''}.`,
    'Each summary is taken from the published abstract.',
  ]];
  let lastTopic = null;
  papers.forEach((p, i) => {
    const s = [];
    const topic = p.topicLabel || '';
    if (topic && topic !== lastTopic) s.push(`${i === 0 ? 'We start with' : 'Turning to'} ${topic.toLowerCase()}.`);
    lastTopic = topic;
    s.push(`${ordinal(i, n)}: ${clean(p.t)}.`);
    s.push(`Published in ${journal(p.j)}${p.d ? `, ${p.d}` : ''}.`);
    if (p.who) s.push(p.f === 'guide' ? `Issued by ${clean(p.who)}.` : `Tracked experts on this paper: ${clean(p.who).replace(/\s*\(([^)]+)\)/g, ', $1 author')}.`);
    if (p.s && p.ab !== false) splitSentences(p.s).forEach((x) => s.push(x));
    else s.push('There is no abstract for this item, so we only give the title. The link is on the website.');
    segs.push(s);
  });
  segs.push([
    'That is the end of this briefing.',
    'Links to PubMed and to the full papers are on the Cardiology Literature Review website.',
    'Curated by Doctor Anat Berkovitch, Chaim Sheba Medical Center.',
  ]);
  return segs;
}
function ordinal(i, n) {
  if (n === 1) return 'The paper';
  const w = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
  return i === n - 1 ? 'And finally' : (w[i] || `Paper ${i + 1}`);
}
function clean(t) { return String(t || '').replace(/\s+/g, ' ').replace(/\.$/, '').trim(); }
function splitSentences(t) {
  return clean(t).split(/(?<=[.;])\s+(?=[A-Z0-9])/).map((x) => x.replace(/;$/, '.')).map((x) => (/[.!?]$/.test(x) ? x : x + '.'));
}
const JOURNALS = {
  'J Am Coll Cardiol': 'the Journal of the American College of Cardiology', 'J Am Heart Assoc': 'the Journal of the American Heart Association',
  'Eur Heart J': 'the European Heart Journal', 'JAMA Cardiol': 'JAMA Cardiology', 'Lancet': 'The Lancet', 'N Engl J Med': 'the New England Journal of Medicine',
  'Circulation': 'Circulation', 'Eur J Heart Fail': 'the European Journal of Heart Failure', 'JACC Heart Fail': 'JACC Heart Failure',
  'JACC Cardiovasc Interv': 'JACC Cardiovascular Interventions', 'JACC Cardiovasc Imaging': 'JACC Cardiovascular Imaging', 'JACC Adv': 'JACC Advances',
  'JACC Clin Electrophysiol': 'JACC Clinical Electrophysiology', 'JACC Case Rep': 'JACC Case Reports', 'Heart Rhythm': 'Heart Rhythm',
  'J Cardiovasc Electrophysiol': 'the Journal of Cardiovascular Electrophysiology', 'Eur J Prev Cardiol': 'the European Journal of Preventive Cardiology',
  'Prog Cardiovasc Dis': 'Progress in Cardiovascular Diseases', 'Trends Cardiovasc Med': 'Trends in Cardiovascular Medicine',
  'J Am Soc Echocardiogr': 'the Journal of the American Society of Echocardiography', 'Catheter Cardiovasc Interv': 'Catheterization and Cardiovascular Interventions',
  'Clin Cardiol': 'Clinical Cardiology', 'Am J Cardiol': 'the American Journal of Cardiology', 'Int J Sports Med': 'the International Journal of Sports Medicine',
  'Eur J Clin Invest': 'the European Journal of Clinical Investigation', 'J Nephrol': 'the Journal of Nephrology', 'Stroke': 'Stroke',
};
function journal(j) { return JOURNALS[j] || j; }

const MONTHS = { Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', May: 'May', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December' };
// Make abbreviations and symbols readable aloud.
function speakable(t) {
  return t
    .replace(/\bvs\.?\b/g, 'versus').replace(/\bn\s*=\s*([\d,]+)/gi, '$1 patients')
    .replace(/≥\s*/g, 'at least ').replace(/≤\s*/g, 'at most ').replace(/>\s*(?=\d)/g, 'more than ').replace(/<\s*(?=\d)/g, 'less than ')
    .replace(/~\s*/g, 'about ').replace(/(\d)\s*–\s*(\d)/g, '$1 to $2').replace(/(\d)\/(\d)/g, '$1 over $2')
    .replace(/\bHR\b/g, 'hazard ratio').replace(/\bOR\b/g, 'odds ratio').replace(/\bCI\b/g, 'confidence interval')
    .replace(/\bWU\b/g, 'Wood units').replace(/(?<![\w-])AF(?![\w-])/g, 'atrial fibrillation').replace(/\bPCI\b/g, 'P C I')
    .replace(/\bTAVR\b/g, 'TAVR').replace(/\bMACE\b/g, 'mace').replace(/β/g, 'beta ').replace(/\s*&\s*/g, ' and ').replace(/([A-Za-z])\/([A-Za-z])/g, '$1 or $2')
    .replace(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, (m, d, mo) => `${MONTHS[mo]} ${d}`)
    .replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})\b/g, (m, mo, y) => `${MONTHS[mo]} ${y}`).replace(/%/g, ' percent')
    .replace(/\s+/g, ' ').trim();
}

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
