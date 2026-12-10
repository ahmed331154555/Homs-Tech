"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  publicCompanyInfo,
  companyReadiness,
} = require("../utils/company-info");
const { registerCompanyRoutes } = require("../routes/company");

test("public company info hides IBAN and placeholder legal name", () => {
  const info = publicCompanyInfo({
    legalName: "Kvk",
    iban: "NL91ABNA0417164300",
    kvkNumber: " 12345678 ",
    city: "Berkel en Rodenrijs",
  });
  assert.equal(info.legalName, "");
  assert.equal(info.iban, undefined);
  assert.equal(info.kvkNumber, "12345678");
  assert.equal(info.tradeName, "HOMS TECH");
  assert.equal(info.country, "Nederland");
});

test("company readiness flags missing KvK, btw and inbound e-mail", () => {
  const checks = companyReadiness({
    legalName: "HOMS TECH",
    address: "Castor 71A",
    postalCode: "2651 GX",
    city: "Berkel en Rodenrijs",
    email: "mail@inbound.homs-tech.nl",
    phone: "+31612345678",
  });
  const byKey = Object.fromEntries(checks.map((c) => [c.key, c.ok]));
  assert.equal(byKey.legalName, true);
  assert.equal(byKey.address, true);
  assert.equal(byKey.kvkNumber, false);
  assert.equal(byKey.vatId, false);
  assert.equal(byKey.email, false);
  assert.equal(byKey.phone, true);
  const ok = companyReadiness({
    kvkNumber: "12345678",
    vatId: "NL001234567B01",
    email: "info@homs-tech.nl",
  });
  assert.equal(ok.find((c) => c.key === "kvkNumber").ok, true);
  assert.equal(ok.find((c) => c.key === "vatId").ok, true);
  assert.equal(ok.find((c) => c.key === "email").ok, true);
});

test("company routes: public info is open, readiness needs site.save", async () => {
  const routes = new Map();
  const perms = [];
  const app = {
    get(path, ...handlers) {
      routes.set("GET " + path, handlers[handlers.length - 1]);
    },
  };
  registerCompanyRoutes(app, {
    pool: {
      async query() {
        return {
          rows: [{ data: { kvkNumber: "12345678", iban: "NL00SECRET" } }],
        };
      },
    },
    requirePermission(p) {
      perms.push(p);
      return (_q, _r, next) => next();
    },
  });
  assert.deepEqual(
    [...routes.keys()],
    ["GET /api/company", "GET /api/admin/company-readiness"],
  );
  assert.deepEqual(perms, ["site.save"]);
  let body;
  await routes.get("GET /api/company")(
    {},
    {
      set() {},
      json(b) {
        body = b;
      },
    },
  );
  assert.equal(body.company.kvkNumber, "12345678");
  assert.equal(JSON.stringify(body).includes("SECRET"), false);
});
