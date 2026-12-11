"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeWorkorder,
  cleanIdentifier,
  parseDue,
  partsCost,
  isOverdue,
} = require("../utils/repair-workorder");
const {
  registerRepairWorkorderRoutes,
  parsePhoto,
} = require("../routes/repair-workorders");

test("IMEI is checked with Luhn; serials are accepted", () => {
  assert.deepEqual(cleanIdentifier("35 209900 176148 1"), {
    value: "352099001761481",
    valid: true,
    kind: "imei",
  });
  assert.equal(cleanIdentifier("352099001761482").valid, false);
  assert.equal(cleanIdentifier("f2lxk0abhg7f").kind, "serial");
  assert.equal(cleanIdentifier("").valid, true);
  assert.equal(cleanIdentifier("<script>").valid, false);
});

test("work order keeps parts with numeric cost and drops empty rows", () => {
  const wo = normalizeWorkorder({
    condition: "Barst",
    parts: [
      { name: "Scherm", cost: "45,50" },
      { name: "", cost: 10 },
      { name: "Lijm", cost: "x" },
    ],
  });
  assert.equal(wo.condition, "Barst");
  assert.deepEqual(
    wo.parts.map((p) => [p.name, p.cost]),
    [
      ["Scherm", 45.5],
      ["Lijm", 0],
    ],
  );
  assert.equal(partsCost(wo), 45.5);
});

test("due date parsing and overdue status", () => {
  assert.equal(parseDue(""), null);
  assert.equal(parseDue("nope"), undefined);
  const past = new Date(Date.now() - 3600e3).toISOString();
  assert.equal(isOverdue({ due_at: past, status: "In reparatie" }), true);
  assert.equal(isOverdue({ due_at: past, status: "Voltooid" }), false);
  assert.equal(isOverdue({ status: "Nieuw" }), false);
});

test("photo upload only accepts small images", () => {
  assert.ok(parsePhoto("data:image/jpeg;base64,/9j/4AAQ"));
  assert.equal(parsePhoto("data:text/html;base64,PGh0bWw+"), null);
});

test("work order routes use orders.view / orders.update", () => {
  const seen = [];
  const app = {};
  ["get", "post", "put", "delete"].forEach((m) => {
    app[m] = (path, perm) =>
      seen.push(m.toUpperCase() + " " + path + " " + perm);
  });
  registerRepairWorkorderRoutes(app, {
    pool: {},
    requirePermission: (p) => p,
  });
  assert.ok(seen.includes("POST /api/admin/repairs orders.update"));
  assert.ok(
    seen.includes("PUT /api/admin/repairs/:id/workorder orders.update"),
  );
  assert.ok(seen.includes("GET /api/admin/repairs/:id/photos orders.view"));
  assert.ok(
    seen.includes("DELETE /api/admin/repairs/:id/photos/:pid orders.update"),
  );
});
