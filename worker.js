// Serves the static site, plus a narrow same-origin proxy for the podcast voice model
// (/hf/onnx-community/Kokoro-82M-v1.0-ONNX/...), so browsers never fetch Hugging Face directly.
const ALLOWED = /^\/hf\/onnx-community\/Kokoro-82M-v1\.0-ONNX\/resolve\/main\/[\w./-]+$/;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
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
