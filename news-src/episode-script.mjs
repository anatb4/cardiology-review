// Prints the weekly episode script (the issue's "Five to read", in rank order) as JSON:
// {issue, sentences:[{text, pause}], plain}
import fs from 'node:fs';
import { buildScript, speakable } from './assets/script.js';
const issue = JSON.parse(fs.readFileSync(new URL('./data/issue.json', import.meta.url)));
const top = issue.papers.filter((p) => p.rank).sort((a, b) => a.rank - b.rank);
const segs = buildScript(top, issue.range);
const sentences = [];
segs.forEach((seg, si) => seg.forEach((s, i) => sentences.push({ text: speakable(s), pause: i === seg.length - 1 && si < segs.length - 1 ? 0.75 : 0.28 })));
process.stdout.write(JSON.stringify({ issue: issue.no, sentences, plain: segs.map((s) => s.join(' ')).join('\n\n').replace(/[–—]/g, '-').replace(/[^\x00-\x7F]/g, (c) => ({ 'β': 'beta', '≥': '>=', '≤': '<=', '×': 'x' })[c] || c) }));
