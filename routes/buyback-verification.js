"use strict";

const { cleanIdentifier, text } = require("../utils/repair-workorder");

const ID_TYPES = ["paspoort", "id-kaart", "rijbewijs", "verblijfsdocument"];

// Seller check for a buyback (Digitaal Opkopers Register): ID document,
// IMEI/serial and a stolen-device check, with who checked it and when.
function normalizeVerification(body, admin) {
  const b = body && typeof body === "object" ? body : {};
  const idType = ID_TYPES.includes(b.idType) ? b.idType : "";
  const idNumber = text(b.idNumber, 30)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  const ident = cleanIdentifier(b.imei);
  if (!ident.valid) return { error: "IMEI of serienummer klopt niet." };
  if (idNumber && idNumber.length < 6)
    return { error: "Documentnummer is te kort." };
  return {
    value: {
      idType,
      idNumber,
      idExpiry: /^\d{4}-\d{2}-\d{2}$/.test(String(b.idExpiry || ""))
        ? b.idExpiry
        : "",
      imei: ident.value,
      imeiKind: ident.kind,
      stolenCheck: b.stolenCheck === true,
      notes: text(b.notes, 500),
      checkedBy: text(admin && admin.username, 60) || "admin",
      checkedAt: new Date().toISOString(),
    },
  };
}

function isComplete(v) {
  return !!(v && v.idType && v.idNumber && v.imei && v.stolenCheck);
}

function registerBuybackVerificationRoutes(app, { pool, requirePermission }) {
  app.put(
    "/api/admin/buyback-orders/:id/verification",
    requirePermission("buyback_orders.update"),
    async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id < 1)
        return res.status(400).json({ error: "Ongeldig aanvraagnummer." });
      const out = normalizeVerification(req.body, req.admin);
      if (out.error) return res.status(400).json({ error: out.error });
      try {
        const r = await pool.query(
          "UPDATE buyback_orders SET verification=$2 WHERE id=$1 RETURNING verification",
          [id, JSON.stringify(out.value)],
        );
        if (!r.rows.length)
          return res.status(404).json({ error: "Aanvraag niet gevonden." });
        res.json({
          verification: r.rows[0].verification,
          complete: isComplete(r.rows[0].verification),
        });
      } catch (error) {
        console.error("Buyback verification:", error);
        res.status(500).json({ error: "Controle kon niet worden opgeslagen." });
      }
    },
  );
}

module.exports = {
  registerBuybackVerificationRoutes,
  normalizeVerification,
  isComplete,
  ID_TYPES,
};
