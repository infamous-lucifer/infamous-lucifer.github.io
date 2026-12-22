module.exports = function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy("src/css");
  eleventyConfig.addPassthroughCopy("src/js");
  eleventyConfig.addPassthroughCopy("src/images");
  eleventyConfig.addPassthroughCopy("src/assets");
  eleventyConfig.addPassthroughCopy("src/favicon.svg");

  // Collection of curated writing samples sorted by featured & date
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
