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
  vm.runInContext(read("admin/v2/invoices.js"), ctx);
  return win.HT;
}

const invoice = (extra = {}) => ({
  id: 7,
  invoice_number: "2026-0007",
  customer_name: "Layla Haddad",
  customer_company_name: "",
  customer_email: "layla@example.nl",
  status: "Concept / test",
  ...extra,
});

test("invoices page: states map to Dutch labels and tones", () => {
  const { stateLabel, stateTone } = loadHT().invoices;
  assert.equal(stateLabel("Concept / test"), "Concept");
  assert.equal(stateLabel("definitief"), "Definitief");
  assert.equal(stateLabel("sent"), "Verstuurd");
  assert.equal(stateLabel(undefined), "Concept");
  assert.equal(stateTone("Concept / test"), "warn");
  assert.equal(stateTone("definitief"), "info");
  assert.equal(stateTone("sent"), "violet");
});

test("invoices page: search matches number, name, company and e-mail", () => {
  const { matches } = loadHT().invoices;
  const inv = invoice({ customer_company_name: "Bakkerij Sami" });
  for (const q of ["2026-0007", "haddad", "SAMI", "layla@example"])
    assert.equal(matches(inv, q), true, q);
  assert.equal(matches(inv, "jan"), false);
  assert.equal(matches(inv, ""), true);
});

test("invoices page: totals round per line like the server", () => {
  const totals = (lines) =>
    JSON.parse(JSON.stringify(loadHT().invoices.totals(lines)));
  assert.deepEqual(totals([{ quantity: 2, unitPrice: 12.5, vatRate: 21 }]), {
    subtotal: 25,
    vatTotal: 5.25,
    total: 30.25,
  });
  assert.deepEqual(
    totals([
      { quantity: 1, unitPrice: 100, vatRate: 9 },
      { quantity: 1, unitPrice: 50, vatRate: 0 },
    ]),
    { subtotal: 150, vatTotal: 9, total: 159 },
  );
  assert.deepEqual(totals([]), { subtotal: 0, vatTotal: 0, total: 0 });
});

test("invoices page: validation gives the same Dutch messages the server uses", () => {
  const { validate } = loadHT().invoices;
  const line = {
    description: "Reparatie",
    quantity: 1,
    unitPrice: 10,
    vatRate: 21,
  };
  const base = {
    customerType: "individual",
    customerName: "Layla",
    lines: [line],
  };
  assert.equal(validate(base), null);
  assert.equal(
    validate({ ...base, customerName: "" }),
    "Vul een naam of bedrijfsnaam in.",
  );
  assert.equal(
    validate({
      ...base,
      customerType: "business",
      customerName: "A",
      customerCompanyName: "",
    }),
    "Vul de bedrijfsnaam in voor een zakelijke klant.",
  );
  assert.equal(
    validate({ ...base, customerEmail: "geen-mail" }),
    "Vul een geldig e-mailadres in.",
  );
  assert.equal(
    validate({ ...base, lines: [] }),
    "Voeg minimaal één factuurregel toe.",
  );
  assert.equal(
    validate({ ...base, lines: [{ ...line, description: " " }] }),
    "Elke regel heeft een omschrijving nodig.",
  );
  assert.equal(
    validate({ ...base, lines: [{ ...line, quantity: 1.5 }] }),
    "Het aantal moet een geheel getal tussen 1 en 999 zijn.",
  );
  assert.equal(
    validate({ ...base, lines: [{ ...line, vatRate: 19 }] }),
    "Kies een geldig BTW-tarief (0%, 9% of 21%).",
  );
});

test("invoices page: user data is escaped before it reaches innerHTML", () => {
  const source = read("admin/v2/invoices.js");
  assert.doesNotMatch(
    source,
    /\+\s*inv\.\w+\s*\+/,
    "raw inv field concatenated",
  );
  assert.doesNotMatch(source, /\$\{inv\./, "raw inv field interpolated");
  assert.doesNotMatch(source, /\+\s*x\.\w+\s*\+/, "raw row field concatenated");
});
