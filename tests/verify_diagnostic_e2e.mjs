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

function assertNoOverflow(page, label) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  })).then(({ scrollWidth, innerWidth }) => {
    assert.ok(
      scrollWidth <= innerWidth + 1,
      `Horizontal overflow at ${label}: scrollWidth=${scrollWidth} > innerWidth=${innerWidth}`
    );
  });
}

const { server, baseUrl } = await startServer();
const browser = await chromium.launch({ headless: true });

try {
  const consoleErrors = [];
  const pageErrors = [];
  const bankRequests = [];

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();

  // Seed corrupt localStorage BEFORE load (Review Focus #3)
  await page.addInitScript(() => {
    localStorage.setItem("seo_deep_diag_1300_v1", "{broken");
    localStorage.setItem("seo_deep_diag_sets_v1", "[]");
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("request", (req) => {
    const u = req.url();
    if (u.includes("/assets/diagnostic/banks/")) bankRequests.push(u);
  });

  // 1. Initial load with corrupt localStorage -> 0 bank fetches, 2 track cards
  await page.goto(`${baseUrl}/diagnostic/`, { waitUntil: "networkidle" });
  await page.waitForSelector(".diag-track-grid .diag-card");
  assert.equal(await page.locator(".diag-track-grid .diag-card").count(), 2, "Expected 2 tracks");
  assert.equal(bankRequests.length, 0, `Expected 0 bank fetches on init, got ${bankRequests.length}`);
  await assertNoOverflow(page, "desktop-launcher-light");
  await page.screenshot({ path: path.join(SCRATCH_DIR, "diag_desktop_launcher.png"), fullPage: true });

  // 2. Helper sanity checks inside real browser context (Review Focus #1 & #5)
  const helperReport = await page.evaluate(() => {
    const h = globalThis.__DIAG_HELPERS__;
    const q = { id: "T1", sub: "geo", set: 1, topic: "T", q: "Q?", o: ["A", "B", "C", "D"], a: 2, e: "E" };
    const seen = new Set();
    for (let s = 1; s <= 40; s++) {
      const sh = h.shuffleOptions(q, s);
      if (sh.o[sh.a] !== "C") return { ok: false, reason: "wrong answer text after shuffle" };
      seen.add(sh.a);
    }
    const byPillar = {};
    for (let p = 1; p <= 6; p++) {
      byPillar[`p${p}`] = Array.from({ length: 10 }, (_, i) => ({ id: `P${p}_${i}`, sub: `p${p}`, set: 1, topic: "t", q: "q", o: ["a","b","c","d"], a: 0, e: "e" }));
    }
    const sample = h.sampleBaseline(byPillar, 20);
    const ids = new Set(sample.map((x) => x.id));
    const pillarsHit = new Set(sample.map((x) => x.sub));
    const encoded = h.encodeSharePayload({
      v: 1, label: "GEO & AI Search", mode: "study", date: "2026-12-26",
      correct: 3, wrong: 1, blind: 1, total: 5,
      subs: [{ label: "GEO & AI Search", pct: 60, correct: 3, total: 5 }],
    });
    const decoded = h.decodeSharePayload(encoded);
    const bad1 = h.decodeSharePayload("#r=!!!invalid!!!");
    const bad2 = h.decodeSharePayload("#r=eyJiYWQiOnRydWV9");
    const flag = h.buildFlagUrl("https://github.com/infamous-lucifer/infamous-lucifer.github.io/issues/new", q, "GEO & AI Search");
    return {
      ok: seen.size === 4 && sample.length === 20 && ids.size === 20 && pillarsHit.size === 6 && !!decoded && decoded.correct === 3 && bad1 === null && bad2 === null && flag.startsWith("https://github.com/infamous-lucifer/infamous-lucifer.github.io/issues/new?"),
      encoded,
      seenSize: seen.size,
      sampleLen: sample.length,
      pillarsHit: pillarsHit.size,
    };
  });
  assert.equal(helperReport.ok, true, `Helper check failed: ${JSON.stringify(helperReport)}`);

  // 3. Malformed #r= hashes fall back cleanly to Track Launcher (Review Focus #2)
  for (const hash of ["#r=!!!invalid!!!", "#r=eyJiYWQiOnRydWV9"]) {
    await page.goto(`${baseUrl}/diagnostic/${hash}`, { waitUntil: "networkidle" });
    await page.waitForSelector(".diag-track-grid .diag-card");
    assert.equal(await page.locator(".diag-track-grid .diag-card").count(), 2);
  }

  // 4. Valid #r= renders Shared Scorecard with 0 bank fetches & CTA clears hash
  await page.goto(`${baseUrl}/diagnostic/${helperReport.encoded}`, { waitUntil: "networkidle" });
  await page.waitForSelector(".diag-shared-card");
  assert.equal(bankRequests.length, 0, "Shared scorecard must not fetch bank JSONs");
  await page.screenshot({ path: path.join(SCRATCH_DIR, "diag_shared_card.png"), fullPage: true });
  await page.click(".diag-shared-card button.btn.primary");
  await page.waitForSelector(".diag-track-grid .diag-card");

  // 5. Navigate SEO -> GEO & AI Search -> verify EXACTLY 1 bank fetch (geo.json)
  await page.locator(".diag-track-grid .diag-card").first().click();
  await page.waitForSelector(".diag-pillar-grid .diag-card");
  assert.equal(await page.locator(".diag-pillar-grid .diag-card").count(), 6, "SEO should have 6 pillars");
  await page.locator(".diag-pillar-grid .diag-card", { hasText: "GEO & AI Search" }).click();
  await page.waitForSelector(".diag-set-grid .diag-set-btn");
  assert.equal(bankRequests.length, 1, `Expected 1 bank fetch, got ${bankRequests.length}`);
  assert.ok(bankRequests[0].endsWith("/geo.json"), `Expected geo.json, got ${bankRequests[0]}`);

  // 6. Start Set 1 -> test Flag question URL, keyboard 1-4 / 5 / Enter, complete set -> Results + SVG chart + weak-area resources
  await page.locator(".diag-set-grid .diag-set-btn").first().click();
  await page.waitForSelector(".diag-quiz-shell");
  const flagHref = await page.locator("a.diag-flag-link").getAttribute("href");
  assert.ok(
    flagHref && flagHref.startsWith("https://github.com/infamous-lucifer/infamous-lucifer.github.io/issues/new?"),
    `Bad flag URL: ${flagHref}`
  );
  await page.screenshot({ path: path.join(SCRATCH_DIR, "diag_desktop_quiz.png"), fullPage: true });

  // Answer Q1 with key '1', verify explanation appears in Study Mode, press Enter for Q2
  await page.keyboard.press("1");
  await page.waitForSelector(".diag-explain");
  await page.keyboard.press("Enter");
  // Wait for Q2 and answer with '5' (Blind Spot)
  await page.waitForFunction(() => document.body.innerText.includes("Question 2 of 20"));
  await page.keyboard.press("5");
  await page.waitForSelector(".diag-explain");
  // Complete remaining 18 questions rapidly via keys 1/5 + Enter
  for (let i = 2; i < 20; i++) {
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      (n) => document.body.innerText.includes(`Question ${n} of 20`),
      i + 1
    );
    await page.keyboard.press(i % 4 === 0 ? "5" : "2");
    await page.waitForSelector(".diag-explain");
  }
  await page.keyboard.press("Enter");
  await page.waitForSelector(".diag-results-head");
  assert.equal(await page.locator(".diag-svg-chart").count(), 1, "Expected inline SVG chart");
  assert.ok((await page.locator(".diag-resources").count()) === 1, "Expected weak-area resources block");
  await assertNoOverflow(page, "desktop-results-light");
  await page.screenshot({ path: path.join(SCRATCH_DIR, "diag_desktop_results.png"), fullPage: true });

  // Toggle dark mode and verify zero overflow + screenshot
  await page.click("#theme-toggle");
  await page.waitForTimeout(150);
  const theme = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
  assert.equal(theme, "dark", "Theme toggle should activate dark mode");
  await assertNoOverflow(page, "desktop-results-dark");
  await page.screenshot({ path: path.join(SCRATCH_DIR, "diag_desktop_results_dark.png"), fullPage: true });

  // Pressing keyboard shortcut '1' on Results View must do nothing (stays on results)
  await page.keyboard.press("1");
  assert.equal(await page.locator(".diag-results-head").count(), 1, "Shortcuts must ignore Results View");

  // 7. Mobile 390x844 check (launcher + quiz + results + dark mode)
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mCtx.newPage();
  mPage.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(`[mobile] ${msg.text()}`);
  });
  mPage.on("pageerror", (err) => pageErrors.push(`[mobile] ${String(err)}`));

  await mPage.goto(`${baseUrl}/diagnostic/`, { waitUntil: "networkidle" });
  await mPage.waitForSelector(".diag-track-grid .diag-card");
  await assertNoOverflow(mPage, "mobile-launcher");
  await mPage.screenshot({ path: path.join(SCRATCH_DIR, "diag_mobile_launcher.png"), fullPage: true });

  // Check Content Writing track has 6 pillars (including 3 new ones)
  await mPage.locator(".diag-track-grid .diag-card", { hasText: "Content Writing" }).click();
  await mPage.waitForSelector(".diag-pillar-grid .diag-card");
  assert.equal(await mPage.locator(".diag-pillar-grid .diag-card").count(), 6, "Writing should have 6 pillars");
  const wText = await mPage.locator(".diag-pillar-grid").innerText();
  for (const name of ["PR & Media Outreach", "E-Commerce & Product Copy", "Ghostwriting & Multimedia"]) {
    assert.ok(wText.includes(name), `Missing new pillar: ${name}`);
  }
  await assertNoOverflow(mPage, "mobile-writing-pillars");

  // Check shared scorecard on mobile
  await mPage.goto(`${baseUrl}/diagnostic/${helperReport.encoded}`, { waitUntil: "networkidle" });
  await mPage.waitForSelector(".diag-shared-card");
  await assertNoOverflow(mPage, "mobile-shared-card");

  // Verify Track Baseline fetches remaining banks cleanly & returns 20 questions
  await mPage.goto(`${baseUrl}/diagnostic/`, { waitUntil: "networkidle" });
  await mPage.waitForSelector(".diag-track-grid .diag-card");
  await mPage.locator(".diag-track-grid .diag-card", { hasText: "Content Writing" }).click();
  await mPage.waitForSelector("button", { hasText: "Quick 20-Q" });
  await mPage.locator("button", { hasText: "Quick 20-Q" }).first().click();
  await mPage.waitForSelector(".diag-quiz-shell");
  assert.ok((await mPage.locator(".diag-quiz-shell").innerText()).includes("Question 1 of 20"));
  await assertNoOverflow(mPage, "mobile-quiz");
  await mPage.screenshot({ path: path.join(SCRATCH_DIR, "diag_mobile_quiz.png"), fullPage: true });

  // Ignore harmless Google Fonts failures if offline, flag everything else + any CSP errors
  const realErrors = consoleErrors.filter(
    (e) => !e.includes("fonts.googleapis.com") && !e.includes("fonts.gstatic.com")
  );
  assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join(" | ")}`);
  assert.equal(realErrors.length, 0, `Console/CSP errors: ${realErrors.join(" | ")}`);

  console.log(
    JSON.stringify({
      status: "PASS",
      bankRequestsOnInit: 0,
      bankRequestsOnGeoClick: bankRequests,
      helperReport: { seenSize: helperReport.seenSize, sampleLen: helperReport.sampleLen, pillarsHit: helperReport.pillarsHit },
      consoleErrors: realErrors,
      pageErrors,
      screenshots: [
        "diag_desktop_launcher.png",
        "diag_desktop_quiz.png",
        "diag_desktop_results.png",
        "diag_desktop_results_dark.png",
        "diag_mobile_launcher.png",
        "diag_mobile_quiz.png",
        "diag_shared_card.png",
      ],
    }, null, 2)
  );
} finally {
  await browser.close();
  server.close();
}
