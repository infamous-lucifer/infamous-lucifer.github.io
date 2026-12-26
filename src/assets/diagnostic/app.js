(function () {
  'use strict';

  const SESSION_KEY = 'seo_deep_diag_1300_v1';
  const SETS_KEY = 'seo_deep_diag_sets_v1';
  const DEFAULT_REPO_URL = 'https://github.com/infamous-lucifer/infamous-lucifer.github.io/issues/new';
  const MAX_SHARE_HASH_LEN = 4096;
  const MAX_FLAG_URL_LEN = 1800;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  /* ------------------------------------------------------------------------
   * Pure helpers (exported on globalThis.__DIAG_HELPERS__ for tests)
   * --------------------------------------------------------------------- */

  function isPlainObject(val) {
    return val !== null && typeof val === 'object' && !Array.isArray(val);
  }

  function hashSeed(seed) {
    if (typeof seed === 'number' && Number.isFinite(seed)) {
      return (seed >>> 0) || 1;
    }
    const str = String(seed == null ? 'diag' : seed);
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) || 1;
  }

  function createRng(seed) {
    let state = hashSeed(seed);
    return function next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function freshSeed() {
    try {
      if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        const buf = new Uint32Array(1);
        crypto.getRandomValues(buf);
        return buf[0] || 1;
      }
    } catch (_) {
      // Ignore crypto unavailability
    }
    return Math.floor(Math.random() * 1e9) + 1;
  }

  function fisherYates(arr, rng) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function shuffleOptions(question, seed) {
    if (!isPlainObject(question) || !Array.isArray(question.o) || question.o.length === 0) {
      throw new TypeError('shuffleOptions expects a question object with a non-empty options array.');
    }
    const rng = createRng(seed === undefined ? freshSeed() : seed);
    const indices = question.o.map((_, idx) => idx);
    const shuffledIndices = fisherYates(indices, rng);
    const shuffledOpts = shuffledIndices.map((idx) => question.o[idx]);
    const newCorrectIndex = shuffledIndices.indexOf(question.a);
    return {
      ...question,
      o: shuffledOpts,
      a: newCorrectIndex
    };
  }

  const CONCEPT_GROUPS = [
    ['disavow', /\b(disavow|toxic score|toxic link|unnatural links?)\b/i],
    ['image-text', /\b(text.{0,24}(image|jpg|png|graphic|banner)|infographic text|trapped.{0,20}image)\b/i],
    ['alt-text', /\b(alt text|alt attribute|decorative icon)\b/i],
    ['canonical', /\b(canonical|rel=.?canonical|self-referencing)\b/i],
    ['hreflang', /\b(hreflang|x-default)\b/i],
    ['robots-noindex', /\b(robots\.txt|disallow|noindex|x-robots-tag)\b/i],
    ['sitemap', /\b(xml sitemap|sitemap\.xml|sitemap index)\b/i],
    ['redirect', /\b(301|302|307|308|redirect chain|meta refresh)\b/i],
    ['cwv-lcp', /\b(lcp|largest contentful paint|fetchpriority|hero image.*lazy)\b/i],
    ['cwv-inp', /\b(inp|interaction to next paint|first input delay|\bfid\b|\btbt\b)\b/i],
    ['cwv-cls', /\b(cls|cumulative layout shift|layout shift|aspect-ratio)\b/i],
    ['ai-crawlers', /\b(oai-searchbot|gptbot|claude-searchbot|claudebot|google-extended|perplexitybot)\b/i],
    ['llms-txt', /\bllms\.txt\b/i],
    ['gsc-fresh', /\b(dotted line|1.?3 days|freshness|anonymized.{0,12}quer)\b/i],
    ['ga4-utm', /\b(utm_|internal.{0,15}utm|default channel group|last non-direct)\b/i],
    ['ga4-engaged', /\b(engaged session|engagement rate|key event)\b/i],
    ['embargo', /\b(embargo|exclusive.{0,20}(reporter|pitch|outlet))\b/i],
    ['scarcity', /\b(countdown timer|fake urgency|scarcity|reference pricing)\b/i],
    ['newsletter-deliver', /\b(preheader|preview text|sender reputation|prune.{0,12}subscrib)\b/i],
    ['yt-hook', /\b(first.{0,12}(10|30) seconds|retention.{0,15}(hook|graph|cliff)|logo stinger)\b/i],
    ['nda-approval', /\b(nda|written approval|sign-off|confidential)\b/i]
  ];

  function getConceptTags(q) {
    const tags = [];
    if (!q || typeof q !== 'object') return tags;
    const text = String(q.q || '') + ' ' + String((Array.isArray(q.o) && q.o[q.a]) || '');
    for (let i = 0; i < CONCEPT_GROUPS.length; i += 1) {
      if (CONCEPT_GROUPS[i][1].test(text)) {
        tags.push(CONCEPT_GROUPS[i][0]);
      }
    }
    return tags;
  }

  function sampleBaseline(questionsByPillar, totalCount = 20, seed) {
    const target = Number.isInteger(totalCount) && totalCount > 0 ? totalCount : 20;
    const rng = createRng(seed === undefined ? freshSeed() : seed);

    let entries = [];
    if (questionsByPillar instanceof Map) {
      entries = Array.from(questionsByPillar.entries());
    } else if (Array.isArray(questionsByPillar)) {
      entries = questionsByPillar.map((list, idx) => [String(idx), list]);
    } else if (isPlainObject(questionsByPillar)) {
      entries = Object.keys(questionsByPillar).map((key) => [key, questionsByPillar[key]]);
    } else {
      return [];
    }

    const pools = entries
      .filter(([, list]) => Array.isArray(list) && list.length > 0)
      .map(([pillarKey, list]) => {
        const shuffled = fisherYates(list, rng);
        return {
          key: pillarKey,
          items: shuffled.map((q) => (isPlainObject(q) && !q.pillarId ? { ...q, pillarId: pillarKey } : { ...q })),
          cursor: 0
        };
      });

    if (pools.length === 0) {
      return [];
    }

    const orderedPools = fisherYates(pools, rng);
    const baseQuota = Math.floor(target / orderedPools.length);
    let remainder = target % orderedPools.length;
    const quotas = orderedPools.map(() => {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      return baseQuota + extra;
    });

    const seenIds = new Set();
    const seenTopics = new Set();
    const seenConcepts = new Set();
    const picked = [];

    function takeUnique(pool, strictDedupe) {
      const start = strictDedupe ? 0 : pool.cursor;
      for (let idx = start; idx < pool.items.length; idx += 1) {
        const candidate = pool.items[idx];
        const uid = candidate && candidate.id != null ? String(candidate.id) : null;
        if (uid !== null && seenIds.has(uid)) continue;

        if (strictDedupe) {
          const topicKey = String(candidate.topic || '').trim().toLowerCase();
          if (topicKey && seenTopics.has(topicKey)) continue;
          const tags = getConceptTags(candidate);
          if (tags.some((t) => seenConcepts.has(t))) continue;
          for (let j = 0; j < tags.length; j += 1) seenConcepts.add(tags[j]);
          if (topicKey) seenTopics.add(topicKey);
        }

        if (uid !== null) seenIds.add(uid);
        if (!strictDedupe) pool.cursor = idx + 1;
        return candidate;
      }
      if (!strictDedupe) pool.cursor = pool.items.length;
      return null;
    }

    // Pass 1: satisfy balanced per-pillar quotas with strict topic & concept deduplication
    for (let i = 0; i < orderedPools.length && picked.length < target; i += 1) {
      let taken = 0;
      while (taken < quotas[i] && picked.length < target) {
        const item = takeUnique(orderedPools[i], true);
        if (!item) break;
        picked.push(item);
        taken += 1;
      }
    }

    // Pass 2: backfill remaining slots round-robin while still deduping concepts
    let madeProgress = true;
    while (picked.length < target && madeProgress) {
      madeProgress = false;
      for (let i = 0; i < orderedPools.length && picked.length < target; i += 1) {
        const item = takeUnique(orderedPools[i], true);
        if (item) {
          picked.push(item);
          madeProgress = true;
        }
      }
    }

    // Pass 3: only if pool is too small for strict dedupe, fill unique IDs
    madeProgress = true;
    while (picked.length < target && madeProgress) {
      madeProgress = false;
      for (let i = 0; i < orderedPools.length && picked.length < target; i += 1) {
        const item = takeUnique(orderedPools[i], false);
        if (item) {
          picked.push(item);
          madeProgress = true;
        }
      }
    }

    return fisherYates(picked, rng);
  }

  function bytesToBase64Url(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    const b64 = typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function base64UrlToBytes(token) {
    const padded = token.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const full = padded + '='.repeat(padLen);
    if (typeof atob === 'function') {
      const binary = atob(full);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return bytes;
    }
    const buf = Buffer.from(full, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }

  function utf8Encode(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    return new Uint8Array(Buffer.from(str, 'utf8'));
  }

  function utf8Decode(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    }
    return Buffer.from(bytes).toString('utf8');
  }

  function encodeSharePayload(summary) {
    if (!isPlainObject(summary)) {
      throw new TypeError('encodeSharePayload expects a summary object.');
    }
    const correct = Number(summary.correct);
    const wrong = Number(summary.wrong);
    const blind = Number(summary.blind);
    const total = Number(summary.total);

    if (
      !Number.isInteger(correct) || correct < 0 ||
      !Number.isInteger(wrong) || wrong < 0 ||
      !Number.isInteger(blind) || blind < 0 ||
      !Number.isInteger(total) || total <= 0 ||
      correct + wrong + blind !== total
    ) {
      throw new RangeError('Share payload counts must be non-negative integers summing to total > 0.');
    }

    const mode = summary.mode === 'exam' ? 'exam' : 'study';
    const label = String(summary.label || 'Skill Diagnostic').trim().slice(0, 80) || 'Skill Diagnostic';
    const ts = Number.isInteger(summary.ts) && summary.ts >= 0 ? summary.ts : Date.now();
    const rawSubs = Array.isArray(summary.subs) ? summary.subs.slice(0, 12) : [];
    const subs = [];
    for (let i = 0; i < rawSubs.length; i += 1) {
      const s = rawSubs[i];
      if (!isPlainObject(s)) continue;
      const name = String(s.name || '').trim().slice(0, 48);
      if (!name) continue;
      const sTotal = Number(s.total);
      const sCorrect = Number(s.correct);
      const sWrong = Number(s.wrong);
      const sBlind = Number(s.blind);
      const pct = Number.isFinite(Number(s.pct))
        ? Math.max(0, Math.min(100, Math.round(Number(s.pct))))
        : (Number.isInteger(sTotal) && sTotal > 0 && Number.isInteger(sCorrect)
            ? Math.max(0, Math.min(100, Math.round((sCorrect / sTotal) * 100)))
            : 0);
      if (
        Number.isInteger(sTotal) && sTotal > 0 &&
        Number.isInteger(sCorrect) && sCorrect >= 0 &&
        Number.isInteger(sWrong) && sWrong >= 0 &&
        Number.isInteger(sBlind) && sBlind >= 0 &&
        sCorrect + sWrong + sBlind === sTotal
      ) {
        subs.push({ name, pct, correct: sCorrect, wrong: sWrong, blind: sBlind, total: sTotal });
      } else {
        subs.push({ name, pct });
      }
    }

    const payload = { v: 1, label, mode, ts, correct, wrong, blind, total, subs };
    const token = bytesToBase64Url(utf8Encode(JSON.stringify(payload)));
    const hash = '#r=' + token;
    if (hash.length > MAX_SHARE_HASH_LEN) {
      // Drop verbose per-sub counts first if payload is unusually long
      const compactSubs = subs.map((s) => ({ name: s.name.slice(0, 28), pct: s.pct }));
      const compact = { v: 1, label: label.slice(0, 48), mode, ts, correct, wrong, blind, total, subs: compactSubs };
      const compactHash = '#r=' + bytesToBase64Url(utf8Encode(JSON.stringify(compact)));
      if (compactHash.length > MAX_SHARE_HASH_LEN) {
        const minimal = { v: 1, label: label.slice(0, 48), mode, ts, correct, wrong, blind, total, subs: [] };
        return '#r=' + bytesToBase64Url(utf8Encode(JSON.stringify(minimal)));
      }
      return compactHash;
    }
    return hash;
  }

  function decodeSharePayload(hashStr) {
    if (typeof hashStr !== 'string' || hashStr.length === 0 || hashStr.length > MAX_SHARE_HASH_LEN) {
      return null;
    }
    const match = /^#?r=([A-Za-z0-9\-_]+)$/.exec(hashStr.trim());
    if (!match) {
      return null;
    }
    try {
      const jsonText = utf8Decode(base64UrlToBytes(match[1]));
      const data = JSON.parse(jsonText);
      if (!isPlainObject(data) || data.v !== 1) return null;

      if (typeof data.label !== 'string') return null;
      const label = data.label.trim();
      if (!label || label.length > 100) return null;

      if (data.mode !== 'study' && data.mode !== 'exam') return null;

      if (!Number.isInteger(data.ts) || data.ts < 0 || data.ts > 9e15) return null;

      const { correct, wrong, blind, total } = data;
      if (
        !Number.isInteger(correct) || correct < 0 ||
        !Number.isInteger(wrong) || wrong < 0 ||
        !Number.isInteger(blind) || blind < 0 ||
        !Number.isInteger(total) || total <= 0 || total > 10000 ||
        correct + wrong + blind !== total
      ) {
        return null;
      }

      if (!Array.isArray(data.subs) || data.subs.length > 24) return null;
      const subs = [];
      for (let i = 0; i < data.subs.length; i += 1) {
        const s = data.subs[i];
        if (!isPlainObject(s)) return null;
        if (typeof s.name !== 'string') return null;
        const name = s.name.trim();
        if (!name || name.length > 64) return null;
        if (!Number.isInteger(s.pct) || s.pct < 0 || s.pct > 100) return null;

        const hasAnyCount = 'correct' in s || 'wrong' in s || 'blind' in s || 'total' in s;
        if (hasAnyCount) {
          if (
            !Number.isInteger(s.correct) || s.correct < 0 ||
            !Number.isInteger(s.wrong) || s.wrong < 0 ||
            !Number.isInteger(s.blind) || s.blind < 0 ||
            !Number.isInteger(s.total) || s.total <= 0 || s.total > total ||
            s.correct + s.wrong + s.blind !== s.total
          ) {
            return null;
          }
          subs.push({
            name,
            pct: s.pct,
            correct: s.correct,
            wrong: s.wrong,
            blind: s.blind,
            total: s.total
          });
        } else {
          subs.push({ name, pct: s.pct });
        }
      }

      return {
        v: 1,
        label,
        mode: data.mode,
        ts: data.ts,
        correct,
        wrong,
        blind,
        total,
        subs
      };
    } catch (_) {
      return null;
    }
  }

  function sanitizeHref(rawUrl, allowRelative) {
    if (typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;
    if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
      return trimmed;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  function buildFlagUrl(repoUrl, question, pillarName) {
    const safeBase = sanitizeHref(repoUrl, false) || DEFAULT_REPO_URL;
    const q = isPlainObject(question) ? question : {};
    const id = String(q.id || 'UNKNOWN').trim().slice(0, 32) || 'UNKNOWN';
    const pillar = String(pillarName || q.pillarName || 'Diagnostic').trim().slice(0, 80) || 'Diagnostic';
    const topic = String(q.topic || q.subName || q.sub || 'General').trim().slice(0, 80) || 'General';
    const rawPrompt = String(q.q || '').replace(/\s+/g, ' ').trim();
    let snippet = rawPrompt.slice(0, 160);
    if (rawPrompt.length > 160) {
      snippet += '...';
    }

    const title = ('[Diagnostic Flag] ' + id + ' - ' + pillar).slice(0, 120);

    function makeUrl(promptPart) {
      const url = new URL(safeBase);
      const bodyLines = [
        '**Question ID:** ' + id,
        '**Pillar:** ' + pillar,
        '**Topic:** ' + topic,
        '**Prompt snippet:** ' + (promptPart || '(none)'),
        '',
        '**What seems inaccurate, outdated, or ambiguous?**',
        '- '
      ];
      url.searchParams.set('title', title);
      url.searchParams.set('body', bodyLines.join('\n'));
      return url.toString();
    }

    let result = makeUrl(snippet);
    if (result.length > MAX_FLAG_URL_LEN && snippet.length > 60) {
      snippet = rawPrompt.slice(0, 60) + '...';
      result = makeUrl(snippet);
    }
    return result;
  }

  function safeReadStorage(key, fallback, validator) {
    try {
      if (typeof localStorage === 'undefined' || localStorage === null) {
        return fallback;
      }
      const raw = localStorage.getItem(key);
      if (raw === null || raw === undefined) {
        return fallback;
      }
      const parsed = JSON.parse(raw);
      if (typeof validator === 'function') {
        return validator(parsed) ? parsed : fallback;
      }
      if (Array.isArray(fallback) && !Array.isArray(parsed)) {
        return fallback;
      }
      if (isPlainObject(fallback) && !isPlainObject(parsed)) {
        return fallback;
      }
      return parsed;
    } catch (_) {
      return fallback;
    }
  }

  function safeWriteStorage(key, value) {
    try {
      if (typeof localStorage === 'undefined' || localStorage === null) {
        return false;
      }
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function safeRemoveStorage(key) {
    try {
      if (typeof localStorage === 'undefined' || localStorage === null) {
        return false;
      }
      localStorage.removeItem(key);
      return true;
    } catch (_) {
      return false;
    }
  }

  function isValidQuestion(q) {
    if (!isPlainObject(q)) return false;
    if (typeof q.q !== 'string' || !q.q.trim()) return false;
    if (!Array.isArray(q.o) || q.o.length !== 4) return false;
    for (let i = 0; i < 4; i += 1) {
      if (typeof q.o[i] !== 'string' || !q.o[i].trim()) return false;
    }
    if (!Number.isInteger(q.a) || q.a < 0 || q.a > 3) return false;
    if (typeof q.e !== 'string') return false;
    return true;
  }

  function isValidSession(s) {
    if (!isPlainObject(s)) return false;
    if (s.v !== 1) return false;
    if (s.kind !== 'set' && s.kind !== 'pillar-mix' && s.kind !== 'track-baseline' && s.kind !== 'combined-baseline' && s.kind !== 'drill') {
      return false;
    }
    if (s.mode !== 'study' && s.mode !== 'exam') return false;
    if (typeof s.label !== 'string' || !s.label.trim()) return false;
    if (!Number.isFinite(s.seed)) return false;
    if (!Array.isArray(s.questions) || s.questions.length === 0 || s.questions.length > 500) return false;
    if (!Array.isArray(s.answers) || s.answers.length !== s.questions.length) return false;
    if (!Number.isInteger(s.index) || s.index < 0 || s.index >= s.questions.length) return false;
    for (let i = 0; i < s.questions.length; i += 1) {
      if (!isValidQuestion(s.questions[i])) return false;
      const ans = s.answers[i];
      if (ans !== null && ans !== 'blind' && !(Number.isInteger(ans) && ans >= 0 && ans <= 3)) {
        return false;
      }
    }
    return true;
  }

  function isValidSetsMap(obj) {
    return isPlainObject(obj);
  }

  function readSetsProgress() {
    const raw = safeReadStorage(SETS_KEY, {}, isValidSetsMap);
    const clean = {};
    const keys = Object.keys(raw);
    for (let i = 0; i < keys.length; i += 1) {
      const k = keys[i];
      const rec = raw[k];
      if (
        isPlainObject(rec) &&
        Number.isInteger(rec.best) && rec.best >= 0 &&
        Number.isInteger(rec.total) && rec.total > 0 &&
        rec.best <= rec.total
      ) {
        const pct = Number.isInteger(rec.pct) && rec.pct >= 0 && rec.pct <= 100
          ? rec.pct
          : Math.round((rec.best / rec.total) * 100);
        clean[k] = {
          best: rec.best,
          total: rec.total,
          pct,
          updatedAt: Number.isFinite(rec.updatedAt) ? rec.updatedAt : 0
        };
      }
    }
    return clean;
  }

  // Expose pure helpers gently for unit testing without polluting UI globals
  if (typeof globalThis !== 'undefined') {
    globalThis.__DIAG_HELPERS__ = {
      shuffleOptions,
      sampleBaseline,
      encodeSharePayload,
      decodeSharePayload,
      buildFlagUrl,
      safeReadStorage
    };
  }

  /* ------------------------------------------------------------------------
   * DOM helpers & app bootstrapping
   * --------------------------------------------------------------------- */

  if (typeof document === 'undefined') {
    return;
  }

  const rootEl = document.getElementById('diag-app');
  if (!rootEl) {
    return;
  }

  const metaUrl = rootEl.getAttribute('data-meta') || '/assets/diagnostic/meta.json';
  const rawBanksUrl = rootEl.getAttribute('data-banks') || '/assets/diagnostic/banks/';
  const banksBase = rawBanksUrl.endsWith('/') ? rawBanksUrl : rawBanksUrl + '/';

  const bankCache = new Map();
  const bankInflight = new Map();

  const state = {
    meta: null,
    metaLoading: false,
    metaPromise: null,
    view: 'tracks', // 'tracks' | 'track' | 'pillar' | 'quiz' | 'results' | 'shared'
    selectedTrackId: null,
    selectedPillarId: null,
    selectedSubFilter: 'all',
    mode: 'study', // 'study' | 'exam'
    session: null,
    results: null,
    reviewFilter: 'all', // 'all' | 'wrong' | 'blind' | 'correct'
    sharedSummary: null,
    setsProgress: readSetsProgress(),
    toastTimer: null
  };

  function richNodes(text) {
    const str = String(text === undefined || text === null ? '' : text);
    const parts = str.split(/`([^`]+)`/g);
    const out = [];
    for (let i = 0; i < parts.length; i += 1) {
      if (!parts[i]) continue;
      if (i % 2 === 1) {
        out.push(el('code', { className: 'diag-inline-code', text: parts[i] }));
      } else {
        out.push(document.createTextNode(parts[i]));
      }
    }
    return out;
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      const keys = Object.keys(attrs);
      for (let i = 0; i < keys.length; i += 1) {
        const key = keys[i];
        const val = attrs[key];
        if (val === undefined || val === null || val === false) continue;
        if (key === 'className') {
          node.className = String(val);
        } else if (key === 'text') {
          node.textContent = String(val);
        } else if (key === 'disabled') {
          node.disabled = Boolean(val);
        } else if (key === 'onClick' && typeof val === 'function') {
          node.addEventListener('click', val);
        } else {
          node.setAttribute(key, String(val));
        }
      }
    }
    if (children !== undefined && children !== null) {
      const list = Array.isArray(children) ? children : [children];
      for (let i = 0; i < list.length; i += 1) {
        const child = list[i];
        if (child === null || child === undefined || child === false) continue;
        if (typeof child === 'string' || typeof child === 'number') {
          node.appendChild(document.createTextNode(String(child)));
        } else {
          node.appendChild(child);
        }
      }
    }
    return node;
  }

  function svgEl(tag, attrs, textContent) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      const keys = Object.keys(attrs);
      for (let i = 0; i < keys.length; i += 1) {
        const key = keys[i];
        const val = attrs[key];
        if (val === undefined || val === null) continue;
        node.setAttribute(key, String(val));
      }
    }
    if (textContent !== undefined && textContent !== null) {
      node.textContent = String(textContent);
    }
    return node;
  }

  function clearRoot() {
    clearLoadingTimer();
    rootEl.replaceChildren();
  }

  function showToast(message) {
    let existing = document.querySelector('.diag-toast');
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }
    if (state.toastTimer) {
      clearTimeout(state.toastTimer);
    }
    const toast = el('div', {
      className: 'diag-toast',
      role: 'status',
      'aria-live': 'polite',
      text: message
    });
    document.body.appendChild(toast);
    state.toastTimer = setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
      state.toastTimer = null;
    }, 2600);
  }

  function scrollToApp() {
    if (typeof window === 'undefined') return;
    if (state.view === 'quiz' || state.view === 'results' || state.view === 'shared') {
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    if (typeof rootEl.scrollIntoView === 'function') {
      const rect = rootEl.getBoundingClientRect();
      if (rect.top < 72 || rect.top > 280) {
        rootEl.scrollIntoView({ behavior: 'auto', block: 'start' });
      }
    }
  }

  function formatDate(ts) {
    try {
      return new Date(ts).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch (_) {
      return '';
    }
  }

  function formatIsoDate(ts) {
    try {
      return new Date(ts).toISOString().slice(0, 10);
    } catch (_) {
      return '';
    }
  }

  function copyText(text, successMsg) {
    const fallbackCopy = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (_) {
        ok = false;
      } finally {
        document.body.removeChild(ta);
      }
      showToast(ok ? successMsg : 'Copy blocked by browser. Please copy manually.');
    };

    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(
        () => showToast(successMsg),
        () => fallbackCopy()
      );
    } else {
      fallbackCopy();
    }
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function slugify(str) {
    return String(str || 'diagnostic')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'diagnostic';
  }

  /* ------------------------------------------------------------------------
   * Metadata & lazy bank loading
   * --------------------------------------------------------------------- */

  function getTrackById(trackId) {
    if (!state.meta || !Array.isArray(state.meta.tracks)) return null;
    return state.meta.tracks.find((t) => t.id === trackId) || null;
  }

  function getPillarById(pillarId) {
    if (!state.meta || !Array.isArray(state.meta.pillars)) return null;
    return state.meta.pillars.find((p) => p.id === pillarId) || null;
  }

  function getSubName(pillar, subId) {
    if (!pillar || !Array.isArray(pillar.subdomains)) return subId || '';
    const found = pillar.subdomains.find((s) => s.id === subId);
    return found ? found.name : (subId || pillar.name);
  }

  function setProgressKey(pillarId, subId, setNum) {
    return pillarId + ':' + subId + ':' + setNum;
  }

  function countPillarCompletedSets(pillar) {
    if (!pillar || !Array.isArray(pillar.subdomains)) return { done: 0, total: 0 };
    let done = 0;
    let total = 0;
    for (let i = 0; i < pillar.subdomains.length; i += 1) {
      const sub = pillar.subdomains[i];
      for (let setNum = 1; setNum <= 5; setNum += 1) {
        total += 1;
        if (state.setsProgress[setProgressKey(pillar.id, sub.id, setNum)]) {
          done += 1;
        }
      }
    }
    return { done, total };
  }

  function countTrackCompletedSets(track) {
    if (!track || !Array.isArray(track.pillars)) return { done: 0, total: 0 };
    let done = 0;
    let total = 0;
    for (let i = 0; i < track.pillars.length; i += 1) {
      const p = getPillarById(track.pillars[i]);
      if (!p) continue;
      const stats = countPillarCompletedSets(p);
      done += stats.done;
      total += stats.total;
    }
    return { done, total };
  }

  function getIssueRepoUrl() {
    if (state.meta && typeof state.meta.issueRepoUrl === 'string') {
      return state.meta.issueRepoUrl;
    }
    return DEFAULT_REPO_URL;
  }

  function ensureMeta() {
    if (state.meta) return Promise.resolve(state.meta);
    if (state.metaPromise) return state.metaPromise;

    state.metaLoading = true;
    state.metaPromise = fetch(metaUrl, { cache: 'default' })
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then((data) => {
        if (!isPlainObject(data) || !Array.isArray(data.tracks) || !Array.isArray(data.pillars)) {
          throw new Error('Invalid metadata format.');
        }
        state.meta = data;
        state.metaLoading = false;
        return data;
      })
      .catch((err) => {
        state.metaLoading = false;
        state.metaPromise = null;
        throw err;
      });
    return state.metaPromise;
  }

  function loadBank(pillarId) {
    const pillar = getPillarById(pillarId);
    if (!pillar) {
      return Promise.reject(new Error('Unknown pillar: ' + pillarId));
    }
    if (bankCache.has(pillarId)) {
      return Promise.resolve(bankCache.get(pillarId));
    }
    if (bankInflight.has(pillarId)) {
      return bankInflight.get(pillarId);
    }

    const url = banksBase + encodeURIComponent(pillarId) + '.json';
    const req = fetch(url, { cache: 'default' })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load ' + pillar.name + ' (HTTP ' + res.status + ').');
        return res.json();
      })
      .then((data) => {
        if (!isPlainObject(data) || !Array.isArray(data.questions)) {
          throw new Error('Invalid question bank format for ' + pillar.name + '.');
        }
        const normalized = [];
        for (let i = 0; i < data.questions.length; i += 1) {
          const q = data.questions[i];
          if (!isValidQuestion(q)) continue;
          normalized.push({
            ...q,
            pillarId: pillar.id,
            pillarName: pillar.name,
            pillarShort: pillar.short || pillar.name,
            subName: getSubName(pillar, q.sub)
          });
        }
        if (normalized.length === 0) {
          throw new Error('No valid questions found in ' + pillar.name + '.');
        }
        bankCache.set(pillarId, normalized);
        bankInflight.delete(pillarId);
        return normalized;
      })
      .catch((err) => {
        bankInflight.delete(pillarId);
        throw err;
      });

    bankInflight.set(pillarId, req);
    return req;
  }

    let loadingTimer = null;
    function clearLoadingTimer() {
      if (loadingTimer) {
        clearTimeout(loadingTimer);
        loadingTimer = null;
      }
    }

  function renderLoading(message) {
    clearRoot();
    if (message === 'Loading diagnostic catalog...') {
      // Avoid flashing a screen-reader status announcement when meta.json resolves quickly
      loadingTimer = setTimeout(() => {
        loadingTimer = null;
        if (!state.meta && state.view !== 'shared') {
          clearRoot();
          rootEl.appendChild(el('div', { className: 'diag-loading', role: 'status', 'aria-live': 'polite', text: message }));
        }
      }, 250);
      return;
    }
    rootEl.appendChild(el('div', { className: 'diag-loading', role: 'status', 'aria-live': 'polite', text: message }));
  }

  function renderError(message, onRetry) {
    clearRoot();
    const box = el('div', { className: 'diag-error', role: 'alert' }, [
      el('strong', { text: 'Something went wrong: ' }),
      message
    ]);
    rootEl.appendChild(box);
    if (typeof onRetry === 'function') {
      const actions = el('div', { className: 'diag-actions', style: 'margin-top: 1rem;' }, [
        el('button', { type: 'button', className: 'btn primary', text: 'Try again', onClick: onRetry }),
        el('button', { type: 'button', className: 'btn', text: 'Back to Tracks', onClick: goTracks })
      ]);
      rootEl.appendChild(actions);
    }
  }

  /* ------------------------------------------------------------------------
   * Shared SVG horizontal bar chart builder
   * --------------------------------------------------------------------- */

  function barColorForRow(row) {
    if (row.pct >= 75) return 'var(--diag-ok-bar)';
    if (typeof row.blind === 'number' && typeof row.wrong === 'number' && row.blind > row.wrong) {
      return 'var(--diag-blind-bar)';
    }
    if (row.pct >= 50) return 'var(--diag-blind-bar)';
    return 'var(--diag-err-bar)';
  }

  function truncateLabel(text, maxLen) {
    const s = String(text || '');
    return s.length > maxLen ? s.slice(0, maxLen - 1) + '\u2026' : s;
  }

  function buildSvgBarChart(rows, headingText) {
    const wrap = el('div', { className: 'diag-chart-wrap' });
    wrap.appendChild(el('h3', { text: headingText || 'Performance Breakdown' }));
    wrap.appendChild(el('div', { className: 'diag-chart-legend' }, [
      el('span', { text: 'Area' }),
      el('span', { text: 'Vertical mark = 75% target' })
    ]));

    const list = el('div', { className: 'diag-bar-list', role: 'list' });
    for (let i = 0; i < rows.length; i += 1) {
      const r = rows[i];
      const pct = Math.max(0, Math.min(100, Math.round(r.pct)));
      const rightText = typeof r.total === 'number' && typeof r.correct === 'number'
        ? pct + '% (' + r.correct + '/' + r.total + ')'
        : pct + '%';
      const fill = el('div', {
        className: 'diag-bar-fill',
        style: 'width:' + (pct > 0 ? Math.max(3, pct) : 0) + '%;background:' + barColorForRow(r) + ';'
      });
      const track = el('div', {
        className: 'diag-bar-track',
        role: 'progressbar',
        'aria-label': r.name,
        'aria-valuenow': String(pct),
        'aria-valuemin': '0',
        'aria-valuemax': '100'
      }, [fill, el('span', { className: 'diag-bar-target', 'aria-hidden': 'true' })]);

      list.appendChild(el('div', { className: 'diag-bar-row', role: 'listitem' }, [
        el('div', { className: 'diag-bar-label', text: r.name }),
        track,
        el('div', { className: 'diag-bar-val', text: rightText })
      ]));
    }
    wrap.appendChild(list);
    return wrap;
  }

  function downloadShareCardPng(summary) {
    try {
      const W = 1200;
      const H = 630;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        showToast('Canvas unavailable in this browser.');
        return;
      }

      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#dbeafe');
      bg.addColorStop(0.5, '#eef5fc');
      bg.addColorStop(1, '#f8fbff');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Soft decorative glow
      const glow = ctx.createRadialGradient(1040, 120, 20, 1040, 120, 380);
      glow.addColorStop(0, 'rgba(147,197,253,0.45)');
      glow.addColorStop(1, 'rgba(147,197,253,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      function roundRect(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
      }

      // Header
      ctx.fillStyle = '#1d4ed8';
      ctx.font = '700 18px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
      ctx.fillText('SEO & CONTENT WRITING SKILL DIAGNOSTIC', 68, 72);

      const modeText = summary.mode === 'exam' ? 'Strict Exam' : 'Study Mode';
      const dateText = summary.ts ? formatDate(summary.ts) : '';
      const metaBadge = modeText + (dateText ? '  •  ' + dateText : '');
      ctx.font = '600 16px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
      const bw = ctx.measureText(metaBadge).width + 32;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      roundRect(W - 68 - bw, 46, bw, 36, 18);
      ctx.fill();
      ctx.strokeStyle = 'rgba(15,23,42,0.12)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.fillText(metaBadge, W - 68 - bw + 16, 70);

      // Title
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 44px Georgia, Newsreader, serif';
      const titleStr = String(summary.label || 'Skill Diagnostic').slice(0, 44);
      ctx.fillText(titleStr, 68, 134);

      // Big score card + 3 stat cards
      const pct = Math.round((summary.correct / summary.total) * 100);
      const kpis = [
        { val: pct + '%', lbl: 'Accuracy (' + summary.total + ' Qs)', color: '#0f172a' },
        { val: String(summary.correct), lbl: 'Correct', color: '#166534' },
        { val: String(summary.wrong), lbl: 'Misconceptions', color: '#991b1b' },
        { val: String(summary.blind), lbl: 'Blind Spots', color: '#92400e' }
      ];
      const gap = 20;
      const cardW = (W - 136 - gap * 3) / 4;
      for (let i = 0; i < kpis.length; i += 1) {
        const x = 68 + i * (cardW + gap);
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        roundRect(x, 166, cardW, 108, 14);
        ctx.fill();
        ctx.strokeStyle = 'rgba(15,23,42,0.1)';
        ctx.stroke();

        ctx.fillStyle = kpis[i].color;
        ctx.font = '800 42px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
        ctx.fillText(kpis[i].val, x + 22, 222);
        ctx.fillStyle = '#475569';
        ctx.font = '600 16px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
        ctx.fillText(kpis[i].lbl, x + 22, 252);
      }

      // Breakdown bars (top 6)
      const subs = Array.isArray(summary.subs) ? summary.subs.slice(0, 6) : [];
      if (subs.length > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.86)';
        roundRect(68, 298, W - 136, 232, 16);
        ctx.fill();
        ctx.strokeStyle = 'rgba(15,23,42,0.09)';
        ctx.stroke();

        const barX = 365;
        const barW = 640;
        const startY = 330;
        const stepY = Math.min(34, Math.floor(190 / subs.length));
        for (let i = 0; i < subs.length; i += 1) {
          const r = subs[i];
          const y = startY + i * stepY;
          const spct = Math.max(0, Math.min(100, Math.round(r.pct)));
          ctx.fillStyle = '#1e293b';
          ctx.font = '600 16px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
          ctx.fillText(truncateLabel(r.name, 30), 94, y + 14);

          ctx.fillStyle = '#e2e8f0';
          roundRect(barX, y + 2, barW, 14, 7);
          ctx.fill();

          if (spct > 0) {
            ctx.fillStyle = spct >= 75 ? '#16a34a' : (spct >= 50 ? '#d97706' : '#dc2626');
            roundRect(barX, y + 2, Math.max(12, Math.round((spct / 100) * barW)), 14, 7);
            ctx.fill();
          }

          ctx.fillStyle = '#0f172a';
          ctx.font = '700 15px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
          ctx.fillText(spct + '%', barX + barW + 18, y + 14);
        }
      }

      // Footer
      ctx.strokeStyle = 'rgba(15,23,42,0.12)';
      ctx.beginPath();
      ctx.moveTo(68, 558);
      ctx.lineTo(W - 68, 558);
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 18px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
      ctx.fillText('Akshat Singh', 68, 592);
      ctx.fillStyle = '#475569';
      ctx.font = '400 18px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
      ctx.fillText('•  Take the free diagnostic:', 192, 592);
      ctx.fillStyle = '#1d4ed8';
      ctx.font = '700 18px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
      ctx.fillText('infamous-lucifer.github.io/diagnostic/', 736, 592);

      const fname = 'diagnostic-scorecard-' + slugify(summary.label) + '-' + formatIsoDate(summary.ts || Date.now()) + '.png';
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((blob) => {
          if (!blob) {
            showToast('Could not generate PNG card.');
            return;
          }
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fname;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          showToast('1200×630 share card PNG downloaded.');
        }, 'image/png');
      }
    } catch (_) {
      showToast('Could not generate PNG card.');
    }
  }

  /* ------------------------------------------------------------------------
   * Mode toggle component
   * --------------------------------------------------------------------- */

  function buildModeToggle(onChange) {
    const studyActive = state.mode === 'study';
    const wrap = el('div', { className: 'diag-mode-toggle', role: 'group', 'aria-label': 'Feedback mode' }, [
      el('button', {
        type: 'button',
        className: 'diag-mode-btn' + (studyActive ? ' active' : ''),
        'aria-pressed': studyActive ? 'true' : 'false',
        text: 'Study Mode',
        onClick: () => {
          state.mode = 'study';
          onChange();
        }
      }),
      el('button', {
        type: 'button',
        className: 'diag-mode-btn' + (!studyActive ? ' active' : ''),
        'aria-pressed': !studyActive ? 'true' : 'false',
        text: 'Strict Exam',
        onClick: () => {
          state.mode = 'exam';
          onChange();
        }
      })
    ]);
    return wrap;
  }

  /* ------------------------------------------------------------------------
   * Navigation & session creation
   * --------------------------------------------------------------------- */

  function clearShareHash() {
    if (typeof window === 'undefined' || !window.location) return;
    if (window.location.hash && /^#r=/.test(window.location.hash)) {
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch (_) {
        window.location.hash = '';
      }
    }
  }

  function goTracks() {
    state.view = 'tracks';
    state.selectedTrackId = null;
    state.selectedPillarId = null;
    state.selectedSubFilter = 'all';
    state.sharedSummary = null;
    clearShareHash();
    if (!state.meta) {
      renderLoading('Loading diagnostic catalog...');
      ensureMeta()
        .then(() => render())
        .catch(() => renderError('Could not load diagnostic metadata.', goTracks));
      return;
    }
    render();
    scrollToApp();
  }

  function goTrack(trackId) {
    state.view = 'track';
    state.selectedTrackId = trackId;
    state.selectedPillarId = null;
    state.selectedSubFilter = 'all';
    render();
    scrollToApp();
  }

  function goPillar(pillarId) {
    const pillar = getPillarById(pillarId);
    if (!pillar) return;
    state.selectedTrackId = pillar.track;
    state.selectedPillarId = pillarId;
    state.selectedSubFilter = 'all';
    if (!bankCache.has(pillarId)) {
      renderLoading('Loading ' + pillar.name + ' questions...');
      loadBank(pillarId)
        .then(() => {
          state.view = 'pillar';
          render();
          scrollToApp();
        })
        .catch((err) => renderError(err.message, () => goPillar(pillarId)));
      return;
    }
    state.view = 'pillar';
    render();
    scrollToApp();
  }

  function startQuiz(opts) {
    const seed = freshSeed();
    const shuffledQuestions = opts.questions.map((q, idx) =>
      shuffleOptions(q, hashSeed(seed + ':' + idx + ':' + (q.id || idx)))
    );

    state.session = {
      v: 1,
      kind: opts.kind,
      trackId: opts.trackId || null,
      pillarId: opts.pillarId || null,
      subId: opts.subId || null,
      setNum: opts.setNum || null,
      label: opts.label,
      mode: opts.mode || state.mode,
      seed,
      index: 0,
      questions: shuffledQuestions,
      answers: shuffledQuestions.map(() => null),
      startedAt: Date.now()
    };
    state.view = 'quiz';
    safeWriteStorage(SESSION_KEY, state.session);
    render();
    scrollToApp();
  }

  function launchCombinedBaseline() {
    if (!state.meta || !Array.isArray(state.meta.tracks) || state.meta.tracks.length < 2) return;
    const allPillars = state.meta.pillars.map((p) => p.id);
    renderLoading('Loading both tracks for a balanced 20-question combined baseline (10 SEO + 10 Content Writing)...');
    Promise.all(allPillars.map((id) => loadBank(id)))
      .then((lists) => {
        const seoMap = {};
        const writingMap = {};
        for (let i = 0; i < allPillars.length; i += 1) {
          const p = getPillarById(allPillars[i]);
          if (p && p.track === 'seo') seoMap[allPillars[i]] = lists[i];
          else if (p && p.track === 'writing') writingMap[allPillars[i]] = lists[i];
        }
        const seoPick = sampleBaseline(seoMap, 10);
        const writingPick = sampleBaseline(writingMap, 10);
        const combined = fisherYates(seoPick.concat(writingPick), createRng(freshSeed()));
        if (combined.length === 0) {
          renderError('Could not sample questions for the combined baseline.');
          return;
        }
        startQuiz({
          kind: 'combined-baseline',
          trackId: null,
          label: 'Combined Baseline (10 SEO + 10 Writing)',
          mode: state.mode,
          questions: combined
        });
      })
      .catch((err) => renderError(err.message, launchCombinedBaseline));
  }

  function launchTrackBaseline(track) {
    if (!track) return;
    renderLoading('Loading all 6 ' + track.name + ' pillar banks for a balanced 20-question baseline...');
    Promise.all(track.pillars.map((id) => loadBank(id)))
      .then((lists) => {
        const byPillar = {};
        for (let i = 0; i < track.pillars.length; i += 1) {
          byPillar[track.pillars[i]] = lists[i];
        }
        const sampled = sampleBaseline(byPillar, 20);
        if (sampled.length === 0) {
          renderError('Could not sample questions for ' + track.name + '.');
          return;
        }
        startQuiz({
          kind: 'track-baseline',
          trackId: track.id,
          label: track.name + ' Track Baseline (20 Q)',
          mode: state.mode,
          questions: sampled
        });
      })
      .catch((err) => renderError(err.message, () => launchTrackBaseline(track)));
  }

  function launchPillarMix(pillar) {
    const bank = bankCache.get(pillar.id);
    if (!bank || bank.length === 0) return;
    const rng = createRng(freshSeed());
    const picked = fisherYates(bank, rng).slice(0, Math.min(20, bank.length));
    startQuiz({
      kind: 'pillar-mix',
      trackId: pillar.track,
      pillarId: pillar.id,
      label: pillar.name + ' — Quick Mix (' + picked.length + ' Q)',
      mode: state.mode,
      questions: picked
    });
  }

  function launchSet(pillar, sub, setNum, questions) {
    startQuiz({
      kind: 'set',
      trackId: pillar.track,
      pillarId: pillar.id,
      subId: sub.id,
      setNum,
      label: pillar.name + ' — ' + (pillar.subdomains.length > 1 ? sub.name + ' ' : '') + 'Set ' + setNum,
      mode: state.mode,
      questions
    });
  }

  function selectAnswer(choice) {
    const s = state.session;
    if (!s || state.view !== 'quiz') return;
    const current = s.answers[s.index];
    if (s.mode === 'study' && current !== null) {
      return;
    }
    s.answers[s.index] = choice;
    safeWriteStorage(SESSION_KEY, s);
    renderQuiz();
  }

  function advanceQuestion() {
    const s = state.session;
    if (!s || state.view !== 'quiz') return;
    if (s.answers[s.index] === null) return;
    if (s.index < s.questions.length - 1) {
      s.index += 1;
      safeWriteStorage(SESSION_KEY, s);
      renderQuiz();
      scrollToApp();
    } else {
      finishQuiz();
    }
  }

  function saveAndExit() {
    if (state.session) {
      safeWriteStorage(SESSION_KEY, state.session);
    }
    state.session = null;
    goTracks();
  }

  function computeResults(session) {
    let correct = 0;
    let wrong = 0;
    let blind = 0;
    const total = session.questions.length;
    const items = [];

    const pillarBuckets = new Map();
    const chartBuckets = new Map();

    const usePillarChart =
      session.kind === 'track-baseline' ||
      session.kind === 'combined-baseline' ||
      (session.kind === 'drill' && new Set(session.questions.map((q) => q.pillarId || '')).size > 1);
    const uniqueSubs = new Set(session.questions.map((q) => q.sub || q.subName || ''));
    const useSubChart = !usePillarChart && uniqueSubs.size > 1;

    for (let i = 0; i < total; i += 1) {
      const q = session.questions[i];
      const ans = session.answers[i];
      let status = 'blind';
      if (ans === q.a) {
        status = 'correct';
        correct += 1;
      } else if (ans === 'blind' || ans === null) {
        status = 'blind';
        blind += 1;
      } else {
        status = 'wrong';
        wrong += 1;
      }

      const pId = q.pillarId || session.pillarId || '';
      const pName = q.pillarShort || q.pillarName || 'General';
      if (pId) {
        if (!pillarBuckets.has(pId)) {
          pillarBuckets.set(pId, { id: pId, name: q.pillarName || pName, correct: 0, wrong: 0, blind: 0, total: 0 });
        }
        const pb = pillarBuckets.get(pId);
        pb.total += 1;
        pb[status] += 1;
      }

      const groupKey = usePillarChart
        ? (q.pillarShort || q.pillarName || pId || 'General')
        : (useSubChart ? (q.subName || q.sub || 'General') : (q.topic || q.subName || 'General'));
      if (!chartBuckets.has(groupKey)) {
        chartBuckets.set(groupKey, { name: groupKey, correct: 0, wrong: 0, blind: 0, total: 0 });
      }
      const cb = chartBuckets.get(groupKey);
      cb.total += 1;
      cb[status] += 1;

      items.push({ q, ans, status });
    }

    const breakdown = Array.from(chartBuckets.values())
      .map((b) => ({
        name: b.name,
        correct: b.correct,
        wrong: b.wrong,
        blind: b.blind,
        total: b.total,
        pct: Math.round((b.correct / b.total) * 100)
      }))
      .sort((a, b) => (a.pct - b.pct) || (b.blind - a.blind) || a.name.localeCompare(b.name));

    const weakPillarIds = [];
    const seenWeakIds = new Set();
    pillarBuckets.forEach((pb) => {
      const pct = Math.round((pb.correct / pb.total) * 100);
      if (pct < 75 || pb.blind >= 1) {
        weakPillarIds.push({ id: pb.id, pct, blind: pb.blind, total: pb.total });
        seenWeakIds.add(pb.id);
      }
    });
    // Also surface single-pillar resources if any sub-domain/topic scored < 75% or had a blind spot
    if (session.pillarId && !seenWeakIds.has(session.pillarId)) {
      const hasWeakSub = breakdown.some((b) => b.pct < 75 || b.blind >= 1);
      const pb = pillarBuckets.get(session.pillarId);
      if (hasWeakSub && pb) {
        weakPillarIds.push({
          id: pb.id,
          pct: Math.round((pb.correct / pb.total) * 100),
          blind: pb.blind,
          total: pb.total
        });
      }
    }
    weakPillarIds.sort((a, b) => (a.pct - b.pct) || (b.blind - a.blind));

    return {
      kind: session.kind,
      trackId: session.trackId,
      pillarId: session.pillarId,
      subId: session.subId,
      setNum: session.setNum,
      label: session.label,
      mode: session.mode,
      ts: Date.now(),
      total,
      correct,
      wrong,
      blind,
      pct: Math.round((correct / total) * 100),
      breakdown,
      weakPillars: weakPillarIds,
      items
    };
  }

  function finishQuiz() {
    const s = state.session;
    if (!s) return;
    const results = computeResults(s);

    if (s.kind === 'set' && s.pillarId && s.subId && s.setNum) {
      const key = setProgressKey(s.pillarId, s.subId, s.setNum);
      const prev = state.setsProgress[key];
      const nextBest = prev && prev.best > results.correct ? prev.best : results.correct;
      const nextTotal = prev && prev.best > results.correct ? prev.total : results.total;
      state.setsProgress[key] = {
        best: nextBest,
        total: nextTotal,
        pct: Math.round((nextBest / nextTotal) * 100),
        updatedAt: results.ts
      };
      safeWriteStorage(SETS_KEY, state.setsProgress);
    }

    safeRemoveStorage(SESSION_KEY);
    state.session = null;
    state.results = results;
    state.reviewFilter = 'all';
    state.view = 'results';
    render();
    scrollToApp();
  }

  function buildMarkdownReport(results) {
    const modeLabel = results.mode === 'exam' ? 'Strict Exam' : 'Study Mode';
    const lines = [
      '# ' + results.label + ' — Diagnostic Report',
      '',
      '- **Date:** ' + formatIsoDate(results.ts),
      '- **Mode:** ' + modeLabel,
      '- **Accuracy:** ' + results.pct + '% (' + results.correct + '/' + results.total + ')',
      '- **Misconceptions (Wrong):** ' + results.wrong,
      '- **Blind Spots ("I Don\'t Know"):** ' + results.blind,
      '',
      '## Breakdown',
      '',
      '| Area | Accuracy | Correct | Wrong | Blind Spots | Total |',
      '| --- | --- | --- | --- | --- | --- |'
    ];

    for (let i = 0; i < results.breakdown.length; i += 1) {
      const row = results.breakdown[i];
      lines.push(
        '| ' + row.name.replace(/\|/g, '\\|') +
        ' | ' + row.pct + '%' +
        ' | ' + row.correct +
        ' | ' + row.wrong +
        ' | ' + row.blind +
        ' | ' + row.total + ' |'
      );
    }

    const missed = results.items.filter((it) => it.status !== 'correct');
    lines.push('', '## Missed & Blind-Spot Review', '');
    if (missed.length === 0) {
      lines.push('No missed or blind-spot questions in this run.');
    } else {
      for (let i = 0; i < missed.length; i += 1) {
        const it = missed[i];
        const statusText = it.status === 'blind' ? 'Blind Spot' : 'Misconception';
        const yourAns = it.status === 'blind'
          ? 'I Don\'t Know (Blind Spot)'
          : it.q.o[it.ans];
        lines.push('### ' + (i + 1) + '. [' + (it.q.id || 'Q') + '] ' + statusText + ' — ' + (it.q.topic || it.q.subName || 'General'));
        lines.push(it.q.q);
        lines.push('');
        lines.push('- **Your answer:** ' + yourAns);
        lines.push('- **Correct answer:** ' + it.q.o[it.q.a]);
        lines.push('- **Why:** ' + it.q.e);
        lines.push('');
      }
    }

    return lines.join('\n');
  }

  /* ------------------------------------------------------------------------
   * View renderers
   * --------------------------------------------------------------------- */

  function syncFocusBodyClasses() {
    if (typeof document === 'undefined' || !document.body) return;
    document.body.classList.toggle('diag-focus-quiz', state.view === 'quiz');
    document.body.classList.toggle('diag-focus-results', state.view === 'results');
    document.body.classList.toggle('diag-focus-shared', state.view === 'shared');
  }

  function render() {
    syncFocusBodyClasses();
    if (state.view === 'shared' && state.sharedSummary) {
      renderShared();
      return;
    }
    if (!state.meta) {
      renderLoading('Loading diagnostic catalog...');
      return;
    }
    switch (state.view) {
      case 'track':
        renderTrack();
        break;
      case 'pillar':
        renderPillar();
        break;
      case 'quiz':
        renderQuiz();
        break;
      case 'results':
        renderResults();
        break;
      case 'tracks':
      default:
        renderTracks();
        break;
    }
  }

  function renderTracks() {
    clearRoot();

    // Resume banner if a valid unfinished session exists
    const saved = safeReadStorage(SESSION_KEY, null, isValidSession);
    if (saved) {
      const answeredCount = saved.answers.filter((a) => a !== null).length;
      const modeText = saved.mode === 'exam' ? 'Strict Exam' : 'Study Mode';
      const resumeBanner = el('div', { className: 'diag-resume' }, [
        el('div', { className: 'diag-resume-copy' }, [
          el('strong', { text: 'Unfinished session: ' + saved.label }),
          el('span', { text: answeredCount + ' of ' + saved.questions.length + ' answered \u2022 ' + modeText })
        ]),
        el('div', { className: 'diag-resume-actions' }, [
          el('button', {
            type: 'button',
            className: 'btn primary',
            text: 'Resume Session',
            onClick: () => {
              state.session = saved;
              state.mode = saved.mode;
              state.view = 'quiz';
              render();
              scrollToApp();
            }
          }),
          el('button', {
            type: 'button',
            className: 'btn',
            text: 'Discard',
            onClick: () => {
              safeRemoveStorage(SESSION_KEY);
              renderTracks();
            }
          })
        ])
      ]);
      rootEl.appendChild(resumeBanner);
    }

    // Quick-start baseline strip directly on the launcher
    const quickActions = [
      el('button', {
        type: 'button',
        className: 'btn primary',
        text: 'Combined 20-Q Baseline (SEO + Writing)',
        onClick: launchCombinedBaseline
      })
    ];
    for (let i = 0; i < state.meta.tracks.length; i += 1) {
      const tr = state.meta.tracks[i];
      quickActions.push(el('button', {
        type: 'button',
        className: 'btn',
        text: tr.name + ' 20-Q Baseline',
        onClick: () => launchTrackBaseline(tr)
      }));
    }
    rootEl.appendChild(el('div', { className: 'diag-quickstart' }, [
      el('div', { className: 'diag-quickstart-top' }, [
        el('div', { className: 'diag-quickstart-copy' }, [
          el('strong', { text: 'Quick 20-question baselines (zero repeat concepts)' }),
          el('span', { text: 'Take both tracks combined (10 SEO + 10 Writing), or check one track at a time.' })
        ]),
        buildModeToggle(() => renderTracks())
      ]),
      el('div', { className: 'diag-quickstart-actions' }, quickActions),
      el('p', {
        className: 'diag-quickstart-hint',
        text: state.mode === 'exam'
          ? 'Strict Exam selected: no feedback until all 20 questions finish — best for a pure baseline.'
          : 'Study Mode selected: shows answers and explanations right after each question. Switch to Strict Exam for a pure baseline.'
      })
    ]));

    const grid = el('div', { className: 'diag-track-grid' });
    for (let i = 0; i < state.meta.tracks.length; i += 1) {
      const track = state.meta.tracks[i];
      const prog = countTrackCompletedSets(track);
      const qCount = typeof track.totalQuestions === 'number'
        ? track.totalQuestions
        : track.pillars.reduce((acc, pid) => {
            const p = getPillarById(pid);
            return acc + (p && p.count ? p.count : 0);
          }, 0);

      const card = el('button', {
        type: 'button',
        className: 'diag-card',
        onClick: () => goTrack(track.id)
      }, [
        el('div', null, [
          el('div', { className: 'diag-card-meta' }, [
            el('span', { text: 'Track ' + (i + 1) }),
            el('span', { text: track.pillars.length + ' pillars \u00b7 ' + qCount.toLocaleString() + ' Qs' })
          ]),
          el('h2', { className: 'diag-card-title', style: 'margin: 0.65rem 0 0.45rem;', text: track.name }),
          el('p', { className: 'diag-card-desc', text: track.summary })
        ]),
        el('div', { className: 'diag-card-foot' }, [
          el('span', { text: 'Explore pillars \u2192' }),
          el('span', { className: 'diag-muted-stat', text: prog.done + '/' + prog.total + ' sets done' })
        ])
      ]);
      grid.appendChild(card);
    }
    rootEl.appendChild(grid);
  }

  function renderTrack() {
    const track = getTrackById(state.selectedTrackId);
    if (!track) {
      goTracks();
      return;
    }
    clearRoot();

    rootEl.appendChild(el('button', {
      type: 'button',
      className: 'diag-back-link',
      text: '\u2190 All Tracks',
      onClick: goTracks
    }));

    const toolbar = el('div', { className: 'diag-toolbar' }, [
      el('div', { className: 'diag-toolbar-heading' }, [
        el('h2', { text: track.name }),
        el('p', { text: track.summary })
      ]),
      buildModeToggle(() => renderTrack())
    ]);
    rootEl.appendChild(toolbar);

    const actions = el('div', { className: 'diag-actions', style: 'margin-bottom: 1.4rem;' }, [
      el('button', {
        type: 'button',
        className: 'btn primary',
        text: 'Quick 20-Q Track Baseline',
        onClick: () => launchTrackBaseline(track)
      })
    ]);
    rootEl.appendChild(actions);

    const grid = el('div', { className: 'diag-pillar-grid' });
    for (let i = 0; i < track.pillars.length; i += 1) {
      const pillar = getPillarById(track.pillars[i]);
      if (!pillar) continue;
      const prog = countPillarCompletedSets(pillar);
      const card = el('button', {
        type: 'button',
        className: 'diag-card',
        onClick: () => goPillar(pillar.id)
      }, [
        el('div', null, [
          el('div', { className: 'diag-card-meta' }, [
            el('span', { text: pillar.short || pillar.name }),
            el('span', { text: pillar.count + ' Qs' })
          ]),
          el('h3', { className: 'diag-card-title', style: 'margin: 0.6rem 0 0.4rem;', text: pillar.name }),
          el('p', { className: 'diag-card-desc', text: pillar.desc })
        ]),
        el('div', { className: 'diag-card-foot' }, [
          el('span', { text: 'Open pillar \u2192' }),
          el('span', { className: 'diag-muted-stat', text: prog.done + '/' + prog.total + ' sets done' })
        ])
      ]);
      grid.appendChild(card);
    }
    rootEl.appendChild(grid);
  }

  function renderPillar() {
    const pillar = getPillarById(state.selectedPillarId);
    const track = pillar ? getTrackById(pillar.track) : null;
    const bank = pillar ? bankCache.get(pillar.id) : null;
    if (!pillar || !track || !bank) {
      goTracks();
      return;
    }
    clearRoot();

    rootEl.appendChild(el('button', {
      type: 'button',
      className: 'diag-back-link',
      text: '\u2190 Back to ' + track.name,
      onClick: () => goTrack(track.id)
    }));

    const toolbar = el('div', { className: 'diag-toolbar' }, [
      el('div', { className: 'diag-toolbar-heading' }, [
        el('h2', { text: pillar.name }),
        el('p', { text: pillar.desc })
      ]),
      buildModeToggle(() => renderPillar())
    ]);
    rootEl.appendChild(toolbar);

    rootEl.appendChild(el('div', { className: 'diag-actions', style: 'margin-bottom: 1.25rem;' }, [
      el('button', {
        type: 'button',
        className: 'btn primary',
        text: 'Quick 20-Q Pillar Mix',
        onClick: () => launchPillarMix(pillar)
      })
    ]));

    if (Array.isArray(pillar.subdomains) && pillar.subdomains.length > 1) {
      const pillBar = el('div', { className: 'diag-pill-bar', role: 'group', 'aria-label': 'Filter sub-domain sets' });
      const allActive = state.selectedSubFilter === 'all';
      pillBar.appendChild(el('button', {
        type: 'button',
        className: 'diag-pill-btn' + (allActive ? ' active' : ''),
        'aria-pressed': allActive ? 'true' : 'false',
        text: 'All (' + pillar.count + ' Qs)',
        onClick: () => {
          state.selectedSubFilter = 'all';
          renderPillar();
        }
      }));
      for (let i = 0; i < pillar.subdomains.length; i += 1) {
        const sub = pillar.subdomains[i];
        const active = state.selectedSubFilter === sub.id;
        pillBar.appendChild(el('button', {
          type: 'button',
          className: 'diag-pill-btn' + (active ? ' active' : ''),
          'aria-pressed': active ? 'true' : 'false',
          text: sub.name + ' (' + sub.count + ')',
          onClick: () => {
            state.selectedSubFilter = sub.id;
            renderPillar();
          }
        }));
      }
      rootEl.appendChild(pillBar);
    }

    const subsToShow = (pillar.subdomains || []).filter((s) =>
      state.selectedSubFilter === 'all' || state.selectedSubFilter === s.id
    );

    for (let i = 0; i < subsToShow.length; i += 1) {
      const sub = subsToShow[i];
      const section = el('div', { className: 'diag-set-section' }, [
        el('h3', { text: sub.name + ' \u2014 20-Question Sets' })
      ]);
      const setGrid = el('div', { className: 'diag-set-grid' });

      for (let setNum = 1; setNum <= 5; setNum += 1) {
        const setQs = bank.filter((q) => q.sub === sub.id && Number(q.set) === setNum);
        const key = setProgressKey(pillar.id, sub.id, setNum);
        const rec = state.setsProgress[key];
        const label = rec
          ? 'Best: ' + rec.best + '/' + rec.total + ' (' + rec.pct + '%)'
          : setQs.length + ' questions';

        const btn = el('button', {
          type: 'button',
          className: 'diag-set-btn' + (rec ? ' completed' : ''),
          disabled: setQs.length === 0,
          onClick: () => launchSet(pillar, sub, setNum, setQs)
        }, [
          el('strong', { text: 'Set ' + setNum }),
          el('span', { text: label })
        ]);
        setGrid.appendChild(btn);
      }
      section.appendChild(setGrid);
      rootEl.appendChild(section);
    }
  }

  function renderQuiz() {
    const s = state.session;
    if (!s) {
      goTracks();
      return;
    }
    const q = s.questions[s.index];
    const total = s.questions.length;
    const ans = s.answers[s.index];
    const answered = ans !== null;
    const reveal = s.mode === 'study' && answered;
    const modeLabel = s.mode === 'exam' ? 'Strict Exam' : 'Study Mode';
    const progressPct = Math.round(((s.index + (answered ? 1 : 0)) / total) * 100);
    const pillarLabel = q.pillarName || (s.pillarId && getPillarById(s.pillarId) ? getPillarById(s.pillarId).name : s.label);

    clearRoot();

    const shell = el('div', { className: 'diag-quiz-shell' });

    // Top row
    const flagHref = buildFlagUrl(getIssueRepoUrl(), q, pillarLabel);
    const topBar = el('div', { className: 'diag-quiz-top' }, [
      el('div', { className: 'diag-quiz-meta' }, [
        el('span', { text: s.label + ' \u2022 ' + modeLabel }),
        el('span', { className: 'diag-quiz-counter', text: 'Question ' + (s.index + 1) + ' of ' + total })
      ]),
      el('a', {
        className: 'diag-flag-link',
        href: flagHref,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: 'Flag question'
      })
    ]);
    shell.appendChild(topBar);

    // Progress bar
    const progressTrack = el('div', {
      className: 'diag-progress',
      role: 'progressbar',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuenow': String(progressPct),
      'aria-label': 'Quiz progress'
    }, [
      el('div', { className: 'diag-progress-bar', style: 'width:' + progressPct + '%;' })
    ]);
    shell.appendChild(progressTrack);

    // Topic tag
    const tagParts = [];
    if ((s.kind === 'track-baseline' || s.kind === 'combined-baseline') && q.pillarShort) tagParts.push(q.pillarShort);
    if (q.topic) tagParts.push(q.topic);
    else if (q.subName) tagParts.push(q.subName);
    shell.appendChild(el('span', { className: 'diag-topic-tag', text: tagParts.join(' \u00b7 ') || 'Scenario' }));

    // Stem
    shell.appendChild(el('h2', { className: 'diag-stem' }, richNodes(q.q)));

    // 4 Options
    const optList = el('div', { className: 'diag-options' });
    for (let i = 0; i < q.o.length; i += 1) {
      let cls = 'diag-opt';
      if (reveal) {
        if (i === q.a) cls += ' correct';
        else if (ans === i) cls += ' wrong';
        else cls += ' dim';
      } else if (ans === i) {
        cls += ' selected';
      }

      optList.appendChild(el('button', {
        type: 'button',
        className: cls,
        disabled: reveal,
        'aria-pressed': ans === i ? 'true' : 'false',
        onClick: () => selectAnswer(i)
      }, [
        el('span', { className: 'diag-opt-key', text: String(i + 1) }),
        el('span', null, richNodes(q.o[i]))
      ]));
    }
    shell.appendChild(optList);

    // Blind Spot button
    const blindSelected = ans === 'blind';
    shell.appendChild(el('button', {
      type: 'button',
      className: 'diag-blind-btn' + (blindSelected ? ' selected' : ''),
      disabled: reveal,
      'aria-pressed': blindSelected ? 'true' : 'false',
      text: '5 \u00b7 I Don\u2019t Know (Blind Spot)',
      onClick: () => selectAnswer('blind')
    }));

    // Study mode explanation
    if (reveal) {
      let explainCls = 'diag-explain ';
      let heading = '';
      if (ans === q.a) {
        explainCls += 'is-ok';
        heading = 'Correct';
      } else if (ans === 'blind') {
        explainCls += 'is-blind';
        heading = 'Blind spot logged';
      } else {
        explainCls += 'is-err';
        heading = 'Misconception \u2014 review why';
      }

      const explainKids = [el('strong', { text: heading })];
      if (ans !== q.a) {
        explainKids.push(el('p', {
          style: 'margin: 0 0 0.45rem; font-weight: 600;'
        }, ['Correct answer: '].concat(richNodes(q.o[q.a]))));
      }
      explainKids.push(el('p', { style: 'margin: 0;' }, richNodes(q.e)));
      shell.appendChild(el('div', { className: explainCls, role: 'status', 'aria-live': 'polite' }, explainKids));
    }

    // Footer controls
    const isLast = s.index === total - 1;
    shell.appendChild(el('div', { className: 'diag-quiz-foot' }, [
      el('button', {
        type: 'button',
        className: 'btn',
        text: 'Save & Exit',
        onClick: saveAndExit
      }),
      el('span', { className: 'diag-kbd-hint', text: 'Keys: 1\u20134 answer \u00b7 5 blind spot \u00b7 Enter next' }),
      el('button', {
        type: 'button',
        className: 'btn primary',
        disabled: !answered,
        text: isLast ? 'Finish & See Results' : 'Next Question \u2192',
        onClick: advanceQuestion
      })
    ]));

    rootEl.appendChild(shell);
  }

  function renderKpiGrid(stats) {
    return el('div', { className: 'diag-kpi-grid' }, [
      el('div', { className: 'diag-kpi' }, [
        el('strong', { className: 'diag-kpi-val', text: stats.pct + '%' }),
        el('span', { className: 'diag-kpi-label', text: 'Accuracy (' + stats.total + ' Qs)' })
      ]),
      el('div', { className: 'diag-kpi is-ok' }, [
        el('strong', { className: 'diag-kpi-val', text: String(stats.correct) }),
        el('span', { className: 'diag-kpi-label', text: 'Correct' })
      ]),
      el('div', { className: 'diag-kpi is-err' }, [
        el('strong', { className: 'diag-kpi-val', text: String(stats.wrong) }),
        el('span', { className: 'diag-kpi-label', text: 'Misconceptions' })
      ]),
      el('div', { className: 'diag-kpi is-blind' }, [
        el('strong', { className: 'diag-kpi-val', text: String(stats.blind) }),
        el('span', { className: 'diag-kpi-label', text: 'Blind Spots' })
      ])
    ]);
  }

  function renderResults() {
    const r = state.results;
    if (!r) {
      goTracks();
      return;
    }
    clearRoot();

    const modeLabel = r.mode === 'exam' ? 'Strict Exam' : 'Study Mode';
    rootEl.appendChild(el('div', { className: 'diag-results-head' }, [
      el('span', { className: 'eyebrow', text: 'Results \u2022 ' + modeLabel }),
      el('h2', { text: r.label }),
      el('p', {
        text: 'Completed ' + formatDate(r.ts) + ' \u2014 ' + r.correct + ' right, ' + r.wrong + ' misconceptions, and ' + r.blind + ' blind spots.'
      })
    ]));

    rootEl.appendChild(renderKpiGrid(r));

    if (r.breakdown.length > 0) {
      rootEl.appendChild(buildSvgBarChart(r.breakdown, 'Breakdown by Area'));
    }

    // Actions
    const missedItems = r.items.filter((it) => it.status !== 'correct');
    // Share scorecard panel with visible URL field, address bar update, and 1200x630 PNG export
    const shareSummary = {
      v: 1,
      label: r.label,
      mode: r.mode,
      ts: r.ts,
      correct: r.correct,
      wrong: r.wrong,
      blind: r.blind,
      total: r.total,
      subs: r.breakdown.slice(0, 12)
    };
    let shareHash = '';
    let shareUrl = '';
    try {
      shareHash = encodeSharePayload(shareSummary);
      const baseUrl = window.location.href.split('#')[0];
      shareUrl = baseUrl + shareHash;
    } catch (_) {
      shareUrl = '';
    }

    const actionsRow = el('div', { className: 'diag-actions' });

    if (missedItems.length > 0) {
      actionsRow.appendChild(el('button', {
        type: 'button',
        className: 'btn primary',
        text: 'Drill Missed & Blind Spots (' + missedItems.length + ')',
        onClick: () => startQuiz({
          kind: 'drill',
          trackId: r.trackId,
          pillarId: r.pillarId,
          label: 'Drill: ' + r.label,
          mode: 'study',
          questions: missedItems.map((it) => {
            const copy = { ...it.q };
            return copy;
          })
        })
      }));
    }

    actionsRow.appendChild(el('button', {
      type: 'button',
      className: 'btn',
      text: 'Copy Report (.md)',
      onClick: () => copyText(buildMarkdownReport(r), 'Markdown report copied.')
    }));

    actionsRow.appendChild(el('button', {
      type: 'button',
      className: 'btn',
      text: 'Download .md',
      onClick: () => {
        const md = buildMarkdownReport(r);
        downloadFile('diagnostic-' + slugify(r.label) + '-' + formatIsoDate(r.ts) + '.md', md, 'text/markdown;charset=utf-8');
        showToast('Markdown report downloaded.');
      }
    }));

    actionsRow.appendChild(el('button', {
      type: 'button',
      className: 'btn',
      text: 'Back to Pillars',
      onClick: () => {
        if (r.trackId && getTrackById(r.trackId)) {
          goTrack(r.trackId);
        } else {
          goTracks();
        }
      }
    }));

    rootEl.appendChild(actionsRow);

    if (shareUrl) {
      const shareInput = el('input', {
        type: 'text',
        className: 'diag-share-input',
        readonly: 'readonly',
        value: shareUrl,
        'aria-label': 'Shareable scorecard link',
        onClick: function () { this.select(); }
      });
      rootEl.appendChild(el('div', { className: 'diag-share-panel' }, [
        el('div', { className: 'diag-share-panel-head' }, [
          el('strong', { text: 'Share your scorecard' }),
          el('span', { text: 'Encoded inside the link — nothing stored on a server' })
        ]),
        el('div', { className: 'diag-share-row' }, [
          shareInput,
          el('button', {
            type: 'button',
            className: 'btn',
            text: 'Copy Link',
            onClick: () => {
              try {
                window.history.replaceState(null, '', shareHash);
              } catch (_) {}
              shareInput.select();
              copyText(shareUrl, 'Shareable scorecard link copied.');
            }
          }),
          el('button', {
            type: 'button',
            className: 'btn primary',
            text: 'Download Share Card (PNG)',
            onClick: () => downloadShareCardPng(shareSummary)
          })
        ]),
        el('p', {
          className: 'diag-share-note',
          text: 'Tip: Link previews on LinkedIn/X show the diagnostic card image. Attach the downloaded 1200×630 PNG to show your exact score visually.'
        })
      ]));
    }

    // Quiet weak-area resources (only when pillar < 75% or >= 1 blind spot)
    const resourceCards = [];
    for (let i = 0; i < r.weakPillars.length; i += 1) {
      const wp = r.weakPillars[i];
      const pillar = getPillarById(wp.id);
      if (!pillar || !Array.isArray(pillar.resources) || pillar.resources.length === 0) continue;
      const ul = el('ul');
      for (let j = 0; j < pillar.resources.length; j += 1) {
        const resItem = pillar.resources[j];
        const href = sanitizeHref(resItem.url, true);
        if (!href) continue;
        const isExternal = href.startsWith('http://') || href.startsWith('https://');
        ul.appendChild(el('li', null, [
          el('a', {
            href,
            target: isExternal ? '_blank' : undefined,
            rel: isExternal ? 'noopener noreferrer' : undefined,
            text: resItem.label
          })
        ]));
      }
      if (ul.childNodes.length === 0) continue;
      const reason = wp.pct < 75 && wp.blind > 0
        ? wp.pct + '% \u00b7 ' + wp.blind + ' blind spot' + (wp.blind === 1 ? '' : 's')
        : (wp.pct < 75 ? wp.pct + '%' : wp.blind + ' blind spot' + (wp.blind === 1 ? '' : 's'));
      resourceCards.push(el('div', { className: 'diag-resource-card' }, [
        el('h4', { text: pillar.name + ' (' + reason + ')' }),
        ul
      ]));
    }

    if (resourceCards.length > 0) {
      rootEl.appendChild(el('div', { className: 'diag-resources' }, [
        el('h3', { text: 'Resources for your weak areas' }),
        el('p', { text: 'Open-source checklists and site notes tied to pillars below 75% or marked as blind spots.' }),
        el('div', { className: 'diag-resource-grid' }, resourceCards)
      ]));
    }

    // Review list filters + items
    const filterDefs = [
      { id: 'all', label: 'All (' + r.total + ')' },
      { id: 'wrong', label: 'Missed (' + r.wrong + ')' },
      { id: 'blind', label: 'Blind Spots (' + r.blind + ')' },
      { id: 'correct', label: 'Correct (' + r.correct + ')' }
    ];
    const filterBar = el('div', { className: 'diag-review-filters', role: 'group', 'aria-label': 'Filter question review' });
    for (let i = 0; i < filterDefs.length; i += 1) {
      const f = filterDefs[i];
      const active = state.reviewFilter === f.id;
      filterBar.appendChild(el('button', {
        type: 'button',
        className: 'diag-pill-btn' + (active ? ' active' : ''),
        'aria-pressed': active ? 'true' : 'false',
        text: f.label,
        onClick: () => {
          state.reviewFilter = f.id;
          renderResults();
        }
      }));
    }
    rootEl.appendChild(filterBar);

    const visibleItems = r.items.filter((it) =>
      state.reviewFilter === 'all' || state.reviewFilter === it.status
    );
    const reviewList = el('div', { className: 'diag-review-list' });
    if (visibleItems.length === 0) {
      reviewList.appendChild(el('div', { className: 'diag-loading', text: 'No questions match this filter.' }));
    } else {
      for (let i = 0; i < visibleItems.length; i += 1) {
        const it = visibleItems[i];
        const statusCls = it.status === 'correct' ? 'is-ok' : (it.status === 'blind' ? 'is-blind' : 'is-err');
        const statusLabel = it.status === 'correct' ? 'Correct' : (it.status === 'blind' ? 'Blind Spot' : 'Misconception');
        const pillarLabel = it.q.pillarName || (r.pillarId && getPillarById(r.pillarId) ? getPillarById(r.pillarId).name : r.label);
        const flagHref = buildFlagUrl(getIssueRepoUrl(), it.q, pillarLabel);

        const headerRow = el('div', {
          style: 'display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.4rem 0.75rem;'
        }, [
          el('div', { style: 'display:flex;align-items:center;flex-wrap:wrap;gap:0.45rem;' }, [
            el('span', { className: 'diag-status-badge ' + statusCls, text: statusLabel }),
            el('span', { className: 'diag-kbd-hint', text: (it.q.id ? it.q.id + ' \u00b7 ' : '') + (it.q.topic || it.q.subName || '') })
          ]),
          el('a', {
            className: 'diag-flag-link',
            style: 'min-height:auto;padding:0.2rem 0.45rem;',
            href: flagHref,
            target: '_blank',
            rel: 'noopener noreferrer',
            text: 'Flag question'
          })
        ]);

        const bodyKids = [headerRow, el('h4', null, richNodes(it.q.q))];
        if (it.status === 'wrong') {
          bodyKids.push(el('p', null, [el('strong', { text: 'Your answer: ' })].concat(richNodes(it.q.o[it.ans]))));
        } else if (it.status === 'blind') {
          bodyKids.push(el('p', null, [el('strong', { text: 'Your answer: ' }), 'I Don\u2019t Know (Blind Spot)']));
        }
        bodyKids.push(el('p', null, [el('strong', { text: 'Correct answer: ' })].concat(richNodes(it.q.o[it.q.a]))));
        bodyKids.push(el('p', null, [el('strong', { text: 'Why: ' })].concat(richNodes(it.q.e))));

        reviewList.appendChild(el('div', { className: 'diag-review-item ' + statusCls }, bodyKids));
      }
    }
    rootEl.appendChild(reviewList);
  }

  function renderShared() {
    syncFocusBodyClasses();
    const s = state.sharedSummary;
    if (!s) {
      goTracks();
      return;
    }
    clearRoot();

    const pct = Math.round((s.correct / s.total) * 100);
    const modeLabel = s.mode === 'exam' ? 'Strict Exam' : 'Study Mode';
    const card = el('div', { className: 'diag-shared-card' });

    card.appendChild(el('div', { className: 'diag-results-head' }, [
      el('span', { className: 'eyebrow', text: 'Shared Scorecard \u2022 Read-Only' }),
      el('h2', { text: s.label }),
      el('p', { text: modeLabel + (s.ts ? ' \u2022 ' + formatDate(s.ts) : '') })
    ]));

    card.appendChild(renderKpiGrid({
      pct,
      correct: s.correct,
      wrong: s.wrong,
      blind: s.blind,
      total: s.total
    }));

    if (s.subs && s.subs.length > 0) {
      card.appendChild(buildSvgBarChart(s.subs, 'Score Breakdown'));
    }

    card.appendChild(el('div', { className: 'diag-actions', style: 'margin-bottom:0;' }, [
      el('button', {
        type: 'button',
        className: 'btn primary',
        text: 'Take this diagnostic yourself',
        onClick: goTracks
      }),
      el('button', {
        type: 'button',
        className: 'btn',
        text: 'Download Share Card (PNG)',
        onClick: () => downloadShareCardPng({
          label: s.label,
          mode: s.mode,
          ts: s.ts,
          correct: s.correct,
          wrong: s.wrong,
          blind: s.blind,
          total: s.total,
          subs: s.subs || []
        })
      })
    ]));

    rootEl.appendChild(card);
  }

  /* ------------------------------------------------------------------------
   * Global keyboard handler (guarded strictly to Quiz View)
   * --------------------------------------------------------------------- */

  function onKeyDown(e) {
    if (state.view !== 'quiz' || !state.session) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const target = e.target;
    const tag = target && target.tagName ? String(target.tagName).toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable)) {
      return;
    }

    if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
      e.preventDefault();
      selectAnswer(Number(e.key) - 1);
      return;
    }
    if (e.key === '5') {
      e.preventDefault();
      selectAnswer('blind');
      return;
    }
    if (e.key === 'Enter') {
      if (tag === 'A' || tag === 'BUTTON') return;
      if (state.session.answers[state.session.index] !== null) {
        e.preventDefault();
        advanceQuestion();
      }
    }
  }

  /* ------------------------------------------------------------------------
   * Hash routing & init
   * --------------------------------------------------------------------- */

  function handleHash() {
    const hash = typeof window !== 'undefined' && window.location ? window.location.hash : '';
    if (hash && /^#r=/.test(hash)) {
      const decoded = decodeSharePayload(hash);
      if (decoded) {
        state.sharedSummary = decoded;
        state.view = 'shared';
        renderShared();
        return true;
      }
      // Malformed share hash: gracefully fall back to Track Launcher
      const wasShared = state.view === 'shared';
      state.sharedSummary = null;
      state.view = 'tracks';
      clearShareHash();
      if (wasShared && state.meta) {
        render();
      }
      return false;
    }
    if (state.view === 'shared') {
      state.sharedSummary = null;
      state.view = 'tracks';
      render();
    }
    return false;
  }

  function init() {
    document.addEventListener('keydown', onKeyDown);
    if (typeof window !== 'undefined') {
      window.addEventListener('hashchange', () => {
        if (!handleHash() && !state.meta && state.view !== 'shared') {
          goTracks();
        }
      });
    }

    if (handleHash()) {
      return;
    }

    renderLoading('Loading diagnostic catalog...');
    ensureMeta()
      .then(() => {
        state.view = 'tracks';
        render();
      })
      .catch(() => renderError('Could not load diagnostic metadata. Please refresh the page.', () => {
        renderLoading('Loading diagnostic catalog...');
        ensureMeta()
          .then(() => {
            state.view = 'tracks';
            render();
          })
          .catch(() => renderError('Could not load diagnostic metadata.'));
      }));
  }

  init();
})();
