"use strict";

/*
 * Homepage hero ("Homepage-banner"), edited in Admin › Homepage-banner.
 * Stored as site_settings.data.homeHero and always normalized.
 */

const HERO_THEMES = Object.freeze(["navy", "blue", "red", "green", "dark"]);
const DEFAULT_HERO_IMAGE = "assets/file_00000000010081f4a52ee2e0477a4af0.webp";

const DEFAULT_HOME_HERO = Object.freeze({
  kicker: "",
  titleTop: "Reparatie, refurbished",
  titleBottom: "en verkoop van telefoons",
  text: "Professionele telefoonreparatie, refurbished iPhones, oude telefoons verkopen en eenvoudig je toestel naar ons opsturen.",
  button1Text: "Bekijk onze apparaten →",
  button1Link: "devices.html",
  button2Text: "Reparatie aanvragen →",
  button2Link: "repair.html",
  image: DEFAULT_HERO_IMAGE,
  theme: "navy",
});

function text(value, max, fallback = "") {
  if (value === undefined || value === null) return fallback;
  return String(value)
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .trim()
    .slice(0, max);
}

function link(value, fallback) {
  const v = String(value ?? "").trim();
  if (!v) return value === undefined ? fallback : "";
  if (/^https:\/\/[^\s"'<>]+$/i.test(v)) return v.slice(0, 300);
  if (/^\/?[a-z0-9._\-/]+\.html(?:[?#][^\s"'<>]*)?$/i.test(v))
    return v.replace(/^\//, "").slice(0, 300);
  if (/^#[a-z0-9_-]+$/i.test(v)) return v;
  return fallback;
}

function image(value) {
  if (value === undefined || value === null) return DEFAULT_HERO_IMAGE;
  const v = String(value).trim();
  if (!v) return "";
  if (
    /^data:image\/(webp|jpeg|png);base64,[a-z0-9+/=]+$/i.test(v) &&
    v.length <= 1600000
  )
    return v;
  if (/^https:\/\/[^\s"'<>]+$/i.test(v)) return v.slice(0, 500);
  if (/^\/?assets\/[a-z0-9._\-/]+\.(webp|png|jpe?g|svg)$/i.test(v))
    return v.replace(/^\//, "");
  return DEFAULT_HERO_IMAGE;
}

function normalizeHomeHero(input) {
  const src = input && typeof input === "object" ? input : {};
  const d = DEFAULT_HOME_HERO;
  return {
    kicker: text(src.kicker, 40, d.kicker),
    titleTop: text(src.titleTop, 60, d.titleTop),
    titleBottom: text(src.titleBottom, 60, d.titleBottom),
    text: text(src.text, 220, d.text),
    button1Text: text(src.button1Text, 40, d.button1Text),
    button1Link: link(src.button1Link, d.button1Link),
    button2Text: text(src.button2Text, 40, d.button2Text),
    button2Link: link(src.button2Link, d.button2Link),
    image: image(src.image),
    theme: HERO_THEMES.includes(src.theme) ? src.theme : d.theme,
  };
}

/* Public copy: an uploaded photo becomes a cacheable URL. */
function publicHomeHero(input, hashOf) {
  const hero = normalizeHomeHero(input);
  if (hero.image.startsWith("data:"))
    hero.image =
      "/api/site/hero-image" + (hashOf ? "?v=" + hashOf(hero.image) : "");
  return hero;
}

module.exports = {
  HERO_THEMES,
  DEFAULT_HERO_IMAGE,
  DEFAULT_HOME_HERO,
  normalizeHomeHero,
  publicHomeHero,
};
