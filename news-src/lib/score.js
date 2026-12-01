// Importance score used to order papers inside a topic and to pick "Five to read".
// Transparent and deterministic: study type, randomized comparison on clinical events (hard), leading journal, sample size,
// journal editorial (small weight), expert as first/last author.
const TOPJ = ['N Engl J Med', 'Lancet', 'JAMA', 'JAMA Cardiol', 'Eur Heart J', 'J Am Coll Cardiol', 'Circulation'];
const TW = { rct: 5, meta: 5, guideline: 5, 'rct-sub': 4, registry: 3, cohort: 3, diag: 3, model: 2, design: 2, xsec: 2, review: 1 };
const nNum = (p) => { const m = String(p.n || '').replace(/,/g, '').match(/\d+/); return m ? +m[0] : 0; };
function score(p) {
  let s = TW[p.type] || 1;
  if (p.hard) s += 2;
  if (p.ed && p.ed.length) s += 1;
  if (TOPJ.includes(p.j)) s += 2;
  const n = nNum(p);
  if (n >= 10000) s += 2; else if (n >= 1000) s += 1; else if (n > 0 && n < 100 && !/stud/i.test(p.n)) s -= 1;
  if (/\((first|last)\)/.test(p.who || '')) s += 1;
  return s;
}
const isNoted = (p) => p.tier === 'noted' || (p.tier !== 'main' && (p.ab === false || ['letter', 'correction', 'case', 'editorial'].includes(p.type)));
// Order: score, then study-type weight, then sample size, then newest.
const compare = (a, b) => score(b) - score(a) || (TW[b.type] || 1) - (TW[a.type] || 1) || nNum(b) - nNum(a) || (b.iso || '').localeCompare(a.iso || '');
module.exports = { score, isNoted, compare, TOPJ };
