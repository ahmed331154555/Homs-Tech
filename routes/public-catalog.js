"use strict";

const {
  sanitizeProductFamilyData,
} = require("../utils/product-catalog-sanitizer");
const { getProductFamilyRecords } = require("../utils/product-family");
const { sanitizePublicSiteData } = require("../utils/site-data-sanitizers");

function registerPublicCatalogRoutes(app, deps) {
  const { getPublicBuybackCatalog, queryWithConnectionRetry } = deps;

  // Serve embedded phone photos separately so the model catalog stays lightweight.
  app.get("/api/buyback/image/:id", async (req, res) => {
    const phoneId = String(req.params.id || "");
    const imagePath = String(req.query.path || "");
    const segments = imagePath.split(".");
    if (
      !phoneId ||
      !imagePath ||
      imagePath.length > 240 ||
      segments.some(
        (segment) =>
          !segment ||
          ["__proto__", "prototype", "constructor"].includes(segment),
      )
    ) {
      return res.status(400).end();
    }

    try {
      const result = await queryWithConnectionRetry(
        `SELECT phone
         FROM site_settings,
         LATERAL jsonb_array_elements(COALESCE(data->'buybackPhones', '[]'::jsonb)) AS buyback(phone)
         WHERE phone->>'id' = $1
           AND COALESCE(phone->>'active', 'true') <> 'false'
         LIMIT 1`,
        [phoneId],
        4,
      );
      if (!result.rows.length) return res.status(404).end();

      let imageValue = result.rows[0].phone;
      for (const segment of segments) {
        const key = /^\d+$/.test(segment) ? Number(segment) : segment;
        if (
          !imageValue ||
          typeof imageValue !== "object" ||
          !Object.prototype.hasOwnProperty.call(imageValue, key)
        ) {
          return res.status(404).end();
        }
        imageValue = imageValue[key];
      }

      const match =
        typeof imageValue === "string"
          ? imageValue.match(
              /^data:image\/(jpeg|png|webp|gif);base64,([a-z0-9+/]+={0,2})$/i,
            )
          : null;
      if (!match) return res.status(404).end();

      const imageBuffer = Buffer.from(match[2], "base64");
      if (!imageBuffer.length || imageBuffer.length > 5 * 1024 * 1024) {
        return res.status(413).end();
      }
      res.set({
        "Content-Type": "image/" + match[1].toLowerCase(),
        "Content-Length": String(imageBuffer.length),
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
        "X-Content-Type-Options": "nosniff",
      });
      return res.send(imageBuffer);
    } catch (error) {
      console.error("[BUYBACK IMAGE] Load failed:", error);
      return res.status(500).end();
    }
  });

  // Serve homepage phone photos separately so large Base64 images never block the catalog JSON.
  app.get("/api/homepage/phone-image/:index", async (req, res) => {
    const phoneIndex = String(req.params.index || "");
    const imagePath = String(req.query.path || "");
    const segments = imagePath.split(".");
    const allowedImagePath =
      /^(?:image|images\.0|colorGalleryImages\.[^.]+\.0|colorImages\.[^.]+(?:\.0)?|colorOptions\.\d{1,3}\.image)$/;
    if (
      !/^\d{1,5}$/.test(phoneIndex) ||
      !allowedImagePath.test(imagePath) ||
      imagePath.length > 240 ||
      segments.some(
        (segment) =>
          !segment ||
          ["__proto__", "prototype", "constructor"].includes(segment),
      )
    ) {
      return res.status(400).end();
    }

    try {
      const result = await queryWithConnectionRetry(
        "SELECT (data->'phones')->$1::int AS phone FROM site_settings WHERE id = 1",
        [phoneIndex],
        4,
      );
      if (!result.rows.length || !result.rows[0].phone)
        return res.status(404).end();

      let imageValue = result.rows[0].phone;
      for (const segment of segments) {
        const key = /^\d+$/.test(segment) ? Number(segment) : segment;
        if (
          !imageValue ||
          typeof imageValue !== "object" ||
          !Object.prototype.hasOwnProperty.call(imageValue, key)
        ) {
          return res.status(404).end();
        }
        imageValue = imageValue[key];
      }

      const match =
        typeof imageValue === "string"
          ? imageValue.match(
              /^data:image\/(jpeg|png|webp|gif);base64,([a-z0-9+/]+={0,2})$/i,
            )
          : null;
      if (!match) return res.status(404).end();

      const imageBuffer = Buffer.from(match[2], "base64");
      if (!imageBuffer.length || imageBuffer.length > 5 * 1024 * 1024) {
        return res.status(413).end();
      }
      res.set({
        "Content-Type": "image/" + match[1].toLowerCase(),
        "Content-Length": String(imageBuffer.length),
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
        "X-Content-Type-Options": "nosniff",
      });
      return res.send(imageBuffer);
    } catch (error) {
      console.error("[HOMEPAGE PHONE IMAGE] Load failed:", error);
      return res.status(500).end();
    }
  });

  // Serve homepage repair-service photos separately from the settings payload.
  app.get("/api/homepage/service-image/:index", async (req, res) => {
    const serviceIndex = String(req.params.index || "");
    if (!/^[0-7]$/.test(serviceIndex)) return res.status(400).end();

    try {
      const result = await queryWithConnectionRetry(
        "SELECT (data->'services')->$1::int->>3 AS image FROM site_settings WHERE id = 1",
        [serviceIndex],
        4,
      );
      const image = result.rows[0]?.image;
      const match =
        typeof image === "string"
          ? image.match(
              /^data:image\/(jpeg|png|webp|gif);base64,([a-z0-9+/]+={0,2})$/i,
            )
          : null;
      if (!match) return res.status(404).end();

      const imageBuffer = Buffer.from(match[2], "base64");
      if (!imageBuffer.length || imageBuffer.length > 5 * 1024 * 1024)
        return res.status(413).end();
      res.set({
        "Content-Type": "image/" + match[1].toLowerCase(),
        "Content-Length": String(imageBuffer.length),
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
        "X-Content-Type-Options": "nosniff",
      });
      return res.send(imageBuffer);
    } catch (error) {
      console.error("[HOMEPAGE SERVICE IMAGE] Load failed:", error);
      return res.status(500).end();
    }
  });

  app.get("/api/buyback/catalog", async (req, res) => {
    try {
      const payload = await getPublicBuybackCatalog();
      res.set("Cache-Control", "public, max-age=10, stale-while-revalidate=30");
      return res.json(payload);
    } catch (error) {
      console.error("[BUYBACK CATALOG] Load failed:", error);
      return res
        .status(500)
        .json({ error: "Buyback catalog could not be loaded" });
    }
  });

  // Return only the selected product family, not the entire phone catalog.
  app.get("/api/product/:id", async (req, res) => {
    const productIndex = Number(req.params.id);
    if (!Number.isSafeInteger(productIndex) || productIndex < 0) {
      return res.status(400).json({ error: "Ongeldig productnummer." });
    }

    try {
      const result = await queryWithConnectionRetry(
        `SELECT
          data->'phones' AS phones,
          data->'shopDiscounts' AS shop_discounts,
          data->>'businessName' AS business_name,
          data->>'siteName' AS site_name,
          data->>'tagline' AS tagline
        FROM site_settings
        WHERE id = 1`,
        [],
        4,
      );

      if (!result.rows.length) {
        return res.status(404).json({ error: "Product niet gevonden." });
      }

      const row = result.rows[0];
      const familyRecords = getProductFamilyRecords(
        Array.isArray(row.phones) ? row.phones : [],
        productIndex,
      );
      const payload = sanitizeProductFamilyData({
        phones: familyRecords.map((record) => ({
          index: record.index,
          product: record.phone,
        })),
        productIndex,
        businessName: row.business_name,
        siteName: row.site_name,
        tagline: row.tagline,
      });
      // Discount rules are public pricing data; attach them after product sanitization.
      payload.shopDiscounts = Array.isArray(row.shop_discounts)
        ? row.shop_discounts
        : [];

      if (!payload.product) {
        return res.status(404).json({ error: "Product niet gevonden." });
      }

      res.set("Cache-Control", "public, max-age=10, stale-while-revalidate=30");
      return res.json(payload);
    } catch (error) {
      console.error("[PUBLIC PRODUCT] Load failed:", error);
      return res
        .status(500)
        .json({ error: "Productgegevens konden niet worden geladen." });
    }
  });

  // Load full Shop details only for the product the visitor opens.
  // The listing endpoint intentionally returns one preview image per product.
  // Serve Shop preview images separately so catalog JSON stays small.
  // Serve device catalog previews separately; only images entering the viewport are fetched.
  app.get("/api/devices/image/:id", async (req, res) => {
    const phoneId = String(req.params.id || "").trim();
    const color = String(req.query.color || "").trim();
    if (!phoneId || phoneId.length > 160 || color.length > 120) {
      return res.status(400).end();
    }

    try {
      const result = await queryWithConnectionRetry(
        `SELECT item.phone
         FROM site_settings AS settings
         CROSS JOIN LATERAL jsonb_array_elements(
           CASE
             WHEN jsonb_typeof(settings.data->'phones') = 'array'
               THEN settings.data->'phones'
             ELSE '[]'::jsonb
           END
         ) AS item(phone)
         WHERE settings.id = 1
           AND item.phone->>'id' = $1
           AND item.phone->>'active' IS DISTINCT FROM 'false'
         LIMIT 1`,
        [phoneId],
        4,
      );

      const phone = result.rows[0]?.phone;
      if (!phone || phone.active === false) return res.status(404).end();

      let imageValue = "";
      if (color) {
        const gallery = phone.colorGalleryImages;
        if (
          gallery &&
          typeof gallery === "object" &&
          Object.prototype.hasOwnProperty.call(gallery, color) &&
          Array.isArray(gallery[color])
        ) {
          imageValue =
            gallery[color].find(
              (image) => typeof image === "string" && image,
            ) || "";
        }

        if (
          !imageValue &&
          phone.colorImages &&
          typeof phone.colorImages === "object"
        ) {
          if (Object.prototype.hasOwnProperty.call(phone.colorImages, color)) {
            imageValue = phone.colorImages[color];
          }
        }

        if (!imageValue && Array.isArray(phone.colorOptions)) {
          const option = phone.colorOptions.find(
            (item) =>
              item &&
              String(item.label || "").toLowerCase() === color.toLowerCase(),
          );
          imageValue = option?.image || "";
        }
      }

      if (!imageValue) {
        const images = Array.isArray(phone.images) ? phone.images : [];
        imageValue =
          (typeof phone.image === "string" && phone.image) ||
          (typeof phone.imageUrl === "string" && phone.imageUrl) ||
          images.find((image) => typeof image === "string" && image) ||
          "";
      }

      const match =
        typeof imageValue === "string"
          ? imageValue.match(
              /^data:image\/(jpeg|png|webp|gif);base64,([a-z0-9+/]+={0,2})$/i,
            )
          : null;
      if (!match) return res.status(404).end();

      const imageBuffer = Buffer.from(match[2], "base64");
      if (!imageBuffer.length || imageBuffer.length > 5 * 1024 * 1024) {
        return res.status(413).end();
      }

      res.set({
        "Content-Type": "image/" + match[1].toLowerCase(),
        "Content-Length": String(imageBuffer.length),
        "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
        "X-Content-Type-Options": "nosniff",
      });
      return res.send(imageBuffer);
    } catch (error) {
      console.error("[PUBLIC DEVICE IMAGE] Load failed:", error);
      return res.status(500).end();
    }
  });

  app.get("/api/shop/image/:id", async (req, res) => {
    const productId = String(req.params.id || "").trim();
    if (!productId || productId.length > 160) return res.status(400).end();

    try {
      const result = await queryWithConnectionRetry(
        `SELECT item.product
         FROM site_settings AS settings
         CROSS JOIN LATERAL jsonb_array_elements(
           CASE
             WHEN jsonb_typeof(settings.data->'shopProducts') = 'array'
               THEN settings.data->'shopProducts'
             ELSE '[]'::jsonb
           END
         ) AS item(product)
         WHERE settings.id = 1
           AND item.product->>'id' = $1
         LIMIT 1`,
        [productId],
        4,
      );

      const product = result.rows[0]?.product;
      if (!product || product.active === false) return res.status(404).end();

      const images = Array.isArray(product.images) ? product.images : [];
      const imageValue =
        images.find((image) => typeof image === "string" && image) ||
        (typeof product.image === "string" ? product.image : "") ||
        (typeof product.imageUrl === "string" ? product.imageUrl : "");
      const match =
        typeof imageValue === "string"
          ? imageValue.match(
              /^data:image\/(jpeg|png|webp|gif);base64,([a-z0-9+/]+={0,2})$/i,
            )
          : null;
      if (!match) return res.status(404).end();

      const imageBuffer = Buffer.from(match[2], "base64");
      if (!imageBuffer.length || imageBuffer.length > 5 * 1024 * 1024) {
        return res.status(413).end();
      }

      res.set({
        "Content-Type": "image/" + match[1].toLowerCase(),
        "Content-Length": String(imageBuffer.length),
        "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
        "X-Content-Type-Options": "nosniff",
      });
      return res.send(imageBuffer);
    } catch (error) {
      console.error("[PUBLIC SHOP IMAGE] Load failed:", error);
      return res.status(500).end();
    }
  });

  app.get("/api/shop/product/:id", async (req, res) => {
    try {
      const productId = String(req.params.id || "").trim();
      if (!productId || productId.length > 160) {
        return res.status(400).json({ error: "Ongeldig product." });
      }

      const result = await queryWithConnectionRetry(
        `SELECT item.product
         FROM site_settings AS settings
         CROSS JOIN LATERAL jsonb_array_elements(
           CASE
             WHEN jsonb_typeof(settings.data->'shopProducts') = 'array'
               THEN settings.data->'shopProducts'
             ELSE '[]'::jsonb
           END
         ) AS item(product)
         WHERE settings.id = 1
           AND item.product->>'id' = $1
         LIMIT 1`,
        [productId],
        4,
      );

      const product = result.rows[0]?.product;
      if (!product || product.active === false) {
        return res.status(404).json({ error: "Product niet gevonden." });
      }

      res.set("Cache-Control", "public, max-age=0, must-revalidate");
      return res.json({ product: sanitizePublicSiteData(product) });
    } catch (error) {
      console.error("[PUBLIC SHOP PRODUCT] Load failed:", error);
      return res
        .status(500)
        .json({ error: "Product kon niet worden geladen." });
    }
  });
}

module.exports = { registerPublicCatalogRoutes };
