#!/usr/bin/env node
// Rebuilds public/ from news-src/data/*.json. No dependencies. Run: node news-src/build.js
'use strict';
const fs = require('fs');
const path = require('path');
const { illustration, assignMotifs } = require('./lib/illus');

const SRC = __dirname;
const ROOT = path.join(SRC, '..');
const OUT = path.join(ROOT, 'public');
const NEWS = path.join(OUT, 'news');

const read = (f) => JSON.parse(fs.readFileSync(path.join(SRC, 'data', f), 'utf8'));
const site = read('site.json');
const issue = read('issue.json');
const archive = read('archive.json');
const experts = read('experts.json');
const allIssues = [issue].concat(archive);
const BASE = (site.baseUrl || '').replace(/\/$/, '');
const ORDER = Object.keys(site.topics);

// ---------- helpers ----------
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function slugHash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
const pid = (p) => (p.pm ? 'pmid-' + p.pm : 'u-' + slugHash(p.url || p.t));
const href = (p) => '/news/p/' + pid(p) + '/';
const abs = (u) => (BASE ? BASE + u : u);
const topic = (f) => site.topics[f] || { label: f, color: '#1f4e79' };
const plain = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };
function validate(p, where) {
  const miss = ['f', 't', 'j', 'iso', 'd'].filter((k) => !p[k]);
  if (!p.pm && !p.url) miss.push('pm or url');
  if (!site.topics[p.f]) miss.push('known topic key (got "' + p.f + '")');
  if (p.type && !(site.studyTypes || {})[p.type]) miss.push('known study type (got "' + p.type + '")');
  if (miss.length) throw new Error(where + ': paper "' + (p.t || '?') + '" is missing ' + miss.join(', '));
}
issue.papers.forEach((p) => validate(p, 'issue.json'));
archive.forEach((is) => is.papers.forEach((p) => validate(p, 'archive.json issue ' + is.no)));

function whoLine(p) {
  if (!p.who) return '';
  return `<div class="who">${p.f === 'guide' ? 'Issued by' : 'Tracked experts'}: <b>${esc(p.who)}</b></div>`;
}
function linkRow(p, pick) {
  const a = [];
  if (p.pm && p.ab !== false) a.push(`<button type="button" data-abs="${esc(p.pm)}" aria-haspopup="dialog">Abstract<span class="sr"> – ${esc(plain(p.t, 60))}</span></button>`);
  if (p.pm) a.push(`<a href="https://pubmed.ncbi.nlm.nih.gov/${esc(p.pm)}/" rel="noopener">PubMed<span class="sr"> – ${esc(plain(p.t, 60))}</span></a>`);
  if (p.doi) a.push(`<a href="https://doi.org/${esc(p.doi)}" rel="noopener">DOI<span class="sr"> – ${esc(plain(p.t, 60))}</span></a>`);
  if (p.url) a.push(`<a href="${esc(p.url)}" rel="noopener">${esc(p.linkLabel || 'Source')}</a>`);
  a.push(`<button type="button" data-copy="${href(p)}">Copy link<span class="sr"> to ${esc(plain(p.t, 60))}</span></button>`);
  if (pick) a.push(`<label class="pod-pick"><input type="checkbox" data-pod="${pid(p)}" data-f="${esc(p.f)}"> Select<span class="sr">: ${esc(plain(p.t, 60))}</span></label>`);
  return `<div class="links">${a.join('')}</div>`;
}
const typeLabel = (p) => (p.type && (site.studyTypes || {})[p.type]) || '';
function facts(p) {
  const bits = [];
  if (typeLabel(p)) bits.push(`<span class="stype">${esc(typeLabel(p))}</span>`);
  if (p.n) bits.push(`<span class="nsize">n = ${esc(p.n)}</span>`);
  const f = bits.length ? `<div class="facts">${bits.join('')}</div>` : '';
  const r = p.res ? `<div class="res"><span>Key result</span> ${esc(p.res)}</div>` : '';
  return f + r;
}
function summary(p) {
  if (p.ab === false || !p.s) return '<p class="sum none">Title only – no abstract available.</p>';
  return `<p class="sum">${esc(p.s)}</p>`;
}
const tagLine = (p) => `<span class="tag" style="--tc:${topic(p.f).color}">${esc(topic(p.f).label)}</span>`;
const srcLine = (p) => `<div class="src">${esc(p.j)} · <time datetime="${esc(p.iso)}">${esc(p.d)}</time>${p.pick ? ' · Editor’s pick' : ''}</div>`;
const MOTIF = {};
const byOrder = (is) => { const r = is.papers.filter((p) => p.rank).sort((a, b) => a.rank - b.rank).slice(0, 5); return r.concat(is.papers.filter((p) => !r.includes(p)).sort((a, b) => (a.f === b.f ? (b.iso || '').localeCompare(a.iso || '') : 0))); };
[issue].concat(archive).forEach((is) => Object.assign(MOTIF, assignMotifs(byOrder(is)), MOTIF));
const keyOf = (p) => p.doi || p.pm || p.url || p.t;
const ill = (p) => illustration(p.f, keyOf(p), 'Illustration: ' + topic(p.f).label, MOTIF[keyOf(p)]);

