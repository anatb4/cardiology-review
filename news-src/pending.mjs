#!/usr/bin/env node
// Lists every paper with mailed:false (hand-added editor's picks not yet emailed).
//   node news-src/pending.mjs          -> list them
//   node news-src/pending.mjs --mark   -> set mailed:true on all of them
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
const files = { 'issue.json': null, 'archive.json': null };
for (const f of Object.keys(files)) files[f] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));

const pending = [];
const visit = (papers, where) => papers.forEach((p) => { if (p.mailed === false) pending.push({ p, where }); });
visit(files['issue.json'].papers, `issue ${files['issue.json'].no}`);
files['archive.json'].forEach((is) => visit(is.papers, `issue ${is.no}`));

if (!pending.length) { console.log('No pending papers.'); process.exit(0); }
for (const { p, where } of pending) console.log(`- [${where}] ${p.t} — ${p.j}, ${p.d}` + (p.pm ? ` — https://pubmed.ncbi.nlm.nih.gov/${p.pm}/` : p.url ? ` — ${p.url}` : ''));

if (process.argv.includes('--mark')) {
  pending.forEach(({ p }) => { p.mailed = true; });
  for (const [f, data] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), JSON.stringify(data, null, 1) + '\n');
  console.log(`Marked ${pending.length} paper(s) as mailed.`);
}
