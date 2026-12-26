# SEO & Content Skill Diagnostic Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and publish a fast, zero-CDN, no-login 1,600-question SEO & Content Writing skill diagnostic at `https://infamous-lucifer.github.io/diagnostic/` with subagent-hardened questions, length-bias QA gating, lazy-loaded JSON banks, inline SVG analytics, `#r=` shareable result cards, GitHub Issue flagging, and quiet resource links to matching open-source skills and portfolio guides.

**Architecture:** Extract the 13 existing 100-question domains into isolated staging files (`scripts/staging/<sub-id>.json`) with zero text mutation, harden all 13 existing files + author 3 new 100-question Content Writing files using 16 parallel domain-specialist subagents (never regex/script prose rewrites), verify every file through a strict read-only linter (`scripts/lint_questions.py`), deterministically assemble the 12 final lazy-loaded JSON banks under `src/assets/diagnostic/banks/`, then build the Eleventy page (`src/diagnostic.njk`), scoped CSS (`diagnostic.css`), vanilla JS app (`app.js`), and quiet portfolio cross-links.

**Tech Stack:** Eleventy 3 (`@11ty/eleventy`), Nunjucks, vanilla HTML/CSS/JS + inline SVG, Python 3 (raw extraction, deterministic JSON assembly, read-only QA linting), Node Playwright (verification).

**Spec:** [docs/superpowers/specs/2026-12-26-skill-diagnostic-design.md](../specs/2026-12-26-skill-diagnostic-design.md)

## Global Constraints

- Exact target URL: `https://infamous-lucifer.github.io/diagnostic/` (`src/diagnostic.njk` inheriting `src/_includes/base.njk`).
- Zero Eleventy config changes required — place JS, CSS, `meta.json`, and `banks/*.json` under `src/assets/diagnostic/` (`.eleventy.js` already copies `src/assets`).
- CSP compliance (`base.njk`): `default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; script-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'none';` — no Tailwind Play CDN, no Chart.js CDN, no form POSTs.
- Data integrity & count: **2 tracks → 12 pillars → 1,600 questions** (`SEO`: 6 pillars / 900 Qs; `Content Writing`: 6 pillars / 700 Qs = 400 existing hardened + 300 new). Zero lost existing questions.
- Zero script-mutated question prose: Python scripts only extract raw JSON, validate metrics/schema, and deterministically merge 16 validated files into 12 pillar banks.
- Anti-bias linter thresholds (`scripts/lint_questions.py`):
  - Pillar-wide `correct == longest` (ties counted proportionally, strict longest checked) **≤ 32%** (target ~25%).
  - Per-question length ratio: `len(correct) / mean(len(wrong))` within **[0.80, 1.20]** (±20%).
  - Per-file answer index (`0..3`) distribution: each index between **18% and 32%**.
  - Zero empty/duplicate options, zero cartoon giveaway tells exclusive to wrong options.
- Plain-English copy, no "0–5 years" badge/label on-page, no "Hire me!" sales pitch inside quiz or results, light/dark `data-theme` parity.
- Flag-question repo target: `https://github.com/infamous-lucifer/infamous-lucifer.github.io/issues/new` (Issues verified enabled).
- Keep `localStorage` keys compatible with `seo_deep_diag_*`.

## Review Focus

1. **Length-bias / giveaway gaming:** Someone picking the longest option on every question must not score far above random chance (~25–32%) across any of the 12 banks, and option order is shuffled on every run (`scripts/lint_questions.py` + unit check in Task 7).
2. **Malformed or truncated `#r=` share hash:** Opening `/diagnostic/#r=garbage` or missing fields must never throw or blank the UI; it renders the normal launcher gracefully (tested in Task 7 Playwright check).
3. **Corrupt or legacy `localStorage`:** Legacy `seo_deep_diag_1300_v1` / `seo_deep_diag_sets_v1` payloads or broken JSON must never crash startup; startup safely falls back to clean state (tested in Task 7).
4. **Lazy-loading & CSP integrity:** Loading `/diagnostic/` fetches `meta.json` only (not all 12 banks); starting one pillar fetches only that pillar's JSON; zero CSP or console errors (verified via Playwright network/console assertions in Task 8).
5. **Baseline sampling & keyboard shortcut guards:** Quick 20-Q Track Baseline returns 20 unique questions spanning all 6 pillars of the track without duplicates, and keyboard shortcuts (`1–4`, `5`, `Enter`) ignore events when focused inside links/inputs or after the quiz finishes (tested in Task 7).

