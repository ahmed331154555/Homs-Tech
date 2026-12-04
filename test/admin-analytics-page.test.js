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
  vm.runInContext(read("admin/v2/analytics.js"), ctx);
  return win.HT;
}

test("customer analytics: counts buyers, returning customers, cities and products", () => {
  const { summarize } = loadHT().analytics;
  const s = summarize([
    {
      id: 1,
      email: "A@x.nl",
      name: "A",
      city: "rotterdam",
      total: 100,
      status: "Voltooid",
      payment_status: "Paid",
      created_at: "2026-12-01T10:00:00Z",
      items: [{ name: "iPhone 13", qty: 1 }],
    },
    {
      id: 2,
      email: "a@x.nl",
      name: "A",
      city: "Rotterdam",
      total: 50,
      status: "Nieuw",
      payment_status: "Paid",
      created_at: "2026-12-02T10:00:00Z",
      items: [{ name: "Lader", qty: 2 }],
    },
    {
      id: 3,
      email: "b@x.nl",
      name: "B",
      city: "Delft",
      total: 30,
      status: "Nieuw",
      payment_status: "Paid",
      created_at: "2026-12-03T10:00:00Z",
      items: [{ name: "Lader", qty: 1 }],
    },
    {
      id: 4,
      email: "c@x.nl",
      name: "C",
      city: "Delft",
      total: 999,
      status: "Geannuleerd",
      payment_status: "Failed",
      created_at: "2026-12-03T10:00:00Z",
      items: [],
    },
  ]);
  assert.equal(s.orders, 3);
  assert.equal(s.customers, 2);
  assert.equal(s.returning, 1);
  assert.equal(s.revenue, 180);
  assert.equal(s.avg, 60);
  assert.deepEqual(JSON.parse(JSON.stringify(s.cities)), [
    ["Rotterdam", 2],
    ["Delft", 1],
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(s.products[0])), ["Lader", 3]);
  assert.equal(s.topCustomers[0].total, 150);
});

// Regression: a missing pair of brackets printed '0%">' as text instead of bars.
test("customer analytics: bars render widths, zero values get an empty bar", () => {
  const { bars } = loadHT().analytics;
  const html = bars(
    [
      ["Rotterdam", 10],
      ["Delft", 5],
      ["Leeg", 0],
    ],
    (n) => String(n),
  );
  assert.match(html, /<i style="width:100%"><\/i>/);
  assert.match(html, /<i style="width:50%"><\/i>/);
  assert.match(html, /<i style="width:0%"><\/i>/);
  assert.doesNotMatch(html, /%">\s*<b>|>0%"/);
});
