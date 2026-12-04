"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

function loadCore() {
  const win = {};
  const ctx = vm.createContext({
    window: win,
    document: { documentElement: {} },
    localStorage: { getItem: () => null, setItem() {} },
    location: {},
  });
  vm.runInContext(read("admin/v2/core.js"), ctx);
  return win.HT;
}

test("payment methods map to one fixed colour class each", () => {
  const HT = loadCore();
  const cases = [
    ["Mollie", "Mollie", "pm-mollie"],
    ["ideal", "iDEAL", "pm-mollie"],
    ["PayPal", "PayPal", "pm-paypal"],
    ["bank", "Bank", "pm-bank"],
    ["Overboeking", "Bank", "pm-bank"],
    ["pin", "Pin", "pm-pin"],
    ["Contant", "Contant", "pm-cash"],
    ["cash", "Contant", "pm-cash"],
  ];
  for (const [input, label, cls] of cases)
    assert.deepEqual(Array.from(HT.payMethod(input)), [label, cls], input);
  assert.deepEqual(Array.from(HT.payMethod("")), [
    "Niet geregistreerd",
    "pm-none",
  ]);
  assert.deepEqual(Array.from(HT.payMethod("Klarna")), ["Klarna", "pm-none"]);
});

test("payment chips escape the method text and carry the colour class", () => {
  const HT = loadCore();
  assert.equal(
    HT.payChip("Mollie"),
    '<span class="pm pm-mollie">Mollie</span>',
  );
  assert.ok(!HT.payChip("<img src=x onerror=1>").includes("<img"));
});

test("every payment colour class is styled and the order detail uses the chip", () => {
  const css = read("admin/v2/app.css");
  for (const cls of [
    "pm-mollie",
    "pm-paypal",
    "pm-bank",
    "pm-pin",
    "pm-cash",
    "pm-none",
  ])
    assert.match(css, new RegExp(`\\.${cls}\\{`), cls);
  assert.match(read("admin/v2/orders.js"), /HT\.payChip\(o\.payment_method\)/);
});
