"use strict";

// Photos for repair models (shown in the repair wizard). Stored outside the
// big site_settings JSON so the price list stays small; one row per model.
const MAX_BYTES = 1.5 * 1024 * 1024;
const ID_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;

function parseImageDataUrl(value) {
  const match = String(value || "").match(
    /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/,
  );
  if (!match) return null;
  const data = Buffer.from(match[2], "base64");
  if (!data.length || data.length > MAX_BYTES) return null;
  return { mime: "image/" + match[1], data };
}

function modelImageUrl(id, version) {
  return (
    "/api/repair/model-image/" +
    encodeURIComponent(id) +
    "?v=" +
    encodeURIComponent(version)
  );
}

// { modelId: version } for every model that has a photo. Never throws.
async function loadModelImageVersions(pool) {
  try {
    const result = await pool.query(
      "SELECT model_id, (EXTRACT(EPOCH FROM updated_at)*1000)::bigint AS v FROM repair_model_images",
    );
    const out = {};
    result.rows.forEach((r) => {
      out[r.model_id] = String(r.v);
    });
    return out;
  } catch (error) {
    console.error("Repair model images:", error.message);
    return {};
  }
}

function registerRepairModelImageRoutes(app, { pool, requirePermission }) {
  app.get("/api/repair/model-image/:id", async (req, res) => {
    const id = String(req.params.id || "");
    if (!ID_RE.test(id)) return res.status(400).end();
    try {
      const result = await pool.query(
        "SELECT mime, data FROM repair_model_images WHERE model_id=$1",
        [id],
      );
      const row = result.rows[0];
      if (!row) return res.status(404).end();
      res.set("Content-Type", row.mime);
      res.set("X-Content-Type-Options", "nosniff");
      res.set(
        "Cache-Control",
        req.query.v
          ? "public, max-age=31536000, immutable"
          : "public, max-age=300",
      );
      return res.send(row.data);
    } catch (error) {
      console.error("Repair model image:", error);
      return res.status(500).end();
    }
  });

  app.get(
    "/api/admin/repair-model-images",
    requirePermission("site.save"),
    async (_req, res) => {
      const versions = await loadModelImageVersions(pool);
      const images = {};
      Object.keys(versions).forEach((id) => {
        images[id] = modelImageUrl(id, versions[id]);
      });
      res.set("Cache-Control", "no-store");
      res.json({ images });
    },
  );

  app.put(
    "/api/admin/repair-model-images/:id",
    requirePermission("site.save"),
    async (req, res) => {
      const id = String(req.params.id || "");
      if (!ID_RE.test(id))
        return res.status(400).json({ error: "Ongeldig model." });
      const image = parseImageDataUrl(req.body && req.body.image);
      if (!image)
        return res.status(400).json({
          error: "Gebruik een JPG-, PNG- of WEBP-foto van maximaal 1,5 MB.",
        });
      try {
        const result = await pool.query(
          `INSERT INTO repair_model_images (model_id, mime, data, updated_at)
           VALUES ($1, $2, $3, NOW())
           ON CONFLICT (model_id) DO UPDATE
             SET mime = EXCLUDED.mime, data = EXCLUDED.data, updated_at = NOW()
           RETURNING (EXTRACT(EPOCH FROM updated_at)*1000)::bigint AS v`,
          [id, image.mime, image.data],
        );
        res.json({ url: modelImageUrl(id, String(result.rows[0].v)) });
      } catch (error) {
        console.error("Save repair model image:", error);
        res.status(500).json({ error: "Foto kon niet worden opgeslagen." });
      }
    },
  );

  app.delete(
    "/api/admin/repair-model-images/:id",
    requirePermission("site.save"),
    async (req, res) => {
      const id = String(req.params.id || "");
      if (!ID_RE.test(id))
        return res.status(400).json({ error: "Ongeldig model." });
      try {
        await pool.query("DELETE FROM repair_model_images WHERE model_id=$1", [
          id,
        ]);
        res.json({ success: true });
      } catch (error) {
        console.error("Delete repair model image:", error);
        res.status(500).json({ error: "Foto kon niet worden verwijderd." });
      }
    },
  );
}

module.exports = {
  registerRepairModelImageRoutes,
  loadModelImageVersions,
  modelImageUrl,
  parseImageDataUrl,
};
