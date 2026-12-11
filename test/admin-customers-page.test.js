"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

function loadHT() {
  const win = {};
  const ctx = vm.createContext({
    window: win,
    document: { documentElement: {} },
    localStorage: { getItem: () => null, setItem() {} },
    location: {},
  });
  vm.runInContext(read("admin/v2/core.js"), ctx);
  vm.runInContext(read("admin/v2/customers.js"), ctx);
  return win.HT;
}
const customer = (extra = {}) => ({
  id: 12,
  name: "Layla Haddad",
  email: "layla@example.nl",
  phone: "0612345678",
  address: "Hoofdstraat 1, Den Haag",
  created_at: "2026-11-30T10:00:00Z",
  ...extra,
});

test("customers page: search matches name, email, phone, address and id", () => {
  const HT = loadHT(),
    c = customer();
  for (const q of [
    "layla",
    "HADDAD",
    "layla@example",
    "0612",
    "hoofdstraat",
    "12",
  ])
    assert.equal(HT.customers.matches(c, q), true, q);
  assert.equal(HT.customers.matches(c, "jan"), false);
  assert.equal(HT.customers.matches(c, ""), true);
});

test("customers page: initials for the avatar", () => {
  const HT = loadHT();
  assert.equal(HT.customers.initials("Layla Haddad"), "LH");
  assert.equal(HT.customers.initials("Sami"), "S");
  assert.equal(HT.customers.initials("  "), "?");
});

test("customers page: client validation mirrors the server rules", () => {
  const HT = loadHT(),
    v = HT.customers.validate;
  assert.equal(
    v({ name: "", email: "a@b.nl" }, false),
    "Naam en e-mail zijn verplicht.",
  );
  assert.equal(
    v({ name: "A", email: "geen-mail" }, false),
    "Vul een geldig e-mailadres in.",
  );
  assert.equal(v({ name: "A", email: " A@B.NL " }, false), null);
  assert.equal(
    v({ name: "A", email: "a@b.nl", password: "kort" }, true),
    "Het wachtwoord moet minimaal 8 tekens bevatten.",
  );
  assert.equal(
    v({ name: "A", email: "a@b.nl", password: "lang-genoeg" }, true),
    null,
  );
  assert.equal(
    v({ name: "A".repeat(121), email: "a@b.nl" }, false),
    "De naam mag maximaal 120 tekens bevatten.",
  );
  assert.equal(
    v({ name: "A", email: "a@b.nl", address: "x".repeat(501) }, false),
    "Het adres mag maximaal 500 tekens bevatten.",
  );
});

test("customers page: statuses the page depends on exist on the server routes", () => {
  const src = read("admin/v2/customers.js"),
    routes = read("routes/admin-customers.js");
  for (const p of [
    '"/api/admin/customers"',
    '"/api/admin/customers/:id"',
    '"/api/admin/customers/:id/password"',
  ])
    assert.ok(routes.includes(p), p);
  for (const p of [
    'BASE + "/" + encodeURIComponent(c.id)',
    'BASE + "/" + encodeURIComponent(c.id) + "/password"',
    'BASE, { method: "POST"',
  ])
    assert.ok(src.includes(p), p);
  for (const f of ["name", "email", "phone", "address", "password"])
    assert.ok(src.includes(f + ":"), f);
});

test("customers page: permissions gate edit and delete and the page is wired in", () => {
  const src = read("admin/v2/customers.js"),
    boot = read("admin/v2/boot.js"),
    index = read("admin/index.html");
  assert.match(src, /HT\.can\("customers\.update"\)/);
  assert.match(src, /HT\.can\("customers\.delete"\)/);
  // The Klanten route opens the CRM wrapper, whose "Accounts" tab renders this page.
  assert.match(boot, /route: "customers"[^\n]*page: HT\.pages\.clients/);
  assert.match(read("admin/v2/crm.js"), /HT\.pages\.customers\.render\(host\)/);
  assert.ok(
    index.indexOf("v2/customers.js") > -1 &&
      index.indexOf("v2/customers.js") < index.indexOf("v2/boot.js"),
    "loaded before boot",
  );
});

test("customers page: customer text is escaped before it reaches the DOM", () => {
  const src = read("admin/v2/customers.js");
  assert.doesNotMatch(
    src,
    /\+\s*c\.(name|email|phone|address)\b/,
    "customer text must not be concatenated raw",
  );
  assert.doesNotMatch(
    src,
    /\$\{\s*c\.(name|email|phone|address)\b/,
    "customer text must not be interpolated raw",
  );
  assert.match(src, /'<a href="mailto:' \+ esc\(c\.email\)/);
});

test("customers page: every Dutch UI string has an Arabic translation", () => {
  const src = read("admin/v2/customers.js"),
    dict = read("admin/v2/i18n.js");
  const keys = new Set();
  for (const m of src.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) keys.add(m[1]);
  for (const m of src.matchAll(/\b(?:field|kv|card)\(\s*"((?:[^"\\]|\\.)*)"/g))
    keys.add(m[1]);
  for (const m of src.matchAll(/return "((?:[^"\\]|\\.)*)"/g)) keys.add(m[1]);
  for (const m of src.matchAll(/text: t\("((?:[^"\\]|\\.)*)"\)/g))
    keys.add(m[1]);
  keys.add("Klant sinds");
  const missing = [...keys].filter(
    (k) => !dict.includes(JSON.stringify(k) + ":"),
  );
  assert.deepEqual(missing, []);
});
