"use strict";

const {
  slotsForDate,
  amsterdamNow,
  addDays,
  normalizeAgenda,
} = require("../utils/repair-booking");
const { appointmentEmail, sendMail } = require("../utils/repair-mail");

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const SLOT = /^\d{2}:\d{2} - \d{2}:\d{2}$/;
const CLOSED = ["Geannuleerd", "Voltooid", "Mislukt", "Verzonden"];

function meta(raw) {
  try {
    const m = JSON.parse(raw || "{}");
    return m && typeof m === "object" && !Array.isArray(m) ? m : {};
  } catch {
    return {};
  }
}

async function loadAgenda(pool) {
  const r = await pool.query(
    "SELECT data->'repairAgenda' AS agenda FROM site_settings WHERE id=1",
  );
  return normalizeAgenda(r.rows[0]?.agenda);
}

// Admin › Agenda › Planning: home-repair appointments per day/week, moving
// and reminding. Reminders are also sent automatically the day before.
function registerRepairCalendarRoutes(
  app,
  { pool, requirePermission, fetchImpl, getEnv },
) {
  const canView = requirePermission("orders.view");
  const canEdit = requirePermission("orders.update");

  app.get("/api/admin/calendar", canView, async (req, res) => {
    try {
      const today = amsterdamNow().date;
      const from = ISO.test(String(req.query.from || ""))
        ? String(req.query.from)
        : today;
      const days = Math.max(1, Math.min(Number(req.query.days) || 7, 31));
      const to = addDays(from, days - 1);
      const agenda = await loadAgenda(pool);
      const appts = await pool.query(
        `SELECT id, name, phone, email, service_name, status, technician, extra_fields,
                to_char(appointment_date,'YYYY-MM-DD') AS date, appointment_time AS time,
                appointment_reminded_at
           FROM service_orders
          WHERE LOWER(service_category) IN ('reparatie','repair')
            AND appointment_date BETWEEN $1::date AND $2::date
            AND appointment_time IS NOT NULL
          ORDER BY appointment_date, appointment_time`,
        [from, to],
      );
      const due = await pool.query(
        `SELECT id, name, service_name, status, technician, extra_fields, due_at,
                to_char(due_at AT TIME ZONE 'Europe/Amsterdam','YYYY-MM-DD') AS date
           FROM service_orders
          WHERE LOWER(service_category) IN ('reparatie','repair')
            AND due_at IS NOT NULL
            AND (due_at AT TIME ZONE 'Europe/Amsterdam')::date BETWEEN $1::date AND $2::date
            AND status <> ALL($3::text[])
          ORDER BY due_at`,
        [from, to, CLOSED],
      );
      const out = [];
      for (let i = 0; i < days; i++) {
        const date = addDays(from, i);
        const closed = agenda.closed.find((c) => c.date === date);
        out.push({
          date,
          slots: slotsForDate(agenda, date),
          closedLabel: closed ? closed.label || "Gesloten" : "",
        });
      }
      const device = (m) => [m.brand, m.model].filter(Boolean).join(" ");
      res.set("Cache-Control", "no-store");
      res.json({
        today,
        slotMinutes: agenda.slotMinutes,
        days: out,
        appointments: appts.rows.map((r) => {
          const m = meta(r.extra_fields);
          return {
            id: r.id,
            date: r.date,
            time: r.time,
            name: r.name,
            phone: r.phone,
            email: r.email,
            service: r.service_name,
            status: r.status,
            technician: r.technician || "",
            device: device(m),
            address: [
              [m.street, m.houseNumber].filter(Boolean).join(" "),
              [m.postcode, m.city].filter(Boolean).join(" "),
            ]
              .filter(Boolean)
              .join(", "),
            reminded: !!r.appointment_reminded_at,
          };
        }),
        due: due.rows.map((r) => ({
          id: r.id,
          date: r.date,
          dueAt: r.due_at,
          name: r.name,
          service: r.service_name,
          status: r.status,
          technician: r.technician || "",
          device: device(meta(r.extra_fields)),
        })),
      });
    } catch (error) {
      console.error("Admin calendar:", error);
      res.status(500).json({ error: "Planning kon niet worden geladen." });
    }
  });

  app.put("/api/admin/repairs/:id/appointment", canEdit, async (req, res) => {
    const id = Number(req.params.id);
    const date = String(req.body?.date || "");
    const time = String(req.body?.time || "");
    if (!Number.isInteger(id) || !ISO.test(date) || !SLOT.test(time))
      return res.status(400).json({ error: "Kies een geldige dag en tijd." });
    try {
      const r = await pool.query(
        `UPDATE service_orders
            SET appointment_date=$2::date, appointment_time=$3, appointment_reminded_at=NULL
          WHERE id=$1 AND LOWER(service_category) IN ('reparatie','repair')
          RETURNING id, name, email, service_name,
                    to_char(appointment_date,'YYYY-MM-DD') AS appointment_date, appointment_time`,
        [id, date, time],
      );
      const order = r.rows[0];
      if (!order)
        return res.status(404).json({ error: "Reparatie niet gevonden." });
      await pool
        .query(
          `INSERT INTO repair_order_events (order_id, kind, note, visible, actor)
           VALUES ($1,'note',$2,FALSE,'admin')`,
          [id, `Afspraak verzet naar ${date} ${time}.`],
        )
        .catch(() => {});
      let mail = null;
      if (req.body?.notify && order.email) {
        const { subject, html } = appointmentEmail(order, "moved");
        mail = await sendMail({
          env: getEnv(),
          fetchImpl,
          to: order.email,
          subject,
          html,
        }).catch(() => ({ ok: false, error: "E-mail mislukt." }));
      }
      res.json({ success: true, mail });
    } catch (error) {
      if (error && error.code === "23505")
        return res
          .status(409)
          .json({ error: "Dit tijdslot is al bezet. Kies een andere tijd." });
      console.error("Move appointment:", error);
      res.status(500).json({ error: "Afspraak kon niet worden verzet." });
    }
  });

  app.post("/api/admin/repairs/:id/reminder", canEdit, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id))
      return res.status(400).json({ error: "Ongeldige reparatie." });
    try {
      const sent = await sendReminder(id);
      if (!sent.ok) return res.status(400).json({ error: sent.error });
      res.json({ success: true });
    } catch (error) {
      console.error("Send reminder:", error);
      res.status(500).json({ error: "Herinnering kon niet worden verstuurd." });
    }
  });

  async function sendReminder(id) {
    const r = await pool.query(
      `SELECT id, name, email, service_name,
              to_char(appointment_date,'YYYY-MM-DD') AS appointment_date, appointment_time
         FROM service_orders WHERE id=$1 AND appointment_date IS NOT NULL`,
      [id],
    );
    const order = r.rows[0];
    if (!order) return { ok: false, error: "Geen afspraak gevonden." };
    const { subject, html } = appointmentEmail(order, "reminder");
    const sent = await sendMail({
      env: getEnv(),
      fetchImpl,
      to: order.email,
      subject,
      html,
    });
    if (sent.ok) {
      await pool.query(
        "UPDATE service_orders SET appointment_reminded_at=NOW() WHERE id=$1",
        [id],
      );
      await pool
        .query(
          `INSERT INTO repair_order_events (order_id, kind, note, visible, actor)
           VALUES ($1,'email','Herinnering voor de afspraak verstuurd.',FALSE,'system')`,
          [id],
        )
        .catch(() => {});
    }
    return sent;
  }

  // Day-before reminders, checked every 30 minutes between 09:00 and 21:00.
  async function runReminders() {
    const now = amsterdamNow();
    if (now.minutes < 9 * 60 || now.minutes > 21 * 60) return 0;
    const env = getEnv();
    if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) return 0;
    const tomorrow = addDays(now.date, 1);
    const r = await pool.query(
      `SELECT id FROM service_orders
        WHERE LOWER(service_category) IN ('reparatie','repair')
          AND appointment_date = $1::date
          AND appointment_time IS NOT NULL
          AND appointment_reminded_at IS NULL
          AND COALESCE(email,'') <> ''
          AND status <> ALL($2::text[])
        LIMIT 50`,
      [tomorrow, CLOSED],
    );
    let n = 0;
    for (const row of r.rows) {
      const sent = await sendReminder(row.id).catch(() => ({ ok: false }));
      if (sent.ok) n++;
    }
    return n;
  }
  return { runReminders, sendReminder };
}

module.exports = { registerRepairCalendarRoutes };
