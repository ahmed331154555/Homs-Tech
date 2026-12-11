"use strict";

// Search settings per public page (Admin › SEO & Google). The server puts the
// title, description and keywords into the page HTML before sending it, and
// adds LocalBusiness structured data so Google knows where HOMS TECH works.
const SEO_PAGES = Object.freeze([
  { key: "home", path: "/", file: "index.html", label: "Home" },
  {
    key: "repair",
    path: "/repair.html",
    file: "repair.html",
    label: "Reparatie",
  },
  {
    key: "prices",
    path: "/prices.html",
    file: "prices.html",
    label: "Reparatieprijzen",
  },
  {
    key: "sell",
    path: "/uw-toestel-verkopen.html",
    file: "uw-toestel-verkopen.html",
    label: "Toestel verkopen",
  },
  {
    key: "devices",
    path: "/devices.html",
    file: "devices.html",
    label: "Telefoons",
  },
  { key: "shop", path: "/shop.html", file: "shop.html", label: "Shop" },
  { key: "about", path: "/about.html", file: "about.html", label: "Over ons" },
  {
    key: "contact",
    path: "/contact.html",
    file: "contact.html",
    label: "Contact",
  },
  {
    key: "reviews",
    path: "/reviews.html",
    file: "reviews.html",
    label: "Beoordelingen",
  },
]);
const LOCAL_BUSINESS_PAGES = new Set(["home", "repair", "contact"]);

function text(value, max) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}
function tags(value, maxItems, maxLen) {
  const list = Array.isArray(value) ? value : String(value ?? "").split(",");
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const tag = text(item, maxLen).toLowerCase();
    if (tag.length < 2 || seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
    if (out.length >= maxItems) break;
  }
  return out;
}

function normalizeSeo(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const pagesIn = src.pages && typeof src.pages === "object" ? src.pages : {};
  const pages = {};
  for (const page of SEO_PAGES) {
    const p =
      pagesIn[page.key] && typeof pagesIn[page.key] === "object"
        ? pagesIn[page.key]
        : {};
    pages[page.key] = {
      title: text(p.title, 80),
      description: text(p.description, 200),
      keywords: tags(p.keywords, 200, 60),
    };
  }
  const biz =
    src.business && typeof src.business === "object" ? src.business : {};
  return {
    pages,
    business: {
      areas: tags(biz.areas, 200, 60).map((a) =>
        a.replace(/\b\w/g, (c) => c.toUpperCase()),
      ),
      priceRange: text(biz.priceRange, 10) || "€€",
    },
  };
}

function escAttr(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
function escText(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function setMeta(html, attr, name, value) {
  const re = new RegExp(
    "<meta\\s+" +
      attr +
      '="' +
      name.replace(/[.:]/g, "\\$&") +
      '"\\s+content="[^"]*"\\s*/?>',
    "i",
  );
  const tag =
    "<meta " + attr + '="' + name + '" content="' + escAttr(value) + '" />';
  if (re.test(html)) return html.replace(re, tag);
  return html.replace(/<\/title>/i, "</title>\n    " + tag);
}

// Defaults that are already in the page HTML (shown as placeholders in admin).
function readPageDefaults(html) {
  const title = (String(html).match(/<title>([^<]*)<\/title>/i) || [])[1] || "";
  const description =
    (String(html).match(/<meta\s+name="description"\s+content="([^"]*)"/i) ||
      [])[1] || "";
  return {
    title: title.replace(/&amp;/g, "&").trim(),
    description: description
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .trim(),
  };
}

function localBusinessJson(company, business, origin) {
  const c = company || {};
  const data = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": origin + "/#business",
    name: c.tradeName || "HOMS TECH",
    url: origin + "/",
    image: origin + "/assets/repair-van-hero.webp",
    priceRange: business.priceRange || "€€",
    description:
      "Telefoonreparatie aan huis of per post, refurbished telefoons en inkoop van gebruikte toestellen.",
  };
  if (c.phone) data.telephone = c.phone;
  if (c.email && !/@inbound\./i.test(c.email)) data.email = c.email;
  if (c.address && c.city)
    data.address = {
      "@type": "PostalAddress",
      streetAddress: c.address,
      postalCode: c.postalCode || undefined,
      addressLocality: c.city,
      addressCountry: "NL",
    };
  if (business.areas && business.areas.length)
    data.areaServed = business.areas.map((name) => ({ "@type": "City", name }));
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function applySeo(html, key, seo, company, origin = "https://homs-tech.nl") {
  let out = String(html);
  const page = seo && seo.pages && seo.pages[key];
  if (page) {
    if (page.title) {
      out = out.replace(
        /<title>[^<]*<\/title>/i,
        "<title>" + escText(page.title) + "</title>",
      );
      out = setMeta(out, "property", "og:title", page.title);
    }
    if (page.description) {
      out = setMeta(out, "name", "description", page.description);
      out = setMeta(out, "property", "og:description", page.description);
    }
    if (page.keywords && page.keywords.length)
      out = setMeta(out, "name", "keywords", page.keywords.join(", "));
  }
  if (LOCAL_BUSINESS_PAGES.has(key) && !out.includes('data-seo="business"')) {
    const json = localBusinessJson(
      company,
      (seo && seo.business) || {},
      origin,
    );
    out = out.replace(
      /<\/head>/i,
      '    <script type="application/ld+json" data-seo="business">' +
        json +
        "</script>\n  </head>",
    );
  }
  return out;
}

module.exports = {
  SEO_PAGES,
  normalizeSeo,
  applySeo,
  readPageDefaults,
  localBusinessJson,
};
