"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {
  DEFAULT_HOME_HERO,
  normalizeHomeHero,
  publicHomeHero,
} = require("../utils/home-hero");
const { getAdminSiteSection } = require("../utils/admin-site-sections");
const { sanitizeHomepageSiteData } = require("../utils/site-data-sanitizers");

const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

test("home hero falls back to the current homepage texts", () => {
  const h = normalizeHomeHero(null);
  assert.equal(h.titleTop, DEFAULT_HOME_HERO.titleTop);
  assert.equal(h.theme, "navy");
  assert.match(h.image, /^assets\//);
});

test("home hero cleans links, theme and image", () => {
  const h = normalizeHomeHero({
    titleTop: "  Kerstdeals ",
    button1Link: "javascript:alert(1)",
    button2Text: "",
    theme: "pink",
    image: "",
  });
  assert.equal(h.titleTop, "Kerstdeals");
  assert.equal(h.button1Link, DEFAULT_HOME_HERO.button1Link);
  assert.equal(h.button2Text, "");
  assert.equal(h.theme, "navy");
  assert.equal(h.image, "");
  const pub = publicHomeHero(
    { image: "data:image/webp;base64,QUJD" },
    () => "x",
  );
  assert.equal(pub.image, "/api/site/hero-image?v=x");
});

test("home hero is an admin page, reaches the homepage API and is rendered", () => {
  assert.deepEqual(
    [...getAdminSiteSection("homehero").writeFields],
    ["homeHero"],
  );
  assert.match(
    read("admin/v2/boot.js"),
    /route: "home-hero"[^\n]*HT\.pages\.homeHero/,
  );
  assert.ok(sanitizeHomepageSiteData({ homeHero: { titleTop: "x" } }).homeHero);
  assert.match(
    read("routes/site-settings.js"),
    /s\.data->'homeHero' AS home_hero/,
  );
  assert.match(read("index.html"), /data\.homeHero/);
});

test("homepage HTML is rendered with the saved hero", () => {
  const { renderHomeHero } = require("../utils/home-hero-render");
  const html = fs.readFileSync(
    path.join(__dirname, "..", "index.html"),
    "utf8",
  );
  const out = renderHomeHero(html, {
    kicker: "Deals",
    titleTop: "Telefoon <kapot>?",
    titleBottom: "Vandaag gemaakt",
    button1Text: "Plan",
    button1Link: "repair.html",
    button2Text: "",
    theme: "green",
    image: "",
  });
  assert.match(out, /id="heroTop">Telefoon &lt;kapot&gt;\?</);
  assert.match(out, /hero-inner ht-green" id="homeHero"/);
  assert.match(out, /id="heroKicker"[^>]*>Deals</);
  assert.match(out, /id="heroButton1"[^>]*href="repair\.html"[^>]*>Plan</);
  assert.match(out, /id="heroButton2"[^>]*hidden/);
  assert.match(out, /id="heroDevice" style="display:none"/);
});
