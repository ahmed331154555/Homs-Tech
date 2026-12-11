"use strict";

const fs = require("fs");
const path = require("path");
const { SEO_PAGES, readPageDefaults } = require("../utils/seo");

// Admin › SEO & Google: the pages that can be tuned, with the title and
// description that are in the HTML today (used as placeholders).
function registerSeoRoutes(app, { requirePermission, rootDir }) {
  app.get(
    "/api/admin/seo-pages",
    requirePermission("site.save"),
    (_req, res) => {
      const pages = SEO_PAGES.map((page) => {
        let defaults = { title: "", description: "" };
        try {
          defaults = readPageDefaults(
            fs.readFileSync(path.join(rootDir, page.file), "utf8"),
          );
        } catch {
          /* page file missing: keep empty defaults */
        }
        return { key: page.key, label: page.label, path: page.path, defaults };
      });
      res.set("Cache-Control", "no-store");
      res.json({ pages });
    },
  );
}

module.exports = { registerSeoRoutes };
