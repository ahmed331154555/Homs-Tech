"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  normalizePricesPage,
  DEFAULT_PRICES_PAGE,
} = require("../utils/prices-page");
const { getAdminSiteSection } = require("../utils/admin-site-sections");

const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

test("prices page content: defaults, limits and safe images", () => {
  const empty = normalizePricesPage(undefined);
  assert.equal(empty.hero.title, DEFAULT_PRICES_PAGE.hero.title);
  assert.equal(empty.faq.length, 4);
  assert.equal(empty.hero.image, "assets/homs-iphone-showcase.webp");

  const own = normalizePricesPage({
    hero: { title: "Eigen titel", trust: ["A", "", "B"], image: "" },
    faq: [
      { q: "Vraag", a: "" },
      { q: "Echt", a: "Ja" },
    ],
    steps: [{ title: "Een", text: "x" }],
  });
  assert.equal(own.hero.image, "", "no photo is allowed");
  assert.deepEqual(own.hero.trust, ["A", "B"]);
  assert.deepEqual(own.faq, [{ q: "Echt", a: "Ja" }]);
  assert.equal(own.steps.length, 1);

  const bad = normalizePricesPage({ hero: { image: "javascript:alert(1)" } });
  assert.equal(bad.hero.image, DEFAULT_PRICES_PAGE.hero.image);
  const data = normalizePricesPage({
    hero: { image: "data:image/webp;base64,AAAA" },
  });
  assert.equal(data.hero.image, "data:image/webp;base64,AAAA");
  const svg = normalizePricesPage({
    hero: { image: "data:image/svg+xml;base64,AAAA" },
  });
  assert.equal(svg.hero.image, DEFAULT_PRICES_PAGE.hero.image);
});

test("prices page content: admin section and public page wiring", () => {
  const config = getAdminSiteSection("pricespage");
  assert.deepEqual([...config.writeFields], ["pricesPage"]);
  assert.equal(
    config.sanitize({ pricesPage: { formTitle: " X " } }).pricesPage.formTitle,
    "X",
  );
  const route = read("routes/site-settings.js");
  assert.match(route, /\/api\/site\/prices-image/);
  assert.match(
    route,
    /pricesPage\.hero\.image = `\/api\/site\/prices-image\?v=\$\{hash\}`/,
  );
  const html = read("prices.html");
  assert.match(html, /function renderPricesPage\(pp\)/);
  assert.match(html, /id="pqImg"[^>]*hidden/);
  const boot = read("admin/v2/boot.js");
  assert.match(boot, /"s-prices-page": HT\.pages\.pricesPage/);
});
