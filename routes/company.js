"use strict";

const {
  publicCompanyInfo,
  companyReadiness,
} = require("../utils/company-info");

// Company details (KvK, btw, address) live in invoice_settings and are edited
// in Admin › Bedrijfsgegevens. This exposes the public part to the website.
function registerCompanyRoutes(app, { pool, requirePermission }) {
  async function load() {
    const result = await pool.query(
      "SELECT data FROM invoice_settings WHERE id=1",
    );
    return result.rows[0]?.data || {};
  }

  app.get("/api/company", async (_req, res) => {
    try {
      res.set("Cache-Control", "public, max-age=60");
      res.json({ company: publicCompanyInfo(await load()) });
    } catch (error) {
      console.error("Company info:", error);
      res.json({ company: publicCompanyInfo({}) });
    }
  });

  app.get(
    "/api/admin/company-readiness",
    requirePermission("site.save"),
    async (_req, res) => {
      try {
        res.set("Cache-Control", "no-store");
        res.json({ checks: companyReadiness(await load()) });
      } catch (error) {
        console.error("Company readiness:", error);
        res.status(500).json({ error: "Controle kon niet worden geladen." });
      }
    },
  );
}

module.exports = { registerCompanyRoutes };
