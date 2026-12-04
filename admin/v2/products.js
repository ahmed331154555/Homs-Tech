/* HOMS TECH admin v2: products (Producten). Shop catalogue with variants, stock, photos and website visibility. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var CATALOG = "/api/admin/site-data/shop";
  var SAVE = "/api/site";
  var VISIBILITY = "/api/admin/shop-visibility";
  /* [value stored on the product, Dutch label, SKU code] */
  var CATEGORIES = [
    ["Schermen", "Schermen", "SCH"],
    ["Laadpoorten & Flexkabels", "Laadpoorten & Flexkabels", "FLEX"],
    ["Batterijen", "Batterijen", "BAT"],
    ["Reparatiemachines & Gereedschap", "Reparatiemachines & Gereedschap", "MAC"],
    ["Opladers", "Opladers & Kabels", "CHG"],
    ["Hoofdtelefoons", "Hoofdtelefoons & Audio", "AUD"],
    ["Hoesjes & Screenprotectors", "Hoesjes & Screenprotectors", "CASE"],
    ["Overige Onderdelen", "Overige Onderdelen", "PART"],
    ["Accessoires", "Accessoires", "ACC"]
  ];
  var PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
  var MAX_PHOTO_BYTES = 1.2 * 1024 * 1024;
  var MAX_PHOTO_CHARS = 1800000;

  /* ---- pure helpers (exposed for tests) ---- */
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function uid(prefix) { return prefix + "-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8); }
  function num(v) { return Number(String(v == null ? "" : v).replace(",", ".").trim()); }
  function categoryLabel(value) {
    var c = CATEGORIES.filter(function (x) { return x[0] === value; })[0];
    return c ? t(c[1]) : (value || "—");
  }
  function stats(p) {
    var vs = p.variants || [];
    var prices = vs.map(function (v) { return num(v.price); }).filter(function (n) { return isFinite(n) && n > 0; });
    var stock = vs.reduce(function (sum, v) {
      var n = Number(String(v.stock == null ? "" : v.stock).trim());
      return sum + (Number.isInteger(n) && n > 0 ? n : 0);
    }, 0);
    return { min: prices.length ? Math.min.apply(null, prices) : null, max: prices.length ? Math.max.apply(null, prices) : null, stock: stock };
  }
  function matches(p, q, cat, status) {
    if (cat && p.category !== cat) return false;
    if (status === "active" && p.active === false) return false;
    if (status === "inactive" && p.active !== false) return false;
    if (!q) return true;
    var hay = [p.name, p.brand, p.deviceModel, p.category].concat((p.variants || []).map(function (v) { return v.sku; })).join(" ").toLowerCase();
    return hay.indexOf(String(q).toLowerCase()) > -1;
  }
  /* Next SKU in the same HT-CODE-000000 form the old admin used. */
  function nextSku(products, category) {
    var found = CATEGORIES.filter(function (c) { return c[0] === category; })[0];
    var code = found ? found[2] : "PART", max = 100000;
    products.forEach(function (p) {
      (p.variants || []).forEach(function (v) {
        var m = String(v.sku || "").match(/-(\d+)$/);
        if (m) max = Math.max(max, Number(m[1]) || 0);
      });
    });
    return "HT-" + code + "-" + String(max + 1).padStart(6, "0");
  }
  /* Returns a Dutch error message (same rules as the server), or null. */
  function validate(draft, all) {
    if (!String(draft.name || "").trim()) return "Vul de productnaam in.";
    var vs = draft.variants || [];
    if (!vs.length) return "Voeg minimaal één kwaliteitsoptie toe.";
    var qualities = {};
    for (var j = 0; j < vs.length; j++) {
      var v = vs[j], q = String(v.quality || "").trim(), label = q || ("optie " + (j + 1));
      if (!q) return "Vul de kwaliteit in (optie " + (j + 1) + ").";
      if (qualities[q.toLocaleLowerCase()]) return "De kwaliteitsnaam " + q + " komt dubbel voor.";
      qualities[q.toLocaleLowerCase()] = true;
      if (!(num(v.price) > 0)) return "Vul een geldige prijs groter dan € 0 in bij " + label + ".";
      var stock = Number(String(v.stock == null ? "" : v.stock).trim());
      if (!Number.isInteger(stock) || stock < 0) return "Vul een geldig voorraadgetal van 0 of hoger in bij " + label + ".";
      var sku = String(v.sku || "").trim().toUpperCase();
      if (!sku) return "Vul een SKU in bij " + label + ".";
      var elsewhere = all.filter(function (p) { return p.id !== draft.id; }).some(function (p) {
        return (p.variants || []).some(function (x) { return String(x.sku || "").trim().toUpperCase() === sku; });
      });
      var earlier = vs.slice(0, j).some(function (x) { return String(x.sku || "").trim().toUpperCase() === sku; });
      if (elsewhere || earlier) return "Dubbele SKU " + v.sku + ". Elke optie moet een eigen SKU hebben.";
    }
    if (draft.videoEnabled && draft.videoUrl && !/^https?:\/\//i.test(String(draft.videoUrl).trim())) {
      return "Vul een geldige https-video-URL in.";
    }
    return null;
  }
  function newProduct() {
    return {
      id: uid("shop"), name: "", description: "", category: CATEGORIES[0][0], brand: "", deviceModel: "",
      price: "", stock: "0 stuks", images: ["", "", "", ""], videoEnabled: false, videoUrl: "", active: true,
      variants: [{ id: uid("var"), quality: "Standaard", sku: "", price: "", stock: "0", active: true }]
    };
  }
  /* Shrinks large photos to WebP like the old admin; small or failed ones are returned unchanged. */
  function compressPhoto(dataUrl) {
    if (dataUrl.length < 180000) return Promise.resolve(dataUrl);
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth || 1, h = img.naturalHeight || 1, scale = Math.min(1, 1600 / Math.max(w, h));
          var c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(w * scale));
          c.height = Math.max(1, Math.round(h * scale));
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          var out = c.toDataURL("image/webp", 0.82);
          if (out.length >= dataUrl.length) out = c.toDataURL("image/webp", 0.68);
          resolve(out.length < dataUrl.length ? out : dataUrl);
        } catch (e) { resolve(dataUrl); }
      };
      img.onerror = function () { resolve(dataUrl); };
      img.src = dataUrl;
    });
  }

  /* ---- data quality: fixed brands, standard model names, clean descriptions ---- */
  var BRANDS = ["Apple", "Samsung", "Google", "Xiaomi", "OnePlus", "Huawei", "Oppo", "Motorola", "Nokia", "Sony", "Universeel"];
  var BRAND_ALIASES = { appel: "Apple", apple: "Apple", "apple inc": "Apple", "apple inc.": "Apple", iphone: "Apple", ipad: "Apple",
    samsung: "Samsung", samsumg: "Samsung", sansung: "Samsung", "samsung galaxy": "Samsung", galaxy: "Samsung",
    google: "Google", pixel: "Google", xiaomi: "Xiaomi", redmi: "Xiaomi", oneplus: "OnePlus", "one plus": "OnePlus",
    huawei: "Huawei", oppo: "Oppo", motorola: "Motorola", moto: "Motorola", nokia: "Nokia", sony: "Sony",
    universeel: "Universeel", universal: "Universeel" };
  var IPHONES = ["iPhone 8", "iPhone 8 Plus", "iPhone X", "iPhone XR", "iPhone XS", "iPhone XS Max", "iPhone SE (2020)", "iPhone SE (2022)",
    "iPhone 11", "iPhone 11 Pro", "iPhone 11 Pro Max", "iPhone 12 mini", "iPhone 12", "iPhone 12 Pro", "iPhone 12 Pro Max",
    "iPhone 13 mini", "iPhone 13", "iPhone 13 Pro", "iPhone 13 Pro Max", "iPhone 14", "iPhone 14 Plus", "iPhone 14 Pro", "iPhone 14 Pro Max",
    "iPhone 15", "iPhone 15 Plus", "iPhone 15 Pro", "iPhone 15 Pro Max", "iPhone 16e", "iPhone 16", "iPhone 16 Plus", "iPhone 16 Pro", "iPhone 16 Pro Max",
    "iPhone 17", "iPhone Air", "iPhone 17 Pro", "iPhone 17 Pro Max"];
  var GALAXIES = ["Galaxy S20", "Galaxy S20+", "Galaxy S20 Ultra", "Galaxy S21", "Galaxy S21+", "Galaxy S21 Ultra", "Galaxy S22", "Galaxy S22+", "Galaxy S22 Ultra",
    "Galaxy S23", "Galaxy S23+", "Galaxy S23 Ultra", "Galaxy S24", "Galaxy S24+", "Galaxy S24 Ultra", "Galaxy S25", "Galaxy S25+", "Galaxy S25 Ultra",
    "Galaxy A14", "Galaxy A15", "Galaxy A25", "Galaxy A34", "Galaxy A35", "Galaxy A54", "Galaxy A55"];
  var MODELS = IPHONES.concat(GALAXIES);

  function normalizeBrand(v) {
    var raw = String(v || "").trim();
    if (!raw) return "";
    return BRAND_ALIASES[raw.toLowerCase()] || raw;
  }
  /* "IPhone 11 pro" -> "iPhone 11 Pro"; matches the standard list when possible. */
  function normalizeModel(v) {
    var raw = String(v || "").replace(/\s+/g, " ").trim();
    if (!raw) return "";
    var hit = MODELS.filter(function (m) { return m.toLowerCase() === raw.toLowerCase(); })[0];
    if (hit) return hit;
    return raw.replace(/\bi\s*phone\b/i, "iPhone").replace(/\bgalaxy\b/i, "Galaxy");
  }
  /* The model a product name talks about, e.g. "LCD OLED IPhone 11 Pro" -> "iPhone 11 Pro". */
  function modelFromName(name) {
    var n = String(name || "");
    var found = "";
    MODELS.forEach(function (m) {
      var re = new RegExp("(^|[^\\w])" + m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+") + "(?![\\w+])", "i");
      if (re.test(n) && m.length > found.length) found = m;
    });
    return found;
  }
  /* Copied shop texts often contain a symbol on its own line before each point and a
     review score from another website. Keep the points as bullets; drop the borrowed score. */
  var REVIEW_CLAIM = /(\d+[,.]\d+\s*(van|\/|uit)\s*5|klantbeoordelingen|beoordelingen|reviews?\b|sterren)/i;
  function cleanDescription(text) {
    var lines = String(text || "").replace(/\r/g, "").split("\n"), out = [], bullet = false;
    lines.forEach(function (line) {
      var l = line.trim();
      if (l && !/[\p{L}\p{N}]/u.test(l)) { bullet = true; return; }
      if (l && REVIEW_CLAIM.test(l)) { bullet = false; return; }
      out.push(bullet && l ? "• " + l : line.replace(/\s+$/, ""));
      bullet = false;
    });
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  /* Problems worth fixing before a product goes on the website. Each has an optional fix(draft). */
  function issues(p) {
    var list = [];
    var brand = String(p.brand || "").trim(), nb = normalizeBrand(brand);
    if (!brand) list.push({ id: "brand-empty", text: "Merk is leeg." });
    else if (nb !== brand) list.push({ id: "brand", text: "Merk \u201c" + brand + "\u201d wordt \u201c" + nb + "\u201d.", fix: function (d) { d.brand = nb; } });
    else if (BRANDS.indexOf(brand) < 0) list.push({ id: "brand-unknown", text: "Merk \u201c" + brand + "\u201d staat niet in de lijst met merken." });
    var name = String(p.name || ""), fixedName = name.replace(/\bi\s*phone\b/gi, "iPhone");
    if (fixedName !== name) list.push({ id: "name", text: "Schrijfwijze in de naam: \u201ciPhone\u201d.", fix: function (d) { d.name = String(d.name || "").replace(/\bi\s*phone\b/gi, "iPhone"); } });
    var model = String(p.deviceModel || "").trim(), nm = normalizeModel(model), fromName = modelFromName(name);
    if (model && nm !== model) list.push({ id: "model-case", text: "Toestelmodel \u201c" + model + "\u201d wordt \u201c" + nm + "\u201d.", fix: function (d) { d.deviceModel = normalizeModel(d.deviceModel); } });
    if (fromName && nm.toLowerCase() !== fromName.toLowerCase()) {
      list.push({ id: "model-name", text: model ? "De naam noemt " + fromName + ", maar het toestelmodel is " + (nm || model) + ". Klopt de naam of het model?" : "Toestelmodel is leeg; de naam noemt " + fromName + ".",
        fixLabel: "Model wordt " + fromName, confirm: true, fix: function (d) { d.deviceModel = fromName; } });
    } else if (!model && p.category !== "Reparatiemachines & Gereedschap" && p.category !== "Accessoires") {
      list.push({ id: "model-empty", text: "Toestelmodel is leeg." });
    }
    var desc = String(p.description || "");
    if (desc && cleanDescription(desc) !== desc.trim()) {
      var claim = desc.split("\n").some(function (l) { return REVIEW_CLAIM.test(l); });
      list.push({ id: "desc", text: claim ? "De omschrijving bevat een beoordelingsscore van een andere website en losse symbolen." : "De omschrijving bevat losse symbolen op eigen regels.",
        fixLabel: "Omschrijving opschonen", fix: function (d) { d.description = cleanDescription(d.description); } });
    }
    if (!desc.trim()) list.push({ id: "desc-empty", text: "Omschrijving is leeg." });
    if (!(p.images || []).filter(Boolean).length) list.push({ id: "photo", text: "Geen foto." });
    return list;
  }
  HT.products = { issues: issues, cleanDescription: cleanDescription, normalizeBrand: normalizeBrand, normalizeModel: normalizeModel, modelFromName: modelFromName, BRANDS: BRANDS, stats: stats, matches: matches, validate: validate, nextSku: nextSku, categoryLabel: categoryLabel, CATEGORIES: CATEGORIES };

  /* ---- DOM helpers ---- */
  function field(label, el) { return HT.el("div.field", null, [HT.el("label", { text: t(label) }), el]); }
  function act(btn, request, okMsg, done) {
    var label = btn.textContent;
    btn.disabled = true;
    return request().then(function (r) { HT.toast(t(okMsg), "ok"); return done(r); })
      .catch(function (e) { HT.toast(e.message, "bad"); btn.disabled = false; btn.textContent = label; });
  }

  /* ---- page ---- */
  HT.pages.products = {
    render: function (view) {
      var state = { products: [], snapshot: [], q: "", cat: "", status: "", sel: null, creating: false, first: true };
      var wide = function () { return window.matchMedia("(min-width:1100px)").matches; };
      var rowsBox = HT.el("div.ow-rows"), pane = HT.el("div.ow-pane"), count = HT.el("span.ow-count");
      var search = HT.el("input.input", { type: "search", placeholder: t("Zoeken…"), "aria-label": t("Zoeken") });
      var catSel = HT.el("select.input", { "aria-label": t("Categorie") }, [HT.el("option", { value: "", text: t("Alle categorieën") })]
        .concat(CATEGORIES.map(function (c) { return HT.el("option", { value: c[0], text: t(c[1]) }); })));
      var statusSel = HT.el("select.input", { "aria-label": t("Status") }, [["", "Alle"], ["active", "Actief"], ["inactive", "Niet actief"]]
        .map(function (o) { return HT.el("option", { value: o[0], text: t(o[1]) }); }));
      var statsBox = HT.el("div");
      var visibility = HT.el("input", { type: "checkbox", "aria-describedby": "shopVisibilityHint" });
      var addBtn = HT.can("site.save") ? HT.el("button.btn.btn-primary.btn-sm", { type: "button", text: t("+ Product"), onclick: function () { openEditor(null); } }) : null;

      var left = HT.el("aside.card.ow-list", null, [
        HT.el("div.ow-head", null, [
          HT.el("h2", { html: HT.icon("box", 20) + "<span>" + esc(t("Producten")) + "</span>" }), count, addBtn,
          HT.el("button.btn.btn-sm", { type: "button", title: t("Vernieuwen"), "aria-label": t("Vernieuwen"), html: HT.icon("refresh", 15), onclick: function () { load(); } })
        ]),
        HT.el("div.ow-search", null, [search]),
        HT.el("div.grid2", { style: "gap:8px" }, [catSel, statusSel]),
        rowsBox
      ]);
      var visibilityCard = HT.el("section.card", { style: "display:flex;align-items:center;gap:12px;flex-wrap:wrap" }, [
        HT.el("label", { style: "display:flex;align-items:center;gap:10px;font-weight:700;cursor:pointer" }, [visibility, HT.el("span", { text: t("Shop tonen op de website") })]),
        HT.el("span.hint", { id: "shopVisibilityHint", text: t("Uitzetten verbergt de Shop zonder producten te verwijderen."), style: "margin:0" })
      ]);
      visibilityCard.style.cssText = "display:flex;align-items:center;gap:12px 28px;flex-wrap:wrap;margin-bottom:16px";
      statsBox.className = "shop-stats";
      visibilityCard.appendChild(statsBox);
      view.appendChild(visibilityCard);
      view.appendChild(HT.el("div.ow", null, [left, pane]));
      placeholder();
      HT.api(VISIBILITY).then(function (r) { visibility.checked = r.enabled !== false; }).catch(function (e) { HT.toast(e.message, "bad"); });

      search.addEventListener("input", function () { state.q = search.value.trim(); paint(); });
      catSel.addEventListener("change", function () { state.cat = catSel.value; paint(); });
      statusSel.addEventListener("change", function () { state.status = statusSel.value; paint(); });
      visibility.addEventListener("change", function () {
        var wanted = visibility.checked;
        HT.api(VISIBILITY, { method: "PUT", body: { enabled: wanted } }).then(function (r) {
          visibility.checked = r.enabled !== false;
          HT.toast(t(visibility.checked ? "Shop staat aan." : "Shop staat uit."), "ok");
        }).catch(function (e) { visibility.checked = !wanted; HT.toast(e.message, "bad"); });
      });

      function placeholder() {
        pane.textContent = "";
        pane.appendChild(HT.el("div.card.ow-empty", null, [HT.el("p.empty", { text: t("Selecteer een product om het te bewerken.") })]));
      }
      function paintStats() {
        var all = state.products, active = all.filter(function (p) { return p.active !== false; });
        /* Same threshold as the Voorraad page ("op of onder 2 stuks"). */
        var low = active.filter(function (p) { var s = stats(p).stock; return s > 0 && s <= 2; }).length;
        var check = all.filter(function (p) { return issues(p).length > 0; }).length;
        var out = active.filter(function (p) { return stats(p).stock <= 0; }).length;
        statsBox.textContent = "";
        [["Producten", all.length], ["Actief op website", active.length], ["Lage voorraad", low], ["Uitverkocht", out], ["Te controleren", check]].forEach(function (x) {
          statsBox.appendChild(HT.el("div", null, [HT.el("span.hint", { text: t(x[0]), style: "margin:0;display:block" }), HT.el("strong", { text: String(x[1]), style: "font-size:20px" })]));
        });
      }
      function paint() {
        paintStats();
        var rows = state.products.filter(function (p) { return matches(p, state.q, state.cat, state.status); });
        count.textContent = String(state.products.length);
        rowsBox.textContent = "";
        if (!state.products.length) { rowsBox.appendChild(HT.el("p.empty", { text: t("Nog geen producten in de Shop.") })); return; }
        if (!rows.length) { rowsBox.appendChild(HT.el("p.empty", { text: t("Geen producten gevonden.") })); return; }
        rows.forEach(function (p) {
          var s = stats(p), img = (p.images || []).filter(Boolean)[0];
          var price = s.min == null ? "—" : (s.min === s.max ? HT.money(s.min) : HT.money(s.min) + " – " + HT.money(s.max));
          var r = HT.el("button.ow-row" + (String(state.sel) === String(p.id) ? ".on" : ""), { type: "button", "data-id": p.id, onclick: function () { openEditor(p); } });
          r.innerHTML = '<span class="no">' + (img ? '<img src="' + esc(img) + '" alt="" style="width:36px;height:36px;object-fit:cover;border-radius:8px">' : "—") + "</span>" +
            '<span class="who"><strong>' + esc(p.name || "—") + "</strong><small>" + esc(categoryLabel(p.category)) + " · " + esc(t("Voorraad")) + " " + s.stock + "</small></span>" +
            '<span class="amt">' + esc(price) + "</span>" +
            '<span class="st">' + HT.pill(p.active === false ? "Niet actief" : "Actief", p.active === false ? "mut" : "ok") +
            (issues(p).length ? HT.pill("⚠ " + issues(p).length + " " + t(issues(p).length === 1 ? "punt" : "punten"), "warn") : "") + "</span>";
          rowsBox.appendChild(r);
        });
      }
      /* Saves the whole catalogue with the snapshot the server compares against. */
      function persist(products) {
        return HT.api(SAVE, {
          method: "PUT",
          headers: { "X-Homs-Admin-Section": "shop" },
          body: { shopProducts: products, expectedShopProducts: state.snapshot }
        }).then(function () {
          state.products = products;
          state.snapshot = clone(products);
        }).catch(function (e) {
          if (e.status === 409) load();
          throw e;
        });
      }
      function openEditor(source) {
        state.sel = source ? source.id : null;
        state.creating = !source;
        paint();
        if (wide()) { showPane(source); return; }
        var dr = HT.drawer(source ? (source.name || t("Product")) : t("Nieuw product"), function () { state.sel = null; state.creating = false; paint(); });
        dr.body.appendChild(editorView(source, function () { dr.close(); }));
      }
      function showPane(source) {
        pane.textContent = "";
        pane.appendChild(editorView(source, function () { /* list refreshes in place */ }));
      }
      function load() {
        rowsBox.textContent = "";
        rowsBox.appendChild(HT.el("p.empty", { text: t("Laden…") }));
        return HT.api(CATALOG).then(function (r) {
          state.products = Array.isArray(r.shopProducts) ? r.shopProducts : [];
          state.snapshot = clone(state.products);
          paint();
          if (state.first && wide() && state.products.length) { state.first = false; openEditor(state.products[0]); }
          state.first = false;
        }).catch(function (e) {
          rowsBox.textContent = "";
          rowsBox.appendChild(HT.el("p.empty", { text: e.message }));
        });
      }

      /* Editor for one product (or a new one). The draft is a copy until Opslaan. */
      function editorView(source, done) {
        var isNew = !source;
        var draft = source ? clone(source) : newProduct();
        while (!Array.isArray(draft.images)) draft.images = [];
        while (draft.images.length < 4) draft.images.push("");
        var pending = 0;

        var f = {
          name: HT.el("input.input", { type: "text", maxlength: "160" }),
          brand: HT.el("select.input", null, [HT.el("option", { value: "", text: t("Kies een merk") })].concat(BRANDS.map(function (b) { return HT.el("option", { value: b, text: b === "Universeel" ? t("Universeel (past op meerdere merken)") : b }); }))),
          deviceModel: HT.el("input.input", { type: "text", maxlength: "120", list: "htModelList", placeholder: t("Bijv. iPhone 13 Pro") }),
          videoUrl: HT.el("input.input", { type: "url", maxlength: "300", placeholder: "https://" }),
          description: HT.el("textarea.input", { rows: "4", maxlength: "2000" }),
          category: HT.el("select.input", null, CATEGORIES.map(function (c) { return HT.el("option", { value: c[0], text: t(c[1]), selected: c[0] === draft.category }); })),
          active: HT.el("input", { type: "checkbox", checked: draft.active !== false }),
          videoEnabled: HT.el("input", { type: "checkbox", checked: draft.videoEnabled === true })
        };
        /* An old free-text brand that is not in the list stays selectable so nothing is lost. */
        if (draft.brand && BRANDS.indexOf(draft.brand) < 0) f.brand.appendChild(HT.el("option", { value: draft.brand, text: draft.brand }));
        var modelList = HT.el("datalist", { id: "htModelList" }, MODELS.map(function (m) { return HT.el("option", { value: m }); }));
        f.name.value = draft.name || ""; f.brand.value = draft.brand || ""; f.deviceModel.value = draft.deviceModel || "";
        f.videoUrl.value = draft.videoUrl || ""; f.description.value = draft.description || "";
        f.name.addEventListener("input", function () { draft.name = f.name.value; });
        f.brand.addEventListener("change", function () { draft.brand = f.brand.value; paintCheck(); });
        f.deviceModel.addEventListener("input", function () { draft.deviceModel = f.deviceModel.value; });
        f.deviceModel.addEventListener("change", function () { draft.deviceModel = f.deviceModel.value = normalizeModel(f.deviceModel.value); paintCheck(); });
        f.name.addEventListener("change", paintCheck);
        f.description.addEventListener("change", paintCheck);
        f.videoUrl.addEventListener("input", function () { draft.videoUrl = f.videoUrl.value; });
        f.description.addEventListener("input", function () { draft.description = f.description.value; });
        f.category.addEventListener("change", function () { draft.category = f.category.value; });
        f.active.addEventListener("change", function () { draft.active = f.active.checked; });
        f.videoEnabled.addEventListener("change", function () { draft.videoEnabled = f.videoEnabled.checked; });

        /* Check card: lists what is messy about this product, with one-click fixes. */
        var checkBox = HT.el("section.card.prod-check");
        function syncFields() {
          f.name.value = draft.name || "";
          if (draft.brand && !Array.prototype.some.call(f.brand.options, function (o) { return o.value === draft.brand; })) f.brand.appendChild(HT.el("option", { value: draft.brand, text: draft.brand }));
          f.brand.value = draft.brand || ""; f.deviceModel.value = draft.deviceModel || ""; f.description.value = draft.description || "";
        }
        function paintCheck() {
          /* "Alles oplossen" only applies safe fixes; a name/model mismatch needs a human choice. */
          var list = issues(draft), fixable = list.filter(function (i) { return i.fix && !i.confirm; });
          checkBox.textContent = "";
          checkBox.hidden = !list.length;
          if (!list.length) return;
          checkBox.appendChild(HT.el("div.card-head", { style: "margin-bottom:8px" }, [
            HT.el("h3", { text: "⚠ " + t("Controleer dit product") + " (" + list.length + ")" }),
            fixable.length > 0 ? HT.el("button.btn.btn-sm.btn-primary", { type: "button", text: t("Alles oplossen"), onclick: function () {
              fixable.forEach(function (i) { i.fix(draft); }); syncFields(); paintCheck(); HT.toast(t("Aangepast. Klik op Opslaan om het te bewaren."), "ok");
            } }) : null
          ]));
          list.forEach(function (i) {
            checkBox.appendChild(HT.el("div.check-row", null, [
              HT.el("span", { text: t(i.text) }),
              i.fix ? HT.el("button.btn.btn-sm", { type: "button", text: t(i.fixLabel || "Oplossen"), onclick: function () {
                i.fix(draft); syncFields(); paintCheck(); HT.toast(t("Aangepast. Klik op Opslaan om het te bewaren."), "ok");
              } }) : null
            ]));
          });
        }

        var variantsBox = HT.el("div");
        function paintVariants() {
          variantsBox.textContent = "";
          var table = HT.el("table.table.variants");
          table.appendChild(HT.el("thead", null, [HT.el("tr", null, ["Kwaliteit", "SKU", "Prijs (€)", "Voorraad", "Actief", ""].map(function (h) { return HT.el("th", { text: t(h) }); }))]));
          var body = HT.el("tbody");
          draft.variants.forEach(function (v, j) {
            var q = HT.el("input.input", { type: "text", maxlength: "120", "aria-label": t("Kwaliteit") }, null);
            q.value = v.quality || "";
            var sku = HT.el("input.input", { type: "text", maxlength: "60", "aria-label": "SKU" });
            sku.value = v.sku || "";
            var price = HT.el("input.input", { type: "text", inputmode: "decimal", maxlength: "12", "aria-label": t("Prijs") });
            price.value = v.price == null ? "" : v.price;
            var stock = HT.el("input.input", { type: "number", min: "0", step: "1", "aria-label": t("Voorraad") });
            stock.value = v.stock == null ? "" : v.stock;
            var on = HT.el("input", { type: "checkbox", checked: v.active !== false, "aria-label": t("Actief") });
            q.addEventListener("input", function () { v.quality = q.value; });
            sku.addEventListener("input", function () { v.sku = sku.value; });
            price.addEventListener("input", function () { v.price = price.value; });
            stock.addEventListener("input", function () { v.stock = stock.value; });
            on.addEventListener("change", function () { v.active = on.checked; });
            body.appendChild(HT.el("tr", null, [
              HT.el("td", null, [q]), HT.el("td", null, [sku]), HT.el("td", null, [price]), HT.el("td", null, [stock]), HT.el("td", null, [on]),
              HT.el("td", null, [HT.el("button.btn.btn-sm.icon-btn", { type: "button", html: HT.icon("close", 14), title: t("Optie verwijderen"), "aria-label": t("Optie verwijderen"), disabled: draft.variants.length < 2, onclick: function () {
                draft.variants.splice(j, 1); paintVariants();
              } })])
            ]));
          });
          table.appendChild(body);
          variantsBox.appendChild(HT.el("div", { style: "overflow-x:auto" }, [table]));
          variantsBox.appendChild(HT.el("div", { style: "margin-top:8px" }, [HT.el("button.btn.btn-sm", { type: "button", text: t("+ Optie toevoegen"), onclick: function () {
            draft.variants.push({ id: uid("var"), quality: t("Nieuwe kwaliteit"), sku: "", price: "", stock: "0", active: true });
            paintVariants();
          } })]));
        }

        var photosBox = HT.el("div.photo-grid");
        function paintPhotos() {
          photosBox.textContent = "";
          draft.images.slice(0, 4).forEach(function (src, j) {
            var input = HT.el("input", { type: "file", accept: PHOTO_TYPES.join(","), hidden: true, "aria-label": t("Foto") + " " + (j + 1) + " " + t("uploaden") });
            input.addEventListener("change", function () { uploadPhoto(input.files && input.files[0], j); input.value = ""; });
            photosBox.appendChild(HT.el("div", { style: "display:flex;flex-direction:column;gap:6px" }, [
              HT.el("div", { style: "aspect-ratio:1;border:1px dashed var(--line);border-radius:12px;display:grid;place-items:center;overflow:hidden;background:#f7f9fd" }, [
                src ? HT.el("img", { src: src, alt: "", style: "width:100%;height:100%;object-fit:cover" }) : HT.el("span.hint", { text: t("Geen foto"), style: "margin:0" })
              ]),
              HT.el("div", { style: "display:flex;gap:6px;flex-wrap:wrap" }, [
                HT.el("label.btn.btn-sm", { text: src ? t("Vervangen") : t("Uploaden") }, [input]),
                HT.el("button.btn.btn-sm", { type: "button", text: t("Wissen"), disabled: !src, onclick: function () { draft.images[j] = ""; paintPhotos(); } })
              ])
            ]));
          });
        }
        function uploadPhoto(file, j) {
          if (!file) return;
          if (PHOTO_TYPES.indexOf(String(file.type || "").toLowerCase()) < 0) { HT.toast(t("Gebruik een PNG-, JPG-, WebP- of GIF-afbeelding."), "bad"); return; }
          if (file.size > MAX_PHOTO_BYTES) { HT.toast(t("Elke foto mag maximaal 1,2 MB zijn. Verklein de foto en probeer opnieuw."), "bad"); return; }
          var reader = new FileReader();
          pending++;
          reader.onload = function () {
            compressPhoto(String(reader.result || "")).then(function (out) {
              pending--;
              if (out.length > MAX_PHOTO_CHARS) { HT.toast(t("Deze foto is na verkleinen nog te groot. Kies een kleinere foto."), "bad"); return; }
              draft.images[j] = out;
              paintPhotos();
            });
          };
          reader.onerror = function () { pending--; HT.toast(t("De foto kon niet worden gelezen."), "bad"); };
          reader.readAsDataURL(file);
        }

        var save = HT.el("button.btn.btn-primary", { type: "button", text: t("Opslaan"), onclick: function (e) {
          if (pending > 0) { HT.toast(t("Wacht tot de foto is ingelezen voordat je opslaat."), "bad"); return; }
          /* Work on a copy so a failed check leaves the editor exactly as the user left it. */
          var prepared = clone(draft);
          var pool = state.products.filter(function (p) { return p.id !== prepared.id; }).concat([prepared]);
          prepared.variants.forEach(function (v) {
            if (!String(v.sku || "").trim()) v.sku = nextSku(pool, prepared.category);
          });
          var err = validate(prepared, state.products);
          if (err) { HT.toast(t(err), "bad"); return; }
          prepared.price = prepared.variants[0].price;
          prepared.stock = stats(prepared).stock + " stuks";
          var next = isNew ? state.products.concat([prepared]) : state.products.map(function (p) { return p.id === prepared.id ? prepared : p; });
          act(e.currentTarget, function () { return persist(next); }, "Product opgeslagen.", function () {
            state.sel = prepared.id; state.creating = false;
            paint();
            done();
            if (wide()) showPane(prepared);
          });
        } });
        var remove = isNew ? null : HT.el("button.btn.btn-danger", { type: "button", text: t("Product verwijderen"), onclick: function (e) {
          if (!window.confirm(t("Dit product verwijderen uit de Shop?"))) return;
          var next = state.products.filter(function (p) { return p.id !== draft.id; });
          act(e.currentTarget, function () { return persist(next); }, "Product verwijderd.", function () {
            state.sel = null; paint(); done(); if (wide()) placeholder();
          });
        } });

        function section(title, children) {
          var c = HT.el("section.card");
          c.appendChild(HT.el("h3", { text: t(title), style: "margin-bottom:12px" }));
          children.forEach(function (n) { if (n) c.appendChild(n); });
          return c;
        }
        paintVariants();
        paintPhotos();
        paintCheck();
        return HT.el("div.stack", null, [modelList,
          HT.el("div.page-head", { style: "margin-bottom:0" }, [HT.el("div", null, [
            HT.el("h1", { text: isNew ? t("Nieuw product") : (draft.name || t("Product")), style: "font-size:22px" }),
            HT.el("p", { text: categoryLabel(draft.category) })
          ])]),
          checkBox,
          section("Basisgegevens", [HT.el("div.grid2", null, [
            field("Naam", f.name), field("Merk", f.brand), field("Toestelmodel", f.deviceModel), field("Categorie", f.category)
          ]), field("Omschrijving", f.description),
          HT.el("div", { style: "display:flex;gap:18px;flex-wrap:wrap;margin-top:6px" }, [
            HT.el("label", { style: "display:flex;gap:8px;align-items:center" }, [f.active, HT.el("span", { text: t("Actief op de website") })]),
            HT.el("label", { style: "display:flex;gap:8px;align-items:center" }, [f.videoEnabled, HT.el("span", { text: t("Video tonen") })])
          ]),
          draft.videoEnabled ? field("Video-URL (https)", f.videoUrl) : null]),
          section("Kwaliteit, prijs en voorraad", [
            HT.el("p.hint", { text: t("De eerste optie bepaalt de prijs in de lijst. De voorraad is het totaal van alle opties."), style: "margin:0 0 10px" }),
            variantsBox
          ]),
          section("Foto's", [
            HT.el("p.hint", { text: t("Maximaal vier foto's, elk maximaal 1,2 MB. Grote foto's worden automatisch verkleind."), style: "margin:0 0 10px" }),
            photosBox
          ]),
          HT.el("div", { style: "display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between" }, [
            HT.el("div", { style: "display:flex;gap:10px" }, [save]),
            remove
          ])
        ]);
      }

      load();
    }
  };
})();
