import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("/opt/homebrew/lib/node_modules/playwright");

const SITE_DIR = path.resolve("_site");
const SCRATCH_DIR = path.resolve(
  "/Users/lucifer/.gemini/antigravity/brain/c35ff6be-9249-4802-be16-ada1f0e46316/scratch"
);
fs.mkdirSync(SCRATCH_DIR, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqUrl = (req.url || "/").split("?")[0];
      let filePath = path.join(SITE_DIR, decodeURIComponent(reqUrl));
      if (reqUrl.endsWith("/")) filePath = path.join(filePath, "index.html");
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        const idx = path.join(filePath, "index.html");
        filePath = fs.existsSync(idx) ? idx : path.join(SITE_DIR, "404.html");
      }
      if (!filePath.startsWith(SITE_DIR)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function assertNoOverflow(page, label) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert.ok(
    scrollWidth <= innerWidth + 1,
    `Horizontal overflow at ${label}: scrollWidth=${scrollWidth} > innerWidth=${innerWidth}`
  );
}

const { server, baseUrl } = await startServer();
const browser = await chromium.launch({ headless: true });

try {
  const consoleErrors = [];
  const pageErrors = [];
  const bankRequests = [];

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();

  await page.addInitScript(() => {
    localStorage.setItem("seo_deep_diag_1300_v1", "{broken");
    localStorage.setItem("seo_deep_diag_sets_v1", "[]");
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("request", (req) => {
    if (req.url().includes("/assets/diagnostic/banks/")) bankRequests.push(req.url());
  });

  // 1. Initial load: dedicated og:image, Combined baseline CTA, 2 tracks, 0 bank fetches, no background-attachment: fixed
  await page.goto(`${baseUrl}/diagnostic/`, { waitUntil: "networkidle" });
  await page.waitForSelector(".diag-track-grid .diag-card");
  const initMeta = await page.evaluate(() => ({
    ogImage: document.querySelector('meta[property="og:image"]')?.content || "",
    twImage: document.querySelector('meta[name="twitter:image"]')?.content || "",
    bodyBgAttach: getComputedStyle(document.body).backgroundAttachment,
    tracks: document.querySelectorAll(".diag-track-grid .diag-card").length,
    quickstart: document.querySelector(".diag-quickstart")?.innerText || "",
  }));
  assert.ok(initMeta.ogImage.endsWith("/images/og/og-diagnostic.png"), `Bad og:image: ${initMeta.ogImage}`);
  assert.ok(initMeta.twImage.endsWith("/images/og/og-diagnostic.png"), `Bad twitter:image: ${initMeta.twImage}`);
  assert.notEqual(initMeta.bodyBgAttach, "fixed", "body must not use background-attachment: fixed");
  assert.equal(initMeta.tracks, 2);
  assert.ok(initMeta.quickstart.includes("Combined 20-Q Baseline"), "Missing Combined 20-Q Baseline button");
  assert.equal(bankRequests.length, 0, `Expected 0 bank fetches on init, got ${bankRequests.length}`);
  await assertNoOverflow(page, "desktop-launcher-light");
  await page.screenshot({ path: path.join(SCRATCH_DIR, "diag_v2_desktop_launcher.png"), fullPage: true });

  // 2. Helper checks + concept deduplication inside sampleBaseline()
  const helperReport = await page.evaluate(() => {
    const h = globalThis.__DIAG_HELPERS__;
    const q = { id: "T1", sub: "geo", set: 1, topic: "T", q: "Q?", o: ["A", "B", "C", "D"], a: 2, e: "E" };
    const seen = new Set();
    for (let s = 1; s <= 40; s++) {
      const sh = h.shuffleOptions(q, s);
      if (sh.o[sh.a] !== "C") return { ok: false, reason: "wrong answer text after shuffle" };
      seen.add(sh.a);
    }
    const byPillar = {
      p1: [
        { id: "D1", sub: "offpage", topic: "Disavow", q: "When should you disavow toxic links?", o: ["a","b","c","d"], a: 0, e: "e" },
        { id: "D2", sub: "gsc", topic: "Manual", q: "Should toxic score trigger a disavow file?", o: ["a","b","c","d"], a: 0, e: "e" },
        { id: "U1", sub: "onpage", topic: "Intent", q: "How to classify query intent?", o: ["a","b","c","d"], a: 0, e: "e" },
        { id: "U2", sub: "onpage", topic: "Titles", q: "Best title length guideline?", o: ["a","b","c","d"], a: 0, e: "e" },
      ],
      p2: [
        { id: "I1", sub: "onpage", topic: "Media", q: "Why not trap text inside JPG images?", o: ["a","b","c","d"], a: 0, e: "e" },
        { id: "I2", sub: "tech", topic: "Rendering", q: "Why is infographic text inside PNG bad?", o: ["a","b","c","d"], a: 0, e: "e" },
        { id: "U3", sub: "tech", topic: "Schema", q: "JSON-LD validation check?", o: ["a","b","c","d"], a: 0, e: "e" },
        { id: "U4", sub: "tech", topic: "Logs", q: "Server log crawl check?", o: ["a","b","c","d"], a: 0, e: "e" },
      ],
    };
    const sample = h.sampleBaseline(byPillar, 4, 42);
    const disavowCount = sample.filter((x) => /disavow|toxic/i.test(x.q)).length;
    const imgTextCount = sample.filter((x) => /text.*(jpg|png)/i.test(x.q)).length;

    const encoded = h.encodeSharePayload({
      v: 1, label: "SEO Track Baseline (20 Q)", mode: "study", ts: Date.now(),
      correct: 17, wrong: 2, blind: 1, total: 20,
      subs: [{ name: "GEO & AI Search", pct: 100, correct: 4, wrong: 0, blind: 0, total: 4 }],
    });
    const decoded = h.decodeSharePayload(encoded);
    const bad1 = h.decodeSharePayload("#r=!!!invalid!!!");
    const bad2 = h.decodeSharePayload("#r=eyJiYWQiOnRydWV9");
    const flag = h.buildFlagUrl("https://github.com/infamous-lucifer/infamous-lucifer.github.io/issues/new", q, "GEO & AI Search");
    return {
      ok: seen.size === 4 && disavowCount <= 1 && imgTextCount <= 1 && !!decoded && decoded.correct === 17 && bad1 === null && bad2 === null && flag.startsWith("https://github.com/infamous-lucifer/infamous-lucifer.github.io/issues/new?"),
      encoded, disavowCount, imgTextCount,
    };
  });
  assert.equal(helperReport.ok, true, `Helper check failed: ${JSON.stringify(helperReport)}`);

  // 3. Malformed #r= falls back cleanly; valid #r= shows Shared Scorecard + Download Share Card PNG button
  for (const hash of ["#r=!!!invalid!!!", "#r=eyJiYWQiOnRydWV9"]) {
    await page.goto(`${baseUrl}/diagnostic/${hash}`, { waitUntil: "networkidle" });
    await page.waitForSelector(".diag-track-grid .diag-card");
  }
  await page.goto(`${baseUrl}/diagnostic/${helperReport.encoded}`, { waitUntil: "networkidle" });
  await page.waitForSelector(".diag-shared-card");
  assert.equal(bankRequests.length, 0);
  assert.ok(await page.locator(".diag-shared-card button", { hasText: "Download Share Card (PNG)" }).isVisible());
  assert.ok(await page.locator(".diag-hero").isHidden(), "Hero should hide in focus shared view");
  await page.click(".diag-shared-card button.btn.primary");
  await page.waitForSelector(".diag-track-grid .diag-card");

  // 4. SEO -> GEO & AI Search -> exact 1 bank fetch -> Quiz focus mode hides hero & footer, zero clipping
  await page.locator(".diag-track-grid .diag-card").first().click();
  await page.waitForSelector(".diag-pillar-grid .diag-card");
  await page.locator(".diag-pillar-grid .diag-card", { hasText: "GEO & AI Search" }).click();
  await page.waitForSelector(".diag-set-grid .diag-set-btn");
  assert.equal(bankRequests.length, 1);
  assert.ok(bankRequests[0].endsWith("/geo.json"));

  await page.locator(".diag-set-grid .diag-set-btn").first().click();
  await page.waitForSelector(".diag-quiz-shell");
  assert.ok(await page.locator(".diag-hero").isHidden(), "Hero must hide during active quiz");
  assert.ok(await page.locator(".site-footer").isHidden(), "Footer must hide during active quiz");
  const quizTop = await page.evaluate(() => {
    const hdr = document.querySelector(".site-header").getBoundingClientRect().bottom;
    const shell = document.querySelector(".diag-quiz-shell").getBoundingClientRect().top;
    return { hdr, shell };
  });
  assert.ok(quizTop.shell >= quizTop.hdr - 1, `Header clips quiz shell: ${JSON.stringify(quizTop)}`);
  await page.screenshot({ path: path.join(SCRATCH_DIR, "diag_v2_desktop_quiz.png"), fullPage: true });

  // Complete 20 Qs
  await page.keyboard.press("1");
  await page.waitForSelector(".diag-explain");
  for (let i = 1; i < 20; i++) {
    await page.keyboard.press("Enter");
    await page.waitForFunction((n) => document.body.innerText.includes(`Question ${n} of 20`), i + 1);
    await page.keyboard.press(i % 5 === 0 ? "5" : "2");
    await page.waitForSelector(".diag-explain");
  }
  await page.keyboard.press("Enter");
  await page.waitForSelector(".diag-results-head");
  assert.ok(await page.locator(".diag-hero").isHidden(), "Hero must hide on results view");
  assert.equal(await page.locator(".diag-bar-list").count(), 1, "Expected responsive HTML bar list");
  assert.equal(await page.locator(".diag-share-input").count(), 1, "Expected visible shareable URL input");
  const shareVal = await page.locator(".diag-share-input").inputValue();
  assert.ok(shareVal.includes("#r="), `Share input missing #r=: ${shareVal}`);
  await page.locator(".diag-share-panel button", { hasText: "Copy Link" }).click();
  assert.ok(page.url().includes("#r="), `Copy Link should update address bar hash, got ${page.url()}`);

  // Test PNG download fires a real .png download event
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator(".diag-share-panel button", { hasText: "Download Share Card (PNG)" }).click(),
  ]);
  assert.ok(download.suggestedFilename().endsWith(".png"), `Expected .png download, got ${download.suggestedFilename()}`);

  await assertNoOverflow(page, "desktop-results-light");
  await page.screenshot({ path: path.join(SCRATCH_DIR, "diag_v2_desktop_results.png"), fullPage: false });

  await page.click("#theme-toggle");
  await page.waitForTimeout(150);
  await assertNoOverflow(page, "desktop-results-dark");
  await page.screenshot({ path: path.join(SCRATCH_DIR, "diag_v2_desktop_results_dark.png"), fullPage: false });

  // 5. Mobile 390x844 check: readable bar labels (>= 13px), zero overflow, combined baseline works
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mCtx.newPage();
  mPage.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(`[mobile] ${msg.text()}`);
  });
  mPage.on("pageerror", (err) => pageErrors.push(`[mobile] ${String(err)}`));

  await mPage.goto(`${baseUrl}/diagnostic/${helperReport.encoded}`, { waitUntil: "networkidle" });
  await mPage.waitForSelector(".diag-bar-label");
  const barFontSize = await mPage.evaluate(() =>
    parseFloat(getComputedStyle(document.querySelector(".diag-bar-label")).fontSize)
  );
  assert.ok(barFontSize >= 13, `Mobile bar label too small: ${barFontSize}px`);
  await assertNoOverflow(mPage, "mobile-shared-results");
  await mPage.screenshot({ path: path.join(SCRATCH_DIR, "diag_v2_mobile_results.png"), fullPage: true });

  await mPage.goto(`${baseUrl}/diagnostic/`, { waitUntil: "networkidle" });
  await mPage.waitForSelector(".diag-quickstart");
  await mPage.locator(".diag-quickstart button", { hasText: "Combined 20-Q Baseline" }).click();
  await mPage.waitForSelector(".diag-quiz-shell");
  assert.ok((await mPage.locator(".diag-quiz-shell").innerText()).includes("Question 1 of 20"));
  await assertNoOverflow(mPage, "mobile-combined-quiz");

  const realErrors = consoleErrors.filter(
    (e) => !e.includes("fonts.googleapis.com") && !e.includes("fonts.gstatic.com")
  );
  assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join(" | ")}`);
  assert.equal(realErrors.length, 0, `Console/CSP errors: ${realErrors.join(" | ")}`);

  console.log(JSON.stringify({
    status: "PASS",
    ogImage: initMeta.ogImage,
    bodyBgAttach: initMeta.bodyBgAttach,
    mobileBarFontSize: barFontSize,
    shareUrlUpdatedAddressBar: true,
    pngDownload: download.suggestedFilename(),
    dedupeCheck: { disavowCount: helperReport.disavowCount, imgTextCount: helperReport.imgTextCount },
    consoleErrors: realErrors,
    pageErrors,
  }, null, 2));
} finally {
  await browser.close();
  server.close();
}
