"use strict";
const { publicCompanyInfo } = require("../utils/company-info");

const crypto = require("node:crypto");
const { normalizePricesPage } = require("../utils/prices-page");
const { normalizeAboutPage } = require("../utils/about-page");
const {
  normalizePromoBanners,
  publicPromoBanners,
  PLACEMENTS: PROMO_PLACEMENTS,
} = require("../utils/promo-banners");
const { normalizeHomeHero, publicHomeHero } = require("../utils/home-hero");

const { buildAdminSiteSectionSelect } = require("../utils/admin-site-sections");
const { getAdminSiteSection } = require("../utils/admin-site-sections");
const {
  preserveExistingProductPhotos,
} = require("../utils/catalog-photo-preservation");
const {
  preserveExistingCatalogPhotos,
} = require("../utils/catalog-photo-preservation");
const {
  preserveExistingBuybackPhotos,
} = require("../utils/catalog-photo-preservation");
const { sanitizeCartStockData } = require("../utils/catalog-sanitizers");
const { sanitizeDevicesCatalogData } = require("../utils/catalog-sanitizers");
const {
  sanitizeProductCatalogData,
} = require("../utils/product-catalog-sanitizer");
const { saveShopCatalog } = require("../utils/shop-catalog");
const { validateShopCatalogIdentifiers } = require("../utils/shop-catalog");
const { validateShopCatalogImages } = require("../utils/shop-catalog");
const { buildShopCatalogList } = require("../utils/shop-catalog");
const { sanitizeHomepageSiteData } = require("../utils/site-data-sanitizers");
const { sanitizePublicSiteData } = require("../utils/site-data-sanitizers");

let publicHomeCache = { at: 0, body: null };

