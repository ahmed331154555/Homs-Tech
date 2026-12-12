"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const booking = require("../utils/repair-booking");
const search = require("../assets/repair-search");
const { getAdminSiteSection } = require("../utils/admin-site-sections");

const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const plain = (v) => JSON.parse(JSON.stringify(v));

function pricedCatalog() {
  const data = booking.normalizeRepairPrices(undefined);
  const m = data.models.find((x) => x.id === "iphone-13");
  m.prices.scherm = { origineel: "189,50", premium: 99, minutes: 45 };
  m.prices.batterij = {
    origineel: 79,
    premium: null,
    minutes: 30,
    active: true,
  };
  m.prices.camera = { origineel: 129, minutes: 40, active: false };
  return booking.normalizeRepairPrices(data);
}

test("price list: defaults, decimal comma and invalid values are normalized", () => {
  const empty = booking.normalizeRepairPrices(undefined);
  assert.equal(empty.repairs.length, 6);
  assert.ok(empty.models.some((m) => m.name === "iPhone 13"));
  assert.ok(empty.models.every((m) => Object.keys(m.prices).length === 0));

  const data = pricedCatalog();
  const m = data.models.find((x) => x.id === "iphone-13");
  assert.equal(m.prices.scherm.origineel, 189.5);
  assert.equal(m.prices.batterij.premium, null);
  const odd = booking.normalizeRepairPrices({
    models: [
      { name: "X", prices: { scherm: { origineel: -5, premium: "abc" } } },
    ],
  });
  assert.equal(odd.models[0].prices.scherm.origineel, null);
  assert.equal(odd.models[0].prices.scherm.premium, null);
});

test("public catalog hides inactive repairs and empty prices", () => {
  const cat = booking.publicCatalog(pricedCatalog());
  const m = cat.models.find((x) => x.id === "iphone-13");
  assert.deepEqual(plain(m.prices.scherm), {
    minutes: 45,
    origineel: 189.5,
    premium: 99,
  });
  assert.deepEqual(plain(m.prices.batterij), { minutes: 30, origineel: 79 });
  assert.equal(m.prices.camera, undefined);
});

test("quote is computed on the server from the price list", () => {
  const prices = pricedCatalog();
  const q = booking.quoteSelection(prices, "iphone-13", [
    { repair: "scherm", quality: "premium" },
    { repair: "batterij", quality: "premium" },
  ]);
  assert.equal(
    q.total,
    99 + 79,
    "missing premium price falls back to the original price",
  );
  assert.equal(q.items[1].quality, "origineel");
  assert.match(
    q.serviceName,
    /^iPhone 13 · Scherm vervangen \(Premium\), Batterij vervangen \(Origineel\)$/,
  );

  const open = booking.quoteSelection(prices, "iphone-13", [
    { repair: "laadpoort" },
  ]);
  assert.equal(open.total, null, "no price means op aanvraag");

  const diag = booking.quoteSelection(prices, "iphone-13", [
    { repair: "diagnose" },
  ]);
  assert.equal(diag.total, null);
  assert.equal(diag.items[0].name, "Diagnose");

  const other = booking.quoteSelection(
    prices,
    "overig",
    [{ repair: "scherm" }],
    "Xiaomi Redmi Note 12",
  );
  assert.equal(other.model.name, "Xiaomi Redmi Note 12");
  assert.equal(other.total, null);

  assert.ok(
    booking.quoteSelection(prices, "nope", [{ repair: "scherm" }]).error,
  );
  assert.ok(booking.quoteSelection(prices, "iphone-13", []).error);
  assert.ok(
    booking.quoteSelection(prices, "iphone-13", [{ repair: "hack" }]).error,
  );
});

