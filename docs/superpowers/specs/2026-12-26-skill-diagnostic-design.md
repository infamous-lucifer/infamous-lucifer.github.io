# SEO & Content Skill Diagnostic — Design Spec

**Date:** 2026-12-26
**Target:** `https://infamous-lucifer.github.io/diagnostic/`
**Source:** Existing standalone HTML diagnostic (`seo_content_writer_deep_diagnostic_1_300_questions.html`, 832 KB, 13 domains × 100 questions = 1,300 questions).

---

## 1. Intent & Why

Turn a private 1,300-question single-file diagnostic into a fast, free, no-login skill self-check living directly on `infamous-lucifer.github.io/diagnostic/`.

- **Primary audience (unspoken, never labeled on-page):** Working SEO/content marketers and job seekers checking their own skill gaps, prepping for interviews, or gut-checking weak areas. No "0–5 years" badge or seniority restriction appears in the UI so beginners, mid-level practitioners, and leads all feel welcome.
- **Why on the main portfolio domain:** Hosting it on a separate neutral site makes links back to Akshat's work feel like an awkward self-pitch. Hosting it inside the portfolio solves that naturally: weak-area results point quietly to genuinely useful open-source checklists (`seo-geo-agent-skills`) and portfolio teardowns, and every share/backlink builds the main domain's authority.

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Collapse the cluttered 13-card launcher into **2 clear tracks** (**SEO** and **Content Writing**) and **8 focused pillars**, keeping **all 1,300 questions intact** as 20-question non-overlapping sets.
- Preserve the existing diagnostic's strongest mechanics:
  - **"I Don't Know" blind-spot button** (separates wrong beliefs from honest unknowns)
  - **5 non-overlapping 20-question sets** per original topic with `localStorage` per-set progress & unfinished-session resume
  - **Strict Exam vs. Study Mode**, keyboard shortcuts (`1–4`, `5`, `Enter`), **Drill Missed & Blind Spots**, and **Markdown report copy/download**
- Split the 832 KB monolith into a lean Eleventy page + lazy-loaded per-pillar JSON banks so initial page load only fetches metadata, not all 1,300 questions.
- Replace all external CDNs blocked by the site's CSP (`cdn.tailwindcss.com`, `cdn.jsdelivr.net` Chart.js) with local CSS using the portfolio's existing theme tokens and a lightweight inline SVG breakdown chart.
- Add three publish-ready upgrades:
  1. **Shareable result link** (client-side URL hash `#r=...` rendering a clean summary scorecard, copy-link button, zero backend).
  2. **"Flag question" link** (pre-filled GitHub Issue URL targeting `https://github.com/infamous-lucifer/infamous-lucifer.github.io/issues/new` — Issues verified enabled, works with `form-action 'none'` CSP, zero backend).
  3. **"Fix this gap" resource links** on the results screen mapping each weak pillar to matching open-source skills in `seo-geo-agent-skills` and relevant portfolio guides.

### Non-Goals (for v1)
- No user accounts, login walls, databases, or cross-device sync (Supabase/percentiles wait for real usage).
- No `marops` (Marketing Ops) track — zero `marops` questions exist in the source HTML.
- No separate standalone GitHub Pages repo or second domain.
- No server-side form submission or third-party analytics scripts.
- No full rewrite of all 1,300 questions in v1 (keep verified questions intact; weak/basic items can be pruned over time via "Flag question").

### Anti-Goals (failure even if it technically works)
- Never show a "Hire me!" sales pitch inside the quiz or results screen.
- Never load third-party CDNs or violate `default-src 'self'` CSP in `src/_includes/base.njk`.
- Never break the portfolio's existing light/dark toggle (`data-theme`) or mobile overflow checks.
- Never expose confidential/client agency skill names or invent stats/percentiles.

## 3. Constraints

- **Site stack:** Eleventy (`src/` → `_site/`), Nunjucks templates, `src/_includes/base.njk` layout, `src/css/style.css` design tokens (`Inter` + `Newsreader` already loaded and permitted by CSP).
- **CSP (`src/_includes/base.njk`):**
  `default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; script-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'none';`
