"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { securityHeaders, sameOriginGuard } = require("../utils/security");

function run(
  mw,
  { method = "POST", path = "/api/admin/x", headers = {} } = {},
) {
  const lower = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]),
  );
  const sent = { headers: {}, status: null, body: null, nexted: false };
  const req = { method, path, get: (h) => lower[String(h).toLowerCase()] };
  const res = {
    setHeader: (k, v) => {
      sent.headers[k] = v;
    },
    status(code) {
      sent.status = code;
      return this;
    },
    json(b) {
      sent.body = b;
      return this;
    },
  };
  mw(req, res, () => {
    sent.nexted = true;
  });
  return sent;
}

test("security headers are set, HSTS only in production", () => {
  const dev = run(securityHeaders({ production: false }));
  assert.equal(dev.headers["X-Frame-Options"], "SAMEORIGIN");
  assert.equal(dev.headers["X-Content-Type-Options"], "nosniff");
  assert.match(
    dev.headers["Content-Security-Policy"],
    /frame-ancestors 'self'/,
  );
  assert.equal(dev.headers["Strict-Transport-Security"], undefined);
  assert.ok(dev.nexted);
  assert.match(
    run(securityHeaders({ production: true })).headers[
      "Strict-Transport-Security"
    ],
    /max-age=/,
  );
});

test("same-origin admin write is allowed", () => {
  const r = run(sameOriginGuard(), {
    headers: { Origin: "https://homs-tech.nl", Host: "homs-tech.nl" },
  });
  assert.ok(r.nexted);
});

test("cross-origin admin write is blocked", () => {
  const r = run(sameOriginGuard(), {
    headers: { Origin: "https://evil.example", Host: "homs-tech.nl" },
  });
  assert.equal(r.status, 403);
  assert.equal(r.nexted, false);
});

test("login is guarded as well", () => {
  const r = run(sameOriginGuard(), {
    path: "/api/login",
    headers: { Origin: "https://evil.example", Host: "homs-tech.nl" },
  });
  assert.equal(r.status, 403);
});

test("forwarded host is honoured behind the proxy", () => {
  const r = run(sameOriginGuard(), {
    headers: {
      Origin: "https://homs-tech.nl",
      Host: "internal:10000",
      "X-Forwarded-Host": "homs-tech.nl",
    },
  });
  assert.ok(r.nexted);
});

test("no Origin: only explicit cross-site fetches are blocked", () => {
  assert.ok(run(sameOriginGuard()).nexted);
  assert.equal(
    run(sameOriginGuard(), { headers: { "Sec-Fetch-Site": "cross-site" } })
      .status,
    403,
  );
  assert.ok(
    run(sameOriginGuard(), { headers: { "Sec-Fetch-Site": "same-origin" } })
      .nexted,
  );
});

test("reads and unrelated routes are never blocked", () => {
  const evil = { Origin: "https://evil.example", Host: "homs-tech.nl" };
  assert.ok(run(sameOriginGuard(), { method: "GET", headers: evil }).nexted);
  assert.ok(
    run(sameOriginGuard(), { path: "/api/payments/webhook", headers: evil })
      .nexted,
  );
  assert.ok(
    run(sameOriginGuard(), { path: "/api/administrator", headers: evil })
      .nexted,
  );
});