test("agenda: opening hours, closed days and slot length shape the slots", () => {
  const agenda = booking.normalizeAgenda({
    days: {
      sun: { open: false },
      mon: { open: true, from: "10:00", to: "13:00" },
    },
    slotMinutes: 90,
    closed: [{ date: "2026-12-25", label: "Kerst" }, { date: "bad" }],
  });
  assert.deepEqual(agenda.closed, [{ date: "2026-12-25", label: "Kerst" }]);
  assert.deepEqual(booking.slotsForDate(agenda, "2026-12-07"), [
    "10:00 - 11:30",
    "11:30 - 13:00",
  ]);
  assert.deepEqual(
    booking.slotsForDate(agenda, "2026-12-06"),
    [],
    "sunday closed",
  );
  assert.deepEqual(booking.slotsForDate(agenda, "2026-12-25"), [], "holiday");
  const broken = booking.normalizeAgenda({
    days: { mon: { from: "18:00", to: "09:00" } },
    slotMinutes: 7,
  });
  assert.equal(broken.slotMinutes, 60);
  assert.ok(broken.days.mon.to > broken.days.mon.from);
});

test("agenda defaults keep the previous public schedule (09:00-19:00, hourly)", () => {
  const slots = booking.slotsForDate(undefined, "2026-12-08");
  assert.equal(slots.length, 10);
  assert.equal(slots[0], "09:00 - 10:00");
  assert.equal(slots[9], "18:00 - 19:00");
});

test("schedule marks booked, past and too-soon slots as not free", () => {
  // 2026-12-07 10:30 in Amsterdam (UTC+1).
  const now = new Date("2026-12-07T09:30:00Z");
  const s = booking.buildSchedule(undefined, {
    fromDate: "2026-12-07",
    count: 2,
    booked: [{ date: "2026-12-08", time: "11:00 - 12:00" }],
    now,
  });
  const today = s.days[0];
  assert.equal(today.date, "2026-12-07");
  assert.equal(
    today.slots.find((x) => x.time === "12:00 - 13:00").free,
    false,
    "inside 2h lead time",
  );
  assert.equal(today.slots.find((x) => x.time === "13:00 - 14:00").free, true);
  const tomorrow = s.days[1];
  assert.equal(
    tomorrow.slots.find((x) => x.time === "11:00 - 12:00").free,
    false,
  );
  assert.equal(tomorrow.free, 9);
  assert.equal(
    booking.isSlotOffered(undefined, "2026-12-07", "10:00 - 11:00", now),
    false,
  );
  assert.equal(
    booking.isSlotOffered(undefined, "2026-12-08", "09:00 - 10:00", now),
    true,
  );
  assert.equal(
    booking.isSlotOffered(undefined, "2026-12-08", "09:30 - 10:30", now),
    false,
  );
});

test("smart search recognises models and problems in everyday Dutch", () => {
  const cat = booking.publicCatalog(undefined);
  const cases = [
    ["iphone13 scherm kapot", "iPhone 13", ["scherm"]],
    ["iPhone 13 Pro Max batterij snel leeg", "iPhone 13 Pro Max", ["batterij"]],
    ["s23 ultra laadt niet", "Galaxy S23 Ultra", ["laadpoort"]],
    ["galaxy s24+ glas", "Galaxy S24+", ["scherm"]],
    ["iphone se 2022 accu", "iPhone SE (2022)", ["batterij"]],
  ];
  for (const [q, model, repairs] of cases) {
    const r = search.parse(q, cat);
    assert.equal(r.model && r.model.name, model, q);
    assert.deepEqual(r.repairs, repairs, q);
  }
  const none = search.parse("mijn telefoon start niet", cat);
  assert.equal(none.model, null);
  assert.deepEqual(none.repairs, ["software"]);
  assert.deepEqual(
    search.suggest("iphone 13 scherm", cat).map((m) => m.name),
    ["iPhone 13", "iPhone 13 Pro", "iPhone 13 mini", "iPhone 13 Pro Max"],
  );
});

