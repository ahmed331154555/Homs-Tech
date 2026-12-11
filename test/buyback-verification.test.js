"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeVerification,
  isComplete,
  registerBuybackVerificationRoutes,
} = require("../routes/buyback-verification");

test("verification normalises ID and IMEI and records who checked", () => {
  const out = normalizeVerification(
    {
      idType: "paspoort",
      idNumber: "nx-12 34 56",
      imei: "352099001761481",
      stolenCheck: true,
      idExpiry: "2030-01-01",
    },
    { username: "ahmed" },
  );
  assert.equal(out.value.idNumber, "NX123456");
  assert.equal(out.value.imeiKind, "imei");
  assert.equal(out.value.checkedBy, "ahmed");
  assert.equal(isComplete(out.value), true);
});

test("verification rejects a wrong IMEI and short document numbers", () => {
  assert.match(
    normalizeVerification({ imei: "352099001761482" }).error,
    /IMEI/,
  );
  assert.match(normalizeVerification({ idNumber: "12" }).error, /te kort/);
  const partial = normalizeVerification({ idType: "fake", imei: "" }).value;
  assert.equal(partial.idType, "");
  assert.equal(isComplete(partial), false);
});

test("verification route needs buyback_orders.update", () => {
  const seen = [];
  registerBuybackVerificationRoutes(
    { put: (path, perm) => seen.push(path + " " + perm) },
    { pool: {}, requirePermission: (p) => p },
  );
  assert.deepEqual(seen, [
    "/api/admin/buyback-orders/:id/verification buyback_orders.update",
  ]);
});
