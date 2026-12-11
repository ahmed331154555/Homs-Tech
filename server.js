require("dotenv").config();

const express = require("express");
const compression = require("compression");
const { pool, wait, queryWithConnectionRetry } = require("./config/database");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const crypto = require("crypto");
const { hashPassword, verifyPassword } = require("./utils/password");
const { escapeHtml } = require("./utils/html");
const { deviceText, deviceMoney } = require("./utils/device-register");
const { buildInvoicePdf } = require("./utils/invoice-pdf");
const path = require("path");
const fs = require("fs");
const { securityHeaders, sameOriginGuard } = require("./utils/security");
const app = express();
// Render runs the app behind one trusted reverse proxy; use its client IP for rate limits.
app.set("trust proxy", 1);
app.use(securityHeaders({ production: process.env.NODE_ENV === "production" }));
app.use(sameOriginGuard());
const { registerAdminOrderRoutes } = require("./routes/admin-orders");
const { registerRepairWorkorderRoutes } = require("./routes/repair-workorders");
const { registerRepairCalendarRoutes } = require("./routes/repair-calendar");
const { registerCrmRoutes } = require("./routes/crm");
const {
  registerBuybackVerificationRoutes,
} = require("./routes/buyback-verification");
const {
  registerAdminWebshopOrderRoutes,
} = require("./routes/admin-webshop-orders");
const {
  registerAdminBuybackOrderRoutes,
} = require("./routes/admin-buyback-orders");
const { registerAdminInvoiceRoutes } = require("./routes/admin-invoices");
const { registerCompanyRoutes } = require("./routes/company");
const { registerSeoRoutes } = require("./routes/seo");
const { SEO_PAGES, normalizeSeo, applySeo } = require("./utils/seo");
const { publicCompanyInfo } = require("./utils/company-info");
const { registerAdminInventoryRoutes } = require("./routes/admin-inventory");
const { registerAdminDiscountRoutes } = require("./routes/admin-discounts");
const { registerAdminEmailRoutes } = require("./routes/admin-emails");
const { buildSitemapXml } = require("./utils/sitemap");
const {
  registerRepairTrackingRoutes,
  ensureRepairTrackingSchema,
} = require("./routes/repair-tracking");
const { registerContactRoutes } = require("./routes/contact");
const { registerAnnouncementBarRoutes } = require("./routes/announcement-bars");
const { registerBenefitsStripRoutes } = require("./routes/benefits-strip");
const { registerBuybackRoutes } = require("./routes/buyback");
const { registerLiveChatRoutes } = require("./routes/live-chat");
const { registerWebshopCheckoutRoutes } = require("./routes/webshop-checkout");
const { registerPartnerApiRoutes } = require("./routes/partner-api");
const { registerRepairQuoteRoutes } = require("./routes/repair-quote-requests");
const { registerRepairOrderRoutes } = require("./routes/repair-orders");
const {
  registerRepairModelImageRoutes,
} = require("./routes/repair-model-images");
const { registerCustomerReviewRoutes } = require("./routes/customer-reviews");
const { registerCustomerAuthRoutes } = require("./routes/customer-auth");
const { registerPaymentRoutes } = require("./routes/payments");
const { registerAdminCustomerRoutes } = require("./routes/admin-customers");
const { registerAdminUserRoutes } = require("./routes/admin-users");
const { registerDeviceRegisterRoutes } = require("./routes/device-register");
const { registerResendInboundWebhook } = require("./routes/resend-inbound");
const { registerSupplierPhonesRoutes } = require("./routes/supplier-phones");
const { registerAdminSessionRoutes } = require("./routes/admin-session");
const { registerPublicCatalogRoutes } = require("./routes/public-catalog");
const { registerSiteSettingsRoutes } = require("./routes/site-settings");
const { validateRepairQuotePayload } = require("./utils/repair-quote");
const { validateBuybackOfferedPrice } = require("./utils/buyback-order");
const {
  resolveMolliePaymentStatus,
  molliePaymentMatchesOrder,
} = require("./utils/mollie-payment");
const {
  encryptPayPalSecret,
  decryptPayPalSecret,
  getPayPalBaseUrl,
} = require("./utils/payment-secrets");
const { cancelPaypalOrder } = require("./utils/paypal-payment");
const {
  allowLiveChat,
  liveChatFirstReply,
  createChatReplyNotifier,
} = require("./utils/live-chat");
const {
  checkRepairRequestRateLimit,
} = require("./utils/repair-request-rate-limit");
const { startMemoryMonitor } = require("./utils/memory-monitor");
const {
  resolveRepairRequestCustomerId,
} = require("./utils/repair-request-customer");
const {
  createPaidOrderInventoryDeductor,
} = require("./utils/paid-order-inventory");
const { priceProductFromCatalog } = require("./utils/cart-pricing");
const {
  validateCartInventoryQuantities,
} = require("./utils/cart-inventory-validation");
const {
  buildPublicBuybackCatalogPayload,
  sumDataImageBytes,
} = require("./utils/buyback-public-catalog");
const { createAdminAuth } = require("./utils/admin-auth");
const { normalizeAdminPermissions } = require("./utils/admin-permissions");
const { createCustomerEmails } = require("./utils/customer-emails");
const { ensureBuybackOrdersTable } = require("./utils/buyback-schema");
const {
  initializeDatabaseWithRetry,
} = require("./utils/database-initialization");
const { initializeDatabaseSchema } = require("./utils/database-schema");
const { createPaymentSettings } = require("./utils/payment-settings");
const { createPaymentGatewayClients } = require("./utils/payment-gateways");
const PORT = process.env.PORT || 3000;
const SHOP_ENABLED_SQL =
  "SELECT COALESCE((data->>'shopPageEnabled')::boolean, TRUE) AS enabled FROM site_settings WHERE id = 1";

