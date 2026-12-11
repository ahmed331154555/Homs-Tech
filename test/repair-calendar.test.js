"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { appointmentEmail, dutchDate } = require("../utils/repair-mail");
const { registerRepairCalendarRoutes } = require("../routes/repair-calendar");

test("appointment e-mail shows the Dutch date and time window", () => {
  assert.equal(dutchDate("2026-12-16"), "woensdag 16 december");
  const m = appointmentEmail(
    {
      id: 7,
      name: "Sara <b>",
      service_name: "Scherm vervangen",
      appointment_date: "2026-12-16",
      appointment_time: "11:00 - 12:00",
    },
    "moved",
  );
  assert.match(m.subject, /verzet naar woensdag 16 december/);
  assert.match(m.html, /tussen 11:00 en 12:00/);
  assert.ok(!m.html.includes("<b>,"), "name is escaped");
});

test("calendar routes: view for planning, update for moving/reminding", async () => {
  const seen = [];
  const app = {};
  ["get", "put", "post"].forEach((m) => {
    app[m] = (path, perm) =>
      seen.push(m.toUpperCase() + " " + path + " " + perm);
  });
  const api = registerRepairCalendarRoutes(app, {
    pool: { query: async () => ({ rows: [] }) },
    requirePermission: (p) => p,
    fetchImpl: async () => ({ ok: true }),
    getEnv: () => ({}),
  });
  assert.deepEqual(seen, [
    "GET /api/admin/calendar orders.view",
    "PUT /api/admin/repairs/:id/appointment orders.update",
    "POST /api/admin/repairs/:id/reminder orders.update",
  ]);
  // Without e-mail configuration the reminder job does nothing.
  assert.equal(await api.runReminders(), 0);
});
