// Abstract pop-up: buttons with data-abs="<PMID>" open a small dialog with the abstract,
// fetched live from PubMed (NCBI E-utilities) through the site's /pm/abstract/<PMID> proxy.
(function () {
  let dlg, body, title, link, current = 0;
  const cache = {};

  function build() {
    dlg = document.createElement('dialog');
    dlg.className = 'abs-dlg';
    dlg.setAttribute('aria-labelledby', 'abs-title');
    dlg.innerHTML = '<div class="abs-head"><h2 id="abs-title"></h2><button type="button" class="abs-x" aria-label="Close">×</button></div>' +
      '<div class="abs-body" tabindex="0"></div>' +
      '<div class="abs-foot"><span>Abstract from PubMed</span><a class="abs-pm" rel="noopener" target="_blank">Open in PubMed</a></div>';
    document.body.appendChild(dlg);
    title = dlg.querySelector('#abs-title'); body = dlg.querySelector('.abs-body'); link = dlg.querySelector('.abs-pm');
    dlg.querySelector('.abs-x').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); // click on the backdrop
  }

  function render(d) {
    title.textContent = d.title || 'Abstract';
    body.textContent = '';
    if (!d.parts.length) { body.innerHTML = '<p class="abs-msg">No abstract is available for this paper.</p>'; return; }
    d.parts.forEach((x) => {
      const p = document.createElement('p');
      if (x.label) { const b = document.createElement('b'); b.textContent = x.label + ': '; p.appendChild(b); }
      p.appendChild(document.createTextNode(x.text));
      body.appendChild(p);
    });
  }

  function parse(xml) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const art = doc.querySelector('PubmedArticle MedlineCitation Article');
    if (!art) return null;
    const t = art.querySelector('ArticleTitle');
    const parts = [...art.querySelectorAll('Abstract > AbstractText')].map((n) => ({
      label: n.getAttribute('Label') || '',
      text: n.textContent.replace(/\s+/g, ' ').trim(),
    })).filter((x) => x.text);
    return { title: t ? t.textContent.trim() : '', parts };
  }

  async function open(pm, opener) {
    if (!dlg) build();
    current = pm;
    link.href = `https://pubmed.ncbi.nlm.nih.gov/${pm}/`;
    title.textContent = opener.closest('article, li, section')?.querySelector('h3, h1')?.textContent.trim() || 'Abstract';
    body.innerHTML = '<p class="abs-msg">Loading the abstract…</p>';
    dlg.showModal();
    body.scrollTop = 0;
    try {
      if (!cache[pm]) {
        const r = await fetch(`/pm/abstract/${pm}`);
        if (!r.ok) throw new Error(r.status);
        const d = parse(await r.text());
        if (!d) throw new Error('no record');
        cache[pm] = d;
      }
      if (current === pm) render(cache[pm]);
    } catch (e) {
      if (current === pm) body.innerHTML = '<p class="abs-msg">The abstract could not be loaded right now. Use "Open in PubMed" below.</p>';
    }
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-abs]');
    if (!b) return;
    e.preventDefault();
    open(b.getAttribute('data-abs'), b);
  });
})();
