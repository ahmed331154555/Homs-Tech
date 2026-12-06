"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {
  DEFAULT_ABOUT_PAGE,
  normalizeAboutPage,
} = require("../utils/about-page");
const { getAdminSiteSection } = require("../utils/admin-site-sections");

const read = (file) =>
  fs.readFileSync(path.join(__dirname, "..", file), "utf8");

test("about page content falls back to defaults", () => {
  const out = normalizeAboutPage(null);
  assert.equal(out.highlight, DEFAULT_ABOUT_PAGE.highlight);
  assert.equal(out.stats.length, 2);
  assert.equal(out.tiles.length, 4);
  assert.equal(out.showRating, true);
  assert.equal(out.showReview, true);
});

test("about page content is trimmed, limited and validated", () => {
  const out = normalizeAboutPage({
    title: "  Wie zijn wij ",
    stats: [
      { value: "10k", label: "klanten" },
      { value: "2", label: "x" },
      { value: "3", label: "y" },
    ],
    tiles: Array.from({ length: 12 }, (_, i) => ({
      icon: i ? "bolt" : "<x>",
      title: "T" + i,
      text: "a",
    })),
    showRating: false,
    area: { text: "Rotterdam" },
  });
  assert.equal(out.title, "Wie zijn wij");
  assert.equal(out.stats.length, 2);
  assert.equal(out.tiles.length, 8);
  assert.equal(out.tiles[0].icon, "star");
  assert.equal(out.tiles[1].icon, "bolt");
  assert.equal(out.showRating, false);
  assert.equal(out.area.text, "Rotterdam");
  assert.equal(normalizeAboutPage({ tiles: [] }).tiles.length, 0);
});

test("about page is an admin section and a native admin page", () => {
  const config = getAdminSiteSection("aboutpage");
  assert.deepEqual([...config.writeFields], ["aboutPage"]);
  assert.equal(
    config.sanitize({ aboutPage: { title: " X " } }).aboutPage.title,
    "X",
  );
  assert.match(
    read("admin/v2/boot.js"),
    /"s-about-page": HT\.pages\.aboutPage/,
  );
  assert.match(read("admin/v2/settings.js"), /"s-about-page"/);
  assert.match(read("admin/index.html"), /v2\/about-page\.js/);
});

test("about page renders the bento from /api/site?view=about", () => {
  const html = read("about.html");
  assert.match(html, /class="ab-grid" id="abGrid"/);
  assert.match(html, /fetch\("\/api\/site\?view=about"/);
  assert.match(html, /aboutPage: normalizeAboutPage|ab-oddlast/);
  assert.match(
    read("routes/site-settings.js"),
    /aboutPage: normalizeAboutPage\(row\.about_page\)/,
  );
});

test("about page admin: every Dutch UI string has an Arabic translation", () => {
  const src = read("admin/v2/about-page.js"),
    dict = read("admin/v2/i18n.js");
  const keys = new Set();
  for (const m of src.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) keys.add(m[1]);
  for (const m of src.matchAll(
    /section\(\s*"((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)"/g,
  )) {
    keys.add(m[1]);
    keys.add(m[2]);
  }
  for (const m of src.matchAll(/\["[a-z]+", "([^"]+)"\]/g)) keys.add(m[1]);
  const missing = [...keys].filter(
    (k) => !dict.includes(JSON.stringify(k) + ":"),
  );
  assert.deepEqual(missing, []);
});
