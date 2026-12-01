// Suggests "Five to read" for data/issue.json from the importance score (lib/score.js).
// node news-src/rank.js          -> prints the ranking
// node news-src/rank.js --apply  -> writes rank 1-5 to the top five (other ranks removed)
const fs = require('fs'), path = require('path');
const { score, isNoted, compare } = require('./lib/score');
const f = path.join(__dirname, 'data', 'issue.json');
const d = JSON.parse(fs.readFileSync(f, 'utf8'));
const cand = d.papers.filter((p) => !isNoted(p) && p.f !== 'guide').sort(compare);
cand.slice(0, 12).forEach((p, i) => console.log(`${i < 5 ? '*' : ' '} ${score(p)}  ${p.type || '-'}  ${p.j}  ${p.t.slice(0, 80)}`));
if (process.argv.includes('--apply')) {
  d.papers.forEach((p) => delete p.rank);
  cand.slice(0, 5).forEach((p, i) => (p.rank = i + 1));
  const head = JSON.stringify(Object.fromEntries(Object.entries(d).filter(([k]) => k !== 'papers')), null, 1).slice(0, -2);
  fs.writeFileSync(f, head + ',\n "papers": [\n' + d.papers.map((p) => '  ' + JSON.stringify(p)).join(',\n') + '\n ]\n}\n');
  console.log('ranks written');
}
