"use strict";

// Work order for a repair ticket: who works on it, when it must be ready,
// how the device came in, and which parts were used (for profit).
const DONE_STATUSES = new Set([
  "Verzonden",
  "Voltooid",
  "Mislukt",
  "Geannuleerd",
]);

function text(value, max) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ")
    .trim()
    .slice(0, max);
}

function money(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(String(value).replace(/[€\s]/g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n < 100000
    ? Math.round(n * 100) / 100
    : null;
}

// IMEI (15 digits, Luhn) or a serial number (letters/digits).
function cleanIdentifier(value) {
  const raw = text(value, 40).replace(/[\s-]/g, "").toUpperCase();
  if (!raw) return { value: "", valid: true, kind: "" };
  if (/^\d{15}$/.test(raw)) {
    let sum = 0;
    for (let i = 0; i < 15; i++) {
      let d = Number(raw[14 - i]);
      if (i % 2 === 1) {
        d *= 2;
        if (d > 9) d -= 9;
      }
      sum += d;
    }
    return { value: raw, valid: sum % 10 === 0, kind: "imei" };
  }
  return { value: raw, valid: /^[A-Z0-9]{6,20}$/.test(raw), kind: "serial" };
}

function parseDue(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function normalizeWorkorder(body) {
  const src = body && typeof body === "object" ? body : {};
  const parts = (Array.isArray(src.parts) ? src.parts : [])
    .map((p) => ({
      name: text(p && p.name, 120),
      cost: money(p && p.cost) ?? 0,
      supplier: text(p && p.supplier, 80),
    }))
    .filter((p) => p.name)
    .slice(0, 20);
  return {
    condition: text(src.condition, 500),
    accessories: text(src.accessories, 300),
    intakeNotes: text(src.intakeNotes, 1500),
    lockCode: text(src.lockCode, 40),
    parts,
  };
}

function partsCost(workorder) {
  return (
    workorder && Array.isArray(workorder.parts) ? workorder.parts : []
  ).reduce((sum, p) => sum + (Number(p.cost) || 0), 0);
}

function isOverdue(order, now = new Date()) {
  if (!order || !order.due_at || DONE_STATUSES.has(order.status)) return false;
  return new Date(order.due_at).getTime() < now.getTime();
}

module.exports = {
  DONE_STATUSES,
  normalizeWorkorder,
  cleanIdentifier,
  parseDue,
  partsCost,
  isOverdue,
  money,
  text,
};
