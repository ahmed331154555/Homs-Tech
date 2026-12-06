"use strict";

/*
 * Content of about.html (Over ons), edited in Admin › Instellingen › Over ons-pagina.
 * Stored as site_settings.data.aboutPage and always passed through
 * normalizeAboutPage(), so the page and the admin get a complete shape.
 */

const ABOUT_ICONS = Object.freeze([
  "repair",
  "phone",
  "clock",
  "euro",
  "home",
  "shield",
  "bolt",
  "truck",
  "star",
  "recycle",
]);

const DEFAULT_ABOUT_PAGE = Object.freeze({
  title: "Over",
  highlight: "HOMS TECH",
  subtitle:
    "Lokale telefoonspecialist. Reparatie aan huis, refurbished toestellen en inkoop van uw oude telefoon.",
  showRating: true,
  stats: [
    { value: "1 jaar", label: "garantie" },
    { value: "Aan huis", label: "of opsturen" },
  ],
  tiles: [
    { icon: "repair", title: "Reparatie", text: "Bij u thuis of opsturen" },
    { icon: "phone", title: "Refurbished", text: "Getest en met garantie" },
    { icon: "clock", title: "Ma–Vr", text: "07:00 – 20:00" },
    { icon: "euro", title: "Vaste prijs", text: "Vooraf duidelijk" },
  ],
  area: { title: "Werkgebied", text: "" },
  showReview: true,
  cta: {
    title: "Klaar om te repareren?",
    text: "Kies uw toestel en plan direct een afspraak.",
  },
});

function text(value, max, fallback = "") {
  if (value === undefined || value === null) return fallback;
  return String(value)
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .trim()
    .slice(0, max);
}

function list(value, fallback, max, map) {
  const src = Array.isArray(value) ? value : fallback;
  return src
    .slice(0, max)
    .map(map)
    .filter((item) => item.title || item.value);
}

function normalizeAboutPage(input) {
  const src = input && typeof input === "object" ? input : {};
  const d = DEFAULT_ABOUT_PAGE;
  const area = src.area && typeof src.area === "object" ? src.area : {};
  const cta = src.cta && typeof src.cta === "object" ? src.cta : {};
  return {
    title: text(src.title, 40, d.title),
    highlight: text(src.highlight, 40, d.highlight),
    subtitle: text(src.subtitle, 260, d.subtitle),
    showRating: src.showRating === undefined ? true : src.showRating === true,
    stats: list(src.stats, d.stats, 2, (s) => ({
      value: text(s?.value, 16),
      label: text(s?.label, 30),
    })),
    tiles: list(src.tiles, d.tiles, 8, (s) => ({
      icon: ABOUT_ICONS.includes(s?.icon) ? s.icon : "star",
      title: text(s?.title, 30),
      text: text(s?.text, 60),
    })),
    area: {
      title: text(area.title, 40, d.area.title) || d.area.title,
      text: text(area.text, 80),
    },
    showReview: src.showReview === undefined ? true : src.showReview === true,
    cta: {
      title: text(cta.title, 60, d.cta.title) || d.cta.title,
      text: text(cta.text, 140, d.cta.text),
    },
  };
}

module.exports = { ABOUT_ICONS, DEFAULT_ABOUT_PAGE, normalizeAboutPage };