function card(p) {
  return `<article class="card" data-id="${pid(p)}" data-f="${esc(p.f)}" data-t="${esc(p.type || '')}">
${ill(p)}
<div class="body"><div class="rank" aria-hidden="true">${p.rank}</div>${tagLine(p)}
<h3><a href="${href(p)}" style="color:inherit;text-decoration:none">${esc(p.t)}</a></h3>
${srcLine(p)}${whoLine(p)}${facts(p)}${summary(p)}${linkRow(p, true)}</div></article>`;
}
function item(p) {
  return `<li class="item" data-id="${pid(p)}" data-f="${esc(p.f)}" data-t="${esc(p.type || '')}">${ill(p)}
<div class="body">${tagLine(p)}<h3><a href="${href(p)}" style="color:inherit;text-decoration:none">${esc(p.t)}</a></h3>
${srcLine(p)}${whoLine(p)}${facts(p)}${summary(p)}${linkRow(p, true)}</div></li>`;
}
const byTopic = (papers) => {
  const g = {};
  papers.forEach((p) => (g[p.f] = g[p.f] || []).push(p));
  Object.values(g).forEach((a) => a.sort((x, y) => (y.iso || '').localeCompare(x.iso || '')));
  return g;
};

// ---------- page chrome ----------
function head(o) {
  return `<!DOCTYPE html><html lang="en" data-phase="day"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.desc)}">
<meta property="og:type" content="${o.type || 'website'}"><meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.desc)}"><meta property="og:site_name" content="${esc(site.title)}">
${BASE ? `<meta property="og:url" content="${esc(abs(o.path))}"><link rel="canonical" href="${esc(abs(o.path))}">` : ''}
<meta name="twitter:card" content="summary"><meta name="twitter:title" content="${esc(o.title)}"><meta name="twitter:description" content="${esc(o.desc)}">
<meta name="theme-color" content="#b4233c">
<link rel="stylesheet" href="/news/assets/style.css">
<script>window.SITE=${JSON.stringify({ lat: site.lat, lon: site.lon, city: site.city })}</script>
</head><body><a class="skip" href="#main">Skip to content</a>`;
}
function masthead(sub, is) {
  is = is || issue;
  return `<header class="mast"><div class="wrap">
<a class="logo" href="/news/"><img src="/news/assets/sheba-leviev-logo.png" width="900" height="184" alt="${esc(site.org)}"></a>
<${sub ? 'div class="serif" style="font-size:28px;margin:6px 0 2px"' : 'h1'}><a href="/news/" style="color:inherit;text-decoration:none">${esc(site.title)}</a></${sub ? 'div' : 'h1'}>
<div class="meta"><span class="issue">Issue ${esc(is.no)}</span><span>${esc(is.range)}</span><span>${is.papers.length} items</span><span class="phase" id="phase"></span></div>
<nav class="nav" aria-label="Site"><a href="/news/">Current issue</a><a href="/news/archive/">Archive</a></nav>
<div class="rule"></div></div></header>`;
}
function footer() {
  const ex = experts.map((g) => `<div><b>${esc(g.group)}:</b> ${esc(g.names.join(', '))}</div>`).join('');
  return `<footer><div class="wrap">
<h2>Tracked experts</h2><div class="experts">${ex}</div>
<p>Papers are found in PubMed by author and checked by affiliation and topic; namesakes are filtered out. Only clinical papers published in the issue week are included. Summaries are written only from the PubMed abstract.</p>
<p class="credit">Curated by ${esc(site.curator)}</p>
</div></footer><script src="/news/assets/app.js" defer></script><script src="/news/assets/abstract.js" defer></script><script type="module" src="/news/assets/podcast.js"></script></body></html>`;
}