## File Structure

- Create: `scripts/extract_diagnostic_banks.py` — one-off raw extractor from source HTML → 13 staging files (`scripts/staging/<sub-id>.json`, 100 Qs each).
- Create: `scripts/lint_questions.py` — read-only QA gate checking schema, count, set balance, duplicates, answer-index balance, per-question ±20% length ratio, `correct == longest` ≤ 32%, and strawman tells.
- Create: `scripts/assemble_banks.py` — deterministic JSON merger combining 16 validated staging files → 12 final `src/assets/diagnostic/banks/*.json` files (no text mutation).
- Create: `tests/test_diagnostic_tooling.py` — `unittest`/`pytest` tests for `lint_questions.py` and `assemble_banks.py`.
- Create: `src/assets/diagnostic/meta.json` — tracks, 12 pillars, sub-domain metadata, GitHub Issue base URL, verified `seo-geo-agent-skills` & portfolio guide URLs.
- Create: `src/assets/diagnostic/banks/*.json` (12 files):
  - SEO: `onpage.json` (100), `tech-speed.json` (300), `offpage.json` (100), `local-ecom.json` (100), `geo.json` (100), `analytics.json` (200)
  - Writing: `writing-editorial.json` (200), `conversion-copy.json` (100), `content-ops.json` (100), `pr-outreach.json` (100), `ecommerce-copy.json` (100), `ghostwriting-media.json` (100)
- Create: `src/diagnostic.njk` — Eleventy page (`/diagnostic/index.html`) inheriting `base.njk`, semantic mount containers, SEO/OG metadata.
- Create: `src/assets/diagnostic/diagnostic.css` — scoped styles reusing `src/css/style.css` tokens for both light & dark themes, responsive down to 375px.
- Create: `src/assets/diagnostic/app.js` — vanilla JS state machine (launcher, lazy bank loader, baseline sampler, runtime option shuffler, quiz + keyboard shortcuts, study/exam modes, inline SVG chart, `#r=` share card codec, Flag-question URL builder, Markdown export, weak-area resource matcher, `localStorage` persistence).
- Create: `tests/verify_diagnostic_e2e.mjs` — Playwright check covering CSP/console, lazy-load network counts, full quiz flow, `#r=` round-trip + malformed `#r=`, corrupt `localStorage`, light/dark mode, and desktop (1440px) + mobile (390px) overflow.
- Modify: `src/sitemap.njk` — add `/diagnostic/` (`priority 0.9`).
- Modify: `src/llms.njk` — add `/diagnostic/` entry under Interactive Demos / Tools.
- Modify: `src/index.njk`, `src/skills.njk`, `src/technical-seo.njk`, `src/writing.njk` — quiet contextual links to `/diagnostic/` (top nav untouched).

---

### Task 1: Extraction Script, Read-Only Linter & Deterministic Assembler

**Files:**
- Create: `scripts/extract_diagnostic_banks.py`
- Create: `scripts/lint_questions.py`
- Create: `scripts/assemble_banks.py`
- Create: `tests/test_diagnostic_tooling.py`

**Interfaces:**
- Question record schema (used by all 16 subagents, `lint_questions.py`, `assemble_banks.py`, and `app.js`):
  ```json
  { "id": "TS001", "sub": "tech", "set": 1, "topic": "Crawl Budget", "q": "...", "o": ["...", "...", "...", "..."], "a": 2, "e": "..." }
  ```