function registerSiteSettingsRoutes(app, deps) {
  const {
    SHOP_ENABLED_SQL,
    getAdminFromRequest,
    getPublicBuybackCatalog,
    invalidatePublicBuybackCatalog,
    queryWithConnectionRetry,
    refreshAdminUserFromDb,
    requirePermission,
    requireSiteOrPhoneUpdate,
  } = deps;

  // Load only the allowlisted JSONB fields needed by the requested admin editor.
  app.get("/api/admin/site-data/:section", async (req, res) => {
    const section = String(req.params.section || "")
      .trim()
      .toLowerCase();
    const config = getAdminSiteSection(section);
    if (!config)
      return res.status(404).json({ error: "Onbekende beheerpagina." });

    return requirePermission(config.permission, { allowSiteSave: true })(
      req,
      res,
      async () => {
        try {
          const sql = buildAdminSiteSectionSelect(section);
          const result = await queryWithConnectionRetry(sql, [], 4);
          if (!result.rows.length) {
            return res
              .status(404)
              .json({ error: "Website-instellingen niet gevonden." });
          }
          res.set("Cache-Control", "no-store");
          return res.json(
            typeof config.present === "function"
              ? config.present(result.rows[0])
              : result.rows[0],
          );
        } catch (error) {
          console.error("[ADMIN SITE DATA] Load failed:", error);
          return res
            .status(500)
            .json({ error: "Beheergegevens konden niet worden geladen." });
        }
      },
    );
  });

  // Save only the allowlisted fields for lightweight admin sections.
  app.put("/api/admin/site-data/:section", async (req, res) => {
    const section = String(req.params.section || "")
      .trim()
      .toLowerCase();
    const config = getAdminSiteSection(section);
    if (!config)
      return res.status(404).json({ error: "Onbekende beheerpagina." });

    return requirePermission(config.writePermission || "site.save")(
      req,
      res,
      async () => {
        try {
          const allowedFields = Array.isArray(config.writeFields)
            ? config.writeFields
            : [];
          const body = req.body;
          if (!allowedFields.length) {
            return res.status(405).json({
              error: "Deze pagina gebruikt een gespecialiseerde opslagroute.",
            });
          }
          if (!body || typeof body !== "object" || Array.isArray(body)) {
            return res.status(400).json({ error: "Ongeldige beheergegevens." });
          }
          const keys = Object.keys(body);
          if (
            !keys.length ||
            keys.some((key) => !allowedFields.includes(key))
          ) {
            return res.status(400).json({
              error: "De opslag bevat velden die niet bij deze pagina horen.",
            });
          }

          const payload =
            typeof config.sanitize === "function"
              ? config.sanitize(body)
              : body;
          const result = await queryWithConnectionRetry(
            "UPDATE site_settings SET data = data || $1::jsonb WHERE id = 1 RETURNING id",
            [JSON.stringify(payload)],
            4,
          );
          if (!result.rows.length) {
            return res
              .status(404)
              .json({ error: "Website-instellingen niet gevonden." });
          }
          res.set("Cache-Control", "no-store");
          return res.json({ success: true });
        } catch (error) {
          console.error("[ADMIN SITE DATA] Save failed:", error);
          return res
            .status(500)
            .json({ error: "Beheergegevens konden niet worden opgeslagen." });
        }
      },
    );
  });

  // Get website settings
  // Photo uploaded for the prices page hero (stored as a data URL).
  app.get("/api/site/prices-image", async (req, res) => {
    try {
      const result = await queryWithConnectionRetry(
        "SELECT data->'pricesPage'->'hero'->>'image' AS image FROM site_settings WHERE id=1",
        [],
        4,
      );
      const value = String(result.rows[0]?.image || "");
      const match = value.match(
        /^data:(image\/(?:webp|jpeg|png));base64,(.+)$/i,
      );
      if (!match) return res.status(404).end();
      res.set("Content-Type", match[1].toLowerCase());
      res.set("Cache-Control", "public, max-age=31536000, immutable");
      return res.send(Buffer.from(match[2], "base64"));
    } catch (error) {
      console.error("Prices image error:", error);
      return res.status(500).end();
    }
  });

  // Admin changes must show up right away on the homepage.
  app.use("/api/admin", (req, res, next) => {
    if (req.method !== "GET") publicHomeCache = { at: 0, body: null };
    next();
  });

  // Live promotion banners for one public page (home, devices, repair, sell, shop).
  app.get("/api/site/promos", async (req, res) => {
    try {
      const page = String(req.query.page || "")
        .trim()
        .toLowerCase();
      if (!PROMO_PLACEMENTS.includes(page))
        return res.status(400).json({ error: "Onbekende pagina." });
      const result = await queryWithConnectionRetry(
        "SELECT data->'promoBanners' AS banners FROM site_settings WHERE id=1",
        [],
        4,
      );
      const hashOf = (value) =>
        crypto.createHash("sha1").update(value).digest("hex").slice(0, 10);
      res.set("Cache-Control", "public, max-age=60");
      return res.json({
        banners: publicPromoBanners(
          result.rows[0]?.banners,
          page,
          new Date(),
          hashOf,
        ),
      });
    } catch (error) {
      console.error("Promo banners error:", error);
      return res.json({ banners: [] });
    }
  });

  // Uploaded photo of the homepage hero.
  app.get("/api/site/hero-image", async (req, res) => {
    try {
      const result = await queryWithConnectionRetry(
        "SELECT data->'homeHero' AS hero FROM site_settings WHERE id=1",
        [],
        4,
      );
      const match = String(
        normalizeHomeHero(result.rows[0]?.hero).image || "",
      ).match(/^data:(image\/(?:webp|jpeg|png));base64,(.+)$/i);
      if (!match) return res.status(404).end();
      res.set("Content-Type", match[1].toLowerCase());
      res.set("Cache-Control", "public, max-age=31536000, immutable");
      return res.send(Buffer.from(match[2], "base64"));
    } catch (error) {
      console.error("Hero image error:", error);
      return res.status(500).end();
    }
  });

  // Uploaded photo of one promotion banner.
  app.get("/api/site/promo-image/:id", async (req, res) => {
    try {
      const result = await queryWithConnectionRetry(
        "SELECT data->'promoBanners' AS banners FROM site_settings WHERE id=1",
        [],
        4,
      );
      const banner = normalizePromoBanners(result.rows[0]?.banners).find(
        (b) => b.id === String(req.params.id || ""),
      );
      const match = String(banner?.image || "").match(
        /^data:(image\/(?:webp|jpeg|png));base64,(.+)$/i,
      );
      if (!match) return res.status(404).end();
      res.set("Content-Type", match[1].toLowerCase());
      res.set("Cache-Control", "public, max-age=31536000, immutable");
      return res.send(Buffer.from(match[2], "base64"));
    } catch (error) {
      console.error("Promo image error:", error);
      return res.status(500).end();
    }
  });

  app.get("/api/site", async (req, res) => {
    try {
      const view = String(req.query.view || "")
        .trim()
        .toLowerCase();
      // The public homepage payload is the same for every visitor: serve it
      // from a short in-memory cache so the homepage fills in instantly.
      if (view === "home" && Date.now() - publicHomeCache.at < 30000) {
        let isAdmin = false;
        try {
          isAdmin = !!getAdminFromRequest(req);
        } catch {}
        if (!isAdmin) {
          res.set("Cache-Control", "no-store");
          return res.json(publicHomeCache.body);
        }
      }
      if (view === "footer") {
        // The shared footer needs only contact details and its own settings.
        // Do not serialize the full site document/catalog for every public page.
        const result = await queryWithConnectionRetry(
          `SELECT
            data->'homepage'->'footer' AS footer,
            data->>'areas' AS areas,
            data->>'phone' AS phone,
            data->>'whatsapp' AS whatsapp,
            (SELECT data FROM invoice_settings WHERE id = 1) AS company
          FROM site_settings
          WHERE id = 1`,
          [],
          4,
        );
        if (!result.rows.length)
          return res.status(404).json({ error: "Settings not found" });
        const row = result.rows[0];
        res.set("Cache-Control", "public, max-age=0, must-revalidate");
        return res.json({
          ...sanitizePublicSiteData({
            homepage: {
              footer:
                row.footer && typeof row.footer === "object" ? row.footer : {},
            },
            areas: row.areas,
            phone: row.phone,
            whatsapp: row.whatsapp,
          }),
          company: publicCompanyInfo(row.company),
        });
      }
      if (view === "repair") {
        const result = await queryWithConnectionRetry(
          `SELECT
            data->'repairPage' AS repair_page,
            data->'services' AS services,
            data->>'businessName' AS business_name,
            data->>'siteName' AS site_name,
            data->>'tagline' AS tagline,
            COALESCE(NULLIF(BTRIM(data->>'whatsapp'), ''), NULLIF(BTRIM(data->'homepage'->'footer'->>'whatsapp'), '')) AS whatsapp
          FROM site_settings
          WHERE id = 1`,
          [],
          4,
        );
        if (!result.rows.length)
          return res.status(404).json({ error: "Settings not found" });
        const row = result.rows[0];
        // Repair-page settings are public and change infrequently; short caching avoids a database round-trip on every visit.
        res.set(
          "Cache-Control",
          "public, max-age=60, stale-while-revalidate=300",
        );
        return res.json(
          sanitizePublicSiteData({
            repairPage: row.repair_page,
            services: Array.isArray(row.services) ? row.services : [],
            businessName: row.business_name,
            siteName: row.site_name,
            tagline: row.tagline,
            whatsapp: row.whatsapp,
          }),
        );
      }
      if (view === "devices") {
        const result = await queryWithConnectionRetry(
          `SELECT
            data->'phones' AS phones,
            data->'devices' AS devices,
            data->'phone' AS phone,
            data->'whatsapp' AS whatsapp,
            data->'businessName' AS business_name,
            data->'siteName' AS site_name,
            data->'tagline' AS tagline
          FROM site_settings
          WHERE id = 1`,
          [],
          4,
        );
        if (!result.rows.length)
          return res.status(404).json({ error: "Settings not found" });
        const row = result.rows[0];
        res.set(
          "Cache-Control",
          "public, max-age=10, stale-while-revalidate=30",
        );
        return res.json(
          sanitizeDevicesCatalogData({
            phones: row.phones,
            devices: row.devices,
            phone: row.phone,
            whatsapp: row.whatsapp,
            businessName: row.business_name,
            siteName: row.site_name,
            tagline: row.tagline,
          }),
        );
      }
      if (view === "product") {
        const result = await queryWithConnectionRetry(
          `SELECT
            data->'phones' AS phones,
            data->'phone' AS phone,
            data->'whatsapp' AS whatsapp,
            data->'businessName' AS business_name,
            data->'siteName' AS site_name,
            data->'tagline' AS tagline
          FROM site_settings
          WHERE id = 1`,
          [],
          4,
        );
        if (!result.rows.length)
          return res.status(404).json({ error: "Settings not found" });
        const row = result.rows[0];
        res.set("Cache-Control", "public, max-age=0, must-revalidate");
        return res.json(
          sanitizeProductCatalogData({
            phones: row.phones,
            phone: row.phone,
            whatsapp: row.whatsapp,
            businessName: row.business_name,
            siteName: row.site_name,
            tagline: row.tagline,
          }),
        );
      }
      if (view === "shop") {
        const result = await queryWithConnectionRetry(
          "SELECT data->'shopProducts' AS shop_products FROM site_settings WHERE id=1",
          [],
          4,
        );
        if (!result.rows.length)
          return res.status(404).json({ error: "Settings not found" });
        res.set("Cache-Control", "public, max-age=0, must-revalidate");
        return res.json(
          sanitizePublicSiteData({
            shopProducts: buildShopCatalogList(result.rows[0].shop_products),
          }),
        );
      }
      if (view === "cart") {
        const result = await queryWithConnectionRetry(
          "SELECT data->'shopProducts' AS shop_products FROM site_settings WHERE id=1",
          [],
          4,
        );
        if (!result.rows.length)
          return res.status(404).json({ error: "Settings not found" });
        res.set("Cache-Control", "public, max-age=0, must-revalidate");
        return res.json({
          shopProducts: sanitizeCartStockData(result.rows[0].shop_products),
        });
      }
      if (view === "about") {
        const result = await queryWithConnectionRetry(
          `SELECT
            data->>'businessName' AS business_name,
            data->>'siteName' AS site_name,
            data->>'tagline' AS tagline,
            data->>'areas' AS areas,
            data->'why' AS why,
            data->'features' AS features,
            data->>'whatsapp' AS whatsapp,
            data->>'phone' AS phone,
            data->'aboutPage' AS about_page,
            data->'homepage'->'footer'->>'mapUrl' AS map_url,
            data->'homepage'->'footer'->>'googlePlaceId' AS place_id
          FROM site_settings
          WHERE id=1`,
          [],
          4,
        );
        if (!result.rows.length)
          return res.status(404).json({ error: "Settings not found" });
        const row = result.rows[0];
        const placeId = String(row.place_id || "").trim();
        const mapUrl = /^https:\/\/[^\s"'<>]+$/i.test(String(row.map_url || ""))
          ? String(row.map_url)
          : /^[A-Za-z0-9_-]{10,300}$/.test(placeId)
            ? "https://www.google.com/maps/place/?q=place_id:" + placeId
            : "";
        res.set("Cache-Control", "public, max-age=0, must-revalidate");
        return res.json(
          sanitizePublicSiteData({
            aboutPage: normalizeAboutPage(row.about_page),
            mapUrl,
            businessName: row.business_name || row.site_name,
            tagline: row.tagline,
            areas: row.areas,
            why: row.why,
            features: row.features,
            whatsapp: row.whatsapp,
            phone: row.phone,
          }),
        );
      }
      if (view === "prices") {
        const result = await queryWithConnectionRetry(
          `SELECT
            data->>'businessName' AS business_name,
            data->>'siteName' AS site_name,
            data->>'tagline' AS tagline,
            data->>'whatsapp' AS whatsapp,
            data->>'phone' AS phone,
            data->'pricesPage' AS prices_page
          FROM site_settings
          WHERE id=1`,
          [],
          4,
        );
        if (!result.rows.length)
          return res.status(404).json({ error: "Settings not found" });
        const row = result.rows[0];
        const pricesPage = normalizePricesPage(row.prices_page);
        // Uploaded photos are served from their own cacheable URL, not inline.
        if (pricesPage.hero.image.startsWith("data:")) {
          const hash = crypto
            .createHash("sha1")
            .update(pricesPage.hero.image)
            .digest("hex")
            .slice(0, 10);
          pricesPage.hero.image = `/api/site/prices-image?v=${hash}`;
        }
        res.set("Cache-Control", "public, max-age=0, must-revalidate");
        return res.json({
          ...sanitizePublicSiteData({
            businessName: row.business_name,
            siteName: row.site_name,
            tagline: row.tagline,
            whatsapp: row.whatsapp,
            phone: row.phone,
          }),
          pricesPage,
        });
      }
      // Public homepage requests must not load the entire site_settings JSONB
      // document. Select only homepage fields and the exact phone rows needed by
      // the popular-products strip; large unrelated catalogs never enter Node.js.
      const homepageResult =
        view === "home"
          ? await queryWithConnectionRetry(
              `WITH settings AS (
               SELECT
                 data,
                 CASE
                   WHEN COALESCE(data->'homepage'->'popular'->>'limit', '') ~ '^[0-9]+$'
                     THEN GREATEST(1, LEAST(50, (data->'homepage'->'popular'->>'limit')::int))
                   ELSE 12
                 END AS phone_limit,
                 CASE WHEN jsonb_typeof(data->'phones') = 'array'
                   THEN jsonb_array_length(data->'phones') ELSE 0 END AS phone_count
               FROM site_settings
               WHERE id = 1
             ),
             configured_indices AS (
               SELECT
                 r.value::int AS phone_index,
                 r.ordinality AS position
               FROM settings s
               CROSS JOIN LATERAL jsonb_array_elements_text(
                 CASE WHEN jsonb_typeof(s.data->'homepage'->'popular'->'indexes') = 'array'
                   THEN s.data->'homepage'->'popular'->'indexes' ELSE '[]'::jsonb END
               ) WITH ORDINALITY AS r(value, ordinality)
               WHERE r.value ~ '^[0-9]+$'
                 AND r.value::int >= 0
                 AND r.value::int < s.phone_count
             ),
             fallback_indices AS (
               SELECT
                 g.phone_index,
                 g.phone_index + 1 AS position
               FROM settings s
               CROSS JOIN LATERAL generate_series(
                 GREATEST(0, s.phone_count - s.phone_limit),
                 GREATEST(-1, s.phone_count - 1)
               ) AS g(phone_index)
               WHERE NOT EXISTS (SELECT 1 FROM configured_indices)
             ),
             selected_indices AS (
               SELECT phone_index, position FROM configured_indices
               UNION ALL
               SELECT phone_index, position FROM fallback_indices
             ),
             chosen AS (
               SELECT
                 (s.data->'phones')->i.phone_index AS phone,
                 i.phone_index,
                 i.position
               FROM settings s
               CROSS JOIN selected_indices i
               ORDER BY i.position
               LIMIT (SELECT phone_limit FROM settings)
             )
             SELECT
               s.data->'homepage' AS homepage,
               s.data->'homeHero' AS home_hero,
               s.data->'deviceCategories' AS device_categories,
               s.data->'services' AS services,
               s.data->'why' AS why,
               s.data->>'phone' AS phone,
               s.data->>'whatsapp' AS whatsapp,
               COALESCE(
                 (SELECT jsonb_agg(
                    jsonb_set(c.phone, '{_index}', to_jsonb(c.phone_index), true)
                    ORDER BY c.position
                  ) FROM chosen c WHERE c.phone IS NOT NULL),
                 '[]'::jsonb
               ) AS phones
             FROM settings s`,
              [],
              4,
            )
          : await queryWithConnectionRetry(
              "SELECT data FROM site_settings WHERE id = 1",
              [],
              4,
            );

      if (homepageResult.rows.length === 0) {
        return res.status(404).json({
          error: "Settings not found",
        });
      }

      let canViewPrivate = false;
      try {
        const tokenUser = getAdminFromRequest(req);
        const user = await refreshAdminUserFromDb(tokenUser);
        canViewPrivate =
          !!user &&
          (user.role === "superadmin" ||
            user.username === String(process.env.ADMIN_USERNAME || "") ||
            user.permissions?.includes("*") ||
            user.permissions?.includes("site.save"));
      } catch {}
      const data =
        view === "home"
          ? {
              homepage:
                homepageResult.rows[0].homepage &&
                typeof homepageResult.rows[0].homepage === "object"
                  ? {
                      ...homepageResult.rows[0].homepage,
                      ...(homepageResult.rows[0].homepage.popular &&
                      typeof homepageResult.rows[0].homepage.popular ===
                        "object"
                        ? {
                            popular: {
                              ...homepageResult.rows[0].homepage.popular,
                              indexes: [],
                            },
                          }
                        : {}),
                    }
                  : {},
              homeHero: publicHomeHero(homepageResult.rows[0].home_hero, (v) =>
                crypto.createHash("sha1").update(v).digest("hex").slice(0, 10),
              ),
              deviceCategories: homepageResult.rows[0].device_categories,
              services: Array.isArray(homepageResult.rows[0].services)
                ? homepageResult.rows[0].services
                : [],
              why: homepageResult.rows[0].why,
              phone: homepageResult.rows[0].phone,
              whatsapp: homepageResult.rows[0].whatsapp,
              phones: Array.isArray(homepageResult.rows[0].phones)
                ? homepageResult.rows[0].phones
                : [],
            }
          : homepageResult.rows[0].data;
      if (view === "home" && data.phones.length === 0) {
        console.warn(
          "[HOMEPAGE CATALOG] No valid popular phones were selected from the stored catalog.",
          {
            popularEnabled: data.homepage?.popular?.enabled !== false,
            selectedCount: Array.isArray(
              homepageResult.rows[0].homepage?.popular?.indexes,
            )
              ? homepageResult.rows[0].homepage.popular.indexes.length
              : 0,
          },
        );
      }
      // Private/admin responses must never be cached. Public responses can be revalidated
      // so repeat visits avoid transferring the full settings payload when unchanged.
      // Homepage settings change frequently through the admin panel. Avoid serving a
      // stale compact catalog from an intermediary cache after products are updated.
      res.set(
        "Cache-Control",
        canViewPrivate || view === "home"
          ? "no-store"
          : "public, max-age=0, must-revalidate",
      );
      if (!canViewPrivate && view === "home") {
        const body = sanitizeHomepageSiteData(data);
        publicHomeCache = { at: Date.now(), body };
        return res.json(body);
      }
      res.json(canViewPrivate ? data : sanitizePublicSiteData(data));
    } catch (error) {
      console.error(error);

      res.status(500).json({
        error: "Server error",
      });
    }
  });

  // Admin-only toggle for temporarily hiding the public Shop without deleting products.
  app.get(
    "/api/admin/shop-visibility",
    requirePermission("site.save"),
    async (req, res) => {
      try {
        const result = await queryWithConnectionRetry(SHOP_ENABLED_SQL, [], 4);
        if (!result.rows.length)
          return res
            .status(404)
            .json({ error: "Website-instellingen niet gevonden." });
        return res.json({ enabled: result.rows[0].enabled !== false });
      } catch (error) {
        console.error("[ADMIN SHOP VISIBILITY] Load failed:", error);
        return res
          .status(500)
          .json({ error: "Shopinstelling laden is mislukt." });
      }
    },
  );

  app.put(
    "/api/admin/shop-visibility",
    requirePermission("site.save"),
    async (req, res) => {
      try {
        if (typeof req.body?.enabled !== "boolean") {
          return res.status(400).json({ error: "Ongeldige Shop-instelling." });
        }
        const result = await queryWithConnectionRetry(
          "UPDATE site_settings SET data = jsonb_set(data, '{shopPageEnabled}', to_jsonb($1::boolean), TRUE) WHERE id = 1 RETURNING (data->>'shopPageEnabled')::boolean AS enabled",
          [req.body.enabled],
          4,
        );
        if (!result.rows.length)
          return res
            .status(404)
            .json({ error: "Website-instellingen niet gevonden." });
        return res.json({ success: true, enabled: result.rows[0].enabled });
      } catch (error) {
        console.error("[ADMIN SHOP VISIBILITY] Save failed:", error);
        return res
          .status(500)
          .json({ error: "Shopinstelling opslaan is mislukt." });
      }
    },
  );

  app.put("/api/site", requireSiteOrPhoneUpdate, async (req, res) => {
    try {
      const section = String(req.headers["x-homs-admin-section"] || "")
        .trim()
        .toLowerCase();
      // Discounts are saved through /api/admin/discounts only. Reject full-site
      // payloads from that page so stale admin state can never replace the catalog.
      if (section === "discounts") {
        return res.status(400).json({
          error:
            "Kortingen moeten via de aparte kortingsopslag worden bewaard.",
        });
      }
      const phoneSharedFields = [
        "phoneFolders",
        "globalConditionDetails",
        "globalConditionOverviewImage",
      ];
      const hasPhoneSharedData = Object.prototype.hasOwnProperty.call(
        req.body || {},
        "sharedData",
      );
      const phoneSharedData = hasPhoneSharedData ? req.body.sharedData : {};
      const validPhoneSharedData =
        !hasPhoneSharedData ||
        (phoneSharedData &&
          typeof phoneSharedData === "object" &&
          !Array.isArray(phoneSharedData) &&
          Object.keys(phoneSharedData).every((key) =>
            phoneSharedFields.includes(key),
          ) &&
          (!Object.prototype.hasOwnProperty.call(
            phoneSharedData,
            "phoneFolders",
          ) ||
            Array.isArray(phoneSharedData.phoneFolders)) &&
          (!Object.prototype.hasOwnProperty.call(
            phoneSharedData,
            "globalConditionDetails",
          ) ||
            Array.isArray(phoneSharedData.globalConditionDetails)) &&
          (!Object.prototype.hasOwnProperty.call(
            phoneSharedData,
            "globalConditionOverviewImage",
          ) ||
            typeof phoneSharedData.globalConditionOverviewImage === "string"));
      if (section === "phones" && hasPhoneSharedData && !validPhoneSharedData) {
        return res
          .status(400)
          .json({ error: "Ongeldige gedeelde telefoongegevens." });
      }
      const phoneSharedJson = JSON.stringify(
        validPhoneSharedData ? phoneSharedData : {},
      );

      // A single-product edit updates exactly one array element and its small
      // shared editor fields. Unrelated catalog entries stay outside Node memory.
      const singlePhoneKeys = Object.keys(req.body || {});
      const isSinglePhonePatch =
        section === "phones" &&
        req.body &&
        req.body.phoneItem &&
        typeof req.body.phoneItem === "object" &&
        !Array.isArray(req.body.phoneItem) &&
        Number.isInteger(Number(req.body.phoneIndex)) &&
        req.body.phoneIdentity &&
        typeof req.body.phoneIdentity === "object" &&
        singlePhoneKeys.every((key) =>
          ["phoneItem", "phoneIndex", "phoneIdentity", "sharedData"].includes(
            key,
          ),
        );

      if (isSinglePhonePatch) {
        const phoneIndex = Number(req.body.phoneIndex);
        const incomingPhone = req.body.phoneItem;
        const current = await queryWithConnectionRetry(
          "SELECT jsonb_array_length(COALESCE(data->'phones', '[]'::jsonb)) AS phone_count, data->'phones'->($1::int) AS phone FROM site_settings WHERE id = 1",
          [phoneIndex],
          4,
        );
        if (!current.rows.length)
          return res
            .status(404)
            .json({ error: "Website-instellingen niet gevonden." });
        const phoneCount = Number(current.rows[0].phone_count || 0);
        if (phoneIndex < 0 || phoneIndex > phoneCount) {
          return res.status(409).json({
            error:
              "De productlijst is gewijzigd. Vernieuw de pagina en probeer opnieuw.",
          });
        }

        let saved;
        if (phoneIndex === phoneCount) {
          saved = await queryWithConnectionRetry(
            "UPDATE site_settings SET data = (jsonb_set(data, '{phones}', COALESCE(data->'phones', '[]'::jsonb) || jsonb_build_array($1::jsonb), true) || $3::jsonb) WHERE id = 1 RETURNING data->'phones'->($2::int) AS phone",
            [JSON.stringify(incomingPhone), phoneIndex, phoneSharedJson],
            4,
          );
        } else {
          const existingPhone = current.rows[0].phone;
          const sameId =
            incomingPhone.id != null &&
            existingPhone?.id != null &&
            String(incomingPhone.id) === String(existingPhone.id);
          const expected = req.body.phoneIdentity || {};
          const sameLegacyIdentity =
            incomingPhone.id == null &&
            existingPhone?.id == null &&
            String(expected.name || "").trim() ===
              String(existingPhone?.name || "").trim() &&
            String(expected.brand || "").trim() ===
              String(existingPhone?.brand || "").trim();
          if (!sameId && !sameLegacyIdentity) {
            return res.status(409).json({
              error:
                "Dit product is ondertussen gewijzigd of verplaatst. Vernieuw de pagina om overschrijven te voorkomen.",
            });
          }
          // Load and preserve photos for this product only; unrelated product
          // images never enter the Node.js heap during a single-product save.
          preserveExistingProductPhotos(existingPhone, incomingPhone);
          saved = await queryWithConnectionRetry(
            "UPDATE site_settings SET data = (jsonb_set(data, ARRAY['phones', $2::text], $1::jsonb, false) || $3::jsonb) WHERE id = 1 RETURNING data->'phones'->($2::int) AS phone",
            [JSON.stringify(incomingPhone), phoneIndex, phoneSharedJson],
            4,
          );
        }
        if (!saved.rows.length)
          return res
            .status(404)
            .json({ error: "Website-instellingen niet gevonden." });
        return res.json({
          success: true,
          phoneIndex,
          phone: saved.rows[0].phone,
        });
      }

      // The phone editor sends the catalog plus its small shared editor fields,
      // never the entire 18+ MB settings document with unrelated page images.
      // Read and update only the phone projection and supplied shared JSONB keys.
      const phoneCatalogKeys = Object.keys(req.body || {});
      const isPhoneCatalogPatch =
        section === "phones" &&
        req.body &&
        Array.isArray(req.body.phones) &&
        phoneCatalogKeys.every((key) => ["phones", "sharedData"].includes(key));

      if (isPhoneCatalogPatch) {
        const current = await queryWithConnectionRetry(
          `SELECT COALESCE(
            (
              SELECT jsonb_agg(jsonb_build_object(
                'id', phone->'id',
                'name', phone->'name',
                'model', phone->'model',
                'images', phone->'images',
                'colorImages', phone->'colorImages',
                'colorGalleryImages', phone->'colorGalleryImages',
                'colorGallery', phone->'colorGallery',
                'galleryImages', phone->'galleryImages',
                'variantImages', phone->'variantImages'
              ))
              FROM jsonb_array_elements(COALESCE(data->'phones', '[]'::jsonb)) AS items(phone)
            ),
            '[]'::jsonb
          ) AS phones
          FROM site_settings
          WHERE id = 1`,
          [],
          4,
        );
        if (!current.rows.length)
          return res
            .status(404)
            .json({ error: "Website-instellingen niet gevonden." });

        // Preserve only image fields for matching products. Avoid loading every
        // product's specifications, descriptions, options and pricing into Node.
        const existing = { phones: current.rows[0].phones || [] };
        const incoming = preserveExistingCatalogPhotos(existing, {
          phones: req.body.phones,
        });

        const saved = await queryWithConnectionRetry(
          "UPDATE site_settings SET data = (jsonb_set(data, '{phones}', $1::jsonb, true) || $2::jsonb) WHERE id = 1 RETURNING id",
          [JSON.stringify(incoming.phones), phoneSharedJson],
          4,
        );
        if (!saved.rows.length)
          return res
            .status(404)
            .json({ error: "Website-instellingen niet gevonden." });

        // The admin already has the submitted catalog in memory; do not send
        // the full image-heavy catalog back over HTTP after saving it.
        return res.json({ success: true });
      }

      if (section === "phones") {
        return res.status(400).json({
          error: "Ongeldige gegevens voor het opslaan van telefoons.",
        });
      }

      // Save only the buyback catalog keys, not the full site settings document.
      // Preserve existing images by stable IDs if an editor payload omits them.
      const isBuybackCatalogPatch =
        section === "buyback" &&
        req.body &&
        Array.isArray(req.body.buybackCatalog) &&
        Array.isArray(req.body.buybackPhones) &&
        Object.keys(req.body).length === 2;

      if (isBuybackCatalogPatch) {
        const currentBuyback = await queryWithConnectionRetry(
          "SELECT data->'buybackCatalog' AS catalog, data->'buybackPhones' AS phones FROM site_settings WHERE id = 1",
          [],
          4,
        );
        const incomingBuyback = preserveExistingBuybackPhotos(
          {
            buybackCatalog: currentBuyback.rows[0]?.catalog || [],
            buybackPhones: currentBuyback.rows[0]?.phones || [],
          },
          {
            buybackCatalog: req.body.buybackCatalog,
            buybackPhones: req.body.buybackPhones,
          },
        );

        const savedBuyback = await queryWithConnectionRetry(
          "UPDATE site_settings SET data = jsonb_set(jsonb_set(data, '{buybackCatalog}', $1::jsonb, true), '{buybackPhones}', $2::jsonb, true) WHERE id = 1 RETURNING data->'buybackCatalog' AS catalog, data->'buybackPhones' AS phones",
          [
            JSON.stringify(incomingBuyback.buybackCatalog),
            JSON.stringify(incomingBuyback.buybackPhones),
          ],
          4,
        );
        if (!savedBuyback.rows.length)
          throw new Error("Site settings record is missing.");
        invalidatePublicBuybackCatalog();
        getPublicBuybackCatalog().catch((error) =>
          console.warn(
            "[BUYBACK CATALOG] Refresh after admin save failed:",
            error.message,
          ),
        );
        return res.json({
          success: true,
          buybackCatalog: savedBuyback.rows[0].catalog || [],
          buybackPhones: savedBuyback.rows[0].phones || [],
        });
      }

      const isShopCatalogPatch =
        section === "shop" &&
        req.body &&
        Array.isArray(req.body.shopProducts) &&
        Array.isArray(req.body.expectedShopProducts) &&
        Object.keys(req.body).length === 2;

      if (isShopCatalogPatch) {
        const identifierError = validateShopCatalogIdentifiers(
          req.body.shopProducts,
        );
        if (identifierError)
          return res.status(400).json({ error: identifierError });
        const imageError = validateShopCatalogImages(req.body.shopProducts);
        if (imageError) return res.status(400).json({ error: imageError });
        const saved = await saveShopCatalog(
          queryWithConnectionRetry,
          req.body.shopProducts,
          req.body.expectedShopProducts,
        );
        if (!saved) {
          return res.status(409).json({
            error:
              "De Shop-catalogus is ondertussen door iemand anders gewijzigd. Vernieuw de pagina en controleer de nieuwste gegevens voordat je opnieuw opslaat.",
          });
        }
        // The browser already has the submitted catalog; avoid sending all
        // product photos back in the response after a successful save.
        return res.json({ success: true });
      }

      const current = await queryWithConnectionRetry(
        "SELECT data FROM site_settings WHERE id = 1",
        [],
        4,
      );
      const existing = current.rows[0]?.data || {};
      const incoming = preserveExistingCatalogPhotos(existing, req.body || {});

      if (
        section === "phones" &&
        req.admin.permissions &&
        req.admin.permissions.includes("phones.update") &&
        !req.admin.permissions.includes("site.save") &&
        req.admin.role !== "superadmin" &&
        !req.admin.permissions.includes("*")
      ) {
        const keys = new Set([
          ...Object.keys(existing),
          ...Object.keys(incoming),
        ]);
        for (const key of keys) {
          if (key === "phones") continue;
          if (JSON.stringify(existing[key]) !== JSON.stringify(incoming[key])) {
            return res.status(403).json({
              error: "Deze admin mag alleen Telefoons & prijzen wijzigen.",
            });
          }
        }
      }

      // Merge the saved top-level keys into the stored document instead of
      // replacing it: a payload that holds only some sections (for example
      // just shopProducts) must never wipe phones, buyback or page texts.
      await queryWithConnectionRetry(
        "UPDATE site_settings SET data = data || $1::jsonb WHERE id = 1",
        [JSON.stringify(incoming)],
        4,
      );

      res.json({ success: true, data: { ...existing, ...incoming } });
    } catch (error) {
      console.error("Save site settings failed:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Could not save settings" });
      }
    }
  });
}

module.exports = { registerSiteSettingsRoutes };
