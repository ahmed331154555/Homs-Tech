"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

function loadHT() {
  const win = {};
  const ctx = vm.createContext({
    window: win,
    document: { documentElement: {} },
    localStorage: { getItem: () => null, setItem() {} },
    location: {},
  });
  vm.runInContext(read("admin/v2/core.js"), ctx);
  vm.runInContext(read("admin/v2/products.js"), ctx);
  return win.HT;
}

const variant = (extra = {}) => ({
  id: "var-1",
  quality: "Origineel",
  sku: "HT-SCH-100001",
  price: "89,50",
  stock: "4",
  active: true,
  ...extra,
});
const product = (extra = {}) => ({
  id: "shop-1",
  name: "iPhone 13 scherm",
  brand: "Apple",
  deviceModel: "iPhone 13",
  category: "Schermen",
  active: true,
  variants: [variant()],
  ...extra,
});

test("products page: stats read prices with a comma and sum integer stock", () => {
  const { stats } = loadHT().products;
  const s = stats(
    product({
      variants: [
        variant({ price: "89,50", stock: "4" }),
        variant({
          id: "var-2",
          quality: "Premium",
          sku: "HT-SCH-100002",
          price: "120",
          stock: "2",
        }),
        variant({
          id: "var-3",
          quality: "Oud",
          sku: "HT-SCH-100003",
          price: "",
          stock: "-3",
        }),
      ],
    }),
  );
  assert.equal(s.min, 89.5);
  assert.equal(s.max, 120);
  assert.equal(s.stock, 6);
});

test("products page: search matches name, brand, model and SKU; filters apply", () => {
  const { matches } = loadHT().products;
  const p = product();
  assert.equal(matches(p, "apple", "", ""), true);
  assert.equal(matches(p, "13", "", ""), true);
  assert.equal(matches(p, "sch-100001", "", ""), true);
  assert.equal(matches(p, "samsung", "", ""), false);
  assert.equal(matches(p, "", "Batterijen", ""), false);
  assert.equal(matches(p, "", "Schermen", "active"), true);
  assert.equal(matches(product({ active: false }), "", "", "active"), false);
  assert.equal(matches(product({ active: false }), "", "", "inactive"), true);
});

test("products page: next SKU continues the highest number in the catalogue", () => {
  const { nextSku } = loadHT().products;
  assert.equal(nextSku([], "Schermen"), "HT-SCH-100001");
  assert.equal(
    nextSku(
      [product({ variants: [variant({ sku: "HT-SCH-100041" })] })],
      "Accessoires",
    ),
    "HT-ACC-100042",
  );
  assert.equal(nextSku([], "Onbekend"), "HT-PART-100001");
});

test("products page: validation gives the Dutch messages the server would give", () => {
  const { validate } = loadHT().products;
  const ok = product();
  assert.equal(validate(ok, [ok]), null);
  assert.equal(validate({ ...ok, name: " " }, [ok]), "Vul de productnaam in.");
  assert.equal(
    validate({ ...ok, variants: [] }, [ok]),
    "Voeg minimaal één kwaliteitsoptie toe.",
  );
  assert.equal(
    validate({ ...ok, variants: [variant({ price: "0" })] }, [ok]),
    "Vul een geldige prijs groter dan € 0 in bij Origineel.",
  );
  assert.equal(
    validate({ ...ok, variants: [variant({ stock: "1,5" })] }, [ok]),
    "Vul een geldig voorraadgetal van 0 of hoger in bij Origineel.",
  );
  assert.equal(
    validate({ ...ok, variants: [variant({ sku: "" })] }, [ok]),
    "Vul een SKU in bij Origineel.",
  );
  assert.equal(
    validate(
      {
        ...ok,
        variants: [
          variant(),
          variant({ id: "var-2", quality: "origineel", sku: "HT-SCH-100009" }),
        ],
      },
      [ok],
    ),
    "De kwaliteitsnaam origineel komt dubbel voor.",
  );
  const other = product({
    id: "shop-2",
    name: "Ander",
    variants: [variant({ sku: "HT-SCH-777" })],
  });
  assert.equal(
    validate({ ...ok, variants: [variant({ sku: "ht-sch-777" })] }, [
      ok,
      other,
    ]),
    "Dubbele SKU ht-sch-777. Elke optie moet een eigen SKU hebben.",
  );
  assert.equal(
    validate({ ...ok, videoEnabled: true, videoUrl: "youtube.com/x" }, [ok]),
    "Vul een geldige https-video-URL in.",
  );
});