// Lightweight RSS/heap samples help correlate Render memory spikes with traffic.
startMemoryMonitor();
const { getMollieApiKey, getPayPalSettings } = createPaymentSettings({
  pool,
  getEnv: () => process.env,
  decryptSecret: decryptPayPalSecret,
});
const { mollieRequest, getPayPalAccessToken } = createPaymentGatewayClients({
  getMollieApiKey,
  getPayPalSettings,
  getPayPalBaseUrl,
  fetchImpl: fetch,
});
const deductPaidOrderInventory = createPaidOrderInventoryDeductor({ pool });
const {
  getSuperAdminUser,
  getAdminFromRequest,
  refreshAdminUserFromDb,
  requirePermission,
  requireSiteOrPhoneUpdate,
} = createAdminAuth({
  jwt,
  pool,
  getAdminUsername: () => String(process.env.ADMIN_USERNAME || ""),
  getJwtSecret: () => process.env.JWT_SECRET,
});
const { sendCustomerVerificationEmail, sendWelcomeEmail } =
  createCustomerEmails({
    getEnv: () => process.env,
    fetchImpl: fetch,
    escapeHtml,
  });

app.use(compression({ threshold: 1024 }));
registerResendInboundWebhook(app, {
  express,
  pool,
  cryptoImpl: crypto,
  getEnv: () => process.env,
  fetchImpl: fetch,
});

// Repair quote uploads allow at most 6 MB of decoded photos (about 8 MB Base64).
// Apply a route-specific cap before the broader admin/catalog JSON parser so
// oversized public uploads cannot consume the full 50 MB request budget.
app.use("/api/repair-requests", express.json({ limit: "9mb" }));
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: false, limit: "10kb" }));
app.use((err, req, res, next) => {
  if (err?.type === "entity.too.large" || err?.status === 413) {
    return res.status(413).json({
      error:
        "Het geüploade bestand is te groot. Verklein de foto's en probeer opnieuw.",
    });
  }
  next(err);
});
app.use(cookieParser());

// Never expose server code, deployment metadata, backups, or dotfiles through static hosting.
app.use((req, res, next) => {
  let pathname = String(req.path || "/");
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    return res.sendStatus(400);
  }
  const segments = pathname
    .replace(/\\/g, "/")
    .split("/")
    .filter(Boolean)
    .map((x) => x.toLowerCase());
  const blocked = new Set([
    "server.js",
    "package.json",
    "package-lock.json",
    "render.yaml",
    "admin-index.html",
  ]);
  // Server-side folders and developer notes are never public (top-level only,
  // so API paths such as /api/mollie/config keep working).
  const privateTopLevel = new Set([
    "routes",
    "services",
    "utils",
    "scripts",
    "test",
    "config",
    "docs",
    "node_modules",
  ]);
  if (
    privateTopLevel.has(segments[0] || "") ||
    /^(?:homs-tech-.*|readme-.*)\.txt$/i.test(segments[0] || "") ||
    /\.md$/i.test(segments[segments.length - 1] || "")
  )
    return res.sendStatus(404);
  if (
    segments.some(
      (segment) =>
        segment.startsWith(".") ||
        blocked.has(segment) ||
        /\.(?:zip|sql|bak|backup|log|db|sqlite|env)$/i.test(segment),
    )
  )
    return res.sendStatus(404);
  next();
});
// Public shop availability switch. Missing setting keeps the existing Shop visible by default.
app.get("/api/shop/status", async (req, res) => {
  try {
    const result = await queryWithConnectionRetry(SHOP_ENABLED_SQL, [], 4);
    if (!result.rows.length) return res.status(404).json({ enabled: true });
    res.set("Cache-Control", "no-store");
    return res.json({ enabled: result.rows[0].enabled !== false });
  } catch (error) {
    console.error("[SHOP STATUS] Load failed:", error);
    return res
      .status(503)
      .json({ error: "Shopstatus kon niet worden gecontroleerd." });
  }
});

