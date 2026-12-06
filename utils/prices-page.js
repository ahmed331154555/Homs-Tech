"use strict";

/*
 * Content of prices.html, edited in Admin › Instellingen › Prijzenpagina.
 * Stored as site_settings.data.pricesPage. Everything passes through
 * normalizePricesPage(), so the page and the admin always get a full shape.
 */

const DEFAULT_PRICES_PAGE = Object.freeze({
  hero: {
    kicker: "Reparatieprijzen",
    title: "Wat kost jouw",
    highlight: "reparatie?",
    subtitle:
      "Vertel ons wat er mis is. Je krijgt snel een vrijblijvend prijsvoorstel.",
    trust: ["Vrijblijvend", "Aan huis of opsturen", "Ervaren monteurs"],
    image: "assets/homs-iphone-showcase.webp",
  },
  stepsTitle: "Zo werkt het",
  steps: [
    { title: "Beschrijf", text: "Je toestel en het probleem" },
    { title: "Wij bekijken", text: "Een monteur beoordeelt de schade" },
    { title: "Prijsvoorstel", text: "Vrijblijvend, jij beslist zelf" },
  ],
  formTitle: "Vraag je prijs aan",
  faqTitle: "Veelgestelde vragen",
  faq: [
    {
      q: "Is een prijsvoorstel vrijblijvend?",
      a: "Ja. Je zit nergens aan vast en beslist zelf of je de reparatie laat uitvoeren.",
    },
    {
      q: "Kan de reparatie bij mij thuis?",
      a: "Ja, in ons werkgebied komt een monteur bij je thuis of op je werk. Je kunt een afspraak plannen op de [reparatiepagina](repair.html).",
    },
    {
      q: "Kan ik mijn toestel opsturen?",
      a: "Ja. Meld je reparatie aan op de [reparatiepagina](repair.html) en kies ‘Opsturen’. Je krijgt dan het verzendadres en de stappen.",
    },
    {
      q: "Wat als mijn toestel er niet tussen staat?",
      a: "Vul gewoon het formulier hierboven in met je merk en model. Kies bij merk ‘Anders’ als je merk er niet bij staat.",
    },
  ],
  contact: {
    title: "Liever direct contact?",
    text: "Stuur een foto via WhatsApp of bel ons.",
  },
});

const MAX_IMAGE_DATA_URL = 1_500_000;

function text(value, max, fallback = "") {
  if (value === undefined || value === null) return fallback;
  return String(value)
    .replace(/[\u0000-\u0008\u000b-\u001f]+/g, " ")
    .trim()
    .slice(0, max);
}

/* Image: an empty string (no image), a site path, an https URL or a
 * compressed data URL from the admin upload. Anything else falls back. */
function image(value, fallback) {
  if (value === undefined || value === null) return fallback;
  const v = String(value).trim();
  if (!v) return "";
  if (/^data:image\/(webp|jpeg|png);base64,[a-z0-9+/=]+$/i.test(v))
    return v.length <= MAX_IMAGE_DATA_URL ? v : fallback;
  if (/^https:\/\/[^\s"'<>]+$/i.test(v)) return v.slice(0, 500);
  if (/^\/?assets\/[\w./-]+\.(webp|png|jpe?g|avif)$/i.test(v)) return v;
  return fallback;
}

function normalizePricesPage(input) {
  const src = input && typeof input === "object" ? input : {};
  const d = DEFAULT_PRICES_PAGE;
  const hero = src.hero && typeof src.hero === "object" ? src.hero : {};
  const trust = Array.isArray(hero.trust)
    ? hero.trust
        .map((x) => text(x, 40))
        .filter(Boolean)
        .slice(0, 4)
    : d.hero.trust.slice();
  const steps = (Array.isArray(src.steps) ? src.steps : d.steps)
    .slice(0, 4)
    .map((s, i) => ({
      title: text(s?.title, 40, d.steps[i]?.title || ""),
      text: text(s?.text, 90, d.steps[i]?.text || ""),
    }))
    .filter((s) => s.title);
  const faq = (Array.isArray(src.faq) ? src.faq : d.faq)
    .slice(0, 12)
    .map((f) => ({ q: text(f?.q, 160), a: text(f?.a, 800) }))
    .filter((f) => f.q && f.a);
  const contact =
    src.contact && typeof src.contact === "object" ? src.contact : {};
  return {
    hero: {
      kicker: text(hero.kicker, 40, d.hero.kicker),
      title: text(hero.title, 60, d.hero.title) || d.hero.title,
      highlight: text(hero.highlight, 40, d.hero.highlight),
      subtitle: text(hero.subtitle, 240, d.hero.subtitle),
      trust,
      image: image(hero.image, d.hero.image),
    },
    stepsTitle: text(src.stepsTitle, 60, d.stepsTitle) || d.stepsTitle,
    steps: steps.length ? steps : d.steps.map((s) => ({ ...s })),
    formTitle: text(src.formTitle, 60, d.formTitle) || d.formTitle,
    faqTitle: text(src.faqTitle, 60, d.faqTitle) || d.faqTitle,
    faq,
    contact: {
      title: text(contact.title, 60, d.contact.title) || d.contact.title,
      text: text(contact.text, 160, d.contact.text),
    },
  };
}

module.exports = { DEFAULT_PRICES_PAGE, normalizePricesPage };
