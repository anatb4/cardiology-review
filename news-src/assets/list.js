// Reading list: /news/list/#pmid-1,pmid-2 — rendered from papers.json.
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ids = decodeURIComponent(location.hash.slice(1)).split(',').map((s) => s.trim()).filter(Boolean);
const ol = document.getElementById('list');
const data = await (await fetch('/news/papers.json')).json();
const byId = new Map(data.papers.map((p) => [p.id, p]));
const papers = [...new Set(ids)].map((id) => byId.get(id)).filter(Boolean);
document.getElementById('list-count').textContent = papers.length ? `${papers.length} paper${papers.length === 1 ? '' : 's'}` : '';
document.getElementById('list-empty').hidden = papers.length > 0;
ol.innerHTML = papers.map((p) => `<li>
<div class="tag">${esc(p.topicLabel)}</div>
<h2 class="serif"><a href="${esc(p.link)}">${esc(p.t)}</a></h2>
<div class="src">${esc(p.j)} · ${esc(p.d)} · Issue ${esc(p.issue)}</div>
${p.who ? `<div class="who">${p.f === 'guide' ? 'Issued by' : 'Tracked experts'}: <b>${esc(p.who)}</b></div>` : ''}
${p.typeLabel || p.n ? `<div class="facts">${p.typeLabel ? `<span class="stype">${esc(p.typeLabel)}</span>` : ''}${p.n ? `<span class="nsize">n = ${esc(p.n)}</span>` : ''}</div>` : ''}
${p.res ? `<div class="res"><span>Key result</span> ${esc(p.res)}</div>` : ''}
<p class="sum${p.s && p.ab !== false ? '' : ' none'}">${p.s && p.ab !== false ? esc(p.s) : 'Title only – no abstract available.'}</p>
<div class="links">${p.pm ? `<a href="https://pubmed.ncbi.nlm.nih.gov/${esc(p.pm)}/">PubMed ${esc(p.pm)}</a>` : ''}${p.doi ? `<a href="https://doi.org/${esc(p.doi)}">DOI ${esc(p.doi)}</a>` : ''}${p.url ? `<a href="${esc(p.url)}">${esc(p.linkLabel || 'Source')}</a>` : ''}</div>
</li>`).join('');
document.querySelector('[data-copy]').setAttribute('data-copy', location.href);
document.getElementById('list-print').addEventListener('click', () => window.print());