// Serve Shop only while enabled. Redirect direct product links home when temporarily hidden.
app.get("/shop.html", async (req, res) => {
  try {
    const result = await queryWithConnectionRetry(SHOP_ENABLED_SQL, [], 4);
    if (!result.rows.length || result.rows[0].enabled === false) {
      return res.redirect(302, "/");
    }
    return res.sendFile(path.join(__dirname, "shop.html"));
  } catch (error) {
    console.error("[SHOP PAGE] Availability check failed:", error);
    return res.redirect(302, "/");
  }
});

// Homepage with the admin-managed hero rendered in, so the banner shows the
// right texts and colour on first paint. Falls back to the static file.
const { renderHomeHero } = require("./utils/home-hero-render");
const { publicHomeHero } = require("./utils/home-hero");
const { renderAnnouncementBar } = require("./utils/announcement-bar-render");
const {
  normalizeAnnouncementBarSettings,
} = require("./routes/announcement-bars");
let homeHtmlTemplate = null;
let homeHeroCache = { at: 0, hero: null };
async function loadHomeHero() {
  if (homeHeroCache.hero && Date.now() - homeHeroCache.at < 20000)
    return homeHeroCache.hero;
  const result = await Promise.race([
    queryWithConnectionRetry(
      "SELECT data->'homeHero' AS hero, data->'announcementBars'->'home' AS bar FROM site_settings WHERE id=1",
      [],
      1,
    ),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("hero query timeout")), 800),
    ),
  ]);
  const raw = result.rows[0]?.hero || null;
  const hero = raw
    ? publicHomeHero(raw, (v) =>
        require("node:crypto")
          .createHash("sha1")
          .update(v)
          .digest("hex")
          .slice(0, 10),
      )
    : null;
  const bar = normalizeAnnouncementBarSettings(result.rows[0]?.bar);
  homeHeroCache = { at: Date.now(), hero, bar };
  return hero;
}
app.get(["/", "/index.html"], async (req, res, next) => {
  try {
    if (!homeHtmlTemplate)
      homeHtmlTemplate = fs.readFileSync(
        path.join(__dirname, "index.html"),
        "utf8",
      );
    const hero = await loadHomeHero();
    if (!hero) return next();
    res.set("Cache-Control", "no-cache");
    res.type("html");
    return res.send(
      await seoHtml(
        renderAnnouncementBar(
          renderHomeHero(homeHtmlTemplate, hero, hero.image),
          homeHeroCache.bar,
        ),
        "home",
      ),
    );
  } catch (error) {
    console.warn("[HOME HERO] Static fallback:", error.message);
    return next();
  }
});

// SEO & Google (Admin › SEO): page titles, descriptions, keywords and
// LocalBusiness data are written into the page HTML. Cached briefly.
let seoCache = { at: 0, seo: null, company: null };
const seoHtmlCache = new Map();
async function loadSeoSettings() {
  if (seoCache.seo && Date.now() - seoCache.at < 30 * 1000) return seoCache;
  const result = await pool.query(
    `SELECT data->'seo' AS seo,
            (SELECT data FROM invoice_settings WHERE id = 1) AS company
       FROM site_settings WHERE id = 1`,
  );
  const row = result.rows[0] || {};
  seoCache = {
    at: Date.now(),
    seo: normalizeSeo(row.seo),
    company: publicCompanyInfo(row.company),
  };
  return seoCache;
}
async function seoHtml(html, key) {
  try {
    const { seo, company } = await loadSeoSettings();
    return applySeo(html, key, seo, company);
  } catch (error) {
    console.warn("[SEO] Page sent without SEO settings:", error.message);
    return html;
  }
}
const SEO_BY_PATH = new Map();
SEO_PAGES.forEach((page) => {
  SEO_BY_PATH.set(page.path, page);
  if (page.path === "/") SEO_BY_PATH.set("/index.html", page);
});
app.get([...SEO_BY_PATH.keys()], async (req, res, next) => {
  const page = SEO_BY_PATH.get(req.path);
  if (!page) return next();
  try {
    let html = seoHtmlCache.get(page.file);
    if (!html) {
      html = fs.readFileSync(path.join(__dirname, page.file), "utf8");
      seoHtmlCache.set(page.file, html);
    }
    res.set("Cache-Control", "no-cache");
    res.type("html");
    return res.send(await seoHtml(html, page.key));
  } catch (error) {
    console.warn("[SEO] Static fallback:", error.message);
    return next();
  }
});