// ---------- forms ----------
function forms() {
  const code = (site.formsubmit || '').trim();
  const action = code ? `https://formsubmit.co/${encodeURIComponent(code)}` : '';
  const next = (k) => (BASE ? `<input type="hidden" name="_next" value="${esc(abs('/news/?thanks=' + k))}">` : '');
  const common = `<input type="hidden" name="_template" value="table"><input type="text" name="_honey" style="display:none" tabindex="-1" autocomplete="off" aria-hidden="true">`;
  const off = code ? '' : '<p class="notice">This form will open soon.</p>';
  return `<section aria-labelledby="h-forms"><h2 id="h-forms" class="sr">Newsletter and suggestions</h2>
<p id="thanks" class="notice" tabindex="-1" hidden></p>
<div class="forms">
<div class="box"><h2>Get the weekly email</h2><p>One email every Sunday morning with the new issue. New subscribers are approved by the editor.</p>${off}
<form method="POST" ${action ? `action="${action}"` : ''}>
<label for="sub-email">Email address</label><input id="sub-email" type="email" name="email" required autocomplete="email" ${code ? '' : 'disabled'}>
<input type="hidden" name="_subject" value="${esc(site.subscribeSubject)}">${common}${next('subscribe')}
<button class="btn" type="submit" ${code ? '' : 'disabled'}>Subscribe</button></form></div>
<div class="box"><h2>Suggest a paper</h2><p>Know a paper the department should read? Send it to the editor.</p>
<button class="btn ghost" type="button" data-open="suggest" aria-expanded="false" aria-controls="suggest">Suggest a paper</button>
<form id="suggest" method="POST" ${action ? `action="${action}"` : ''} hidden>${off}
<label for="sg-link">PubMed / DOI link or title</label><input id="sg-link" type="text" name="paper" required ${code ? '' : 'disabled'}>
<label for="sg-why">Why it matters (optional)</label><textarea id="sg-why" name="why" rows="3" ${code ? '' : 'disabled'}></textarea>
<label for="sg-email">Your email (optional)</label><input id="sg-email" type="email" name="email" autocomplete="email" ${code ? '' : 'disabled'}>
<input type="hidden" name="_subject" value="${esc(site.suggestSubject)}">${common}${next('suggest')}
<button class="btn" type="submit" ${code ? '' : 'disabled'}>Send suggestion</button></form></div>
</div></section>`;
}

// ---------- podcast panel ----------
function episodeBox(is) {
  const f = path.join(SRC, 'episodes', `issue-${is.no}.mp3`);
  if (!fs.existsSync(f)) return '';
  const mb = (fs.statSync(f).size / 1048576).toFixed(1);
  const u = `/news/episodes/issue-${is.no}.mp3`, t = `/news/episodes/issue-${is.no}.txt`;
  return `<div class="episode"><div><b>Listen to these five</b><span class="note">Spoken summaries from the abstracts · MP3, ${mb} MB</span></div>
<audio controls preload="none" src="${u}"></audio>
<div class="links"><a href="${u}" download>Download MP3</a><a href="${t}">Script</a></div></div>`;
}
function podcastPanel(is) {
  const keys = ORDER.filter((k) => is.papers.some((p) => p.f === k));
  return `<section id="podcast" aria-labelledby="h-pod" data-range="${esc(is.range)}" data-issue="${esc(is.no)}">
<div class="sec-h"><h2 id="h-pod">Your selection</h2><span class="note">Make a reading list or a podcast from the papers you choose</span></div>
<div class="box pod">
<p>Tick <b>Select</b> on any paper, or pick whole topics below. Then share the selection as a <b>reading list</b> (one link for your team, e.g. before a journal club), or create an <b>audio briefing</b>: a spoken summary of each paper's question, design, population and main results, recorded in your browser and downloadable as a WAV file (the first time, the browser downloads a voice model of about 90&nbsp;MB; a computer is faster than a phone).</p>
<fieldset class="pod-topics"><legend>Whole topics</legend>${keys.map((k) => `<label style="--tc:${site.topics[k].color}"><input type="checkbox" data-pod-topic="${k}"> ${esc(site.topics[k].label)}</label>`).join('')}</fieldset>
<p id="pod-count" class="count" aria-live="polite"></p>
<div class="pod-actions"><button id="list-copy" class="btn" type="button" disabled>Copy reading-list link</button><a id="list-open" class="btn ghost" href="/news/list/" aria-disabled="true">Open reading list</a><button id="pod-create" class="btn" type="button" disabled>Create podcast</button><button id="pod-clear" class="btn ghost" type="button" disabled>Clear selection</button></div>
<progress id="pod-progress" max="1" value="0" hidden></progress><p id="pod-status" class="src" role="status" aria-live="polite"></p>
<div id="pod-out" hidden><audio id="pod-audio" controls preload="none"></audio>
<div class="links"><a id="pod-download" href="#">Download audio (WAV)</a><a id="pod-script-dl" href="#">Download script</a></div>
<details class="pod-script"><summary>Read the script</summary><pre id="pod-script"></pre></details></div>
</div></section>
<div id="pod-bar" class="pod-bar" hidden><span id="pod-bar-count"></span><button id="pod-bar-go" type="button" class="btn">Reading list / podcast ↓</button></div>`;
}

