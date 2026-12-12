"use strict";
/*
 * Repair booking: price list per model, opening hours and time slots.
 *
 * Stored in site_settings.data:
 *   repairPrices: { repairs: [...], models: [...] }
 *   repairAgenda: { days: {...}, slotMinutes, leadHours, horizonDays, closed: [...] }
 *
 * Every value that reaches the database or the public API passes through the
 * normalize* functions below, so the admin, the wizard and the order route all
 * agree on one shape.
 */

const TIME_ZONE = "Europe/Amsterdam";
const QUALITIES = Object.freeze([
  Object.freeze({
    id: "origineel",
    name: "Origineel",
    note: "Originele onderdelen of gelijkwaardig",
  }),
  Object.freeze({
    id: "premium",
    name: "Premium",
    note: "Hoogwaardig onderdeel, voordeliger",
  }),
]);
const DEVICE_TYPES = Object.freeze(["telefoon", "tablet"]);
const DAY_KEYS = Object.freeze([
  "sun",
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
]);
const SLOT_LENGTHS = Object.freeze([30, 45, 60, 90, 120]);

const DEFAULT_REPAIRS = Object.freeze([
  {
    id: "scherm",
    name: "Scherm vervangen",
    icon: "screen",
    keywords: [
      "scherm",
      "display",
      "glas",
      "barst",
      "gebarsten",
      "kapot scherm",
      "touch",
      "lcd",
      "oled",
      "screen",
    ],
  },
  {
    id: "batterij",
    name: "Batterij vervangen",
    icon: "battery",
    keywords: [
      "batterij",
      "accu",
      "battery",
      "leeg",
      "snel leeg",
      "valt uit",
      "opgezwollen",
    ],
  },
  {
    id: "laadpoort",
    name: "Laadpoort reparatie",
    icon: "plug",
    keywords: [
      "laadpoort",
      "oplader",
      "opladen",
      "laadt niet",
      "laad",
      "usb",
      "lightning",
      "connector",
    ],
  },
  {
    id: "camera",
    name: "Camera reparatie",
    icon: "camera",
    keywords: ["camera", "lens", "foto", "wazig", "cameraglas"],
  },
  {
    id: "achterkant",
    name: "Achterkant vervangen",
    icon: "back",
    keywords: [
      "achterkant",
      "achterglas",
      "backcover",
      "back glass",
      "behuizing",
    ],
  },
  {
    id: "software",
    name: "Software reparatie",
    icon: "code",
    keywords: [
      "software",
      "update",
      "opstart",
      "start niet",
      "logo",
      "bootloop",
      "vastgelopen",
      "herstel",
    ],
  },
]);

function defaultModels() {
  const list = [];
  const add = (brand, type, names) =>
    names.forEach((name) =>
      list.push({
        id: slugify(name),
        brand,
        type,
        name,
        aliases: [],
        prices: {},
      }),
    );
  add("Apple", "telefoon", [
    "iPhone 16 Pro Max",
    "iPhone 16 Pro",
    "iPhone 16 Plus",
    "iPhone 16",
    "iPhone 15 Pro Max",
    "iPhone 15 Pro",
    "iPhone 15 Plus",
    "iPhone 15",
    "iPhone 14 Pro Max",
    "iPhone 14 Pro",
    "iPhone 14 Plus",
    "iPhone 14",
    "iPhone 13 Pro Max",
    "iPhone 13 Pro",
    "iPhone 13",
    "iPhone 13 mini",
    "iPhone 12 Pro Max",
    "iPhone 12 Pro",
    "iPhone 12",
    "iPhone 12 mini",
    "iPhone 11 Pro Max",
    "iPhone 11 Pro",
    "iPhone 11",
    "iPhone SE (2022)",
    "iPhone SE (2020)",
    "iPhone XR",
    "iPhone XS",
    "iPhone X",
  ]);
  add("Samsung", "telefoon", [
    "Galaxy S24 Ultra",
    "Galaxy S24+",
    "Galaxy S24",
    "Galaxy S23 Ultra",
    "Galaxy S23+",
    "Galaxy S23",
    "Galaxy S23 FE",
    "Galaxy S22 Ultra",
    "Galaxy S22+",
    "Galaxy S22",
    "Galaxy S21 FE",
    "Galaxy S21",
    "Galaxy A55",
    "Galaxy A54",
    "Galaxy A35",
    "Galaxy A34",
    "Galaxy A25",
    "Galaxy A15",
  ]);
  add("Google", "telefoon", [
    "Pixel 9 Pro",
    "Pixel 9",
    "Pixel 8 Pro",
    "Pixel 8",
    "Pixel 8a",
    "Pixel 7 Pro",
    "Pixel 7",
    "Pixel 7a",
  ]);
  add("Apple", "tablet", [
    "iPad (10e generatie)",
    "iPad (9e generatie)",
    "iPad Air (5e generatie)",
    "iPad Pro 11 inch",
  ]);
  add("Samsung", "tablet", ["Galaxy Tab S9", "Galaxy Tab A9"]);
  return list;
}

