"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { registerCustomerAuthRoutes } = require("../routes/customer-auth");

function captureRoutes(register, deps) {
  const routes = new Map();
  const app = {};
  for (const method of ["get", "post", "put", "patch", "delete"]) {
    app[method] = (route, ...handlers) => {
      routes.set(method.toUpperCase() + " " + route, handlers.at(-1));
    };
  }
  register(app, deps);
  return routes;
}

function fakeResponse() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    cookie() {
      return this;
    },
  };
}

// Regression: the customer login handler referenced the login rate limiter
// without importing it, so every login answered 500 "Inloggen mislukt.".
test("customer login rejects unknown accounts with 401 instead of crashing", async () => {
  const routes = captureRoutes(registerCustomerAuthRoutes, {
    pool: { query: async () => ({ rows: [] }) },
  });
  const login = routes.get("POST /api/customer/login");
  assert.equal(typeof login, "function");

  const res = fakeResponse();
  await login(
    {
      ip: "203.0.113.10",
      socket: {},
      body: { email: "unknown@example.com", password: "secret" },
    },
    res,
  );
  assert.equal(res.statusCode, 401);
  assert.match(res.body.error, /Ongeldig e-mailadres of wachtwoord/);
});

// Regression: PayPal capture compared amounts with moneyNumber() without
// importing it, so confirmed PayPal payments were never marked as paid.
test("payment routes import the money parser used by the PayPal capture check", () => {
  const source = fs.readFileSync(
    path.join(__dirname, "..", "routes", "payments.js"),
    "utf8",
  );
  assert.match(
    source,
    /const \{ moneyNumber \} = require\("\.\.\/utils\/money"\);/,
  );
  assert.match(source, /moneyNumber\(capture\?\.amount\?\.value\)/);
});

// Regression: a site save whose payload held only some sections replaced the
// whole settings document, so e.g. saving { shopProducts } wiped every phone.
test("generic site save merges into the stored settings instead of replacing them", () => {
  const source = fs.readFileSync(
    path.join(__dirname, "..", "routes", "site-settings.js"),
    "utf8",
  );
  assert.match(source, /SET data = data \|\| \$1::jsonb WHERE id = 1/);
  assert.doesNotMatch(
    source,
    /"UPDATE site_settings SET data = \$1 WHERE id = 1"/,
  );
});