// ---------- reading-list page (filled in the browser from papers.json) ----------
function listPage() {
  return head({ title: `Reading list – ${site.title}`, desc: 'A shared selection of papers from the ' + site.title + '.', path: '/news/list/' }) + masthead(true) +
    `<main id="main" class="wrap"><section class="paper" style="max-width:900px"><div class="sec-h"><h1 class="serif" style="font-size:30px;margin:0">Reading list</h1><span class="note" id="list-count"></span></div>
<div class="pod-actions noprint"><button class="btn" type="button" id="list-print">Print / save as PDF</button><button class="btn ghost" type="button" data-copy="">Copy link to this list</button></div>
<ol id="list" class="readlist"></ol><p id="list-empty" class="empty" hidden>This list is empty. Select papers on the <a href="/news/">current issue</a> to make one.</p></section></main>
<script type="module" src="/news/assets/list.js"></script>` + footer();
}

// ---------- index ----------
function indexPage(is, isCurrent) {
  const papers = is.papers;
  const five = papers.filter((p) => p.rank).sort((a, b) => a.rank - b.rank).slice(0, 5);
  const g = byTopic(papers.filter((p) => !five.includes(p)));
  const chips = `<button class="chip" type="button" data-f="all" aria-pressed="true">All</button>` +
    ORDER.map((k) => `<button class="chip" type="button" data-f="${k}" aria-pressed="false" style="--tc:${site.topics[k].color}"><span class="dot" aria-hidden="true"></span>${esc(site.topics[k].label)}</button>`).join('');
  const present = Object.keys(site.studyTypes || {}).filter((k) => papers.some((p) => p.type === k));
  const tchips = `<button class="chip small" type="button" data-t="all" aria-pressed="true">All study types</button>` +
    present.map((k) => `<button class="chip small" type="button" data-t="${k}" aria-pressed="false">${esc(site.studyTypes[k])}</button>`).join('');
  const sections = ORDER.map((k) => {
    const list = g[k] || [];
    const t = site.topics[k];
    return `<details class="topic" style="--tc:${t.color}" ${list.length ? 'open' : ''}><summary><span>${esc(t.label)}<span class="n">${list.length}</span></span></summary>
${list.length ? `<ul class="items">${list.map(item).join('')}</ul>` : '<p class="empty" style="padding:0 16px 16px">No papers this week.</p>'}</details>`;
  }).join('');

  const year = (is.from || '').slice(0, 4);
  const all = allIssues;
  const defining = [];
  all.forEach((is) => is.papers.forEach((p) => { if ((p.iso || '').startsWith(year) && (p.year || p.rank === 1 || p.rank === 2)) defining.push({ p, no: is.no }); }));
  const yearHtml = defining.length ? `<ul class="year">${defining.map(({ p, no }) =>
    `<li><a class="t" href="${href(p)}">${esc(p.t)}</a><div class="src">${esc(p.j)} · ${esc(p.d)} · Issue ${esc(no)} · ${esc(topic(p.f).label)}</div></li>`).join('')}</ul>` : '<p class="empty">Builds up as issues are published.</p>';

  const arch = archive.length ? `<ul class="year">${archive.map((a) => `<li><a class="t" href="/news/issue/${esc(a.no)}/">Issue ${esc(a.no)} · ${esc(a.range)}</a><div class="src">${a.papers.length} items</div></li>`).join('')}</ul><p><a href="/news/archive/">All past issues →</a></p>`
    : '<p class="empty">Past issues will appear here.</p>';
  const path0 = isCurrent ? '/news/' : `/news/issue/${is.no}/`;
  const banner = isCurrent ? '' : `<p class="notice" style="margin-top:20px">You are reading an archived issue (${esc(is.range)}). <a href="/news/">Go to the current issue →</a></p>`;

  return head({ title: `${site.title} – Issue ${is.no}, ${is.range}`, desc: `${site.tagline}. Issue ${is.no}: ${is.range}, ${papers.length} papers and guidelines.`, path: path0 }) +
    masthead(!isCurrent, is) + `<main id="main" class="wrap">${banner}
<section aria-labelledby="h-five" class="five-wrap"><div class="sec-h"><h2 id="h-five">Five to read this week</h2></div>${episodeBox(is)}
<div class="five">${five.map(card).join('')}</div></section>
<section aria-labelledby="h-week"><div class="sec-h"><h2 id="h-week">The rest of the week, by topic</h2></div>
<div class="tools"><label class="sr" for="q">Search all issues</label>
<input id="q" class="search" type="search" placeholder="Search titles, journals, experts, summaries…" data-index="/news/search-index.json" autocomplete="off">
<div class="chips" role="group" aria-label="Filter by topic">${chips}</div>
<div class="chips" role="group" aria-label="Filter by study type">${tchips}</div><div class="count" id="count" aria-live="polite"></div></div>
<div style="margin-top:16px">${sections}</div></section>
${podcastPanel(is)}
${isCurrent ? `<section aria-labelledby="h-year"><div class="sec-h"><h2 id="h-year">Papers that define ${esc(year)}</h2><span class="note">Top picks from each issue</span></div>${yearHtml}</section>
<section aria-labelledby="h-arch"><div class="sec-h"><h2 id="h-arch">Past issues</h2></div>${arch}</section>` : ''}
${forms()}
</main>` + footer();
}

