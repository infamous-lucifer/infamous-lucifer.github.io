# SEO & Content Skill Diagnostic — Design Spec

**Date:** 2026-12-26
**Target:** `https://infamous-lucifer.github.io/diagnostic/`
**Source:** Existing standalone HTML diagnostic (`seo_content_writer_deep_diagnostic_1_300_questions.html`, 832 KB, 13 domains × 100 questions = 1,300 questions) + 3 new 100-question Content Writing pillars authored for v1 (**1,600 questions total**).

---

## 1. Intent & Why

Turn a private 1,300-question single-file diagnostic into a fast, free, no-login, **genuinely challenging** skill self-check living directly on `infamous-lucifer.github.io/diagnostic/`.

- **Primary audience (unspoken, never labeled on-page):** Working SEO/content marketers and job seekers checking their own skill gaps, prepping for interviews, or gut-checking weak areas. No "0–5 years" badge or seniority restriction appears in the UI so beginners, mid-level practitioners, and leads all feel welcome.
- **Why on the main portfolio domain:** Hosting it on a separate neutral site makes links back to Akshat's work feel like an awkward self-pitch. Hosting it inside the portfolio solves that naturally: weak-area results point quietly to genuinely useful open-source checklists (`seo-geo-agent-skills`) and portfolio teardowns, and every share/backlink builds the main domain's authority.

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Collapse the cluttered 13-card launcher into **2 clear tracks** (**SEO** and **Content Writing**) and **12 focused pillars** (**6 SEO · 900 Qs** + **6 Content Writing · 700 Qs** = **1,600 questions**), closing the real-world Content Writing gaps (PR & media outreach, e-commerce/product copy, ghostwriting & multimedia).
- **Eliminate the 93.8% length-bias & strawman-distractor defect** found in the source HTML (where avg correct option is 92.9 chars vs 52.8 chars wrong, and `geo`/`copywrite` hit 100% longest-is-right):
  - **All 1,300 existing questions are reviewed and hardened by domain-specialist subagents** (never regex/Python text scripts — scripts lack domain judgment).
  - **All 300 new questions (3 new Writing pillars)** are authored by specialist subagents to the exact same practical, scenario-based bar.
  - A **read-only QA linter (`scripts/lint_questions.py`)** enforces statistical fairness as a build gate: `correct == longest` ≤ **32%** per pillar (target ~25%), per-question option length spread checked, zero duplicate/empty options, balanced answer indices, and banned strawman tells flagged for subagent fix.
  - **Option order is shuffled at runtime** per attempt so positions can't be memorized.
- Preserve the existing diagnostic's strongest mechanics:
  - **"I Don't Know" blind-spot button** (separates wrong beliefs from honest unknowns)
  - **5 non-overlapping 20-question sets** per original topic/new pillar with `localStorage` per-set progress & unfinished-session resume
  - **Strict Exam vs. Study Mode**, keyboard shortcuts (`1–4`, `5`, `Enter`), **Drill Missed & Blind Spots**, and **Markdown report copy/download**
- Split the 832 KB monolith into a lean Eleventy page + lazy-loaded per-pillar JSON banks so initial page load only fetches metadata, not all 1,600 questions.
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
- No script-generated or script-mutated question prose (`scripts/` only extracts raw JSON and runs read-only QA lint checks).

### Anti-Goals (failure even if it technically works)
- Never ship questions where length, tone, or obvious cartoon phrasing gives away the answer.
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
| **A. Built into portfolio (`/diagnostic/`), 1,600 subagent-hardened Qs** | Lean Eleventy page inheriting `base.njk`, local CSS/SVG chart, 12 lazy-loaded JSON banks (1,300 hardened + 300 new Writing Qs) | Upfront subagent editing pass + local CSS/SVG work; URL carries personal domain rather than a neutral brand. Solves the self-pitch problem, eliminates length bias, covers real Writing breadth, single site to maintain. | **Selected** |
| **B. Separate standalone repo/URL** | Same JSON split on a separate GitHub/Cloudflare Pages domain with `"Built by Akshat Singh"` footer | Easier neutral branding later, **but** splits SEO authority across two domains, adds maintenance overhead, and makes portfolio links feel bolted on. | Rejected |
| **C. Single-file fast MVP on separate URL** | Keep existing 832 KB HTML + Tailwind Play CDN | Fastest to ship today, **but** keeps heavy load, non-production Play CDN, and the 93.8% longest-option giveaway. | Rejected |

## 5. Agreed Design