- File wrapper schema: `{ "id": "<sub-or-pillar-id>", "questions": [ ... ] }`
- `lint_questions.py` CLI: `python3 scripts/lint_questions.py <path-or-dir> [--strict-count 100]` → prints per-file metrics (`count`, `strict_longest_pct`, `max_ratio`, `ratio_violations`, `answer_dist`, `tell_hits`, `schema_errors`) and exits `0` only if every file passes all gates; exits `1` with JSON/line-level offending IDs otherwise.
- `assemble_banks.py` CLI: `python3 scripts/assemble_banks.py <staging-dir> <out-dir>` → validates all 16 staging files exist (`100` Qs each) and writes the exact 12 pillar JSON files.

- [ ] **Step 1: Write failing unit tests in `tests/test_diagnostic_tooling.py`**

Tests to include (using `unittest` + `tempfile` — zero extra deps):
  - `test_lint_fails_on_longest_option_bias` (10 Qs where `correct` is 2× longer → exit `1`, reports `ratio_violations` and `strict_longest_pct > 32`).
  - `test_lint_fails_on_duplicate_options_and_bad_index` (duplicate option text or `a=4` → exit `1`).
  - `test_lint_fails_on_cartoon_tell_only_in_wrong_option` (wrong option containing `"purely by"`, `"hides what the product"`, `"three years ago with zero"` → flagged).
  - `test_lint_passes_balanced_clean_bank` (20 balanced Qs, varied lengths within ±20%, `strict_longest_pct <= 30`, balanced `a` indices `0..3` → exit `0`).
  - `test_assemble_merges_16_staging_files_into_12_banks` (mock 16 files × 2 Qs → outputs exact 12 filenames with expected merged counts: `tech-speed=6`, `analytics=4`, `writing-editorial=4`, others `=2`).

- [ ] **Step 2: Run tests to verify they fail**

Run: `python3 -m unittest tests/test_diagnostic_tooling.py -v`
Expected: FAIL (`ModuleNotFoundError` / missing scripts).

- [ ] **Step 3: Implement `scripts/extract_diagnostic_banks.py`, `scripts/lint_questions.py`, and `scripts/assemble_banks.py`**

  - `extract_diagnostic_banks.py <source-html> <staging-dir>`: parses `DOMAINS` (for `subtopics` label lookup) and `BANK` JSON verbatim via regex + `json.loads`, maps original `{id, d, s, p, q, o, a, e}` → `{id, sub, set, topic, q, o, a, e}` (zero prose mutation), writes 13 files `scripts/staging/<sub-id>.json` (`100` Qs each, `set` `1..5` × `20`).
  - `lint_questions.py`: pure read-only validator checking schema keys, non-empty strings, `len(o) == 4`, unique lowercased options, `a in {0,1,2,3}`, `set in {1,2,3,4,5}`, unique `id`, per-question `0.80 <= len(o[a]) / mean(other_lens) <= 1.20` (allow `±10` chars slack only for ultra-short numeric/syntax options `< 40` chars), pillar/file `strict_longest_pct <= 32.0`, per-index share within `[0.18, 0.32]`, and banned strawman regex hits exclusive to wrong options (words/phrases: `\bpurely\b`, `\bblindly\b`, `\balways ignore\b`, `\bnever test\b`, `\bzero [a-z]+ lookup\b`, `\bhides what the product\b`, `\bstuff(?:ing)? (?:the )?(?:keywords|every)\b`, `\bdelete the entire\b`, `\bpay(?:ing)? (?:google|ai)\b`). Outputs offending question IDs clearly so subagents fix only what fails.
  - `assemble_banks.py`: maps the 16 staging files cleanly into the 12 pillar JSON files defined in the spec (`{"pillar": "<id>", "questions": [...]}`).

- [ ] **Step 4: Run unit tests to verify they pass**

Run: `python3 -m unittest tests/test_diagnostic_tooling.py -v`
Expected: PASS (5/5).

- [ ] **Step 5: Run raw extraction and record baseline lint score**

