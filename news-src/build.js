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
const readOpt = (f, d) => (fs.existsSync(path.join(SRC, 'data', f)) ? read(f) : d);
const CONFS = readOpt('conferences.json', []);
const JOURNALS = readOpt('journals.json', []);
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
  (p.ed || []).forEach((e) => { if (!e.pm || !e.t) miss.push('ed[].pm and ed[].t'); });
  if (!p.who && !(p.ed && p.ed.length) && !p.net) miss.push('who (tracked experts), ed (journal editorial) or net:true');
  if (p.tier && !['main', 'noted'].includes(p.tier)) miss.push('tier "main" or "noted"');
  if (miss.length) throw new Error(where + ': paper "' + (p.t || '?') + '" is missing ' + miss.join(', '));
}
issue.papers.forEach((p) => validate(p, 'issue.json'));
archive.forEach((is) => is.papers.forEach((p) => validate(p, 'archive.json issue ' + is.no)));

function whoLine(p) {
  if (!p.who) return p.ed && p.ed.length ? '<div class="who">Selected because the journal published an accompanying editorial</div>' : p.net ? '<div class="who">Selected as a randomized trial or meta-analysis in a leading journal</div>' : '';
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
function edLine(p) {
  if (!p.ed || !p.ed.length) return '';
  return `<div class="edl"><span class="edb">Journal editorial</span> ${p.ed.map((e) =>
    `<a href="https://pubmed.ncbi.nlm.nih.gov/${esc(e.pm)}/" rel="noopener">“${esc(plain(e.t, 90))}”</a>${e.by ? ` <span class="by">– ${esc(e.by)}${e.d ? ', ' + esc(e.d) : ''}</span>` : ''}`).join('; ')}</div>`;
}
// ---------- trials: the same named study across issues ----------
const TRIALS = {};
const tkey = (t) => String(t).toUpperCase().replace(/[^A-Z0-9]+/g, '');
const tslug = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
[issue].concat(archive).forEach((is) => is.papers.forEach((p) => { if (p.trial) (TRIALS[tkey(p.trial)] = TRIALS[tkey(p.trial)] || { name: p.trial, list: [] }).list.push({ p, no: is.no }); }));
function trialLine(p) {
  if (!p.trial) return '';
  const T = TRIALS[tkey(p.trial)];
  const others = T.list.filter((x) => x.p !== p && pid(x.p) !== pid(p));
  const link = `<a href="/news/trials/${tslug(T.name)}/">${esc(T.name)}</a>`;
  if (!others.length) return `<div class="trl">Study: ${link}</div>`;
  return `<div class="trl">Study: ${link} · also in this review: ${others.slice(0, 3).map((x) => `<a href="${href(x.p)}">${esc(plain(x.p.t, 70))}</a> <span class="by">(issue ${esc(x.no)})</span>`).join('; ')}${others.length > 3 ? ` and ${others.length - 3} more` : ''}</div>`;
}
const { score, isNoted, compare } = require('./lib/score');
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
const byOrder = (is) => { const r = is.papers.filter((p) => p.rank).sort((a, b) => a.rank - b.rank).slice(0, 5); return r.concat(is.papers.filter((p) => !r.includes(p)).sort((a, b) => (a.f === b.f ? (isNoted(a) - isNoted(b)) || compare(a, b) : 0))); };
[issue].concat(archive).forEach((is) => Object.assign(MOTIF, assignMotifs(byOrder(is)), MOTIF));
const keyOf = (p) => p.doi || p.pm || p.url || p.t;
const ill = (p) => illustration(p.f, keyOf(p), 'Illustration: ' + topic(p.f).label, MOTIF[keyOf(p)]);

function card(p) {
  return `<article class="card" data-id="${pid(p)}" data-f="${esc(p.f)}" data-t="${esc(p.type || '')}"${p.ed && p.ed.length ? ' data-ed="1"' : ''}>
${ill(p)}
<div class="body"><div class="rank" aria-hidden="true">${p.rank}</div>${tagLine(p)}
<h3><a href="${href(p)}" style="color:inherit;text-decoration:none">${esc(p.t)}</a></h3>
${srcLine(p)}${whoLine(p)}${edLine(p)}${facts(p)}${summary(p)}${trialLine(p)}${linkRow(p, true)}</div></article>`;
}
function item(p) {
  return `<li class="item" data-id="${pid(p)}" data-f="${esc(p.f)}" data-t="${esc(p.type || '')}"${p.ed && p.ed.length ? ' data-ed="1"' : ''}>${ill(p)}
<div class="body">${tagLine(p)}<h3><a href="${href(p)}" style="color:inherit;text-decoration:none">${esc(p.t)}</a></h3>
${srcLine(p)}${whoLine(p)}${edLine(p)}${facts(p)}${summary(p)}${trialLine(p)}${linkRow(p, true)}</div></li>`;
}
const byTopic = (papers) => {
  const g = {};
  papers.forEach((p) => (g[p.f] = g[p.f] || []).push(p));
  Object.values(g).forEach((a) => a.sort(compare));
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
<link rel="alternate" type="application/rss+xml" title="${esc(site.title)}" href="/news/feed.xml">
<script>window.SITE=${JSON.stringify({ lat: site.lat, lon: site.lon, city: site.city })}</script>
</head><body><a class="skip" href="#main">Skip to content</a>`;
}
function masthead(sub, is) {
  is = is || issue;
  return `<header class="mast"><div class="wrap">
<a class="logo" href="/news/"><img src="/news/assets/sheba-leviev-logo.png" width="900" height="184" alt="${esc(site.org)}"></a>
<${sub ? 'div class="serif" style="font-size:28px;margin:6px 0 2px"' : 'h1'}><a href="/news/" style="color:inherit;text-decoration:none">${esc(site.title)}</a></${sub ? 'div' : 'h1'}>
<div class="meta"><span class="issue">Issue ${esc(is.no)}</span><span>${esc(is.range)}</span><span>${is.papers.length} items</span><span class="phase" id="phase"></span></div>
<nav class="nav" aria-label="Site"><a href="/news/">Current issue</a><a href="/news/archive/">Archive</a><a href="/news/month/">Monthly</a><a href="/news/trials/">Studies</a>${CONFS.length ? '<a href="/news/conferences/">Conferences</a>' : ''}<a href="/news/feeds/">RSS &amp; email</a></nav>
<div class="rule"></div></div></header>`;
}
function footer() {
  const ex = experts.map((g) => `<div><b>${esc(g.group)}:</b> ${esc(g.names.join(', '))}</div>`).join('');
  return `<footer><div class="wrap">
<h2>Tracked experts</h2><div class="experts">${ex}</div>
<p>Papers are found in PubMed in two ways: by tracked expert (checked by affiliation and topic; namesakes are filtered out), and in leading journals when the journal published an editorial on the paper. Only clinical papers published in the issue week are included. Summaries are written only from the PubMed abstract.</p>
${JOURNALS.length ? `<p class="src">Journals checked for editorials: ${esc(JOURNALS.join(', '))}.</p>` : ''}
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
<fieldset class="sub-topics"><legend>Topics (leave all empty for the full review)</legend>${ORDER.map((k) => `<label style="--tc:${site.topics[k].color}"><input type="checkbox" name="topics" value="${esc(site.topics[k].label)}" ${code ? '' : 'disabled'}> ${esc(site.topics[k].label)}</label>`).join('')}</fieldset>
<input type="hidden" name="_subject" value="${esc(site.subscribeSubject)}">${common}${next('subscribe')}
<button class="btn" type="submit" ${code ? '' : 'disabled'}>Subscribe</button></form></div>
<div class="box"><h2>Suggest a paper</h2><p>Know a paper the department should read, or think we missed an important one this week? Send it to the editor.</p>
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
    present.map((k) => `<button class="chip small" type="button" data-t="${k}" aria-pressed="false">${esc(site.studyTypes[k])}</button>`).join('') +
    (papers.some((p) => p.ed && p.ed.length) ? `<button class="chip small ed" type="button" data-t="ed" aria-pressed="false">With journal editorial</button>` : '');
  const sections = ORDER.map((k) => {
    const list = g[k] || [];
    const t = site.topics[k];
    return `<details class="topic" style="--tc:${t.color}" ${list.length ? 'open' : ''}><summary><span>${esc(t.label)}<span class="n">${list.length}</span></span></summary>
${(() => { const main = list.filter((p) => !isNoted(p)), noted = list.filter(isNoted);
  return (main.length ? `<ul class="items">${main.map(item).join('')}</ul>` : list.length ? '' : '<p class="empty" style="padding:0 16px 16px">No papers this week.</p>') +
    (noted.length ? `<details class="noted"><summary>Also noted <span class="n">${noted.length}</span> <span class="note">letters, replies, editorials, case reports, corrections, title-only items</span></summary><ul class="items">${noted.map(item).join('')}</ul></details>` : ''); })()}</details>`;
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
${tagLine(p)}<h1>${esc(p.t)}</h1>${srcLine(p)}${whoLine(p)}${edLine(p)}${facts(p)}${summary(p)}${trialLine(p)}${linkRow(p)}
<p class="src" style="margin-top:22px">From <a href="${no === issue.no ? '/news/' : `/news/issue/${esc(no)}/`}">issue ${esc(no)}</a> of ${esc(site.title)}.</p></article></main>` + footer();
}

// ---------- simple page wrapper ----------
const page = (title, desc, pth, body) => head({ title: `${title} – ${site.title}`, desc, path: pth }) + masthead(true) + `<main id="main" class="wrap">${body}</main>` + footer();
const row = (p, no, extra) => `<li><a class="t" href="${href(p)}">${esc(p.t)}</a><div class="src">${esc(p.j)} · ${esc(p.d)} · Issue ${esc(no)} · ${esc(topic(p.f).label)}${typeLabel(p) ? ' · ' + esc(typeLabel(p)) : ''}${p.ed && p.ed.length ? ' · journal editorial' : ''}${extra || ''}</div>${p.res ? `<div class="res" style="margin-top:6px"><span>Key result</span> ${esc(p.res)}</div>` : ''}</li>`;
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = (ym) => `${MON[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;

// ---------- monthly review: each month's ranked papers and papers with a journal editorial ----------
const MONTHS = {};
allIssues.forEach((is) => { const ym = (is.to || is.from || '').slice(0, 7); if (ym) (MONTHS[ym] = MONTHS[ym] || []).push(is); });
const todayYM = new Date().toISOString().slice(0, 7);
function monthPage(ym) {
  const iss = MONTHS[ym].slice().sort((a, b) => a.no - b.no);
  const top = [], ed = [];
  iss.forEach((is) => is.papers.forEach((p) => { if (p.rank) top.push({ p, no: is.no }); else if (p.ed && p.ed.length) ed.push({ p, no: is.no }); }));
  top.sort((a, b) => a.p.rank - b.p.rank || a.no - b.no);
  const byT = {}; ed.forEach((x) => (byT[x.p.f] = byT[x.p.f] || []).push(x));
  const body = `<section class="paper" style="max-width:960px"><div class="sec-h"><h1 class="serif" style="font-size:30px;margin:0">${monthName(ym)}</h1><span class="note">${iss.length} issue${iss.length === 1 ? '' : 's'}${ym === todayYM ? ' · month in progress' : ''}</span></div>
<p class="src">Issues: ${iss.map((is) => `<a href="${is === issue ? '/news/' : `/news/issue/${is.no}/`}">${esc(is.no)} (${esc(is.range)})</a>`).join(' · ')}</p>
<h2>Top papers of the month</h2><p class="src">The "Five to read" of each issue this month.</p><ul class="year">${top.map((x) => row(x.p, x.no, ` · #${x.p.rank} in issue`)).join('') || '<li class="empty">None yet.</li>'}</ul>
${ed.length ? `<h2>Also flagged by the journals</h2><p class="src">Papers with an accompanying journal editorial.</p>${ORDER.filter((k) => byT[k]).map((k) => `<h3 style="color:${site.topics[k].color}">${esc(site.topics[k].label)}</h3><ul class="year">${byT[k].map((x) => row(x.p, x.no)).join('')}</ul>`).join('')}` : ''}</section>`;
  return page(`Monthly review, ${monthName(ym)}`, `The most important papers of ${monthName(ym)} in the ${site.title}.`, `/news/month/${ym}/`, body);
}
function monthsIndex() {
  const ks = Object.keys(MONTHS).sort().reverse();
  return page('Monthly review', 'Monthly summaries of the most important papers.', '/news/month/', `<section class="paper" style="max-width:900px"><div class="sec-h"><h1 class="serif" style="font-size:30px;margin:0">Monthly review</h1></div>
<p class="src">Each month collects the "Five to read" of every weekly issue, plus the papers the journals flagged with an editorial.</p><ul class="year">${ks.map((ym) => `<li><a class="t" href="/news/month/${ym}/">${monthName(ym)}</a><div class="src">${MONTHS[ym].length} issue${MONTHS[ym].length === 1 ? '' : 's'}${ym === todayYM ? ' · in progress' : ''}</div></li>`).join('')}</ul></section>`);
}

// ---------- studies (trials / named cohorts) across issues ----------
function trialPage(T) {
  const l = T.list.slice().sort((a, b) => (b.p.iso || '').localeCompare(a.p.iso || ''));
  return page(T.name, `All papers from ${T.name} in the ${site.title}.`, `/news/trials/${tslug(T.name)}/`, `<section class="paper" style="max-width:900px"><div class="sec-h"><h1 class="serif" style="font-size:30px;margin:0">${esc(T.name)}</h1><span class="note">${l.length} paper${l.length === 1 ? '' : 's'} in this review</span></div><ul class="year">${l.map((x) => row(x.p, x.no)).join('')}</ul><p><a href="/news/trials/">All studies →</a></p></section>`);
}
function trialsIndex() {
  const ts = Object.values(TRIALS).sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name));
  return page('Studies', 'Named trials and studies followed across issues.', '/news/trials/', `<section class="paper" style="max-width:900px"><div class="sec-h"><h1 class="serif" style="font-size:30px;margin:0">Studies followed across issues</h1></div>
<p class="src">Every named trial or study in the review, with all of its papers. New analyses of the same study are linked automatically.</p>
${ts.length ? `<ul class="year">${ts.map((T) => `<li><a class="t" href="/news/trials/${tslug(T.name)}/">${esc(T.name)}</a><div class="src">${T.list.length} paper${T.list.length === 1 ? '' : 's'} · latest: ${esc(T.list.map((x) => x.p.d + ' (issue ' + x.no + ')').slice(-1)[0])}</div></li>`).join('')}</ul>` : '<p class="empty">Builds up as issues are published.</p>'}</section>`);
}

// ---------- conferences: late-breaking trials ----------
function confPage(c) {
  const g = {}; (c.trials || []).forEach((t) => (g[t.session || 'Late-breaking trials'] = g[t.session || 'Late-breaking trials'] || []).push(t));
  return page(c.name, `Late-breaking trials at ${c.name}.`, `/news/conferences/${c.id}/`, `<section class="paper" style="max-width:900px"><div class="sec-h"><h1 class="serif" style="font-size:30px;margin:0">${esc(c.name)}</h1><span class="note">${esc(c.dates || '')}${c.city ? ' · ' + esc(c.city) : ''}</span></div>
<p class="src">Late-breaking trials as listed by the society${c.url ? `: <a href="${esc(c.url)}" rel="noopener">official programme</a>` : ''}${c.checked ? ` (checked ${esc(c.checked)})` : ''}. The list can change; results are added after presentation when published.</p>
${Object.keys(g).map((k) => `<h2>${esc(k)}</h2><ul class="year">${g[k].map((t) => `<li><span class="t">${esc(t.name)}</span>${t.f ? ` <span class="tag" style="--tc:${topic(t.f).color}">${esc(topic(t.f).label)}</span>` : ''}<div class="src">${esc([t.title, t.when].filter(Boolean).join(' · '))}</div>${t.result ? `<div class="res" style="margin-top:6px"><span>Result</span> ${esc(t.result)}${t.link ? ` <a href="${esc(t.link)}" rel="noopener">source</a>` : ''}</div>` : ''}</li>`).join('')}</ul>`).join('') || '<p class="empty">The late-breaking list has not been published yet.</p>'}
<p><a href="/news/conferences/">All conferences →</a></p></section>`);
}
function confIndex() {
  const cs = CONFS.slice().sort((a, b) => (b.start || '').localeCompare(a.start || ''));
  return page('Conferences', 'Late-breaking trials at ESC, AHA and ACC.', '/news/conferences/', `<section class="paper" style="max-width:900px"><div class="sec-h"><h1 class="serif" style="font-size:30px;margin:0">Conferences</h1></div>
<p class="src">Before ESC Congress, AHA Scientific Sessions and ACC.Scientific Session: the late-breaking trials that will be presented.</p><ul class="year">${cs.map((c) => `<li><a class="t" href="/news/conferences/${esc(c.id)}/">${esc(c.name)}</a><div class="src">${esc(c.dates || '')} · ${(c.trials || []).length} trials</div></li>`).join('')}</ul></section>`);
}

// ---------- RSS feeds ----------
const rssDate = (iso) => { const d = new Date((iso || '').length === 7 ? iso + '-01' : iso); return isNaN(d) ? new Date().toUTCString() : d.toUTCString(); };
function rss(title, items, self) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${esc(title)}</title><link>${esc(abs('/news/'))}</link><description>${esc(site.tagline)}</description><language>en</language>
<atom:link href="${esc(abs(self))}" rel="self" type="application/rss+xml"/>
${items.slice(0, 120).map(({ p, no }) => `<item><title>${esc(p.t)}</title><link>${esc(abs(href(p)))}</link><guid isPermaLink="false">${esc(pid(p))}-${esc(no)}</guid><pubDate>${rssDate(p.iso)}</pubDate><category>${esc(topic(p.f).label)}</category><description>${esc([p.j + ', ' + p.d, typeLabel(p), p.n ? 'n = ' + p.n : '', p.res ? 'Key result: ' + p.res : '', p.ed && p.ed.length ? 'With journal editorial' : '', p.s || 'Title only.'].filter(Boolean).join(' · '))}</description></item>`).join('\n')}
</channel></rss>\n`;
}
function feedsPage() {
  return page('RSS & email by topic', 'Follow only the topics you want.', '/news/feeds/', `<section class="paper" style="max-width:900px"><div class="sec-h"><h1 class="serif" style="font-size:30px;margin:0">Follow by topic</h1></div>
<p>Add a feed to any RSS reader (Feedly, Inoreader, Outlook, Apple News…) to get only the topics you choose. Each feed updates every Sunday with the new issue.</p>
<ul class="year"><li><a class="t" href="/news/feed.xml">All topics</a><div class="src">${esc(abs('/news/feed.xml'))}</div></li>
${ORDER.map((k) => `<li><a class="t" href="/news/feed/${k}.xml" style="color:${site.topics[k].color}">${esc(site.topics[k].label)}</a><div class="src">${esc(abs(`/news/feed/${k}.xml`))}</div></li>`).join('')}</ul>
<h2>Email by topic</h2><p>Subscribe on the <a href="/news/#h-forms">home page</a> and tick the topics you want; you will get an email with only those topics. Leave all topics empty to get the full review. New subscribers are approved by the editor.</p></section>`);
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
w('news/month/index.html', monthsIndex());
Object.keys(MONTHS).forEach((ym) => w(`news/month/${ym}/index.html`, monthPage(ym)));
w('news/trials/index.html', trialsIndex());
Object.values(TRIALS).forEach((T) => w(`news/trials/${tslug(T.name)}/index.html`, trialPage(T)));
if (CONFS.length) { w('news/conferences/index.html', confIndex()); CONFS.forEach((c) => w(`news/conferences/${c.id}/index.html`, confPage(c))); }
w('news/feeds/index.html', feedsPage());
const feedItems = []; allIssues.forEach((is) => is.papers.forEach((p) => feedItems.push({ p, no: is.no })));
w('news/feed.xml', rss(site.title, feedItems, '/news/feed.xml'));
ORDER.forEach((k) => w(`news/feed/${k}.xml`, rss(`${site.title} – ${site.topics[k].label}`, feedItems.filter((x) => x.p.f === k), `/news/feed/${k}.xml`)));
archive.forEach((is) => w(`news/issue/${is.no}/index.html`, indexPage(is, false)));
const flat = [];
allIssues.forEach((is) => is.papers.forEach((p) => flat.push(Object.assign({ id: pid(p), issue: is.no, link: href(p), topicLabel: topic(p.f).label, typeLabel: typeLabel(p) }, p))));
const seen = new Set();
flat.forEach((p) => { if (seen.has(p.id)) return; seen.add(p.id); w('news' + p.link.replace('/news', '') + 'index.html', paperPage(p, p.issue)); });

w('news/papers.json', JSON.stringify({ site: site.title, current: issue.no, papers: flat }, null, 1));
w('news/search-index.json', JSON.stringify(flat.map((p) => ({ id: p.id, x: [p.t, p.j, p.who, p.s, p.res, p.n, typeLabel(p), topic(p.f).label, p.pm, p.doi].join(' ').toLowerCase() }))));

const urls = ['/news/', '/news/archive/', '/news/month/', '/news/trials/', '/news/feeds/'].concat(Object.keys(MONTHS).map((m) => `/news/month/${m}/`)).concat(Object.values(TRIALS).map((T) => `/news/trials/${tslug(T.name)}/`)).concat(CONFS.map((c) => `/news/conferences/${c.id}/`)).concat(archive.map((a) => `/news/issue/${a.no}/`)).concat([...seen].map((id) => '/news/p/' + id + '/'));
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