test("admin section repairbooking is allowlisted and sanitized on save", () => {
  const config = getAdminSiteSection("repairbooking");
  assert.ok(config);
  assert.deepEqual(
    [...config.writeFields],
    ["repairPrices", "repairAgenda", "repairCoverage", "repairShipping"],
  );
  const out = config.sanitize({
    repairAgenda: { slotMinutes: 999 },
    repairCoverage: [{ name: "Rotterdam", postcodes: ["3011 ad", "x"] }],
  });
  assert.equal(out.repairAgenda.slotMinutes, 60);
  assert.deepEqual(out.repairCoverage[0].postcodes, ["3011AD"]);
  assert.equal(out.repairPrices, undefined, "untouched fields are not written");
  const shown = config.present({});
  assert.ok(shown.repairPrices.models.length > 10);
});

test("coverage accepts the official name of Den Haag", () => {
  const { isLocationCovered } = require("../utils/repair-coverage");
  const areas = [{ name: "Denhaag", postcodes: [], active: true }];
  assert.equal(isLocationCovered("'s-Gravenhage", areas), true);
  assert.equal(isLocationCovered("Rotterdam", areas), false);
});

test("admin price page: CSV round trip, bulk change and coverage count", () => {
  const win = {};
  const ctx = vm.createContext({
    window: win,
    document: { documentElement: {} },
    localStorage: { getItem: () => null, setItem() {} },
    location: {},
  });
  vm.runInContext(read("admin/v2/core.js"), ctx);
  win.HT.pages = win.HT.pages || {};
  vm.runInContext(read("admin/v2/repair-booking.js"), ctx);
  const rb = win.HT.repairBooking;
  const data = plain(pricedCatalog());

  const csv = rb.toCsv(data);
  assert.equal(
    csv.split("\r\n")[0],
    "merk;soort;model;reparatie;optie;prijs;minuten;actief",
  );
  assert.ok(
    csv.includes(
      "Apple;telefoon;iPhone 13;Scherm vervangen;Origineel;189,5;45;ja",
    ),
  );
  assert.ok(
    csv.includes("Apple;telefoon;iPhone 13;Scherm vervangen;Premium;99;45;ja"),
  );

  const fresh = plain(booking.normalizeRepairPrices(undefined));
  const res = rb.applyCsv(
    fresh,
    csv +
      '\r\nNokia;telefoon;"Nokia G42";Scherm vervangen;Origineel;"89,95";50;ja' +
      "\r\nApple;telefoon;iPhone 13;Onbekend;Origineel;1;;ja" +
      "\r\nApple;telefoon;iPhone 13;Scherm vervangen;OLED;1;;ja",
  );
  assert.equal(res.models, 1);
  assert.equal(res.skipped.length, 2, "unknown repair and unknown option");
  const m = fresh.models.find((x) => x.name === "iPhone 13");
  assert.equal(m.prices.scherm.origineel, 189.5);
  assert.equal(m.prices.camera.active, false);
  assert.equal(
    fresh.models.find((x) => x.name === "Nokia G42").prices.scherm.origineel,
    89.95,
  );

  // Older files with one column per option still import.
  const legacy = plain(booking.normalizeRepairPrices(undefined));
  const r2 = rb.applyCsv(
    legacy,
    "merk;soort;model;reparatie;origineel;premium;minuten;actief\r\nApple;telefoon;iPhone 13;Batterij vervangen;79;59;30;ja",
  );
  assert.equal(r2.prices, 2);
  const b = legacy.models.find((x) => x.name === "iPhone 13").prices.batterij;
  assert.deepEqual([b.origineel, b.premium, b.minutes], [79, 59, 30]);

  const one = [
    { prices: { scherm: { origineel: 199, oled: 99, minutes: 45 } } },
  ];
  assert.equal(rb.bump(one, 10, true), 2);
  assert.deepEqual(plain(one[0].prices.scherm), {
    origineel: 219,
    oled: 109,
    minutes: 45,
  });

  const cov = rb.coverage(m, data.repairs);
  assert.deepEqual(plain(cov), { filled: 2, total: 6 });

  const rep = { options: [{ id: "origineel" }, { id: "oled" }] };
  assert.equal(rb.optionId(rep, "OLED"), "oled-2");
  assert.equal(rb.optionId(rep, "minutes"), "minutes-2");
});