- **Passthrough:** `.eleventy.js` already copies `src/assets` and `src/js` verbatim — placing the diagnostic JS/CSS/JSON under `src/assets/diagnostic/` requires zero `.eleventy.js` config changes.
- **Voice:** Plain-English, clear, concise copy matching the portfolio's rewritten voice.
- **Compatibility:** Keep original `localStorage` key schema or migrate cleanly (`seo_deep_diag_*` keys).

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Status |
|---|---|---|---|
| **A. Built into portfolio (`/diagnostic/`)** | Lean Eleventy page inheriting `base.njk`, local CSS/SVG chart, lazy-loaded JSON banks under `src/assets/diagnostic/banks/` | Small upfront styling work to replace Tailwind/Chart.js; URL carries personal domain rather than a neutral brand. Solves the self-pitch problem, consolidates SEO authority, single site to maintain. | **Selected** |
| **B. Separate standalone repo/URL** | Same JSON split and 2-track cleanup on a separate GitHub/Cloudflare Pages domain with `"Built by Akshat Singh"` footer | Easier neutral branding for hiring teams later, **but** splits SEO authority across two domains, adds maintenance overhead, and makes portfolio links feel bolted on. | Rejected |
| **C. Single-file fast MVP on separate URL** | Keep existing 832 KB HTML + Tailwind Play CDN, trim launcher UI, add share card | Fastest to ship today, **but** keeps heavy initial load and non-production Play CDN, requiring a rebuild once traffic arrives. | Rejected |

## 5. Agreed Design

### 5.1 Information Architecture: 2 Tracks → 8 Pillars (1,300 Qs, 0 lost)

No existing questions are deleted. Overlapping original domains are grouped under 8 clear pillars; inside a merged pillar, users can take a **Quick 20-Q Baseline** (balanced across its sub-domains) or drill any specific 20-question set (`Set 1`–`Set 5` per sub-domain).

- **Track 1: SEO** (900 Qs)
  1. `onpage` — **On-Page & Search Intent** (`onpage`, 100 Qs)
  2. `tech-speed` — **Technical SEO, Speed & CMS** (`tech` + `cwv` + `wp`, 300 Qs)
  3. `offpage` — **Off-Page & Link Building** (`offpage`, 100 Qs)
  4. `local-ecom` — **Local & E-Commerce SEO** (`localecom`, 100 Qs)
  5. `geo` — **GEO & AI Search** (`geo`, 100 Qs — standalone flagship pillar)
  6. `analytics` — **Search Data & Reporting** (`gsc` + `ga4`, 200 Qs)
- **Track 2: Content Writing** (400 Qs)
  7. `writing-craft` — **Editorial, B2B & Conversion Writing** (`writing` + `b2bwrite` + `copywrite`, 300 Qs)
  8. `content-ops` — **Content Strategy & Ops** (`ops`, 100 Qs)

### 5.2 Launcher & Core User Flow

1. **Step 1 — Pick a track:** Two clean cards (`SEO` · 6 pillars / 900 Qs, `Content Writing` · 2 pillars / 400 Qs). If an unfinished session exists in `localStorage`, show a compact **Resume unfinished session** banner above the track cards.
2. **Step 2 — Pick a pillar or quick baseline:**
   - Inside the chosen track, show its pillar cards (6 for SEO, 2 for Content Writing) plus a **Quick 20-Q Track Baseline** button that samples evenly across the track's pillars.
   - Inside a pillar, show **mode toggle** (`Study Mode` instant feedback vs. `Strict Exam` feedback at end), **20-Q set selector** (with saved completion/best score per set), and for merged pillars a simple sub-topic filter pill (`All` / sub-domain names).
