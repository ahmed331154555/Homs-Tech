"use strict";

const {
  normalizeWorkorder,
  cleanIdentifier,
  parseDue,
  money,
  text,
} = require("../utils/repair-workorder");

const PHOTO_MAX = 2 * 1024 * 1024;

function parsePhoto(value) {
  const m = String(value || "").match(
    /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/,
  );
  if (!m) return null;
  const data = Buffer.from(m[2], "base64");
  return data.length && data.length <= PHOTO_MAX
    ? { mime: "image/" + m[1], data }
    : null;
}

function orderId(req) {
  const id = Number(req.params.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Admin › Reparaties: walk-in tickets, work order (technician, due date,
// IMEI, intake, parts), device photos and the staff list for assignment.
function registerRepairWorkorderRoutes(app, { pool, requirePermission }) {
  const canView = requirePermission("orders.view");
  const canEdit = requirePermission("orders.update");

  app.get("/api/admin/repairs/staff", canView, async (_req, res) => {
    try {
      const r = await pool.query(
        "SELECT username FROM admin_users WHERE active = TRUE ORDER BY username",
      );
      res.set("Cache-Control", "no-store");
      res.json({ staff: r.rows.map((x) => x.username) });
    } catch (error) {
      console.error("Repair staff:", error);
      res.json({ staff: [] });
    }
  });

  // New ticket for a customer at the counter (or by phone).
  app.post("/api/admin/repairs", canEdit, async (req, res) => {
    const b = req.body || {};
    const name = text(b.name, 120);
    const phone = text(b.phone, 40);
    const email = text(b.email, 160).toLowerCase();
    const model = text(b.model, 120);
    const issue = text(b.issue, 200);
    if (name.length < 2 || !(phone || email) || !model || !issue)
      return res.status(400).json({
        error: "Vul naam, telefoon of e-mail, toestel en reparatie in.",
      });
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
      return res.status(400).json({ error: "Ongeldig e-mailadres." });
    const id = cleanIdentifier(b.imei);
    if (!id.valid)
      return res.status(400).json({ error: "IMEI of serienummer klopt niet." });
    const due = parseDue(b.dueAt);
    if (due === undefined)
      return res.status(400).json({ error: "Ongeldige klaar-datum." });
    const price = money(b.price);
    const wo = normalizeWorkorder(b.workorder);
    const brand = text(b.brand, 60);
    try {
      const customer = email
        ? await pool.query(
            "SELECT id FROM customers WHERE LOWER(email)=$1 LIMIT 1",
            [email],
          )
        : { rows: [] };
      const r = await pool.query(
        `INSERT INTO service_orders
           (customer_id, service_category, service_name, service_group, price,
            name, email, phone, imei, notes, status, extra_fields,
            technician, due_at, workorder)
         VALUES ($1,'Reparatie',$2,'In de winkel',$3,$4,$5,$6,$7,$8,'Toestel ontvangen',$9,$10,$11,$12)
         RETURNING id`,
        [
          customer.rows[0]?.id || null,
          issue,
          price === null ? "" : String(price),
          name,
          email,
          phone,
          id.value,
          text(b.notes, 2000),
          JSON.stringify({ brand, model, source: "walk-in" }),
          text(b.technician, 60),
          due,
          JSON.stringify(wo),
        ],
      );
      const newId = r.rows[0].id;
      await pool
        .query(
          `INSERT INTO repair_order_events (order_id, kind, note, visible, actor)
           VALUES ($1,'note',$2,FALSE,$3)`,
          [newId, "Reparatie aangemaakt in de winkel.", "admin"],
        )
        .catch(() => {});
      res.status(201).json({ id: newId });
    } catch (error) {
      console.error("Create walk-in repair:", error);
      res.status(500).json({ error: "Reparatie kon niet worden aangemaakt." });
    }
  });

  app.put("/api/admin/repairs/:id/workorder", canEdit, async (req, res) => {
    const id = orderId(req);
    if (!id) return res.status(400).json({ error: "Ongeldige reparatie." });
    const b = req.body || {};
    const ident = cleanIdentifier(b.imei);
    if (!ident.valid)
      return res.status(400).json({ error: "IMEI of serienummer klopt niet." });
    const due = parseDue(b.dueAt);
    if (due === undefined)
      return res.status(400).json({ error: "Ongeldige klaar-datum." });
    const price = b.price === undefined ? undefined : money(b.price);
    const wo = normalizeWorkorder(b.workorder);
    try {
      const r = await pool.query(
        `UPDATE service_orders
            SET technician=$2, due_at=$3, imei=$4, workorder=$5,
                price = CASE WHEN $6::boolean THEN $7 ELSE price END
          WHERE id=$1 AND LOWER(service_category) IN ('reparatie','repair')
          RETURNING id, technician, due_at, imei, workorder, price`,
        [
          id,
          text(b.technician, 60),
          due,
          ident.value,
          JSON.stringify(wo),
          price !== undefined,
          price === null || price === undefined ? "" : String(price),
        ],
      );
      if (!r.rows.length)
        return res.status(404).json({ error: "Reparatie niet gevonden." });
      res.json({ success: true, order: r.rows[0] });
    } catch (error) {
      console.error("Save work order:", error);
      res.status(500).json({ error: "Werkbon kon niet worden opgeslagen." });
    }
  });

  app.get("/api/admin/repairs/:id/photos", canView, async (req, res) => {
    const id = orderId(req);
    if (!id) return res.status(400).json({ error: "Ongeldige reparatie." });
    try {
      const r = await pool.query(
        "SELECT id, caption, created_at FROM repair_order_photos WHERE order_id=$1 ORDER BY id",
        [id],
      );
      res.set("Cache-Control", "no-store");
      res.json({
        photos: r.rows.map((p) => ({
          id: String(p.id),
          caption: p.caption,
          created_at: p.created_at,
          url: "/api/admin/repairs/" + id + "/photos/" + p.id,
        })),
      });
    } catch (error) {
      console.error("Repair photos:", error);
      res.status(500).json({ error: "Foto's konden niet worden geladen." });
    }
  });

  app.get("/api/admin/repairs/:id/photos/:pid", canView, async (req, res) => {
    const id = orderId(req);
    const pid = Number(req.params.pid);
    if (!id || !Number.isInteger(pid)) return res.status(400).end();
    try {
      const r = await pool.query(
        "SELECT mime, data FROM repair_order_photos WHERE id=$1 AND order_id=$2",
        [pid, id],
      );
      if (!r.rows.length) return res.status(404).end();
      res.set("Content-Type", r.rows[0].mime);
      res.set("Cache-Control", "private, max-age=86400");
      res.set("X-Content-Type-Options", "nosniff");
      res.send(r.rows[0].data);
    } catch (error) {
      console.error("Repair photo:", error);
      res.status(500).end();
    }
  });

  app.post("/api/admin/repairs/:id/photos", canEdit, async (req, res) => {
    const id = orderId(req);
    if (!id) return res.status(400).json({ error: "Ongeldige reparatie." });
    const photo = parsePhoto(req.body && req.body.image);
    if (!photo)
      return res
        .status(400)
        .json({ error: "Gebruik een JPG-, PNG- of WEBP-foto tot 2 MB." });
    try {
      const count = await pool.query(
        "SELECT COUNT(*)::int AS n FROM repair_order_photos WHERE order_id=$1",
        [id],
      );
      if (count.rows[0].n >= 20)
        return res
          .status(400)
          .json({ error: "Maximaal 20 foto's per reparatie." });
      const r = await pool.query(
        "INSERT INTO repair_order_photos (order_id, mime, data, caption) VALUES ($1,$2,$3,$4) RETURNING id",
        [id, photo.mime, photo.data, text(req.body.caption, 120)],
      );
      res.status(201).json({
        id: String(r.rows[0].id),
        url: "/api/admin/repairs/" + id + "/photos/" + r.rows[0].id,
      });
    } catch (error) {
      if (error && error.code === "23503")
        return res.status(404).json({ error: "Reparatie niet gevonden." });
      console.error("Save repair photo:", error);
      res.status(500).json({ error: "Foto kon niet worden opgeslagen." });
    }
  });

  app.delete(
    "/api/admin/repairs/:id/photos/:pid",
    canEdit,
    async (req, res) => {
      const id = orderId(req);
      const pid = Number(req.params.pid);
      if (!id || !Number.isInteger(pid))
        return res.status(400).json({ error: "Ongeldige foto." });
      try {
        await pool.query(
          "DELETE FROM repair_order_photos WHERE id=$1 AND order_id=$2",
          [pid, id],
        );
        res.json({ success: true });
      } catch (error) {
        console.error("Delete repair photo:", error);
        res.status(500).json({ error: "Foto kon niet worden verwijderd." });
      }
    },
  );
}

module.exports = { registerRepairWorkorderRoutes, parsePhoto };
