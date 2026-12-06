"use strict";

/*
 * Server-side render of the homepage hero, so visitors immediately see the
 * texts, colour and photo set in Admin › Homepage-banner (no flash of the
 * default banner while the homepage API loads).
 */

const { normalizeHomeHero } = require("./home-hero");

function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}

function safeHref(value) {
  const v = String(value || "");
  return /^(https:\/\/|[a-z0-9._\-/]+\.html|#)/i.test(v) ? v : "";
}

/* Replace the inner HTML of the first element with this id. */
function replaceInner(html, tag, id, inner) {
  const re = new RegExp(
    "(<" +
      tag +
      '\\b[^>]*\\bid="' +
      id +
      '"[^>]*>)([\\s\\S]*?)(</' +
      tag +
      "\\s*>)",
  );
  return html.replace(re, (_, open, __, close) => open + inner + close);
}

function renderHomeHero(html, input, imageUrl) {
  const hero = normalizeHomeHero(input);
  let out = html;
  out = replaceInner(out, "span", "heroTop", escapeHtml(hero.titleTop));
  out = replaceInner(out, "span", "heroBottom", escapeHtml(hero.titleBottom));
  out = replaceInner(out, "p", "heroText", escapeHtml(hero.text));
  [
    ["heroButton1", hero.button1Text, hero.button1Link],
    ["heroButton2", hero.button2Text, hero.button2Link],
  ].forEach(([id, label, link]) => {
    const href = safeHref(link);
    const re = new RegExp(
      '(<a\\b[^>]*\\bid="' + id + '")([^>]*)>([\\s\\S]*?)(</a\\s*>)',
    );
    out = out.replace(re, (_, start, attrs, __, close) => {
      let a = attrs.replace(/\shref="[^"]*"/, "");
      a += href ? ' href="' + escapeHtml(href) + '"' : "";
      if (!(label && href)) a += " hidden";
      return start + a + ">" + escapeHtml(label) + close;
    });
  });
  out = out.replace(
    /(<div class="container hero-inner)(" id="homeHero">)/,
    "$1 ht-" + hero.theme + "$2",
  );
  if (hero.kicker) {
    out = out.replace(
      /(<div class="hero-copy">)/,
      '$1<span id="heroKicker" class="hero-kicker">' +
        escapeHtml(hero.kicker) +
        "</span>",
    );
  }
  const src = imageUrl || hero.image;
  if (!src) {
    out = out.replace(
      /<div class="hero-device" id="heroDevice">/,
      '<div class="hero-device" id="heroDevice" style="display:none">',
    );
  } else if (/^(https:\/\/|\/api\/site\/hero-image|assets\/)/i.test(src)) {
    const url = src.startsWith("assets/") ? "/" + src : src;
    out = out.replace(
      /(<div class="hero-device" id="heroDevice">[\s\S]*?<img[\s\S]*?\bsrc=")[^"]*(")/,
      "$1" + escapeHtml(url) + "$2",
    );
  }
  return out;
}

module.exports = { renderHomeHero };