Run: `python3 scripts/extract_diagnostic_banks.py "/Users/lucifer/.gemini/antigravity/brain/c35ff6be-9249-4802-be16-ada1f0e46316/.user_uploaded/media_1798258768967_e19cd703.html" scripts/staging && python3 scripts/lint_questions.py scripts/staging || true`
Expected: 13 files × 100 Qs extracted (`1,300` total); baseline lint fails with ~92–100% `strict_longest_pct` (proves gate catches the defect).

- [ ] **Step 6: Commit tooling**

```bash
git add -- scripts/extract_diagnostic_banks.py scripts/lint_questions.py scripts/assemble_banks.py tests/test_diagnostic_tooling.py
git commit -m "chore: add diagnostic extractor, read-only QA linter, and bank assembler" -- scripts/extract_diagnostic_banks.py scripts/lint_questions.py scripts/assemble_banks.py tests/test_diagnostic_tooling.py
```

*(Note: add `scripts/staging/` to `.gitignore` or leave untracked and delete after final assembly so no unhardened staging JSONs land in git.)*

---

### Task 2: Harden All 9 SEO Sub-Domains via Parallel Subagents (900 Qs)

**Files:**
- Modify (in isolated 1-subagent-per-file ownership): `scripts/staging/onpage.json`, `tech.json`, `cwv.json`, `wp.json`, `offpage.json`, `localecom.json`, `geo.json`, `gsc.json`, `ga4.json`

**Interfaces:**
- Consumes: Task 1 staging files + `scripts/lint_questions.py`.
- Produces: 9 hardened, lint-passing 100-question SEO JSON files.

Each subagent receives a strict editorial brief:
- Review all 100 questions in its single assigned file (`set` 1–5 × 20 Qs preserved).
- Keep sound technical stems/facts (fix any outdated or ambiguous wording so **only 1 option is defensibly correct**).
- Rewrite weak/obvious distractors into **realistic practitioner mistakes** (wrong diagnosis, outdated tactic, premature fix, metric confusion, reversed priority).
- Equalize all 4 options in length (within **±20%**, ideally ±12%), grammar, tone, and specificity — **zero** "longest = right" pattern (`strict_longest_pct` ~25%, must be ≤32%).
- Vary `a` across `0, 1, 2, 3` (~25 each).
- Ensure concise `e` explanation explains why `o[a]` wins AND why the most tempting distractor fails.
- Run `python3 scripts/lint_questions.py <assigned-file> --strict-count 100` itself and fix every flagged question until it exits `0` before reporting done.

- [ ] **Step 1: Dispatch Wave 1 (5 parallel subagents):** `onpage.json`, `tech.json`, `cwv.json`, `wp.json`, `offpage.json`.
- [ ] **Step 2: Dispatch Wave 2 (4 parallel subagents):** `localecom.json`, `geo.json`, `gsc.json`, `ga4.json`.
- [ ] **Step 3: Run linter across all 9 SEO files**

Run: `python3 scripts/lint_questions.py scripts/staging/onpage.json scripts/staging/tech.json scripts/staging/cwv.json scripts/staging/wp.json scripts/staging/offpage.json scripts/staging/localecom.json scripts/staging/geo.json scripts/staging/gsc.json scripts/staging/ga4.json --strict-count 100`
Expected: PASS (exit `0`, 900 Qs, every file `strict_longest_pct <= 32%`). Send any failing IDs back to that file's subagent until exit `0`.

---

### Task 3: Harden 4 Existing Writing Sub-Domains & Author 3 New Writing Pillars via Parallel Subagents (700 Qs)

**Files:**
- Modify (4 existing): `scripts/staging/writing.json`, `b2bwrite.json`, `copywrite.json`, `ops.json`
- Create (3 new): `scripts/staging/pr-outreach.json`, `ecommerce-copy.json`, `ghostwriting-media.json`

**Interfaces:**
- Consumes: `scripts/lint_questions.py` + exact 10-subtopic scope per new pillar from Spec §5.1.
- Produces: 7 hardened/new, lint-passing 100-question Content Writing JSON files (`700` Qs).

