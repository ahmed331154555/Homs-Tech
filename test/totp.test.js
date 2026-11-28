"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { base32Decode, totpNow, verifyTotp } = require("../utils/totp");

// RFC 6238 test secret "12345678901234567890" in base32.
const SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

test("matches the RFC 6238 SHA-1 test vector", () => {
  assert.equal(totpNow(SECRET, 59000), "287082");
  assert.equal(totpNow(SECRET, 1111111109000), "081804");
});

test("accepts adjacent steps but not far-off or malformed codes", () => {
  const now = 1111111109000;
  assert.equal(verifyTotp(SECRET, "081804", now), true);
  assert.equal(verifyTotp(SECRET, "081804", now + 30000), true);
  assert.equal(verifyTotp(SECRET, "081804", now + 90000), false);
  assert.equal(verifyTotp(SECRET, "12345", now), false);
  assert.equal(verifyTotp(SECRET, "abcdef", now), false);
  assert.equal(verifyTotp("not base32!", "081804", now), false);
});

test("rejects invalid base32", () => {
  assert.equal(base32Decode("01!"), null);
});
