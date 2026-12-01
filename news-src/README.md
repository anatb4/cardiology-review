# Cardiology Literature Review – website

Static site for the weekly Cardiology Literature Review (Leviev Heart Center, Sheba Medical Center).
Cloudflare Workers deploys it on every push to `main`: it runs `node news-src/build.js`
(see `wrangler.jsonc`) and serves `public/`. The site lives under `/news/`; `/` redirects there.

**Only edit the JSON files in `news-src/data/`. Never edit code or `public/` for a weekly update.**

## Files

| File | What it is |
|---|---|
| `data/issue.json` | The current issue `{no, range, from, to, papers[]}` |
| `data/archive.json` | Earlier issues, newest first (same shape as `issue.json`) |
| `data/experts.json` | Tracked experts by subfield `[{group, names[]}]` (footer) |
| `data/journals.json` | Leading journals (incl. sub-journals) checked every week for editorials (PubMed `[ta]` abbreviations) |
| `data/conferences.json` | Optional. ESC / AHA / ACC late-breaking trials: `[{id, name, dates, start, end, city, url, checked, trials:[{name, title, f, session, when, result, link}]}]` |
| `data/site.json` | Title, curator, city/coordinates for the day-night palette, `baseUrl`, `formsubmit` code, form subjects, topic keys + colours |
| `build.js` | Rebuilds `public/` (index, `/news/archive/`, one page per past issue at `/news/issue/<no>/`, one page per paper at `/news/p/pmid-<PMID>/`, `papers.json`, `search-index.json`, `sitemap.xml`, `llms.txt`) |
| `sync.sh` | Same as `node news-src/build.js` |
| `pending.mjs` | Lists papers with `mailed:false`; `--mark` sets them to `true` |
| `lib/illus.js` | Generated illustrations (picked by DOI) |
| `assets/` | `style.css`, `app.js` (palette by sunrise/sunset, filters, search, copy-link, forms), `script.js` (builds the spoken script: title + `pod` text per paper, no journal/date/author lines), `podcast.js` (readers pick papers/topics; speech made in the browser with Kokoro-82M, downloadable as WAV) |
| `assets/abstract.js` | "Abstract" button (papers with `pm` and no `ab:false`): opens a pop-up with the abstract, fetched live from PubMed via the worker route `/pm/abstract/<PMID>` (cached 7 days). Nothing to maintain. |
| `episode.py`, `episode-script.mjs` | Weekly MP3 of the five ranked papers (same voice, made in the weekly task) → `episodes/issue-<no>.mp3` + `.txt`; shown above "Five to read" |

## Paper object

```json
{
  "f": "hf",                      // topic key: guide, gen, interv, ep, hf, img, prev, rehab
  "t": "Full English title",
  "j": "JACC Heart Fail",         // journal (ISO abbreviation)
  "iso": "2026-11-24",            // publication date (YYYY-MM-DD, or YYYY-MM if no day)
  "d": "24 Nov",                  // short display date
  "who": "Solomon SD (middle)",   // tracked experts + author position; for guidelines: the issuing body
  "s": "1–3 sentences written ONLY from the abstract.",
  "pod": "4–6 spoken sentences ONLY from the abstract, in your own words (never copied): the question, the design,
          the population and n, the main results WITH their numbers, the authors' conclusion. No journal, date or
          author names. Write numbers as spoken ('hazard ratio 1.81', '52.5 percent'). Omit when there is no abstract.",
  "pm": "43083514",               // PMID (omit only if the item has no PMID)
  "doi": "10.1016/j.jchf.2026.103508",
  "type": "rct-sub",              // optional study type key (see site.json studyTypes): rct, rct-sub, meta, registry,
                                  //   cohort, xsec, diag, model, design, guideline, review, case, editorial, letter, correction
  "n": "175 patients",            // optional: sample size, ONLY as stated in the abstract
  "res": "NT-proBNP treatment effect −81% (−85% to −76%)",  // optional: ONE key result copied from the abstract's numbers; omit if none
  "trial": "MAPLE-HCM",            // optional: the named trial/study exactly as in the title/abstract (same spelling every week,
                                  //   e.g. "SCOT-HEART"); papers of the same study are linked across issues and on /news/trials/
  "ed": [{"pm": "43072902", "t": "Editorial title", "by": "Sibbing D", "j": "JACC Cardiovasc Interv"}],
                                  // optional: the journal's editorial(s) on this paper; a paper may be included ONLY because of this
                                  //   (then omit "who")
  "hard": true,                    // optional: the main result is a randomized comparison (trial or meta-analysis of trials) on
                                  //   clinical events (death, MI, stroke, HF hospitalization...), not a biomarker/imaging/PD endpoint
  "net": true,                     // optional: included by the safety net (RCT / meta-analysis in a leading journal), no expert/editorial
  "tier": "main",                 // optional: "main" or "noted". Default: letters, replies, corrections, case reports, editorials
                                  //   and title-only items go to the collapsed "Also noted" list; set "noted" e.g. for a review
                                  //   where the expert is a middle author, "main" to override
  "rank": 4,                      // optional 1–5 → "Five to read this week"
  "ab": false,                    // optional: no abstract → shows "Title only"
  "pick": true, "mailed": false,  // optional: hand-added editor's pick not yet emailed
  "year": true                    // optional: pin to "Papers that define the year"
}
```

