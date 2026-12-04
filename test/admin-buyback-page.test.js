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
  vm.runInContext(read("admin/v2/buyback.js"), ctx);
  return win.HT;
}
const order = (extra = {}) => ({
  id: 7,
  order_no: "IK-0007",
  name: "Sami Khoury",
  email: "sami@example.nl",
  phone: "0698765432",
  device: "iPhone 12 128GB",
  offered_price: 250,
  sale_inspected_value: null,
  status: "Nieuw",
  trade_in: false,
  ...extra,
});

test("buyback page: search matches number, customer, email and device", () => {
  const HT = loadHT();
  for (const q of ["ik-0007", "sami", "SAMI@EXAMPLE", "iphone 12", "0698"])
    assert.equal(HT.buyback.matches(order(), q), true, q);
  assert.equal(HT.buyback.matches(order(), "samsung"), false);
  assert.equal(HT.buyback.matches(order(), ""), true);
});

test("buyback page: status counts ignore unknown statuses", () => {
  const HT = loadHT();
  const c = HT.buyback.counts([
    order(),
    order({ id: 2, status: "Klant akkoord" }),
    order({ id: 3, status: "Rommel" }),
  ]);
  assert.equal(c[""], 3);
  assert.equal(c["Nieuw"], 1);
  assert.equal(c["Klant akkoord"], 1);
  assert.equal(c["Voltooid"], 0);
});

test("buyback page: next step follows the status and linked trade-ins are read-only", () => {
  const HT = loadHT(),
    n = (x) => HT.buyback.nextStep(order(x));
  assert.equal(n({ status: "Nieuw" }), "inspect");
  assert.equal(n({ status: "In behandeling" }), "inspect");
  assert.equal(n({ status: "Aanbod klaar" }), "send-offer");
  assert.equal(n({ status: "Aanbod verzonden" }), "await-customer");
  assert.equal(n({ status: "Klant akkoord" }), "settle");
  assert.equal(n({ status: "Klant niet akkoord" }), "declined");
  assert.equal(n({ status: "Voltooid" }), "done");
  assert.equal(n({ trade_in: true, status: "Klant akkoord" }), "linked");
});

test("buyback page: shows the inspected value when present, else the estimate", () => {
  const HT = loadHT();
  assert.equal(HT.buyback.value(order()), 250);
  assert.equal(HT.buyback.value(order({ sale_inspected_value: 210 })), 210);
  assert.equal(HT.buyback.value(order({ sale_inspected_value: 0 })), 0);
});

test("buyback page: statuses and hand-editable statuses exist on the server", () => {
  const HT = loadHT();
  const server = read("routes/admin-buyback-orders.js");
  for (const s of HT.buyback.STATUSES)
    assert.ok(
      server.includes("'" + s + "'") || server.includes('"' + s + '"'),
      s,
    );
  const allowed = server.match(/const allowed = \[([^\]]*)\]/)[1];
  assert.deepEqual(
    Array.from(HT.buyback.EDITABLE),
    [...allowed.matchAll(/"([^"]+)"/g)].map((m) => m[1]),
  );
});

test("buyback page: wired into the admin and only calls existing endpoints with the server's field names", () => {
  const boot = read("admin/v2/boot.js"),
    index = read("admin/index.html"),
    src = read("admin/v2/buyback.js"),
    routes = read("routes/admin-buyback-orders.js");
  assert.match(boot, /route: "buyback"[^\n]*page: HT\.pages\.buyback/);
  assert.ok(
    index.indexOf("v2/buyback.js") > -1 &&
      index.indexOf("v2/buyback.js") < index.indexOf("v2/boot.js"),
    "loaded before boot",
  );
  for (const p of [
    '/api/admin/buyback-orders"',
    '/api/admin/buyback-orders/:id"',
    "/:id/inspection",
    "/:id/offer",
    '/:id/settlement"',
    "/:id/settlement-email",
    '/:id/shipping-label"',
    "/:id/shipping-label-email",
    "/:id/status",
  ])
    assert.ok(routes.includes(p), p);
  for (const p of [
    "/inspection",
    "/offer",
    "/settlement",
    "/settlement-email",
    "/shipping-label",
    "/shipping-label-email",
    "/status",
  ])
    assert.ok(src.includes('base + "' + p + '"'), p);
  for (const f of [
    "inspectedValue",
    "reason",
    "settlementNote",
    "fileName",
    "trackingNumber",
    "fileData",
  ]) {
    assert.ok(routes.includes("req.body?." + f), "server " + f);
    assert.ok(src.includes(f), "client " + f);
  }
  assert.doesNotMatch(
    src,
    /innerHTML\s*=\s*[^;]*\bo\.(name|email|address|iban)\b(?![^;]*esc\()/,
    "customer text must be escaped",
  );
});

test("buyback page: every Dutch UI string has an Arabic translation", () => {
  const src = read("admin/v2/buyback.js"),
    dict = read("admin/v2/i18n.js");
  const keys = new Set();
  for (const m of src.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) keys.add(m[1]);
  for (const m of src.matchAll(
    /\b(?:card|kv|line)\(\s*(?:"[a-z]+",\s*)?"((?:[^"\\]|\\.)*)"/g,
  ))
    keys.add(m[1]);
  const missing = [...keys].filter(
    (k) => !dict.includes(JSON.stringify(k) + ":"),
  );
  assert.deepEqual(missing, []);
});

test("buyback page: customer answers show the question and a readable value", () => {
  const HT = loadHT();
  const html = HT.buyback.answerRows({
    protocol4_battery:
      '{"type":"options","value":"Nee","question":"Is de batterijcapaciteit minimaal 85%?"}',
    protocol4_check_0:
      '{"type":"info","value":"","question":"Het toestel ziet er als nieuw uit"}',
    plain: "ja",
    tricky: '{"question":"<b>x</b>","value":"<img src=x>"}',
  });
  assert.match(
    html,
    /Is de batterijcapaciteit minimaal 85%\?<\/p><strong>Nee<\/strong>/,
  );
  assert.match(
    html,
    /Het toestel ziet er als nieuw uit<\/p><strong>—<\/strong>/,
  );
  assert.match(html, /<p>plain<\/p><strong>ja<\/strong>/);
  assert.doesNotMatch(html, /\{"type"/, "raw JSON must not be shown");
  assert.doesNotMatch(html, /<b>x<\/b>|<img/, "user text must be escaped");
});