// Pages that were removed on purpose. 410 Gone tells search engines to drop
// them faster than a plain 404.
const REMOVED_PAGES = new Set([
  "/firmware.html",
  "/gsm-home.html",
  "/gsm-services.html",
  "/services.html",
  "/used.html",
]);
app.use((req, res, next) => {
  if (REMOVED_PAGES.has(req.path.toLowerCase())) {
    res.set("Cache-Control", "public, max-age=3600");
    return res
      .status(410)
      .type("text/plain")
      .send("Deze pagina bestaat niet meer.");
  }
  return next();
});

// Dynamic sitemap: static pages plus public phones and shop products.
// Falls back to the static file when the database cannot be read.
app.get("/sitemap.xml", async (req, res) => {
  try {
    const [settings, shop] = await Promise.all([
      queryWithConnectionRetry(
        "SELECT data->'phones' AS phones, data->'shopProducts' AS shop_products FROM site_settings WHERE id = 1",
        [],
        3,
      ),
      queryWithConnectionRetry(SHOP_ENABLED_SQL, [], 3),
    ]);
    const row = settings.rows[0] || {};
    res.set("Cache-Control", "public, max-age=3600");
    return res.type("application/xml").send(
      buildSitemapXml({
        phones: row.phones,
        shopProducts: row.shop_products,
        shopEnabled: !shop.rows.length || shop.rows[0].enabled !== false,
      }),
    );
  } catch (error) {
    console.error("[SITEMAP] Dynamic build failed:", error);
    return res
      .type("application/xml")
      .sendFile(path.join(__dirname, "sitemap.xml"));
  }
});

// Serve the crawler policy explicitly and prevent stale browser/CDN caching.
// The policy itself stays in robots.txt so it remains easy to review and maintain.
app.get("/robots.txt", (req, res) => {
  res.set("Cache-Control", "no-store, max-age=0, must-revalidate");
  res.type("text/plain").sendFile(path.join(__dirname, "robots.txt"));
});

app.use(
  express.static(__dirname, {
    dotfiles: "deny",
    index: "index.html",
    etag: true,
    lastModified: true,
    setHeaders(res, filePath) {
      // Cache versionless static assets briefly; HTML remains revalidated.
      // Images and fonts rarely change: cache a week. CSS/JS carry ?v= cache
      // busters in the HTML, so a day plus revalidation is safe.
      if (/\.(?:png|jpe?g|webp|svg|gif|ico|woff2?)$/i.test(filePath)) {
        res.setHeader(
          "Cache-Control",
          "public, max-age=604800, stale-while-revalidate=86400",
        );
      } else if (/\.html?$/i.test(filePath)) {
        // Always revalidate pages (cheap 304 via ETag) so a new deploy shows up
        // immediately instead of waiting on the browser's heuristic cache.
        res.setHeader("Cache-Control", "no-cache");
      } else if (/\.(?:css|js)$/i.test(filePath)) {
        res.setHeader(
          "Cache-Control",
          "public, max-age=86400, stale-while-revalidate=86400",
        );
      }
    },
  }),
);

// Create database tables and default settings
// Keep the compact public buyback catalog warm in memory so the first
// customer request does not wait for a database read.
let publicBuybackCatalogCache = null;
let publicBuybackCatalogLoadPromise = null;

