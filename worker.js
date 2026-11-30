// Serves the static site, plus two narrow same-origin proxies:
// - /hf/...: the podcast voice model (onnx-community/Kokoro-82M-v1.0-ONNX), so browsers never fetch Hugging Face directly;
// - /pm/abstract/<PMID>: the PubMed record (NCBI E-utilities efetch, XML) for the abstract pop-up. Nothing is stored in the repo.
const PM = /^\/pm\/abstract\/(\d{1,9})$/;
const ALLOWED = /^\/hf\/onnx-community\/Kokoro-82M-v1\.0-ONNX\/resolve\/main\/[\w./-]+$/;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const pm = url.pathname.match(PM);
    if (pm) {
      if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
      const cache = caches.default;
      const key = new Request(url.origin + url.pathname, { method: 'GET' });
      let res = await cache.match(key);
      if (!res) {
        const upstream = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&retmode=xml&tool=cardiology-review&id=${pm[1]}`);
        if (!upstream.ok) return new Response('Upstream error ' + upstream.status, { status: 502 });
        res = new Response(await upstream.text(), { status: 200, headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=604800' } });
        ctx.waitUntil(cache.put(key, res.clone()));
      }
      return res;
    }
    if (url.pathname.startsWith('/hf/')) {
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
      if (!ALLOWED.test(url.pathname)) return new Response('Not found', { status: 404 });
      const cache = caches.default;
      const key = new Request(url.toString(), { method: 'GET' });
      let res = await cache.match(key);
      if (!res) {
        const upstream = await fetch('https://huggingface.co/' + url.pathname.slice(4), { redirect: 'follow' });
        if (!upstream.ok) return new Response('Upstream error ' + upstream.status, { status: 502 });
        const h = new Headers();
        for (const k of ['content-type', 'content-length', 'etag', 'last-modified']) { const v = upstream.headers.get(k); if (v) h.set(k, v); }
        h.set('cache-control', 'public, max-age=2592000, immutable');
        res = new Response(upstream.body, { status: 200, headers: h });
        ctx.waitUntil(cache.put(key, res.clone()));
      }
      const out = new Response(request.method === 'HEAD' ? null : res.body, res);
      out.headers.set('access-control-allow-origin', '*');
      return out;
    }
    return env.ASSETS.fetch(request);
  },
};
