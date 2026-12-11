"use strict";

const {
  normalizeRepairPrices,
  normalizeAgenda,
  normalizeShipping,
} = require("./repair-booking");
const { normalizeCoverageAreas } = require("./repair-coverage");
const { normalizePricesPage } = require("./prices-page");
const { normalizeAboutPage } = require("./about-page");
const { normalizePromoBanners } = require("./promo-banners");
const { normalizeHomeHero } = require("./home-hero");
const { normalizeSeo } = require("./seo");

/* Repair booking: always hand out and store the normalized shape. */
function shapeRepairBooking(data) {
  const out = {};
  if ("repairPrices" in data)
    out.repairPrices = {
      ...normalizeRepairPrices(data.repairPrices),
      updatedAt: new Date().toISOString(),
    };
  if ("repairAgenda" in data)
    out.repairAgenda = normalizeAgenda(data.repairAgenda);
  if ("repairCoverage" in data)
    out.repairCoverage = normalizeCoverageAreas(data.repairCoverage);
  if ("repairShipping" in data)
    out.repairShipping = normalizeShipping(data.repairShipping);
  return out;
}

const ADMIN_SITE_SECTIONS = Object.freeze({
  general: Object.freeze({
    permission: "general.view",
    writePermission: "site.save",
    fields: Object.freeze(["homepage"]),
    writeFields: Object.freeze(["homepage"]),
  }),
  services: Object.freeze({
    permission: "services.view",
    writePermission: "site.save",
    fields: Object.freeze(["services"]),
    writeFields: Object.freeze(["services"]),
  }),
  repair: Object.freeze({
    permission: "site.save",
    writePermission: "site.save",
    fields: Object.freeze(["repairPage", "repairCoverage"]),
    writeFields: Object.freeze(["repairPage", "repairCoverage"]),
  }),
  pricespage: Object.freeze({
    permission: "site.save",
    writePermission: "site.save",
    fields: Object.freeze(["pricesPage"]),
    writeFields: Object.freeze(["pricesPage"]),
    present: (row) => ({ pricesPage: normalizePricesPage(row.pricesPage) }),
    sanitize: (data) =>
      "pricesPage" in data
        ? { pricesPage: normalizePricesPage(data.pricesPage) }
        : {},
  }),
  homehero: Object.freeze({
    permission: "site.save",
    writePermission: "site.save",
    fields: Object.freeze(["homeHero"]),
    writeFields: Object.freeze(["homeHero"]),
    present: (row) => ({ homeHero: normalizeHomeHero(row.homeHero) }),
    sanitize: (data) =>
      "homeHero" in data ? { homeHero: normalizeHomeHero(data.homeHero) } : {},
  }),
  promos: Object.freeze({
    permission: "site.save",
    writePermission: "site.save",
    fields: Object.freeze(["promoBanners"]),
    writeFields: Object.freeze(["promoBanners"]),
    present: (row) => ({
      promoBanners: normalizePromoBanners(row.promoBanners),
    }),
    sanitize: (data) =>
      "promoBanners" in data
        ? { promoBanners: normalizePromoBanners(data.promoBanners) }
        : {},
  }),
  seo: Object.freeze({
    permission: "site.save",
    writePermission: "site.save",
    fields: Object.freeze(["seo"]),
    writeFields: Object.freeze(["seo"]),
    present: (row) => ({ seo: normalizeSeo(row.seo) }),
    sanitize: (data) => ("seo" in data ? { seo: normalizeSeo(data.seo) } : {}),
  }),
  aboutpage: Object.freeze({
    permission: "site.save",
    writePermission: "site.save",
    fields: Object.freeze(["aboutPage"]),
    writeFields: Object.freeze(["aboutPage"]),
    present: (row) => ({ aboutPage: normalizeAboutPage(row.aboutPage) }),
    sanitize: (data) =>
      "aboutPage" in data
        ? { aboutPage: normalizeAboutPage(data.aboutPage) }
        : {},
  }),
  repairbooking: Object.freeze({
    permission: "site.save",
    writePermission: "site.save",
    fields: Object.freeze([
      "repairPrices",
      "repairAgenda",
      "repairCoverage",
      "repairShipping",
    ]),
    writeFields: Object.freeze([
      "repairPrices",
      "repairAgenda",
      "repairCoverage",
      "repairShipping",
    ]),
    present: (row) => ({
      repairPrices: normalizeRepairPrices(row.repairPrices),
      repairAgenda: normalizeAgenda(row.repairAgenda),
      repairCoverage: normalizeCoverageAreas(row.repairCoverage),
      repairShipping: normalizeShipping(row.repairShipping),
    }),
    sanitize: shapeRepairBooking,
  }),
  phones: Object.freeze({
    permission: "phones.view",
    fields: Object.freeze([
      "phones",
      "phoneFolders",
      "globalConditionDetails",
      "globalConditionOverviewImage",
    ]),
  }),
  shop: Object.freeze({
    permission: "site.save",
    fields: Object.freeze(["shopProducts"]),
  }),
  buyback: Object.freeze({
    permission: "buyback.view",
    fields: Object.freeze(["buybackCatalog", "buybackPhones"]),
  }),
  categories: Object.freeze({
    permission: "categories.view",
    writePermission: "site.save",
    fields: Object.freeze([
      "deviceCategories",
      "globalConditionDetails",
      "globalConditionOverviewImage",
    ]),
    writeFields: Object.freeze([
      "deviceCategories",
      "globalConditionDetails",
      "globalConditionOverviewImage",
    ]),
  }),
  why: Object.freeze({
    permission: "why.view",
    writePermission: "site.save",
    fields: Object.freeze(["why", "features"]),
    writeFields: Object.freeze(["why"]),
  }),
});

function getAdminSiteSection(section) {
  const key = String(section || "")
    .trim()
    .toLowerCase();
  return Object.prototype.hasOwnProperty.call(ADMIN_SITE_SECTIONS, key)
    ? ADMIN_SITE_SECTIONS[key]
    : null;
}

function buildAdminSiteSectionSelect(section) {
  const config = getAdminSiteSection(section);
  if (!config) return null;
  const columns = config.fields.map(
    (field) => `data->'${field}' AS "${field}"`,
  );
  return `SELECT ${columns.join(", ")} FROM site_settings WHERE id = 1`;
}

module.exports = {
  ADMIN_SITE_SECTIONS,
  getAdminSiteSection,
  buildAdminSiteSectionSelect,
};