Exact ID prefixes for the 3 new pillars:
- `pr-outreach.json` (`PR001`–`PR100`, `sub: "pr-outreach"`, 5 sets × 20 across the 10 PR & Media Outreach subtopics: journalist pitch emails, press releases, digital PR angles, reactive/HARO quotes, data-story framing, embargo/follow-up etiquette, spokesperson prep, crisis/correction statements, media kit copy, attribution & link expectations).
- `ecommerce-copy.json` (`EC001`–`EC100`, `sub: "ecommerce-copy"`, 5 sets × 20 across the 10 E-Commerce & Product Copy subtopics: PDP titles & benefit hierarchy, specs-to-outcomes, category/collection copy, comparison tables, sizing/buyer-objection copy, marketplace listings, review-mining & VoC, bundle/cross-sell microcopy, abandoned-cart/post-purchase copy, seasonal/promo integrity).
- `ghostwriting-media.json` (`GM001`–`GM100`, `sub: "ghostwriting-media"`, 5 sets × 20 across the 10 Ghostwriting & Multimedia subtopics: executive voice capture, interview-to-essay translation, LinkedIn/X POV structure, newsletter voice & retention, YouTube retention hooks & scripts, short-form vertical scripts, podcast intros/show notes/ad reads, webinar/deck narrative scripting, cross-channel repurposing without AI sameness, client sign-off & confidentiality).

- [ ] **Step 1: Dispatch Wave 3 (4 parallel subagents hardening existing Writing files):** `writing.json`, `b2bwrite.json`, `copywrite.json`, `ops.json`.
- [ ] **Step 2: Dispatch Wave 4 (3 parallel subagents authoring new Writing pillars):** `pr-outreach.json`, `ecommerce-copy.json`, `ghostwriting-media.json`.
- [ ] **Step 3: Run linter across all 7 Writing files**

Run: `python3 scripts/lint_questions.py scripts/staging/writing.json scripts/staging/b2bwrite.json scripts/staging/copywrite.json scripts/staging/ops.json scripts/staging/pr-outreach.json scripts/staging/ecommerce-copy.json scripts/staging/ghostwriting-media.json --strict-count 100`
Expected: PASS (exit `0`, 700 Qs, every file `strict_longest_pct <= 32%`). Send any failing IDs back to the owning subagent until exit `0`.

---

### Task 4: Assemble 12 Final Pillar Banks & Create Verified `meta.json`

**Files:**
- Create: `src/assets/diagnostic/banks/*.json` (12 files via `assemble_banks.py`)
- Create: `src/assets/diagnostic/meta.json`

**Interfaces:**
- Produces:
  - `src/assets/diagnostic/banks/<pillar-id>.json`: `{ "pillar": "<id>", "questions": [...] }`
  - `src/assets/diagnostic/meta.json`:
    ```json
    {
      "version": 1,
      "issueRepoUrl": "https://github.com/infamous-lucifer/infamous-lucifer.github.io/issues/new",
      "tracks": [
        { "id": "seo", "name": "SEO", "summary": "...", "pillars": ["onpage", "tech-speed", "offpage", "local-ecom", "geo", "analytics"] },
        { "id": "writing", "name": "Content Writing", "summary": "...", "pillars": ["writing-editorial", "conversion-copy", "content-ops", "pr-outreach", "ecommerce-copy", "ghostwriting-media"] }
      ],
      "pillars": [
        {
          "id": "geo", "track": "seo", "name": "GEO & AI Search", "short": "GEO & AI", "desc": "...", "count": 100,
          "subdomains": [{ "id": "geo", "name": "GEO & AI Search", "count": 100 }],
          "resources": [
            { "label": "AI Visibility Audit skill", "url": "https://github.com/infamous-lucifer/seo-geo-agent-skills/blob/main/skills/seo-and-geo-audits/ai-visibility-audit/SKILL.md" },
            { "label": "Technical SEO & AI Crawler Checks", "url": "/technical-seo/" }
          ]
        }
      ]
    }
    ```

- [ ] **Step 1: Assemble the 12 pillar banks**