function defaultAgenda() {
  const days = {};
  DAY_KEYS.forEach((key) => {
    days[key] = { open: true, from: "09:00", to: "19:00" };
  });
  return { days, slotMinutes: 60, leadHours: 2, horizonDays: 14, closed: [] };
}

/* ---------- small helpers ---------- */

function slugify(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\+/g, "plus")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function text(value, max) {
  return String(value == null ? "" : value)
    .replace(/[\u0000-\u001f]+/g, " ")
    .trim()
    .slice(0, max || 120);
}

function priceOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(String(value).replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || n > 10000) return null;
  return Math.round(n * 100) / 100;
}

function minutesOf(value, fallback) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= 5 && n <= 24 * 60 ? n : fallback;
}

function isTime(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""));
}

function toMinutes(hhmm) {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + m;
}

function fromMinutes(total) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
}

function isIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const d = new Date(value + "T12:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function addDays(isoDate, days) {
  const d = new Date(isoDate + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function weekdayKey(isoDate) {
  return DAY_KEYS[new Date(isoDate + "T12:00:00Z").getUTCDay()];
}

/* Current date and minute-of-day in Amsterdam, independent of server TZ. */
function amsterdamNow(now) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now || new Date());
  const get = (type) => parts.find((p) => p.type === type)?.value || "00";
  return {
    date: get("year") + "-" + get("month") + "-" + get("day"),
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

/* ---------- normalizers ---------- */

const RESERVED_OPTION_IDS = new Set(["minutes", "active"]);
const MAX_OPTIONS = 4;
/* Where a repair shows in the wizard: "top" = main list, the others are
 * folded sections under "Andere reparaties". */
const REPAIR_GROUPS = ["top", "camera", "body", "audio", "other", "svc"];
/* An option with this id is a single fixed price: no quality choice. */
const SINGLE_OPTION_ID = "standaard";

/* Choices for one repair (e.g. three screen types). Ids stay fixed when the
 * name changes, so prices keep pointing at the right option. */
function normalizeOptions(input, fallback) {
  const source = Array.isArray(input) && input.length ? input : fallback;
  const seen = new Set();
  const out = [];
  source.slice(0, MAX_OPTIONS).forEach((o) => {
    const name = text(o?.name, 30);
    let id = slugify(o?.id || name).slice(0, 40);
    if (!id || !name || RESERVED_OPTION_IDS.has(id)) return;
    if (seen.has(id)) return;
    seen.add(id);
    out.push({
      id,
      name,
      note: text(o?.note, 120),
      badge: text(o?.badge, 24),
      warranty: text(o?.warranty, 30),
      recommended: o?.recommended === true,
    });
  });
  // At most one option per repair is marked as the recommended choice.
  let seenRecommended = false;
  out.forEach((o) => {
    if (o.recommended && seenRecommended) o.recommended = false;
    if (o.recommended) seenRecommended = true;
  });
  return out.length ? out : fallback.map((o) => ({ ...o }));
}

function normalizeRepairs(input, defaultOptions) {
  const source = Array.isArray(input) && input.length ? input : DEFAULT_REPAIRS;
  const seen = new Set();
  const out = [];
  source.slice(0, 40).forEach((r) => {
    const name = text(r?.name, 60);
    const id = slugify(r?.id || name);
    if (!id || !name || seen.has(id)) return;
    seen.add(id);
    out.push({
      id,
      name,
      description: text(r?.description, 90),
      icon: slugify(r?.icon || "") || "wrench",
      group: REPAIR_GROUPS.includes(r?.group) ? r.group : "top",
      keywords: (Array.isArray(r?.keywords) ? r.keywords : [])
        .map((k) => text(k, 40).toLowerCase())
        .filter(Boolean)
        .slice(0, 30),
      options: normalizeOptions(r?.options, defaultOptions),
    });
  });
  return out;
}

function normalizeModelPrices(prices, repairs) {
  const out = {};
  if (!prices || typeof prices !== "object") return out;
  repairs.forEach((r) => {
    const p = prices[r.id];
    if (!p || typeof p !== "object") return;
    const entry = {
      minutes: minutesOf(p.minutes, 60),
      active: p.active !== false,
    };
    r.options.forEach((o) => {
      entry[o.id] = priceOrNull(p[o.id]);
    });
    out[r.id] = entry;
  });
  return out;
}

/* Default choices for repairs that have no options of their own. Older
 * data stored renamed defaults in repairPrices.qualities. */
function normalizeQualities(input) {
  const list = Array.isArray(input) ? input : [];
  return QUALITIES.map((base) => {
    const own = list.find((q) => q && q.id === base.id) || {};
    return {
      id: base.id,
      name: text(own.name, 30) || base.name,
      note: own.note === undefined ? base.note : text(own.note, 80),
    };
  });
}

function normalizeRepairPrices(input) {
  const src = input && typeof input === "object" ? input : {};
  const repairs = normalizeRepairs(
    src.repairs,
    normalizeQualities(src.qualities),
  );
  const models = [];
  const seen = new Set();
  const modelSource = Array.isArray(src.models) ? src.models : defaultModels();
  modelSource.slice(0, 600).forEach((m) => {
    const name = text(m?.name, 80);
    let id = slugify(m?.id || name);
    if (!id || !name) return;
    while (seen.has(id)) id = id + "-2";
    seen.add(id);
    models.push({
      id,
      brand: text(m?.brand, 40) || "Overig",
      type: DEVICE_TYPES.includes(m?.type) ? m.type : "telefoon",
      name,
      aliases: (Array.isArray(m?.aliases) ? m.aliases : [])
        .map((a) => text(a, 60))
        .filter(Boolean)
        .slice(0, 10),
      prices: normalizeModelPrices(m?.prices, repairs),
    });
  });
  return {
    repairs,
    models,
    adjustPercent: adjustPercentOf(src.adjustPercent),
    updatedAt: text(src.updatedAt, 40) || null,
  };
}

/* Shop-wide repair price adjustment in percent (-50 … +100). The stored
 * prices stay as entered; customers see the adjusted, whole-euro price. */
function adjustPercentOf(value) {
  const n = Number(String(value ?? "").replace(",", "."));
  if (!Number.isFinite(n)) return 0;
  return Math.max(-50, Math.min(100, Math.round(n * 10) / 10));
}

function adjustedPrice(price, percent) {
  if (typeof price !== "number") return price;
  if (!percent) return price;
  return Math.max(0, Math.round(price * (1 + percent / 100)));
}

function normalizeAgenda(input) {
  const src = input && typeof input === "object" ? input : {};
  const base = defaultAgenda();
  const days = {};
  DAY_KEYS.forEach((key) => {
    const d = src.days && src.days[key];
    const from = isTime(d?.from) ? d.from : base.days[key].from;
    let to = isTime(d?.to) ? d.to : base.days[key].to;
    if (toMinutes(to) <= toMinutes(from)) to = base.days[key].to;
    days[key] = { open: d ? d.open !== false : true, from, to };
  });
  const slot = Number(src.slotMinutes);
  const closed = [];
  const seen = new Set();
  (Array.isArray(src.closed) ? src.closed : []).slice(0, 200).forEach((c) => {
    const date = String(c?.date || "");
    if (!isIsoDate(date) || seen.has(date)) return;
    seen.add(date);
    closed.push({ date, label: text(c?.label, 60) });
  });
  closed.sort((a, b) => a.date.localeCompare(b.date));
  const lead = Number(src.leadHours);
  const horizon = Number(src.horizonDays);
  return {
    days,
    slotMinutes: SLOT_LENGTHS.includes(slot) ? slot : base.slotMinutes,
    leadHours:
      Number.isFinite(lead) && lead >= 0 && lead <= 72
        ? Math.round(lead)
        : base.leadHours,
    horizonDays:
      Number.isFinite(horizon) && horizon >= 1 && horizon <= 60
        ? Math.round(horizon)
        : base.horizonDays,
    closed,
  };
}

/* Where customers send their device ("Opsturen"). Shared only after a
 * booking (page + e-mail), never in the public catalog. */
const DEFAULT_SHIP_STEPS = [
  "Maak een back-up en zet ‘Zoek mijn iPhone’ / ‘Find My Device’ uit.",
  "Verwijder uw simkaart, geheugenkaart en hoesje.",
  "Verpak uw toestel in een stevige doos met vulmateriaal.",
  "Leg een briefje met uw ordernummer in de doos.",
  "Verstuur het pakket met track & trace (verzendkosten zijn voor eigen rekening) en bewaar het verzendbewijs.",
];

function normalizeShipping(input) {
  const src = input && typeof input === "object" ? input : {};
  const steps = (Array.isArray(src.steps) ? src.steps : DEFAULT_SHIP_STEPS)
    .map((x) => text(x, 200))
    .filter(Boolean)
    .slice(0, 8);
  return {
    name: text(src.name, 80),
    street: text(src.street, 120),
    postcode: text(src.postcode, 10).toUpperCase(),
    city: text(src.city, 80),
    steps,
    note: text(src.note, 300),
  };
}

function shippingComplete(ship) {
  return !!(ship.name && ship.street && ship.postcode && ship.city);
}

/* ---------- public views ---------- */

/* Only what the wizard needs: active prices, no internal flags. */
function publicCatalog(repairPrices) {
  const data = normalizeRepairPrices(repairPrices);
  return {
    repairs: data.repairs,
    models: data.models.map((m) => {
      const prices = {};
      Object.keys(m.prices).forEach((rid) => {
        const p = m.prices[rid];
        if (!p.active) return;
        const entry = { minutes: p.minutes };
        const repair = data.repairs.find((r) => r.id === rid);
        repair.options.forEach((o) => {
          if (p[o.id] !== null)
            entry[o.id] = adjustedPrice(p[o.id], data.adjustPercent);
        });
        prices[rid] = entry;
      });
      return {
        id: m.id,
        brand: m.brand,
        type: m.type,
        name: m.name,
        aliases: m.aliases,
        prices,
      };
    }),
  };
}

/* All slot labels ("09:00 - 10:00") for one date, ignoring bookings. */
function slotsForDate(agendaInput, isoDate) {
  const agenda = normalizeAgenda(agendaInput);
  if (!isIsoDate(isoDate)) return [];
  if (agenda.closed.some((c) => c.date === isoDate)) return [];
  const day = agenda.days[weekdayKey(isoDate)];
  if (!day || !day.open) return [];
  const out = [];
  const end = toMinutes(day.to);
  for (
    let t = toMinutes(day.from);
    t + agenda.slotMinutes <= end;
    t += agenda.slotMinutes
  ) {
    out.push(fromMinutes(t) + " - " + fromMinutes(t + agenda.slotMinutes));
  }
  return out;
}

/*
 * Bookable days from `fromDate` for `count` days.
 * booked: array of {date, time}. Past slots and slots inside the lead time are
 * returned as unavailable so the customer still sees the day's shape.
 */
function buildSchedule(agendaInput, { fromDate, count, booked, now }) {
  const agenda = normalizeAgenda(agendaInput);
  const today = amsterdamNow(now);
  const first =
    isIsoDate(fromDate) && fromDate > today.date ? fromDate : today.date;
  const lastAllowed = addDays(today.date, agenda.horizonDays);
  const takenByDate = {};
  (booked || []).forEach((b) => {
    (takenByDate[b.date] = takenByDate[b.date] || new Set()).add(b.time);
  });
  const leadUntil = today.minutes + agenda.leadHours * 60;
  const days = [];
  const total = Math.max(1, Math.min(Number(count) || 7, 21));
  for (let i = 0; i < total; i++) {
    const date = addDays(first, i);
    if (date > lastAllowed) break;
    const closed = agenda.closed.find((c) => c.date === date);
    const daysAhead = Math.round(
      (Date.parse(date + "T12:00:00Z") -
        Date.parse(today.date + "T12:00:00Z")) /
        86400000,
    );
    const slots = slotsForDate(agenda, date).map((time) => {
      const startMinutes = toMinutes(time.slice(0, 5)) + daysAhead * 1440;
      const tooSoon = startMinutes < leadUntil;
      const taken = !!takenByDate[date]?.has(time);
      return { time, free: !tooSoon && !taken };
    });
    days.push({
      date,
      open: slots.length > 0,
      closedLabel: closed ? closed.label || "Gesloten" : "",
      slots,
      free: slots.filter((s) => s.free).length,
    });
  }
  return {
    slotMinutes: agenda.slotMinutes,
    horizonDays: agenda.horizonDays,
    days,
  };
}

/* Is this exact slot bookable right now (ignoring other bookings)? */
function isSlotOffered(agendaInput, isoDate, time, now) {
  const schedule = buildSchedule(agendaInput, {
    fromDate: isoDate,
    count: 1,
    booked: [],
    now,
  });
  const day = schedule.days[0];
  return !!(
    day &&
    day.date === isoDate &&
    day.slots.some((s) => s.time === time && s.free)
  );
}

/*
 * Server-side quote for a wizard booking, so the stored price never comes
 * from the browser. selection: [{ repair, quality }]. A "diagnose" request or
 * a repair without a price returns price "" (op aanvraag).
 */
function quoteSelection(repairPrices, modelId, selection, customDevice) {
  const catalog = publicCatalog(repairPrices);
  let model = catalog.models.find((m) => m.id === String(modelId || ""));
  // "Ander toestel": the customer typed a device we have no price list for.
  if (!model && modelId === "overig" && text(customDevice, 80).length >= 2) {
    model = {
      id: "overig",
      brand: "Overig",
      type: "telefoon",
      name: text(customDevice, 80),
      aliases: [],
      prices: {},
    };
  }
  if (!model) return { error: "Kies een geldig toestel." };
  const picks = Array.isArray(selection) ? selection.slice(0, 10) : [];
  if (!picks.length) return { error: "Kies minimaal één reparatie." };
  const items = [];
  let total = 0;
  let complete = true;
  let minutes = 0;
  for (const pick of picks) {
    if (pick?.repair === "diagnose") {
      items.push({
        repair: "diagnose",
        name: "Diagnose",
        quality: "",
        price: null,
      });
      continue;
    }
    const repair = catalog.repairs.find((r) => r.id === pick?.repair);
    if (!repair) return { error: "Onbekende reparatie gekozen." };
    if (items.some((i) => i.repair === repair.id)) continue;
    const entry = model.prices[repair.id];
    // Use the requested option, or the first one that has a price.
    const ids = repair.options.map((o) => o.id);
    const wanted = ids.includes(pick?.quality) ? pick.quality : ids[0];
    const quality =
      entry && typeof entry[wanted] !== "number"
        ? ids.find((q) => typeof entry[q] === "number") || wanted
        : wanted;
    const price =
      entry && typeof entry[quality] === "number" ? entry[quality] : null;
    if (price === null) complete = false;
    else total += price;
    minutes += entry ? entry.minutes : 0;
    items.push({
      repair: repair.id,
      name: repair.name,
      quality: entry && typeof entry[quality] === "number" ? quality : "",
      price,
    });
  }
  const priced = items.filter((i) => i.repair !== "diagnose");
  return {
    model,
    items,
    minutes,
    total: priced.length && complete ? Math.round(total * 100) / 100 : null,
    serviceName:
      model.name +
      " · " +
      items
        .map(
          (i) =>
            i.name +
            (i.quality && i.quality !== SINGLE_OPTION_ID
              ? " (" +
                (catalog.repairs
                  .find((r) => r.id === i.repair)
                  ?.options.find((o) => o.id === i.quality)?.name || "") +
                ")"
              : ""),
        )
        .join(", "),
  };
}

module.exports = {
  TIME_ZONE,
  QUALITIES,
  DAY_KEYS,
  SLOT_LENGTHS,
  DEFAULT_REPAIRS,
  defaultModels,
  defaultAgenda,
  slugify,
  amsterdamNow,
  addDays,
  normalizeQualities,
  normalizeRepairPrices,
  adjustedPrice,
  normalizeAgenda,
  normalizeShipping,
  shippingComplete,
  DEFAULT_SHIP_STEPS,
  publicCatalog,
  slotsForDate,
  buildSchedule,
  isSlotOffered,
  quoteSelection,
};