// ---------- archive page ----------
function archivePage() {
  const rows = allIssues.map((is, i) => {
    const five = is.papers.filter((p) => p.rank).sort((a, b) => a.rank - b.rank).slice(0, 5);
    const link = i === 0 ? '/news/' : `/news/issue/${is.no}/`;
    return `<details class="archive" ${i < 2 ? 'open' : ''}><summary>Issue ${esc(is.no)} · ${esc(is.range)} · ${is.papers.length} items${i === 0 ? ' · current' : ''}</summary>
<p><a href="${link}">Open issue ${esc(is.no)} →</a></p>${five.length ? `<ol class="toplist">${five.map((p) => `<li><a href="${href(p)}">${esc(p.t)}</a> <span class="src">${esc(p.j)}</span></li>`).join('')}</ol>` : ''}</details>`;
  }).join('');
  return head({ title: `Archive – ${site.title}`, desc: `All issues of the ${site.title}.`, path: '/news/archive/' }) + masthead(true) +
    `<main id="main" class="wrap"><section><div class="sec-h"><h1 class="serif" style="font-size:30px;margin:0">Archive</h1><span class="note">${allIssues.length} issue${allIssues.length === 1 ? '' : 's'}</span></div>${rows}</section></main>` + footer();
}

// ---------- single paper page ----------
function paperPage(p, no) {
  const desc = plain(p.s || `${p.j}, ${p.d}.`, 200);
  return head({ title: `${p.t} – ${site.title}`, desc, path: href(p), type: 'article' }) + masthead(true, allIssues.find((x) => x.no === no) || issue) +
    `<main id="main" class="wrap"><article class="paper" data-id="${pid(p)}">${ill(p)}
${tagLine(p)}<h1>${esc(p.t)}</h1>${srcLine(p)}${whoLine(p)}${facts(p)}${summary(p)}${linkRow(p)}
<p class="src" style="margin-top:22px">From <a href="${no === issue.no ? '/news/' : `/news/issue/${esc(no)}/`}">issue ${esc(no)}</a> of ${esc(site.title)}.</p></article></main>` + footer();
}