test("repair page mounts the booking wizard and no longer ships the old modal", () => {
  const html = read("repair.html");
  assert.match(html, /id="repairBooking"/);
  assert.match(html, /assets\/repair-wizard\.js\?v=/);
  assert.match(html, /assets\/repair-search\.js\?v=/);
  assert.doesNotMatch(html, /id="repairModal"/);
  assert.doesNotMatch(html, /\.repair-map-card/);
  const wizard = read("assets/repair-wizard.js");
  assert.match(wizard, /fetch\("\/api\/repair\/catalog"/);
  assert.match(wizard, /\/api\/repair\/slots\?days=14/);
  assert.match(wizard, /wizard: true/);
});

test("each repair has its own options; old renamed qualities become the default", () => {
  const data = booking.normalizeRepairPrices({
    qualities: [{ id: "premium", name: "Apple origineel", note: "" }],
    repairs: [
      {
        id: "scherm",
        name: "Scherm vervangen",
        options: [
          { id: "origineel", name: "Origineel" },
          { name: "OLED", note: "Goede kopie" },
          { name: "LCD" },
          { name: "minutes" },
        ],
      },
      { id: "batterij", name: "Batterij vervangen" },
      {
        id: "speaker",
        name: "Speaker",
        options: [{ name: "Origineel" }, { name: "Kopie" }],
      },
    ],
    models: [
      {
        name: "iPhone 13",
        prices: {
          scherm: { origineel: 200, oled: 150, lcd: 90, premium: 5 },
          batterij: { origineel: 80, premium: 95 },
        },
      },
    ],
  });
  const ids = (rid) =>
    data.repairs.find((r) => r.id === rid).options.map((o) => o.id);
  assert.deepEqual(
    ids("scherm"),
    ["origineel", "oled", "lcd"],
    "reserved ids are dropped",
  );
  assert.deepEqual(ids("speaker"), ["origineel", "kopie"]);
  assert.deepEqual(
    data.repairs.find((r) => r.id === "batterij").options.map((o) => o.name),
    ["Origineel", "Apple origineel"],
  );
  assert.deepEqual(plain(data.models[0].prices.scherm), {
    minutes: 60,
    active: true,
    origineel: 200,
    oled: 150,
    lcd: 90,
  });
  const q = booking.quoteSelection(data, "iphone-13", [
    { repair: "scherm", quality: "lcd" },
    { repair: "batterij", quality: "premium" },
  ]);
  assert.equal(q.total, 90 + 95);
  assert.match(
    q.serviceName,
    /Scherm vervangen \(LCD\), Batterij vervangen \(Apple origineel\)/,
  );
  const fallback = booking.quoteSelection(data, "iphone-13", [
    { repair: "scherm", quality: "x" },
  ]);
  assert.equal(fallback.items[0].quality, "origineel");
});

test("send-in address is normalized, saved via admin and never in the catalog", () => {
  const ship = booking.normalizeShipping({
    name: " HOMS TECH ",
    street: "Teststraat 1",
    postcode: "3011ad",
    city: "Rotterdam",
    steps: ["Inpakken", "", "Versturen"],
  });
  assert.equal(ship.postcode, "3011AD");
  assert.deepEqual(ship.steps, ["Inpakken", "Versturen"]);
  assert.equal(booking.shippingComplete(ship), true);
  const empty = booking.normalizeShipping(undefined);
  assert.equal(booking.shippingComplete(empty), false);
  assert.ok(empty.steps.length >= 3, "default steps for the customer");

  const config = getAdminSiteSection("repairbooking");
  assert.ok(config.writeFields.includes("repairShipping"));
  assert.equal(
    config.sanitize({ repairShipping: { city: "Delft" } }).repairShipping.city,
    "Delft",
  );
  assert.equal(config.present({}).repairShipping.name, "");

  assert.equal(
    JSON.stringify(booking.publicCatalog(undefined)).includes("street"),
    false,
  );
  const route = read("routes/repair-orders.js");
  assert.match(
    route,
    /shipping: ship && shippingComplete\(ship\) \? ship : null/,
  );
});

test("prices page: three-step quote form posting to /api/repair-requests", () => {
  const html = read("prices.html");
  assert.match(html, /id="repairQuoteForm"/);
  for (const n of ["1", "2", "3"])
    assert.match(html, new RegExp('data-step="' + n + '"'));
  for (const f of [
    "brand",
    "model",
    "issue",
    "name",
    "email",
    "phone",
    "consent",
    "website",
  ]) {
    assert.match(html, new RegExp('name="' + f + '"'), f);
  }
  assert.match(html, /fetch\("\/api\/repair-requests"/);
  assert.match(html, /id="repairQuoteDone"/);
  assert.match(html, /class="pq-card pq-faq"/);
  assert.match(html, /id="pqBar"/);
  assert.doesNotMatch(html, /beheerd via onze Admin/);
  assert.doesNotMatch(
    html,
    /form\.(name|email)\./,
    "use form.elements for named inputs",
  );
});

test("repair price adjustment applies to the public catalog and quotes only", () => {
  const rb = require("../utils/repair-booking");
  const base = rb.normalizeRepairPrices({
    adjustPercent: 10,
    models: [
      {
        id: "iphone-13",
        brand: "Apple",
        name: "iPhone 13",
        prices: { scherm: { origineel: 99, premium: 149 } },
      },
    ],
  });
  assert.equal(base.adjustPercent, 10);
  assert.equal(base.models[0].prices.scherm.origineel, 99);
  const cat = rb.publicCatalog(base);
  assert.equal(cat.models[0].prices.scherm.origineel, 109);
  const q = rb.quoteSelection(base, "iphone-13", [
    { repair: "scherm", quality: "origineel" },
  ]);
  assert.equal(q.total, 109);
  assert.equal(
    rb.normalizeRepairPrices({ adjustPercent: 500 }).adjustPercent,
    100,
  );
  assert.equal(
    rb.normalizeRepairPrices({ adjustPercent: "x" }).adjustPercent,
    0,
  );
});

test("repair options keep badge, warranty and one recommended choice", () => {
  const rb = require("../utils/repair-booking");
  const n = rb.normalizeRepairPrices({
    repairs: [
      {
        id: "scherm",
        name: "Scherm vervangen",
        description: "Barst of strepen",
        options: [
          {
            id: "origineel",
            name: "Origineel",
            badge: "Fabrieksonderdeel",
            warranty: "12 mnd garantie",
            recommended: true,
          },
          { id: "basis", name: "Basic", recommended: true },
        ],
      },
    ],
  });
  const r = n.repairs[0];
  assert.equal(r.description, "Barst of strepen");
  assert.equal(r.options[0].badge, "Fabrieksonderdeel");
  assert.equal(r.options[0].warranty, "12 mnd garantie");
  assert.equal(r.options[0].recommended, true);
  assert.equal(r.options[1].recommended, false);
});

test("repair groups are kept and a single fixed price shows no quality name", () => {
  const data = {
    repairs: [
      {
        id: "scherm",
        name: "Scherm vervangen",
        group: "top",
        options: [{ id: "origineel", name: "Origineel" }],
      },
      {
        id: "microfoon",
        name: "Microfoon vervangen",
        group: "audio",
        options: [{ id: "standaard", name: "Standaard" }],
      },
      { id: "x", name: "Iets", group: "nonsense", options: [] },
    ],
    models: [
      {
        id: "m1",
        name: "Toestel",
        prices: { microfoon: { standaard: 119 }, scherm: { origineel: 300 } },
      },
    ],
  };
  const cat = booking.publicCatalog(data);
  assert.deepEqual(
    cat.repairs.map((r) => r.group),
    ["top", "audio", "top"],
  );
  const q = booking.quoteSelection(data, "m1", [
    { repair: "microfoon", quality: "standaard" },
    { repair: "scherm", quality: "origineel" },
  ]);
  assert.equal(q.total, 419);
  assert.equal(
    q.serviceName,
    "Toestel · Microfoon vervangen, Scherm vervangen (Origineel)",
  );
});