async function loadPublicBuybackCatalog() {
  const startedAt = Date.now();
  const result = await queryWithConnectionRetry(
    "SELECT data->'buybackCatalog' AS catalog, data->'buybackPhones' AS phones, data->'phones' AS sales_phones FROM site_settings WHERE id = 1",
    [],
    4,
  );
  if (!result.rows.length) throw new Error("Buyback catalog not found");

  const row = result.rows[0];
  const payload = buildPublicBuybackCatalogPayload({
    buybackCatalog: Array.isArray(row.catalog) ? row.catalog : [],
    buybackPhones: Array.isArray(row.phones) ? row.phones : [],
    salesPhones: Array.isArray(row.sales_phones) ? row.sales_phones : [],
  });
  const payloadBytes = Buffer.byteLength(JSON.stringify(payload));
  publicBuybackCatalogCache = payload;
  const imageBytes = {
    catalog: sumDataImageBytes(payload.buybackCatalog),
    buybackPhones: sumDataImageBytes(payload.buybackPhones),
    salesPhones: sumDataImageBytes(payload.salesPhones),
  };
  console.info(
    `[BUYBACK CATALOG] Warmed in ${Date.now() - startedAt}ms; ${payload.buybackPhones.length} active buyback phones, ${payload.salesPhones.length} matching sales records, ${payloadBytes} response bytes; embedded image bytes: ${JSON.stringify(imageBytes)}.`,
  );
  return payload;
}

function invalidatePublicBuybackCatalog() {
  publicBuybackCatalogCache = null;
}

function getPublicBuybackCatalog() {
  if (publicBuybackCatalogCache)
    return Promise.resolve(publicBuybackCatalogCache);
  if (!publicBuybackCatalogLoadPromise) {
    publicBuybackCatalogLoadPromise = loadPublicBuybackCatalog().finally(() => {
      publicBuybackCatalogLoadPromise = null;
    });
  }
  return publicBuybackCatalogLoadPromise;
}

registerPublicCatalogRoutes(app, {
  getPublicBuybackCatalog,
  queryWithConnectionRetry,
});

registerAnnouncementBarRoutes(app, {
  requirePermission,
  queryWithConnectionRetry,
});
registerBenefitsStripRoutes(app, {
  requirePermission,
  queryWithConnectionRetry,
});
registerAdminDiscountRoutes(app, {
  requirePermission,
  queryWithConnectionRetry,
});

registerSiteSettingsRoutes(app, {
  SHOP_ENABLED_SQL,
  getAdminFromRequest,
  getPublicBuybackCatalog,
  invalidatePublicBuybackCatalog,
  queryWithConnectionRetry,
  refreshAdminUserFromDb,
  requirePermission,
  requireSiteOrPhoneUpdate,
});

registerContactRoutes(app, {
  pool,
  escapeHtml,
  cryptoImpl: crypto,
  getEnv: () => process.env,
  fetchImpl: fetch,
});

registerAdminSessionRoutes(app, {
  getSuperAdminUser,
  pool,
});

registerDeviceRegisterRoutes(app, {
  pool,
  requirePermission,
  deviceText,
  deviceMoney,
});

registerCustomerAuthRoutes(app, {
  pool,
  crypto,
  jwt,
  hashPassword,
  verifyPassword,
  sendCustomerVerificationEmail,
  sendWelcomeEmail,
  escapeHtml,
  fetchImpl: fetch,
  getEnv: () => process.env,
});

registerRepairOrderRoutes(app, {
  pool,
  jwt,
  escapeHtml,
  fetchImpl: fetch,
  getEnv: () => process.env,
});

// Inventory deduction is handled by the isolated transaction module.

// ---------------- WEBSHOP ORDERS ----------------

registerPartnerApiRoutes(app, { pool, cryptoImpl: crypto, requirePermission });

registerWebshopCheckoutRoutes(app, {
  pool,
  jwt,
  crypto,
  escapeHtml,
  fetchImpl: fetch,
  getEnv: () => process.env,
  priceProductFromCatalog,
  validateCartInventoryQuantities,
});

registerPaymentRoutes(app, {
  pool,
  crypto,
  requirePermission,
  getMollieApiKey,
  mollieRequest,
  getPayPalSettings,
  getPayPalAccessToken,
  cancelPaypalOrder,
  resolveMolliePaymentStatus,
  molliePaymentMatchesOrder,
  encryptPayPalSecret,
  getPayPalBaseUrl,
  deductPaidOrderInventory,
  fetchImpl: fetch,
  getEnv: () => process.env,
  escapeHtml,
});

