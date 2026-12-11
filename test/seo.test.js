"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const {
  SEO_PAGES,
  normalizeSeo,
  applySeo,
  readPageDefaults,
} = require("../utils/seo");

test("normalizeSeo trims, dedupes keyword tags and fills every page", () => {
  const seo = normalizeSeo({
    pages: {
      home: {
        title: "  iPhone reparatie <b>Rotterdam</b> ",
        keywords: "Scherm, scherm, a, batterij vervangen",
      },
      unknown: { title: "x" },
    },
    business: { areas: ["rotterdam", "Rotterdam", "delft"] },
  });
  assert.equal(seo.pages.home.title, "iPhone reparatie b Rotterdam /b");
  assert.deepEqual(seo.pages.home.keywords, ["scherm", "batterij vervangen"]);
  assert.equal(seo.pages.unknown, undefined);
  assert.equal(Object.keys(seo.pages).length, SEO_PAGES.length);
  assert.deepEqual(seo.business.areas, ["Rotterdam", "Delft"]);
});

test("applySeo rewrites title, description, og tags and keywords safely", () => {
  const html = fs.readFileSync(
    path.join(__dirname, "..", "repair.html"),
    "utf8",
  );
  const seo = normalizeSeo({
    pages: {
      repair: {
        title: 'Telefoon reparatie "aan huis" & opsturen',
        description: "Scherm of batterij kapot? Wij repareren aan huis.",
        keywords: ["iphone reparatie", "scherm vervangen"],
      },
    },
    business: { areas: ["Rotterdam"] },
  });
  const out = applySeo(html, "repair", seo, {
    tradeName: "HOMS TECH",
    address: "Castor 71A",
    postalCode: "2651 GX",
    city: "Berkel en Rodenrijs",
    phone: "+31612345678",
    email: "mail@inbound.homs-tech.nl",
  });
  assert.match(
    out,
    /<title>Telefoon reparatie "aan huis" &amp; opsturen<\/title>/,
  );
  assert.match(
    out,
    /<meta name="description" content="Scherm of batterij kapot\? Wij repareren aan huis\." \/>/,
  );
  assert.match(
    out,
    /<meta name="keywords" content="iphone reparatie, scherm vervangen" \/>/,
  );
  assert.match(
    out,
    /property="og:title" content="Telefoon reparatie &quot;aan huis&quot; &amp; opsturen"/,
  );
  assert.equal((out.match(/name="description"/g) || []).length, 1);
  const json = JSON.parse(
    out.match(/data-seo="business">([^<]*)<\/script>/)[1],
  );
  assert.equal(json["@type"], "LocalBusiness");
  assert.equal(json.address.addressLocality, "Berkel en Rodenrijs");
  assert.equal(json.areaServed[0].name, "Rotterdam");
  assert.equal(json.email, undefined, "inbound address is not published");
});

test("applySeo leaves pages alone when nothing is set (except business data)", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "shop.html"), "utf8");
  assert.equal(applySeo(html, "shop", normalizeSeo({}), {}), html);
  const d = readPageDefaults(html);
  assert.ok(d.title.includes("HOMS TECH"));
  assert.ok(d.description.length > 40);
});

test("every SEO page file exists", () => {
  SEO_PAGES.forEach((p) =>
    assert.ok(fs.existsSync(path.join(__dirname, "..", p.file)), p.file),
  );
});