Run: `python3 scripts/assemble_banks.py scripts/staging src/assets/diagnostic/banks && python3 scripts/lint_questions.py src/assets/diagnostic/banks`
Expected: 12 banks, `1,600` total questions, exit `0`.

- [ ] **Step 2: Author `src/assets/diagnostic/meta.json` with verified live URLs**

Verify every `github.com/infamous-lucifer/seo-geo-agent-skills/...` path exists in `/Users/lucifer/Desktop/seo-geo-agent-skills/skills/` (all 24 checked during planning) and every internal portfolio path exists (`/technical-seo/`, `/writing/`, `/systems/`, `/skills/`, `/demos/seo-geo-topic-map/`, `/demos/geo-audit-deck/`, `/demos/pseo-cro-teardown/`).

- [ ] **Step 3: Remove temporary `scripts/staging/` and commit 12 banks + `meta.json`**

Run: `rm -rf scripts/staging && git add -- src/assets/diagnostic/meta.json src/assets/diagnostic/banks && git commit -m "feat(diagnostic): add 12 hardened question banks (1,600 Qs) and metadata" -- src/assets/diagnostic/meta.json src/assets/diagnostic/banks`

*(Also verify `curl -sI` HTTP 200 on external GitHub skill URLs during Task 8.)*

---

### Task 5: Build Eleventy Diagnostic Page & Scoped Theme-Matched Styles

**Files:**
- Create: `src/diagnostic.njk`
- Create: `src/assets/diagnostic/diagnostic.css`

**Interfaces:**
- Consumes: `src/_includes/base.njk`, `src/css/style.css` CSS variables (`--bg`, `--surface`, `--surface-alt`, `--text`, `--muted`, `--border`, `--accent`, `--accent-soft`, `--serif`, `--sans`).
- Produces: `/diagnostic/index.html` with `<div id="diag-app" data-meta="/assets/diagnostic/meta.json" data-banks="/assets/diagnostic/banks/"></div>`, `<noscript>` fallback, and `<script src="/assets/diagnostic/app.js" defer></script>`.

- [ ] **Step 1: Create `src/diagnostic.njk`**

Front matter: `layout: base.njk`, `title: SEO & Content Skill Diagnostic`, `metaTitle: Free SEO & Content Writing Skill Diagnostic | Akshat Singh`, `description: Free, no-login practical diagnostic across SEO and Content Writing with blind-spot tracking, instant explanations, and shareable scorecards.` — compact hero matching site hero height/style (eyebrow `INTERACTIVE DIAGNOSTIC • NO LOGIN REQUIRED`, serif H1, concise plain-English intro with **zero** "0–5 years" label and **zero** sales pitch), then `#diag-app` mount point.

- [ ] **Step 2: Create `src/assets/diagnostic/diagnostic.css`**

Styles strictly scoped under `.diag-*` reusing `style.css` CSS vars for seamless light/dark mode parity (`[data-theme="dark"]` contrast checked), crisp card grids (`2`-col tracks, responsive `3/2/1`-col pillars), accessible focus rings, clear option states (selected, correct, wrong, blind-spot), subtle "Flag question" link, inline SVG horizontal bar chart styling, shared scorecard view, and mobile layout at `390px` with zero horizontal overflow.

- [ ] **Step 3: Build check**

Run: `npm run build && ls -la _site/diagnostic/index.html _site/assets/diagnostic/diagnostic.css _site/assets/diagnostic/banks/`
Expected: Eleventy builds cleanly with 12 banks copied to `_site/assets/diagnostic/banks/`.

- [ ] **Step 4: Commit page & stylesheet**

```bash
git add -- src/diagnostic.njk src/assets/diagnostic/diagnostic.css
git commit -m "feat(diagnostic): add /diagnostic/ page template and theme-matched styles" -- src/diagnostic.njk src/assets/diagnostic/diagnostic.css
```

---

### Task 6: Implement Diagnostic App (`src/assets/diagnostic/app.js`)

**Files:**
- Create: `src/assets/diagnostic/app.js`