// Admin webshop order endpoints live in their own route module.
registerAdminWebshopOrderRoutes(app, {
  pool,
  requirePermission,
  mollieRequest,
  deductPaidOrderInventory,
  ensureBuybackOrdersTable,
  fetchImpl: fetch,
  getEnv: () => process.env,
  escapeHtml,
});

registerRepairQuoteRoutes(app, {
  pool,
  checkRepairRequestRateLimit,
  validateRepairQuotePayload,
  resolveRepairRequestCustomerId,
  jwt,
  escapeHtml,
  fetchImpl: fetch,
  getEnv: () => process.env,
});

// Admin order endpoints are registered from a dedicated router module.
registerAdminOrderRoutes(app, {
  pool,
  requirePermission,
  escapeHtml,
  fetchImpl: fetch,
  getEnv: () => process.env,
});
registerRepairWorkorderRoutes(app, { pool, requirePermission });
registerCrmRoutes(app, { pool, requirePermission });
registerBuybackVerificationRoutes(app, { pool, requirePermission });
const repairCalendar = registerRepairCalendarRoutes(app, {
  pool,
  requirePermission,
  fetchImpl: fetch,
  getEnv: () => process.env,
});
if (process.env.NODE_ENV !== "test") {
  const reminderTimer = setInterval(
    () =>
      repairCalendar
        .runReminders()
        .catch((error) => console.warn("[REMINDERS]", error.message)),
    30 * 60 * 1000,
  );
  if (reminderTimer.unref) reminderTimer.unref();
}
registerRepairTrackingRoutes(app, {
  pool,
  requirePermission,
  escapeHtml,
  fetchImpl: fetch,
  getEnv: () => process.env,
});
registerAdminBuybackOrderRoutes(app, {
  pool,
  requirePermission,
  ensureBuybackOrdersTable,
  escapeHtml,
  crypto,
  fetchImpl: fetch,
  getEnv: () => process.env,
});

registerAdminInvoiceRoutes(app, {
  pool,
  requirePermission,
  buildInvoicePdf,
});

registerCompanyRoutes(app, { pool, requirePermission });

registerSeoRoutes(app, { requirePermission, rootDir: __dirname });

registerRepairModelImageRoutes(app, { pool, requirePermission });

registerAdminInventoryRoutes(app, { pool, requirePermission });

registerAdminEmailRoutes(app, {
  pool,
  requirePermission,
  escapeHtml,
  crypto,
});

registerAdminCustomerRoutes(app, {
  pool,
  requirePermission,
  hashPassword,
  sendWelcomeEmail,
});

const customerReviewRoutes = registerCustomerReviewRoutes(app, {
  pool,
  requirePermission,
  getEnv: () => process.env,
  fetchImpl: fetch,
});

// Admin page — always serve the latest editor UI, never a cached copy.
app.get("/admin", (req, res) => {
  res.set(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, proxy-revalidate",
  );
  res.set("Pragma", "no-cache");
  res.set("Expires", "0");
  res.sendFile(path.join(__dirname, "admin", "index.html"));
});

app.get("/admin/", (req, res) => {
  res.set(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, proxy-revalidate",
  );
  res.set("Pragma", "no-cache");
  res.set("Expires", "0");
  res.sendFile(path.join(__dirname, "admin", "index.html"));
});

registerBuybackRoutes(app, {
  pool,
  crypto,
  escapeHtml,
  fetchImpl: fetch,
  ensureBuybackOrdersTable,
  validateBuybackOfferedPrice,
});

registerLiveChatRoutes(app, {
  pool,
  crypto,
  requirePermission,
  allowLiveChat,
  liveChatFirstReply,
  notifyChatReply: createChatReplyNotifier(),
});

registerAdminUserRoutes(app, {
  pool,
  requirePermission,
  normalizeAdminPermissions,
  hashPassword,
  getAdminUsername: () => String(process.env.ADMIN_USERNAME || ""),
});

registerSupplierPhonesRoutes(app);

// Start server
initializeDatabaseWithRetry(async () => {
  await initializeDatabaseSchema(pool);
  await customerReviewRoutes.ensureCustomerReviewSchema(pool);
  await ensureRepairTrackingSchema(pool);
  try {
    await getPublicBuybackCatalog();
  } catch (error) {
    console.warn("[BUYBACK CATALOG] Startup warm-up skipped:", error.message);
  }
}, wait)
  .then(() => {
    customerReviewRoutes.startWorker();
    app.listen(PORT, () => {
      console.log(`HOMS TECH running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Database initialization failed after retries:", error);
    process.exit(1);
  });