Every paper needs `who` (tracked experts), `ed` (journal editorial) or `net: true`.
Order inside each topic and the suggested "Five to read" come from `lib/score.js` (study type, `hard` clinical-outcome result +2, leading journal, sample size, journal editorial +1, expert as first/last author): run `node news-src/rank.js --apply` to set rank 1–5.
Items with no PMID (e.g. a guideline on a society website): omit `pm`, add `"url"` and `"linkLabel"` (e.g. `"ESC guideline"`).
Readers can tick papers and share them as a reading list: `/news/list/#pmid-1,pmid-2` (rendered from `papers.json`).
"Papers that define the year" shows every paper of the current year with `rank` 1 or 2, or `year: true`.

## Weekly update (every Sunday, after the email digest is prepared)

1. Read `data/issue.json` and `data/archive.json`.
2. Move the current issue to the **front** of `archive.json` (`archive.unshift(currentIssue)`). It then gets its own permanent page at `/news/issue/<no>/` and is listed on `/news/archive/`.
3. Write the new `issue.json`: `no` = previous `no` + 1; `from`/`to` = the 7-day window (YYYY-MM-DD);
   `range` like `"29 Nov – 5 Dec 2026"`; `papers` = exactly the papers in this week's email
   (same inclusion rules: clinical topics only, publication date inside the window, namesakes removed,
   summaries only from abstracts). Give 5 papers `rank` 1–5. Write `pod` for every paper that has an abstract.
4. Run `node news-src/pending.mjs` and include any `mailed:false` picks in the email; after the email
   is sent run `node news-src/pending.mjs --mark`.
5. Make the weekly episode (five ranked papers):
   `pip install --break-system-packages -q kokoro-onnx soundfile`, download once into `~/kokoro`
   `kokoro-v1.0.int8.onnx` and `voices-v1.0.bin` from
   `https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/<file>`,
   then `python3 news-src/episode.py ~/kokoro` (takes a few minutes). It writes `news-src/episodes/issue-<no>.mp3` and `.txt`.
   Keep the episodes of the current issue and the 7 most recent archived issues; delete older ones.
6. Run `node news-src/build.js` – it must finish with `built issue N` and no error
   (it validates every paper and stops on a missing field or unknown topic key).
7. Commit only `news-src/data/*.json` and `news-src/episodes/*` to `main` with message `Issue N: <range>`. Cloudflare rebuilds and deploys.
8. Check the live page shows the new issue number and the episode player.

## Generated automatically (no data to maintain)

- `/news/month/<YYYY-MM>/`: each month's "Five to read" from every issue + papers with a journal editorial.
- `/news/trials/`: every `trial` value, with all its papers across issues.
- `/news/feed.xml` and `/news/feed/<topic>.xml`: RSS, all topics and one per topic; `/news/feeds/` explains them.
- `/news/conferences/`: only when `data/conferences.json` has entries.

## One-time settings (data/site.json)

- `baseUrl`: the live address, e.g. `https://cardiology-review.<account>.workers.dev` (no trailing slash).
  Needed for the sitemap, canonical links and the form "thank you" redirect.
- `formsubmit`: the hashed FormSubmit form code (never an email address). While empty, the forms show
  "This form will open soon" and are disabled.
- Form subjects: `Cardiology Literature Review – subscribe` (must match what the weekly email task
  searches for in Gmail) and `Cardiology Literature Review – paper suggestion`.
