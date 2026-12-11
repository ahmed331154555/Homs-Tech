"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  parseImageDataUrl,
  modelImageUrl,
  registerRepairModelImageRoutes,
} = require("../routes/repair-model-images");

test("model photo upload accepts small jpeg/png/webp data URLs only", () => {
  const ok = parseImageDataUrl(
    "data:image/webp;base64," + Buffer.from("abc").toString("base64"),
  );
  assert.equal(ok.mime, "image/webp");
  assert.equal(ok.data.toString(), "abc");
  assert.equal(parseImageDataUrl("data:image/svg+xml;base64,PHN2Zz4="), null);
  assert.equal(parseImageDataUrl("https://example.com/a.png"), null);
  const big = Buffer.alloc(2 * 1024 * 1024).toString("base64");
  assert.equal(parseImageDataUrl("data:image/png;base64," + big), null);
});

test("model photo URL is cache-busted and encoded", () => {
  assert.equal(
    modelImageUrl("iphone-13", "123"),
    "/api/repair/model-image/iphone-13?v=123",
  );
});

test("model photo admin routes require site.save; public route is open", () => {
  const routes = [];
  const perms = [];
  const app = {};
  ["get", "put", "delete"].forEach((m) => {
    app[m] = (path, ...h) =>
      routes.push(m.toUpperCase() + " " + path + " " + h.length);
  });
  registerRepairModelImageRoutes(app, {
    pool: { query: async () => ({ rows: [] }) },
    requirePermission: (p) => {
      perms.push(p);
      return () => {};
    },
  });
  assert.deepEqual(routes, [
    "GET /api/repair/model-image/:id 1",
    "GET /api/admin/repair-model-images 2",
    "PUT /api/admin/repair-model-images/:id 2",
    "DELETE /api/admin/repair-model-images/:id 2",
  ]);
  assert.deepEqual(perms, ["site.save", "site.save", "site.save"]);
});
