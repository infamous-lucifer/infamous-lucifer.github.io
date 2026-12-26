const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

function slugifyHeading(text) {
  return String(text)
    .toLowerCase()
    .replace(/&amp;|&/g, "and")
    .replace(/<[^>]+>/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

module.exports = function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy("src/css");
  eleventyConfig.addPassthroughCopy("src/js");
  eleventyConfig.addPassthroughCopy("src/images");
  eleventyConfig.addPassthroughCopy("src/assets");
  eleventyConfig.addPassthroughCopy("src/demos");
  eleventyConfig.addPassthroughCopy("src/favicon.svg");
  // IndexNow key file (must be served at site root)
  eleventyConfig.addPassthroughCopy("src/d0abafe3e611436798b37db945a4aa3b.txt");

  // Auto cache-bust stylesheet hash from current CSS content
  eleventyConfig.addGlobalData("cssHash", () => {
    try {
      const css = fs.readFileSync(path.join(__dirname, "src/css/style.css"), "utf8");
      return crypto.createHash("md5").update(css).digest("hex").slice(0, 8);
    } catch {
      return String(Date.now());
    }
  });

  // Collection of curated writing samples sorted by featured & word count
  eleventyConfig.addCollection("samples", function (collectionApi) {
    return collectionApi.getFilteredByGlob("src/samples/*.md").sort((a, b) => {
      return (b.data.featured ? 1 : 0) - (a.data.featured ? 1 : 0) || (b.data.wordCount || 0) - (a.data.wordCount || 0);
    });
  });

  // Collection of verified live published agency & client work
  eleventyConfig.addCollection("work", function (collectionApi) {
    return collectionApi.getFilteredByGlob("src/work/*.md").sort((a, b) => {
      return (a.data.order || 99) - (b.data.order || 99);
    });
  });

  // Dynamic taxonomy counts so filter bars never miss a category
  eleventyConfig.addFilter("countByField", function (items, field) {
    const counts = new Map();
    for (const item of items || []) {
      const val = item && item.data ? item.data[field] : null;
      if (!val) continue;
      counts.set(val, (counts.get(val) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([label, count]) => ({ label, count }));
  });

  // Reading time filter (~220 wpm)
  eleventyConfig.addFilter("readingTime", function (content) {
    if (!content) return "3 min read";
    const text = String(content).replace(/<[^>]+>/g, " ");
    const words = text.trim().split(/\s+/).length;
    const mins = Math.max(1, Math.round(words / 220));
    return `${mins} min read`;
  });

  // Word count formatter
  eleventyConfig.addFilter("formatWords", function (count) {
    if (!count) return "";
    return Number(count).toLocaleString("en-US") + " words";
  });

  // Strip duplicate H1 from sample Markdown body (layout renders the single page H1)
  eleventyConfig.addFilter("stripH1", function (content) {
    if (!content) return "";
    return String(content).replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/i, "");
  });

  // Add stable IDs to H2s in long-form sample content for jump navigation
  eleventyConfig.addFilter("addHeadingIds", function (content) {
    if (!content) return "";
    const used = new Map();
    return String(content).replace(/<h2(\b[^>]*)>([\s\S]*?)<\/h2>/gi, (match, attrs, inner) => {
      if (/\bid\s*=/i.test(attrs)) return match;
      const plain = inner.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim();
      let base = slugifyHeading(plain) || "section";
      const n = used.get(base) || 0;
      used.set(base, n + 1);
      const id = n === 0 ? base : `${base}-${n + 1}`;
      return `<h2${attrs} id="${id}">${inner}</h2>`;
    });
  });

  // Extract H2 headings with IDs for optional Table of Contents
  eleventyConfig.addFilter("extractToc", function (content) {
    if (!content) return [];
    const items = [];
    const used = new Map();
    const re = /<h2(\b[^>]*)>([\s\S]*?)<\/h2>/gi;
    let m;
    while ((m = re.exec(String(content))) !== null) {
      const attrs = m[1] || "";
      const plain = m[2].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim();
      if (!plain || /key takeaways/i.test(plain)) continue;
      const idMatch = attrs.match(/\bid\s*=\s*"([^"]+)"/i);
      let id;
      if (idMatch) {
        id = idMatch[1];
      } else {
        const base = slugifyHeading(plain) || "section";
        const n = used.get(base) || 0;
        used.set(base, n + 1);
        id = n === 0 ? base : `${base}-${n + 1}`;
      }
      items.push({ id, text: plain });
    }
    return items;
  });

  // Ensure non-hero article images lazy-load and decode asynchronously
  eleventyConfig.addFilter("lazyArticleImages", function (content) {
    if (!content) return "";
    let idx = 0;
    return String(content).replace(/<img\b([^>]*)>/gi, (match, attrs) => {
      idx += 1;
      let next = attrs;
      if (idx === 1) {
        if (!/\bfetchpriority\s*=/i.test(next)) next += ' fetchpriority="high"';
        if (!/\bdecoding\s*=/i.test(next)) next += ' decoding="async"';
      } else {
        if (!/\bloading\s*=/i.test(next)) next += ' loading="lazy"';
        if (!/\bdecoding\s*=/i.test(next)) next += ' decoding="async"';
      }
      return `<img${next}>`;
    });
  });

  return {
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
    },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
};
