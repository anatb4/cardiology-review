// Builds the spoken script for the audio briefing. Shared by the browser (podcast.js)
// and by the weekly episode generator (news-src/episode.mjs).
// Content per paper: title, then the abstract-based "pod" text (question, design, population,
// main results, conclusion). No journal, date or author lines.

export function buildScript(papers, range) {
  const n = papers.length;
  const segs = [[
    `Cardiology Literature Review${range ? `, ${range}` : ''}.`,
    `${n === 1 ? 'One paper' : `${n} papers`}, summarized from the published abstracts.`,
  ]];
  papers.forEach((p, i) => {
    const s = [`${ordinal(i, n)}: ${clean(p.t)}.`];
    const body = p.pod || (p.ab !== false ? p.s : '');
    if (body) splitSentences(body).forEach((x) => s.push(x));
    else s.push('No abstract is available for this one; the link is on the website.');
    segs.push(s);
  });
  segs.push(['That is all for this briefing. Links to every paper are on the website.']);
  return segs;
}

function ordinal(i, n) {
  if (n === 1) return 'The paper';
  const w = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
  return i === n - 1 ? 'And finally' : (w[i] || `Paper ${i + 1}`);
}
function clean(t) { return String(t || '').replace(/\s+/g, ' ').replace(/\.$/, '').trim(); }
function splitSentences(t) {
  return clean(t).split(/(?<=[.;:?])\s+(?=[A-Z0-9])/).map((x) => x.replace(/;$/, '.')).map((x) => (/[.!?:]$/.test(x) ? x : x + '.'));
}

const MONTHS = { Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', May: 'May', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December' };
// Make abbreviations and symbols readable aloud.
export function speakable(t) {
  return t
    .replace(/\b(\d{1,2})\s*–\s*(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})\b/g, (m, a, b, mo, y) => `${MONTHS[mo]} ${a} to ${b}, ${y}`)
    .replace(/\bvs\.?\b/g, 'versus').replace(/\bn\s*=\s*([\d,]+)/gi, '$1 patients')
    .replace(/≥\s*/g, 'at least ').replace(/≤\s*/g, 'at most ').replace(/>\s*(?=\d)/g, 'more than ').replace(/<\s*(?=\d)/g, 'less than ')
    .replace(/~\s*/g, 'about ').replace(/(\d)\s*–\s*(\d)/g, '$1 to $2').replace(/(\d)\/(\d)/g, '$1 over $2')
    .replace(/\bNT-proBNP\b/g, 'N T pro B N P').replace(/\beGFR\b/g, 'e G F R').replace(/\bSGLT2\b/g, 'S G L T 2')
    .replace(/\bMRI\b/g, 'M R I').replace(/\bCT\b/g, 'C T').replace(/\bAI\b/g, 'A I').replace(/\bPET\b/g, 'pet')
    .replace(/\bHR\b/g, 'hazard ratio').replace(/\bOR\b/g, 'odds ratio').replace(/\bCI\b/g, 'confidence interval')
    .replace(/\bWU\b/g, 'Wood units').replace(/(?<![\w-])AF(?![\w-])/g, 'atrial fibrillation').replace(/\bPCI\b/g, 'P C I')
    .replace(/\bMACE\b/g, 'mace').replace(/β/g, 'beta ').replace(/\s*&\s*/g, ' and ').replace(/([A-Za-z])\/([A-Za-z])/g, '$1 or $2')
    .replace(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, (m, d, mo) => `${MONTHS[mo]} ${d}`)
    .replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})\b/g, (m, mo, y) => `${MONTHS[mo]} ${y}`).replace(/%/g, ' percent')
    .replace(/\s+/g, ' ').trim();
}
