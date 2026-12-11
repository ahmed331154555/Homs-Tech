"use strict";

/*
 * Promotion banners ("Acties & banners"), edited in Admin and shown as a
 * small slider on the chosen public pages between a start and end date.
 * Stored as site_settings.data.promoBanners (array).
 */

const MAX_BANNERS = 12;
const THEMES = Object.freeze(["navy", "blue", "red", "green", "dark"]);
const PLACEMENTS = Object.freeze(["home", "devices", "repair", "sell", "shop"]);

function text(value, max) {
  return String(value == null ? "" : value)
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .trim()
    .slice(0, max);
}

function isoDate(value) {
  const v = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return "";
  const d = new Date(v + "T12:00:00Z");
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v
    ? ""
    : v;
}

/* Image: "" (none), a site path, an https URL or an uploaded data URL. */
function image(value) {
  const v = String(value || "").trim();
  if (!v) return "";
  if (
    /^data:image\/(webp|jpeg|png);base64,[a-z0-9+/=]+$/i.test(v) &&
    v.length <= 1600000
  )
    return v;
  if (/^https:\/\/[^\s"'<>]+$/i.test(v)) return v.slice(0, 500);
  if (/^\/?assets\/[a-z0-9._\-/]+\.(webp|png|jpe?g|svg)$/i.test(v))
    return v.replace(/^\//, "");
  return "";
}

/* Button link: site page, anchor or https URL only. */
function link(value) {
  const v = String(value || "").trim();
  if (/^https:\/\/[^\s"'<>]+$/i.test(v)) return v.slice(0, 300);
  if (/^\/?[a-z0-9._\-/]+\.html(?:[?#][^\s"'<>]*)?$/i.test(v))
    return v.replace(/^\//, "").slice(0, 300);
  if (/^#[a-z0-9_-]+$/i.test(v)) return v;
  return "";
}

function idOf(value, used) {
  let id = String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 24);
  if (!id) id = "promo";
  let out = id;
  let n = 2;
  while (used.has(out)) out = id + "-" + n++;
  used.add(out);
  return out;
}

function normalizePromoBanners(input) {
  const list = Array.isArray(input) ? input : [];
  const used = new Set();
  return list.slice(0, MAX_BANNERS).map((b) => {
    const src = b && typeof b === "object" ? b : {};
    const placements = (
      Array.isArray(src.placements) ? src.placements : ["home"]
    ).filter((p, i, a) => PLACEMENTS.includes(p) && a.indexOf(p) === i);
    let startsAt = isoDate(src.startsAt);
    let endsAt = isoDate(src.endsAt);
    if (startsAt && endsAt && endsAt < startsAt) endsAt = startsAt;
    return {
      id: idOf(src.id, used),
      active: src.active !== false,
      kicker: text(src.kicker, 40),
      title: text(src.title, 80),
      highlight: text(src.highlight, 60),
      text: text(src.text, 160),
      code: text(src.code, 24)
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, ""),
      note: text(src.note, 80),
      buttonText: text(src.buttonText, 40),
      buttonLink: link(src.buttonLink),
      image: image(src.image),
      theme: THEMES.includes(src.theme) ? src.theme : "navy",
      placements: placements.length ? placements : ["home"],
      startsAt,
      endsAt,
    };
  });
}

/* Today in Amsterdam as YYYY-MM-DD. */
function amsterdamToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Amsterdam",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function isLive(banner, today) {
  if (!banner.active || !(banner.title || banner.image)) return false;
  if (banner.startsAt && today < banner.startsAt) return false;
  if (banner.endsAt && today > banner.endsAt) return false;
  return true;
}

/* Public view: live banners for one page; uploaded photos become URLs. */
// A banner still showing the admin's default text ("Nieuwe actie") with no
// offer text, highlight or code is unfinished and stays off the site.
function isUnfinished(b) {
  return (
    /^nieuwe actie$/i.test(String(b.title || "").trim()) &&
    !b.text &&
    !b.highlight &&
    !b.code
  );
}

function publicPromoBanners(input, page, now = new Date(), hashOf = null) {
  const today = amsterdamToday(now);
  return normalizePromoBanners(input)
    .filter(
      (b) =>
        isLive(b, today) &&
        !isUnfinished(b) &&
        (!page || b.placements.includes(page)),
    )
    .map((b) => ({
      id: b.id,
      kicker: b.kicker,
      title: b.title,
      highlight: b.highlight,
      text: b.text,
      code: b.code,
      note: b.note,
      buttonText: b.buttonText,
      buttonLink: b.buttonLink,
      theme: b.theme,
      image: b.image.startsWith("data:")
        ? "/api/site/promo-image/" +
          encodeURIComponent(b.id) +
          (hashOf ? "?v=" + hashOf(b.image) : "")
        : b.image,
    }));
}

module.exports = {
  isUnfinished,
  MAX_BANNERS,
  THEMES,
  PLACEMENTS,
  normalizePromoBanners,
  publicPromoBanners,
  amsterdamToday,
};