test("products page: saves the whole catalogue with the snapshot and admin section header", () => {
  const source = read("admin/v2/products.js");
  assert.match(source, /"X-Homs-Admin-Section": "shop"/);
  assert.match(source, /expectedShopProducts: state\.snapshot/);
  assert.match(source, /shopProducts: products/);
  assert.match(source, /if \(e\.status === 409\) load\(\);/);
});

test("products page: user data is escaped before it reaches innerHTML", () => {
  const source = read("admin/v2/products.js");
  assert.doesNotMatch(
    source,
    /\+\s*p\.\w+\s*\+/,
    "raw product field concatenated",
  );
  assert.doesNotMatch(source, /\$\{p\./, "raw product field interpolated");
});

test("products page: brand and model names are normalized", () => {
  const { normalizeBrand, normalizeModel, modelFromName } = loadHT().products;
  assert.equal(normalizeBrand("Appel"), "Apple");
  assert.equal(normalizeBrand(" samsung "), "Samsung");
  assert.equal(normalizeBrand("Fairphone"), "Fairphone");
  assert.equal(normalizeModel("IPhone 15 Plus"), "iPhone 15 Plus");
  assert.equal(normalizeModel("iphone 11 pro max"), "iPhone 11 Pro Max");
  assert.equal(modelFromName("LCD OLED IPhone 11 Pro"), "iPhone 11 Pro");
  assert.equal(
    modelFromName("iPhone 15 batterij vervangen — accu met batterijsticker"),
    "iPhone 15",
  );
  assert.equal(modelFromName("USB-C snellader 20W"), "");
});

test("products page: copied descriptions lose symbol lines and borrowed review scores", () => {
  const { cleanDescription } = loadHT().products;
  const copied =
    "★\n4,4 van 5 gemiddeld uit 82 klantbeoordelingen\n◆\nKwaliteit Met diagnosechip\n✓\nGarantie 6 maanden";
  assert.equal(
    cleanDescription(copied),
    "• Kwaliteit Met diagnosechip\n• Garantie 6 maanden",
  );
  const clean = "Origineel scherm.\n\nWat je krijgt\nFramesticker";
  assert.equal(cleanDescription(clean), clean);
});

test("products page: quality check lists fixes; a name/model mismatch is never auto-fixed", () => {
  const { issues } = loadHT().products;
  const p = product({
    name: "iPhone 15 batterij",
    brand: "Appel",
    deviceModel: "IPhone 15 Plus",
    description:
      "★\n4,4 van 5 uit 82 klantbeoordelingen\n✓\nGarantie 6 maanden",
    images: ["data:image/webp;base64,AAA"],
  });
  const list = issues(p);
  const ids = Array.from(list, (i) => i.id);
  assert.deepEqual(ids, ["brand", "model-case", "model-name", "desc"]);
  list.filter((i) => i.fix && !i.confirm).forEach((i) => i.fix(p));
  assert.equal(p.brand, "Apple");
  assert.equal(p.deviceModel, "iPhone 15 Plus");
  assert.equal(p.description, "• Garantie 6 maanden");
  assert.equal(list.find((i) => i.id === "model-name").confirm, true);
  assert.equal(
    issues(product({ images: ["x"], description: "Origineel scherm." })).length,
    0,
  );
});
