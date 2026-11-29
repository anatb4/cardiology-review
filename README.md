# Cardiology Literature Review

Weekly literature update for cardiology – Leviev Heart Center, Sheba Medical Center.
Curated by Dr. Anat Berkovitch.

Static site built from `news-src/data/*.json` and deployed by Cloudflare Workers on every push to `main`.
`worker.js` only proxies the podcast voice model (`/hf/...`); everything else is served as static files.
See [news-src/README.md](news-src/README.md) for how the weekly update works.
