"use strict";

const { buildPeople, duplicateGroups, toCsv } = require("../utils/crm");

const PAID_REPAIR = ["Gerepareerd", "Verzonden", "Voltooid"];
const KEY_RE = /^(e:[^\s@]+@[^\s@]+\.[^\s@]+|p:\d{9,15})$/;

function cleanTags(value) {
  const list = Array.isArray(value) ? value : String(value || "").split(",");
  return [
    ...new Set(
      list
        .map((t) =>
          String(t || "")
            .trim()
            .slice(0, 30),
        )
        .filter(Boolean),
    ),
  ].slice(0, 12);
}

async function ensureCrmTables(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS crm_profiles (
      person_key TEXT PRIMARY KEY,
      note TEXT NOT NULL DEFAULT '',
      tags JSONB NOT NULL DEFAULT '[]'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS crm_aliases (
      alias_key TEXT PRIMARY KEY,
      main_key TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

async function safeRows(pool, sql, params = []) {
  try {
    return (await pool.query(sql, params)).rows;
  } catch (error) {
    // A missing optional table (e.g. no buybacks yet) must not break the page.
    if (error && error.code === "42P01") return [];
    throw error;
  }
}

async function loadRows(pool) {
  const [accounts, orders, repairs, buybacks, chats] = await Promise.all([
    safeRows(pool, "SELECT id, name, email, phone, created_at FROM customers"),
    safeRows(
      pool,
      `SELECT id, name, email, phone, total, status, payment_status, created_at
         FROM webshop_orders`,
    ),
    safeRows(
      pool,
      `SELECT id, name, email, phone, price, status, service_name, extra_fields, created_at
         FROM service_orders WHERE LOWER(service_category) IN ('reparatie','repair')`,
    ),
    safeRows(
      pool,
      `SELECT id, order_no, name, email, phone, offered_price, status, brand, model, created_at
         FROM buyback_orders`,
    ),
    safeRows(
      pool,
      `SELECT id, customer_name AS name, customer_email AS email, status, updated_at AS created_at
         FROM live_chat_conversations WHERE customer_email <> ''`,
    ),
  ]);
  const num = (v) => {
    const n = Number(String(v ?? "").replace(",", "."));
    return Number.isFinite(n) ? n : 0;
  };
  const device = (raw) => {
    try {
      const m = JSON.parse(raw || "{}");
      return [m.brand, m.model].filter(Boolean).join(" ");
    } catch {
      return "";
    }
  };
  return [
    ...accounts.map((r) => ({
      source: "account",
      id: r.id,
      label: "Account aangemaakt",
      name: r.name,
      email: r.email,
      phone: r.phone,
      created_at: r.created_at,
    })),
    ...orders.map((r) => ({
      source: "order",
      id: r.id,
      label: "Bestelling",
      name: r.name,
      email: r.email,
      phone: r.phone,
      amount: num(r.total),
      status: r.status,
      paid: r.payment_status === "Paid",
      spend: r.payment_status === "Paid" ? num(r.total) : 0,
      created_at: r.created_at,
    })),
    ...repairs.map((r) => ({
      source: "repair",
      id: r.id,
      label: [device(r.extra_fields), r.service_name]
        .filter(Boolean)
        .join(" · "),
      name: r.name,
      email: r.email,
      phone: r.phone,
      amount: num(r.price),
      status: r.status,
      spend: PAID_REPAIR.includes(r.status) ? num(r.price) : 0,
      created_at: r.created_at,
    })),
    ...buybacks.map((r) => ({
      source: "buyback",
      id: r.id,
      ref: r.order_no,
      label: [r.brand, r.model].filter(Boolean).join(" ") || "Inkoop",
      name: r.name,
      email: r.email,
      phone: r.phone,
      amount: num(r.offered_price),
      status: r.status,
      paidOut: /betaald|voltooid|uitbetaald/i.test(r.status || "")
        ? num(r.offered_price)
        : 0,
      created_at: r.created_at,
    })),
    ...chats.map((r) => ({
      source: "chat",
      id: r.id,
      label: "Live chat",
      name: r.name === "Bezoeker" ? "" : r.name,
      email: r.email,
      status: r.status,
      created_at: r.created_at,
    })),
  ];
}

async function loadPeople(pool) {
  await ensureCrmTables(pool);
  const [rows, aliasRows, profiles] = await Promise.all([
    loadRows(pool),
    pool.query("SELECT alias_key, main_key FROM crm_aliases"),
    pool.query("SELECT person_key, note, tags FROM crm_profiles"),
  ]);
  const aliases = {};
  aliasRows.rows.forEach((a) => {
    aliases[a.alias_key] = a.main_key;
  });
  const prof = {};
  profiles.rows.forEach((p) => {
    prof[p.person_key] = p;
  });
  const people = buildPeople(rows, aliases).map((p) => ({
    ...p,
    note: prof[p.key]?.note || "",
    tags: Array.isArray(prof[p.key]?.tags) ? prof[p.key].tags : [],
    merged: Object.keys(aliases).filter((a) => aliases[a] === p.key),
  }));
  people.sort((a, b) => String(b.last || "").localeCompare(a.last || ""));
  return { people, aliases };
}

function registerCrmRoutes(app, { pool, requirePermission }) {
  const canView = requirePermission("customers.view");
  const canEdit = requirePermission("customers.update");

  app.get("/api/admin/crm", canView, async (_req, res) => {
    try {
      const { people } = await loadPeople(pool);
      res.set("Cache-Control", "no-store");
      res.json({
        people: people.map(({ items, ...p }) => ({ ...p, items: undefined })),
        duplicates: duplicateGroups(people),
      });
    } catch (error) {
      console.error("CRM list:", error);
      res.status(500).json({ error: "Klanten konden niet worden geladen." });
    }
  });

  app.get("/api/admin/crm/person", canView, async (req, res) => {
    const key = String(req.query.key || "");
    if (!KEY_RE.test(key))
      return res.status(400).json({ error: "Ongeldige klant." });
    try {
      const { people } = await loadPeople(pool);
      const person = people.find((p) => p.key === key);
      if (!person)
        return res.status(404).json({ error: "Klant niet gevonden." });
      person.items.sort((a, b) =>
        String(b.created_at || "").localeCompare(String(a.created_at || "")),
      );
      res.set("Cache-Control", "no-store");
      res.json({ person });
    } catch (error) {
      console.error("CRM person:", error);
      res.status(500).json({ error: "Klant kon niet worden geladen." });
    }
  });

  app.put("/api/admin/crm/profile", canEdit, async (req, res) => {
    const key = String(req.body?.key || "");
    if (!KEY_RE.test(key))
      return res.status(400).json({ error: "Ongeldige klant." });
    try {
      await ensureCrmTables(pool);
      await pool.query(
        `INSERT INTO crm_profiles (person_key, note, tags, updated_at)
         VALUES ($1,$2,$3,NOW())
         ON CONFLICT (person_key) DO UPDATE SET note=EXCLUDED.note, tags=EXCLUDED.tags, updated_at=NOW()`,
        [
          key,
          String(req.body?.note || "")
            .slice(0, 4000)
            .replace(/\r\n?/g, "\n"),
          JSON.stringify(cleanTags(req.body?.tags)),
        ],
      );
      res.json({ success: true });
    } catch (error) {
      console.error("CRM profile:", error);
      res.status(500).json({ error: "Opslaan mislukt." });
    }
  });

  app.post("/api/admin/crm/merge", canEdit, async (req, res) => {
    const main = String(req.body?.main || "");
    const alias = String(req.body?.alias || "");
    if (!KEY_RE.test(main) || !KEY_RE.test(alias) || main === alias)
      return res
        .status(400)
        .json({ error: "Kies twee verschillende klanten." });
    try {
      await ensureCrmTables(pool);
      // Anything that pointed at the alias now points at the main person.
      await pool.query("UPDATE crm_aliases SET main_key=$1 WHERE main_key=$2", [
        main,
        alias,
      ]);
      await pool.query(
        `INSERT INTO crm_aliases (alias_key, main_key) VALUES ($1,$2)
         ON CONFLICT (alias_key) DO UPDATE SET main_key=EXCLUDED.main_key`,
        [alias, main],
      );
      res.json({ success: true });
    } catch (error) {
      console.error("CRM merge:", error);
      res.status(500).json({ error: "Samenvoegen mislukt." });
    }
  });

  app.delete("/api/admin/crm/merge", canEdit, async (req, res) => {
    const alias = String(req.query.alias || "");
    if (!KEY_RE.test(alias))
      return res.status(400).json({ error: "Ongeldige klant." });
    try {
      await ensureCrmTables(pool);
      await pool.query("DELETE FROM crm_aliases WHERE alias_key=$1", [alias]);
      res.json({ success: true });
    } catch (error) {
      console.error("CRM unmerge:", error);
      res.status(500).json({ error: "Ongedaan maken mislukt." });
    }
  });

  app.get("/api/admin/crm/export.csv", canView, async (_req, res) => {
    try {
      const { people } = await loadPeople(pool);
      res.set("Content-Type", "text/csv; charset=utf-8");
      res.set("Content-Disposition", 'attachment; filename="homs-klanten.csv"');
      res.set("Cache-Control", "no-store");
      res.send("\ufeff" + toCsv(people));
    } catch (error) {
      console.error("CRM export:", error);
      res.status(500).send("Export mislukt.");
    }
  });
}

module.exports = { registerCrmRoutes, cleanTags };