### 5.1 Information Architecture: 2 Tracks → 12 Pillars (1,600 Qs)

Every pillar supports a **Quick 20-Q Baseline** and **5 non-overlapping 20-question sets** per sub-domain (zero lost questions, zero overlap).

- **Track 1: SEO** (6 pillars · 900 Qs — hardened from source HTML)
  1. `onpage` — **On-Page & Search Intent** (`onpage`, 100 Qs)
  2. `tech-speed` — **Technical SEO, Speed & CMS** (`tech` + `cwv` + `wp`, 300 Qs)
  3. `offpage` — **Off-Page & Link Building** (`offpage`, 100 Qs)
  4. `local-ecom` — **Local & E-Commerce SEO** (`localecom`, 100 Qs)
  5. `geo` — **GEO & AI Search** (`geo`, 100 Qs — standalone flagship pillar)
  6. `analytics` — **Search Data & Reporting** (`gsc` + `ga4`, 200 Qs)

- **Track 2: Content Writing** (6 pillars · 700 Qs — 400 hardened + 300 newly authored)
  7. `writing-editorial` — **Editorial & B2B Long-Form** (`writing` + `b2bwrite`, 200 Qs)
  8. `conversion-copy` — **Conversion & UX Copy** (`copywrite`, 100 Qs)
  9. `content-ops` — **Content Strategy & Ops** (`ops`, 100 Qs)
  10. `pr-outreach` — **PR & Media Outreach** *(NEW · 100 Qs: journalist pitch emails, press releases, digital PR angles, reactive/HARO quotes, data-story framing, embargo/follow-up etiquette, spokesperson prep, crisis/correction statements, media kit copy, attribution & link expectations)*
  11. `ecommerce-copy` — **E-Commerce & Product Copy** *(NEW · 100 Qs: PDP titles & benefit hierarchy, specs-to-outcomes, category/collection copy, comparison tables, sizing/buyer-objection copy, marketplace listings, review-mining & voice-of-customer, bundle/cross-sell microcopy, abandoned-cart/post-purchase copy, seasonal/promo integrity)*
  12. `ghostwriting-media` — **Ghostwriting & Multimedia** *(NEW · 100 Qs: executive voice capture, interview-to-essay translation, LinkedIn/X POV structure, newsletter voice & retention, YouTube retention hooks & scripts, short-form vertical scripts, podcast intros/show notes/ad reads, webinar/deck narrative scripting, repurposing across channels without AI sameness, client sign-off & confidentiality)*

### 5.2 Question Quality & Anti-Bias Standard (Subagent-Enforced)

Every question in all 12 JSON banks must pass **both** human/subagent judgment and the read-only `scripts/lint_questions.py` gate:

- **One defensibly correct answer:** Clear practitioner best practice; no ambiguous "all of these could work depending on context" stems without giving the decisive constraint.
- **Plausible near-miss distractors:** The 3 wrong options must be mistakes real SEO/content practitioners actually make (wrong diagnosis, premature optimization, misplaced priority, tempting outdated tactic, plausible metric confusion) — **never** cartoon strawmen.
- **Length parity:** Correct option length must sit within **±20%** of the mean wrong-option length (no "longest = right" pattern; pillar-wide `correct == longest` ≤ **32%**, ideally ~25%).
- **Tone & specificity parity:** All 4 options share parallel grammatical structure, similar specificity (numbers/tools/caveats aren't exclusive to the right answer), and no giveaway qualifiers (*"purely"*, *"always"*, *"never"*, *"hides what the product does"*).
- **Concise explanations:** Each `e` field states why the right answer wins **and** briefly clarifies why the tempting wrong answer fails.
- **Subagent execution model:** One dedicated subagent per 100-question batch (16 focused batches, run in parallel waves) with read/write access to its assigned bank JSON, followed by `scripts/lint_questions.py` checking every bank and sending only failing items back to a subagent for revision until **12/12 banks pass**.

### 5.3 Launcher & Core User Flow

1. **Step 1 — Pick a track:** Two clean cards (`SEO` · 6 pillars / 900 Qs, `Content Writing` · 6 pillars / 700 Qs). Unfinished session banner appears above if present in `localStorage`.
2. **Step 2 — Pick a pillar or quick baseline:**
   - Track view shows 6 pillar cards + a **Quick 20-Q Track Baseline** button (samples evenly across the track's 6 pillars).
   - Pillar view shows **mode toggle** (`Study Mode` instant feedback vs. `Strict Exam` feedback at end), **20-Q set selector** (saved completion/best score per set), and sub-topic filter pills for merged pillars.
3. **Quiz Screen:**
   - Progress bar, pillar label, question counter, subtle **"Flag question"** link (pre-filled GitHub Issue with question ID + pillar + prompt snippet in a new tab).
   - 4 **runtime-shuffled** answer options (keyboard `1–4`) + **"I Don't Know (Blind Spot)"** button (keyboard `5`) + `Next` (`Enter`).
   - Study Mode displays explanation immediately; compact save-and-exit returns to launcher.
4. **Results Screen:**
   - Headline scorecard: Accuracy %, Correct / Incorrect (Misconceptions) / Blind Spots ("I Don't Know").
   - Lightweight **inline SVG horizontal bar chart** breaking down sub-topics (no Chart.js).
   - Actions: **Drill Missed & Blind Spots**, **Copy Shareable Link** (`#r=...`), **Copy / Download Markdown Report**.
   - **"Resources for your weak areas"** (shown only for pillars/sub-topics below 75% accuracy or with blind spots): quiet links to matching open-source skills in `https://github.com/infamous-lucifer/seo-geo-agent-skills` and matching portfolio guides (`/technical-seo/`, `/writing/`, `/systems/`). No sales pitch, no "Hire me" button.
   - Question-by-question review filterable by `All` / `Missed` / `Blind Spots` / `Correct`.

### 5.4 Shareable Result Card (`#r=...`)

- Encodes compact summary JSON (URL-safe base64 in hash fragment `#r=...`): version, track/pillar label, mode, timestamp, totals (`correct`, `wrong`, `blind`, `total`), and sub-topic percentages.
- Opening `/diagnostic/#r=...` renders a clean **read-only Shared Scorecard** with a single CTA to **"Take this diagnostic yourself"**. Zero server storage, zero PII, safe fallback to launcher if malformed.

### 5.5 File Layout (inside `infamous-lucifer.github.io`)

```
src/
  diagnostic.njk                      # Eleventy page -> /diagnostic/index.html (uses base.njk)
  assets/diagnostic/
    meta.json                         # Tracks, 12 pillars, sub-domain metadata, resource links
    banks/
      onpage.json                     # 100 Qs (hardened)
      tech-speed.json                 # 300 Qs (tech + cwv + wp, hardened)
      offpage.json                    # 100 Qs (hardened)
      local-ecom.json                 # 100 Qs (hardened)
      geo.json                        # 100 Qs (hardened)
      analytics.json                  # 200 Qs (gsc + ga4, hardened)
      writing-editorial.json          # 200 Qs (writing + b2bwrite, hardened)
      conversion-copy.json            # 100 Qs (copywrite, hardened)
      content-ops.json                # 100 Qs (ops, hardened)
      pr-outreach.json                # 100 Qs (NEW, subagent-authored)
      ecommerce-copy.json             # 100 Qs (NEW, subagent-authored)
      ghostwriting-media.json         # 100 Qs (NEW, subagent-authored)
    diagnostic.css                    # Scoped styles reusing site CSS vars (light + dark)
    app.js                            # Vanilla JS (launcher, quiz, shuffle, results, SVG chart, #r= share card)
scripts/
  extract_diagnostic_banks.py         # One-off raw extractor from source HTML -> JSON banks (no text mutation)
  lint_questions.py                   # Read-only statistical QA gate (length bias, longest %, duplicates, tells)
```

- **Portfolio integration:**
  - Add `/diagnostic/` to `src/sitemap.njk` and `src/llms.njk`.
  - Keep top header nav clean and uncluttered — link `/diagnostic/` from **Overview** (a concise tool card/row) and quiet contextual links on `/skills/`, `/technical-seo/`, and `/writing/` where relevant.

## 6. Left to the Builder

- Exact extraction script mechanics (stripping HTML wrapper, normalizing raw fields into `{ id, sub, set, q, o, a, e }`).
- Exact visual spacing, card border radius, and SVG bar chart dimensions to match `src/css/style.css` tokens in both light and dark modes.
- Mapping each of the 12 pillars to the closest 1–2 live URLs in `infamous-lucifer/seo-geo-agent-skills` and existing portfolio pages (verify `HTTP 200`).
- Verification checklist: `scripts/lint_questions.py` passes **12/12 banks (1,600 Qs)**, `npm run build` succeeds, zero CSP violations in browser console, Playwright desktop + mobile check (no horizontal overflow, light/dark toggle works), `#r=` share card round-trip works, `Flag question` URL opens valid GitHub Issue link, lazy JSON load fetches only the selected pillar bank.