// ---------- write ----------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(NEWS, 'assets'), { recursive: true });
const w = (rel, s) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
fs.copyFileSync(path.join(SRC, 'assets', 'style.css'), path.join(NEWS, 'assets', 'style.css'));
fs.copyFileSync(path.join(SRC, 'assets', 'app.js'), path.join(NEWS, 'assets', 'app.js'));
fs.copyFileSync(path.join(SRC, 'assets', 'abstract.js'), path.join(NEWS, 'assets', 'abstract.js'));
fs.copyFileSync(path.join(SRC, 'assets', 'podcast.js'), path.join(NEWS, 'assets', 'podcast.js'));
fs.copyFileSync(path.join(SRC, 'assets', 'list.js'), path.join(NEWS, 'assets', 'list.js'));
fs.copyFileSync(path.join(SRC, 'assets', 'tts-worker.js'), path.join(NEWS, 'assets', 'tts-worker.js'));
fs.mkdirSync(path.join(NEWS, 'episodes'), { recursive: true });
if (fs.existsSync(path.join(SRC, 'episodes'))) fs.readdirSync(path.join(SRC, 'episodes')).filter((x) => /\.(mp3|txt)$/.test(x)).forEach((x) => fs.copyFileSync(path.join(SRC, 'episodes', x), path.join(NEWS, 'episodes', x)));
fs.copyFileSync(path.join(SRC, 'assets', 'script.js'), path.join(NEWS, 'assets', 'script.js'));
fs.copyFileSync(path.join(SRC, 'assets', 'sheba-leviev-logo.png'), path.join(NEWS, 'assets', 'sheba-leviev-logo.png'));

w('news/index.html', indexPage(issue, true));
w('news/archive/index.html', archivePage());
w('news/list/index.html', listPage());
archive.forEach((is) => w(`news/issue/${is.no}/index.html`, indexPage(is, false)));
const flat = [];
allIssues.forEach((is) => is.papers.forEach((p) => flat.push(Object.assign({ id: pid(p), issue: is.no, link: href(p), topicLabel: topic(p.f).label, typeLabel: typeLabel(p) }, p))));
const seen = new Set();
flat.forEach((p) => { if (seen.has(p.id)) return; seen.add(p.id); w('news' + p.link.replace('/news', '') + 'index.html', paperPage(p, p.issue)); });

w('news/papers.json', JSON.stringify({ site: site.title, current: issue.no, papers: flat }, null, 1));
w('news/search-index.json', JSON.stringify(flat.map((p) => ({ id: p.id, x: [p.t, p.j, p.who, p.s, p.res, p.n, typeLabel(p), topic(p.f).label, p.pm, p.doi].join(' ').toLowerCase() }))));

const urls = ['/news/', '/news/archive/'].concat(archive.map((a) => `/news/issue/${a.no}/`)).concat([...seen].map((id) => '/news/p/' + id + '/'));
if (BASE) {
  w('news/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${esc(abs(u))}</loc></url>`).join('\n')}\n</urlset>\n`);
  w('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${abs('/news/sitemap.xml')}\n`);
} else {
  w('robots.txt', 'User-agent: *\nAllow: /\n');
  console.warn('note: site.json baseUrl is empty – sitemap.xml skipped (set baseUrl to the live address).');
}
w('news/llms.txt', `# ${site.title}\n\n> ${site.tagline}. ${site.org}. Curated by ${site.curator}.\n\nCurrent issue: ${issue.no} (${issue.range}). Machine-readable data: ${abs('/news/papers.json')}\n\n## Issue ${issue.no}\n` +
  issue.papers.map((p) => `- [${p.t}](${abs(href(p))}): ${p.j}, ${p.d}. ${p.s || 'Title only.'}`).join('\n') + '\n');
w('index.html', `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(site.title)}</title><meta http-equiv="refresh" content="0; url=/news/"><link rel="canonical" href="${esc(abs('/news/'))}"></head><body><a href="/news/">${esc(site.title)}</a></body></html>`);
w('404.html', head({ title: 'Not found – ' + site.title, desc: site.tagline, path: '/404' }) + masthead(true) + `<main id="main" class="wrap"><p style="margin:40px 0">This page does not exist. <a href="/news/">Go to the current issue →</a></p></main>` + footer());

console.log(`built issue ${issue.no}: ${issue.papers.length} papers, ${archive.length} archived issues, ${seen.size} paper pages → public/`);