**Interfaces:**
- Consumes: `meta.json`, lazy-fetched `banks/<pillar-id>.json`, DOM `#diag-app`.
- Pure helper exports (attached gently via `globalThis.__DIAG_TEST__` ONLY or tested via Node `vm`/module wrapper so Task 7 unit-tests them cleanly without breaking browser execution):
  - `shuffleOptions(question, seed)` → `{ ...question, o: shuffledOpts, a: newCorrectIndex }` (deterministic for given seed, never mutates source)
  - `sampleBaseline(questionsByPillar, totalCount = 20)` → array of `totalCount` unique questions balanced across the track's pillars (e.g. `4,4,3,3,3,3` = `20`)
  - `encodeSharePayload(summary)` / `decodeSharePayload(hashStr)` → URL-safe base64 `#r=...`; returns `null` on invalid/missing/oversized/malformed input
  - `buildFlagUrl(repoUrl, question, pillarName)` → safe GitHub Issue `issues/new?title=...&body=...` URL
  - `safeReadStorage(key, fallback)` → wrapped `JSON.parse` returning `fallback` on corrupt JSON or wrong shape
- Interactive views rendered purely with `textContent` / safe DOM builders (no unsanitized `innerHTML` injection from `#r=` payloads or JSON strings!):
  1. **Track Launcher:** Resume banner if unfinished session in `seo_deep_diag_1300_v1` (validated cleanly against new schema), 2 clean track cards (`SEO` · 6 pillars / 900 Qs, `Content Writing` · 6 pillars / 700 Qs).
  2. **Track View:** 6 pillar cards with saved progress indicator (`seo_deep_diag_sets_v1`), **Quick 20-Q Track Baseline** button (fetches track's 6 banks on click, cached in memory), back button.
  3. **Pillar View:** `Study Mode` vs. `Strict Exam` toggle, sub-topic filter pills (for merged pillars: `tech-speed`, `analytics`, `writing-editorial`), **Quick 20-Q Pillar Mix** + **5 non-overlapping 20-Q sets** per sub-domain with saved best score.
  4. **Quiz View:** Progress bar, pillar/set label, **"Flag question"** (`target="_blank" rel="noopener"`), 4 runtime-shuffled options (`1–4`), **"I Don't Know (Blind Spot)"** (`5`), `Next` / `Finish` (`Enter`), Study Mode immediate explanation, Save & Exit button. Keyboard handler ignores `INPUT`/`TEXTAREA`/`SELECT`/`BUTTON` focus when needed (`Enter` won't double-submit focused buttons) and stops when quiz ends.
  5. **Results View:** Accuracy %, Correct / Misconceptions / Blind Spots counts, **inline SVG horizontal bar chart** by sub-topic, **Drill Missed & Blind Spots**, **Copy Shareable Link** (`#r=...`), **Copy / Download Markdown Report**, **"Resources for your weak areas"** (shown only for sub-topics/pillars `< 75%` or with ≥1 blind spot, strictly educational links from `meta.json`), filterable review (`All` / `Missed` / `Blind Spots` / `Correct`).
  6. **Shared Scorecard View (`#r=...`):** Read-only summary card rendered from validated hash payload + `"Take this diagnostic yourself"` button (clears hash and opens launcher).

- [ ] **Step 1: Write `src/assets/diagnostic/app.js`** (clean IIFE with pure helper functions, memory cache for fetched banks, safe DOM rendering, zero external dependencies).
- [ ] **Step 2: Syntax & build check**

Run: `node --check src/assets/diagnostic/app.js && npm run build`
Expected: PASS (exit `0`).

- [ ] **Step 3: Commit `app.js`**

```bash
git add -- src/assets/diagnostic/app.js
git commit -m "feat(diagnostic): implement launcher, quiz, shuffle, SVG chart, share card, and flag links" -- src/assets/diagnostic/app.js
```

---

### Task 7: Unit & Playwright E2E Verification Suite

**Files:**
- Create: `tests/verify_diagnostic_e2e.mjs`

**Review Focus coverage (all 5 lines pinned):**
- Line 1 (length bias + shuffle): `lint_questions.py` across all 12 banks + test verifying `shuffleOptions()` preserves right answer text across all 4 slots.
- Line 2 (malformed `#r=`): Playwright navigates to `/diagnostic/#r=!!!invalid!!!` and `/diagnostic/#r=eyJiYWQiOnRydWV9` → verifies zero console errors and launcher renders normally.
- Line 3 (corrupt `localStorage`): Playwright seeds `seo_deep_diag_1300_v1` = `"{broken"` and `seo_deep_diag_sets_v1` = `"[]"` before load → verifies zero errors and launcher renders cleanly.
- Line 4 (lazy load + CSP): Playwright asserts initial load requests **0** files under `/assets/diagnostic/banks/`; picking `GEO & AI Search` requests **exactly 1** bank (`geo.json`); zero CSP / console / pageerror events.
- Line 5 (baseline sampling + keyboard guards): Verify `sampleBaseline()` returns 20 unique IDs spanning all 6 pillars of a track; Playwright verifies `1–5` / `Enter` complete a question, stop firing on results screen, and `Flag question` href matches `https://github.com/infamous-lucifer/infamous-lucifer.github.io/issues/new?...`.

- [ ] **Step 1: Write `tests/verify_diagnostic_e2e.mjs`** (starts a tiny in-process static server serving `_site/` on an ephemeral port, uses global Playwright `/opt/homebrew/lib/node_modules/playwright`, asserts desktop `1440×900` + mobile `390×844` zero horizontal overflow in both light & dark modes, saves 2 quick screenshots to scratch for visual inspection).
- [ ] **Step 2: Run full QA gate**

Run: `python3 -m unittest tests/test_diagnostic_tooling.py -v && python3 scripts/lint_questions.py src/assets/diagnostic/banks && npm run build && node tests/verify_diagnostic_e2e.mjs`
Expected: ALL unit tests PASS, `12/12` banks PASS (`1,600` Qs), Eleventy build PASS, Playwright E2E PASS with `{ errs: [], csp: [], overflow: [] }`.

- [ ] **Step 3: Visually inspect desktop/mobile screenshots** using `read_file` to verify contrast, spacing, SVG bar alignment, and dark mode polish. Fix any visual defects discovered.
- [ ] **Step 4: Commit verification script (and any visual fixes)**

```bash
git add -- tests/verify_diagnostic_e2e.mjs
git commit -m "test(diagnostic): add unit checks and Playwright E2E verification" -- tests/verify_diagnostic_e2e.mjs
```

---

### Task 8: Portfolio Cross-Links, Sitemap, `llms.txt` & Live Push Verification

**Files:**
- Modify: `src/sitemap.njk` — add `/diagnostic/` (`monthly`, `0.9`).
- Modify: `src/llms.njk` — add `/diagnostic/` under Interactive Demos / Tools.
- Modify: `src/index.njk`, `src/skills.njk`, `src/technical-seo.njk`, `src/writing.njk` — add concise, plain-English contextual links to `/diagnostic/` (no top nav clutter, no salesy callouts).

- [ ] **Step 1: Update `src/sitemap.njk`, `src/llms.njk`, `src/index.njk`, `src/skills.njk`, `src/technical-seo.njk`, `src/writing.njk`**
- [ ] **Step 2: Verify every external resource URL in `meta.json` returns HTTP 200**

Run a quick Python `HEAD`/`GET` check over all unique URLs in `src/assets/diagnostic/meta.json` (`github.com/...` + local `_site/` routes).
Expected: All `200`.

- [ ] **Step 3: Final build, E2E check, commit & push**

Run: `npm run build && node tests/verify_diagnostic_e2e.mjs && git status`
Commit portfolio links cleanly, push to `origin main`, wait for GitHub Pages deploy, and verify `HTTP 200` on `https://infamous-lucifer.github.io/diagnostic/`, `/assets/diagnostic/meta.json`, and sample bank JSONs.
