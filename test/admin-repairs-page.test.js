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
  vm.runInContext(read("admin/v2/repairs.js"), ctx);
  return win.HT;
}
const order = (extra = {}) => ({
  id: 42,
  name: "Noor Haddad",
  email: "noor@example.nl",
  phone: "0612345678",
  service_name: "Scherm vervangen",
  service_group: "Scherm",
  imei: "356938035643809",
  status: "Nieuw",
  extra_fields: JSON.stringify({ brand: "Apple", model: "iPhone 13" }),
  ...extra,
});

test("repairs page: queue metadata is parsed safely", () => {
  const HT = loadHT();
  assert.equal(HT.repairs.device(order()), "Apple iPhone 13");
  assert.equal(HT.repairs.device(order({ extra_fields: "not json" })), "");
  assert.equal(HT.repairs.device(order({ extra_fields: "[1,2]" })), "");
  assert.equal(HT.repairs.device(order({ extra_fields: null })), "");
});

test("repairs page: search matches number, customer, device and IMEI", () => {
  const HT = loadHT();
  const o = order();
  for (const q of [
    "ht-42",
    "42",
    "noor",
    "NOOR@EXAMPLE",
    "iphone 13",
    "356938",
    "scherm",
  ])
    assert.equal(HT.repairs.matches(o, q), true, q);
  assert.equal(HT.repairs.matches(o, "samsung"), false);
  assert.equal(HT.repairs.matches(o, ""), true);
});

test("repairs page: status tab counts", () => {
  const HT = loadHT();
  const c = HT.repairs.counts([
    order(),
    order({ id: 2 }),
    order({ id: 3, status: "Voltooid" }),
    order({ id: 4, status: "Onbekend" }),
  ]);
  assert.equal(c[""], 4);
  assert.equal(c["Nieuw"], 2);
  assert.equal(c["Voltooid"], 1);
  assert.equal(c["Geannuleerd"], 0);
});

test("repairs page: waiting statuses get the warning colour", () => {
  const HT = loadHT();
  assert.equal(HT.statusTone("Wacht op klant"), "warn");
  assert.equal(HT.statusTone("Wacht op leverancier"), "warn");
  assert.equal(HT.statusTone("Resultaat ontvangen"), "violet");
  assert.equal(HT.statusTone("Mislukt"), "bad");
});

test("repairs page: statuses match what the server accepts", () => {
  const HT = loadHT();
  const server = read("routes/admin-orders.js");
  const block = server.match(/const allowed = \[([\s\S]*?)\];/)[1];
  const allowed = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  // Every status in the admin dropdown must be accepted by the server
  // (the server also still accepts older statuses of existing orders).
  for (const status of HT.repairs.STATUSES)
    assert.ok(allowed.includes(status), status);
});

test("repairs page: wired into the admin and only calls existing endpoints", () => {
  const boot = read("admin/v2/boot.js"),
    index = read("admin/index.html"),
    src = read("admin/v2/repairs.js");
  assert.match(boot, /route: "repairs"[^\n]*page: HT\.pages\.repairs/);
  assert.ok(
    index.indexOf("v2/repairs.js") > -1 &&
      index.indexOf("v2/repairs.js") < index.indexOf("v2/boot.js"),
    "loaded before boot",
  );
  const used = new Set(
    [...src.matchAll(/"(\/api\/admin\/[^"]+)"/g)].map((m) =>
      m[1].replace(/\/$/, ""),
    ),
  );
  for (const u of [
    "/api/admin/orders",
    "/api/admin/orders/",
    "/api/admin/orders/",
  ])
    assert.ok(
      [...used].some((x) => x.startsWith(u.replace(/\/$/, ""))),
      u,
    );
  const routes =
    read("routes/admin-orders.js") + read("routes/repair-tracking.js");
  for (const p of [
    '/api/admin/orders"',
    "/api/admin/orders/:id/status",
    "/api/admin/orders/:id/events",
    "/api/admin/orders/:id/notes",
    "/api/admin/orders/:id/notify",
    '/api/admin/orders/:id"',
  ])
    assert.ok(routes.includes(p), p);
  assert.doesNotMatch(
    src,
    /innerHTML\s*=\s*[^;]*\bo\.(name|notes|email)\b(?![^;]*esc\()/,
    "customer text must be escaped",
  );
});
