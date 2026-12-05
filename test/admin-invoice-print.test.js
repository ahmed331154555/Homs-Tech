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
  vm.runInContext(read("admin/v2/invoice-print.js"), ctx);
  return win.HT;
}

test("order invoice: phones without VAT use the margin scheme, 'Met BTW' and shop items show 21% VAT", () => {
  const { totals, buildInvoiceHtml } = loadHT().invoicePrint;
  const order = {
    id: 31,
    total: "387.10",
    name: "A",
    items: [
      {
        type: "phone",
        name: "IPhone 11",
        qty: 1,
        unitPrice: 239,
        options: { vat: "Zonder BTW" },
      },
      {
        type: "phone",
        name: "iPhone 12",
        qty: 1,
        unitPrice: 121,
        options: { vat: "Met BTW" },
      },
      { type: "shop", name: "Lader", qty: 2, unitPrice: 10 },
    ],
  };
  const s = totals(order);
  assert.equal(s.margin, 239);
  assert.equal(s.shipping, 7.1);
  assert.equal(s.vatBase, 100 + 16.53 + 5.87);
  assert.equal(s.vat, 21 + 3.47 + 1.23);
  const html = buildInvoiceHtml(order, {
    tradeName: "HOMS TECH",
    legalName: "Kvk",
  });
  assert.match(html, /FACTUUR/);
  assert.match(html, /iPhone 11/);
  assert.match(html, /Margeregeling/);
  assert.match(html, /juridische naam/);
});

test("order invoice: trade-in credit is shown and not counted as shipping", () => {
  const { totals } = loadHT().invoicePrint;
  const s = totals({
    id: 1,
    total: "200",
    trade_in_applied_credit: "49",
    items: [{ type: "phone", name: "iPhone 13", qty: 1, unitPrice: 249 }],
  });
  assert.equal(s.credit, 49);
  assert.equal(s.shipping, 0);
  assert.equal(s.margin, 249);
});