3. **Quiz Screen:**
   - Progress bar, pillar label, question counter, subtle **"Flag question"** link (opens pre-filled GitHub Issue with question ID + pillar + prompt snippet in a new tab).
   - 4 answer options (keyboard `1–4`) + **"I Don't Know (Blind Spot)"** button (keyboard `5`) + `Next` (`Enter`).
   - In Study Mode, shows concise explanation immediately after answering.
   - Compact save-and-exit control back to launcher.
4. **Results Screen:**
   - Headline scorecard: Accuracy %, Correct / Incorrect (Misconceptions) / Blind Spots ("I Don't Know").
   - Lightweight **inline SVG horizontal bar chart** breaking down sub-topics (no Chart.js).
   - Actions: **Drill Missed & Blind Spots**, **Copy Shareable Link** (`#r=...` compact payload encoding track/pillar/mode/score/counts/date/sub-topic scores), **Copy / Download Markdown Report**.
   - **"Resources for your weak areas"** (shown only for pillars/sub-topics below 75% accuracy or with blind spots): quiet links to matching open-source skills in `https://github.com/infamous-lucifer/seo-geo-agent-skills` and matching portfolio guides (`/technical-seo/`, `/writing/`, `/systems/`). No sales pitch, no "Hire me" button.
   - Question-by-question review filterable by `All` / `Missed` / `Blind Spots` / `Correct`.

### 5.3 Shareable Result Card (`#r=...`)

- Encodes only compact summary JSON (URL-safe base64 in hash fragment `#r=...`): version, track/pillar label, mode, timestamp, totals (`correct`, `wrong`, `blind`, `total`), and top weak/strong sub-topic percentages.
- Opening `/diagnostic/#r=...` renders a clean **read-only Shared Scorecard** card with a single CTA to **"Take this diagnostic yourself"**.
- Zero server storage, zero PII, safe if malformed (gracefully falls back to launcher).

### 5.4 File Layout (inside `infamous-lucifer.github.io`)

```
src/
  diagnostic.njk                      # Eleventy page -> /diagnostic/index.html (uses base.njk)
  assets/diagnostic/
    meta.json                         # Tracks, 8 pillars, sub-domain metadata, resource links
    banks/
      onpage.json                     # 100 Qs
      tech-speed.json                 # 300 Qs (tech + cwv + wp)
      offpage.json                    # 100 Qs
      local-ecom.json                 # 100 Qs
      geo.json                        # 100 Qs
      analytics.json                  # 200 Qs (gsc + ga4)
      writing-craft.json              # 300 Qs (writing + b2bwrite + copywrite)
      content-ops.json                # 100 Qs
    diagnostic.css                    # Scoped styles reusing site CSS vars (light + dark)
    app.js                            # Vanilla ES module/IIFE (launcher, quiz, results, SVG chart, #r= share card)
scripts/
  extract_diagnostic_banks.py         # One-off reproducible extractor from source HTML -> JSON banks
```

- **Portfolio integration:**
  - Add `/diagnostic/` to `src/sitemap.njk` (if not auto-listed via collections) and `src/llms.njk`.
  - Keep top header nav clean and uncluttered — link `/diagnostic/` from **Overview** (a concise tool card/row) and quiet contextual links on `/skills/`, `/technical-seo/`, and `/writing/` where relevant. *(Left as builder call if user later wants it in top nav.)*

## 6. Left to the Builder

- Exact extraction script details (stripping Tailwind/Chart.js markup, normalizing fields into compact JSON keys like `id`, `sub`, `set`, `q`, `o`, `a`, `e`).
- Exact visual spacing, card border radius, and SVG bar chart dimensions to match `src/css/style.css` tokens in both light and dark modes.
- Mapping each of the 8 pillars to the closest 1–2 live URLs in `infamous-lucifer/seo-geo-agent-skills` and existing portfolio pages (verify URLs return `HTTP 200`).
- Verification checklist: `npm run build` succeeds, zero CSP violations in browser console, Playwright desktop + mobile check (no horizontal overflow, light/dark toggle works), `#r=` share card round-trip works, `Flag question` URL opens valid GitHub Issue link, lazy JSON load fetches only the selected pillar bank.
