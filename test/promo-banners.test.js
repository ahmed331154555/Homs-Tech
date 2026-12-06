"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {
  normalizePromoBanners,
  publicPromoBanners,
} = require("../utils/promo-banners");
const { getAdminSiteSection } = require("../utils/admin-site-sections");

const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

test("promo banners are cleaned and limited", () => {
  const [b] = normalizePromoBanners([
    {
      id: "Kerst!",
      title: " Je oude toestel ",
      code: "fd 15!",
      buttonLink: "javascript:alert(1)",
      image: "http://insecure.example/x.png",
      theme: "pink",
      placements: ["home", "evil", "home"],
      startsAt: "2026-12-10",
      endsAt: "2026-12-01",
    },
  ]);
  assert.equal(b.id, "kerst");
  assert.equal(b.title, "Je oude toestel");
  assert.equal(b.code, "FD15");
  assert.equal(b.buttonLink, "");
  assert.equal(b.image, "");
  assert.equal(b.theme, "navy");
  assert.deepEqual(b.placements, ["home"]);
  assert.equal(b.endsAt, "2026-12-10");
  assert.equal(
    normalizePromoBanners(new Array(30).fill({ title: "x" })).length,
    12,
  );
});

test("only live banners for the page are public, uploaded photos become URLs", () => {
  const list = [
    {
      id: "a",
      title: "Live",
      placements: ["home"],
      startsAt: "2026-12-01",
      endsAt: "2026-12-31",
      image: "data:image/webp;base64,QUJD",
    },
    { id: "b", title: "Later", placements: ["home"], startsAt: "2027-01-05" },
    { id: "c", title: "Off", active: false, placements: ["home"] },
    { id: "d", title: "Shop only", placements: ["shop"] },
    { id: "e", title: "Ended", placements: ["home"], endsAt: "2026-11-30" },
  ];
  const now = new Date("2026-12-06T12:00:00Z");
  const home = publicPromoBanners(list, "home", now, () => "h1");
  assert.deepEqual(
    home.map((b) => b.id),
    ["a"],
  );
  assert.equal(home[0].image, "/api/site/promo-image/a?v=h1");
  assert.deepEqual(
    publicPromoBanners(list, "shop", now).map((b) => b.id),
    ["d"],
  );
});

test("promos are an admin section, an admin page and placed on the public pages", () => {
  const cfg = getAdminSiteSection("promos");
  assert.deepEqual([...cfg.writeFields], ["promoBanners"]);
  assert.match(
    read("admin/v2/boot.js"),
    /route: "promos"[^\n]*HT\.pages\.promos/,
  );
  assert.match(read("admin/index.html"), /v2\/promos\.js/);
  for (const [file, page] of [
    ["index.html", "home"],
    ["devices.html", "devices"],
    ["repair.html", "repair"],
    ["uw-toestel-verkopen.html", "sell"],
    ["shop.html", "shop"],
  ]) {
    const html = read(file);
    assert.match(html, new RegExp('data-promo-page="' + page + '"'), file);
    assert.match(html, /assets\/homs-promos\.js/, file);
  }
  assert.match(read("routes/site-settings.js"), /\/api\/site\/promos/);
});
