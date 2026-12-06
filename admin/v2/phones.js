/* HOMS TECH admin v2: Telefoons & prijzen — the phones sold on the website.
 * Reads /api/admin/site-data/phones. Saves one phone at a time through
 * PUT /api/site (section "phones", single-product patch); deleting a phone
 * saves the catalogue without it (photos of the others are preserved by the server). */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var API = "/api/admin/site-data/phones";
  var BRANDS = ["Apple", "Samsung", "Google", "Xiaomi", "OnePlus", "Overige"];
  var COND_DEFAULT = ["Zo goed als nieuw", "Licht gebruikt", "Zichtbaar gebruikt"];

  var CSS = [
    ".ph-tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}",
    ".ph-tools .input{flex:1;min-width:200px}",
    ".ph-chips{display:flex;gap:6px;flex-wrap:wrap}",
    ".ph-chip{border:1px solid var(--line);background:#fff;border-radius:999px;padding:7px 13px;font:inherit;font-size:13px;font-weight:650;color:#334155;cursor:pointer}",
    ".ph-chip.on{background:var(--ink);border-color:var(--ink);color:#fff}",
    ".ph-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}",
    ".ph-card{display:flex;gap:12px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px;cursor:pointer;text-align:start;font:inherit;color:var(--ink);width:100%}",
    ".ph-card:hover{border-color:#bcd3ea;box-shadow:0 4px 14px rgba(15,23,42,.06)}",
    ".ph-card.off{opacity:.6}",
    ".ph-img{width:64px;height:64px;border-radius:12px;background:#f1f5f9;display:flex;align-items:center;justify-content:center;flex:0 0 auto;overflow:hidden;color:#94a3b8}",
    ".ph-img img{width:100%;height:100%;object-fit:contain}",
    ".ph-mid{flex:1;min-width:0}",
    ".ph-mid strong{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".ph-mid small{display:block;color:var(--mut);font-size:12.5px;margin-top:1px}",
    ".ph-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}",
    ".ph-pill{font-size:11.5px;font-weight:750;border-radius:999px;padding:2px 8px;background:#f1f5f9;color:#475569}",
    ".ph-pill.ok{background:#dcfce7;color:#166534}.ph-pill.low{background:#fef3c7;color:#92400e}.ph-pill.bad{background:#fee2e2;color:#991b1b}",
    ".ph-bar{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:10px;background:rgba(244,247,251,.96);backdrop-filter:blur(6px);padding:10px 0;margin:-6px 0 8px;flex-wrap:wrap}",
    ".ph-bar h1{margin:0;font-size:20px;flex:1;min-width:140px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".ph-sec{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px;margin-bottom:12px}",
    ".ph-sec>h2{margin:0 0 4px;font-size:16px}",
    ".ph-sec>p.hint{margin:0 0 12px;color:var(--mut);font-size:13px}",
    ".ph-f{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}",
    ".ph-tags{display:flex;gap:6px;flex-wrap:wrap;align-items:center}",
    ".ph-tag{display:inline-flex;align-items:center;gap:6px;background:#eef4ff;color:#1e3a8a;border-radius:999px;padding:5px 6px 5px 12px;font-size:13px;font-weight:650}",
    ".ph-tag button{border:0;background:#dbe6ff;color:#1e3a8a;width:22px;height:22px;border-radius:50%;cursor:pointer;font-size:14px;line-height:1}",
    ".ph-tag-in{display:flex;gap:6px;margin-top:8px}",
    ".ph-tag-in input{max-width:220px}",
    ".ph-group{margin-bottom:14px}.ph-group>b{display:block;font-size:13px;margin-bottom:6px;color:#334155}",
    ".ph-photos{display:flex;gap:8px;flex-wrap:wrap;align-items:center}",
    ".ph-ph{position:relative;width:78px;height:78px;border:1px solid var(--line);border-radius:12px;background:#f8fafc;overflow:hidden}",
    ".ph-ph img{width:100%;height:100%;object-fit:contain}",
    ".ph-ph button{position:absolute;top:3px;right:3px;border:0;background:rgba(15,23,42,.7);color:#fff;width:22px;height:22px;border-radius:50%;cursor:pointer;font-size:13px;line-height:1}",
    ".ph-ph.ph-main::after{content:'Hoofdfoto';position:absolute;left:0;right:0;bottom:0;background:rgba(37,99,235,.9);color:#fff;font-size:10px;font-weight:700;text-align:center;padding:2px 0}",
    ".ph-add{width:78px;height:78px;border:1.5px dashed #cbd5e1;border-radius:12px;background:#fff;color:#64748b;font:inherit;font-size:12px;font-weight:650;cursor:pointer}",
    ".ph-matrix{width:100%;border-collapse:separate;border-spacing:0 6px}",
    ".ph-matrix th{font-size:12px;color:var(--mut);font-weight:700;text-align:start;padding:0 4px}",
    ".ph-matrix td{padding:0 4px}",
    ".ph-matrix input{width:100%;min-width:76px}",
    ".ph-scroll{overflow-x:auto}",
    ".ph-acc{border:1px solid var(--line);border-radius:12px;margin-bottom:8px;overflow:hidden}",
    ".ph-acc>summary{list-style:none;cursor:pointer;padding:11px 14px;display:flex;align-items:center;gap:8px;font-weight:700;font-size:14px;background:#fafcff}",
    ".ph-acc>summary::-webkit-details-marker{display:none}",
    ".ph-acc>summary small{color:var(--mut);font-weight:600;margin-inline-start:auto}",
    ".ph-vrow{display:grid;grid-template-columns:minmax(120px,1.4fr) minmax(80px,1fr) minmax(70px,.8fr) auto;gap:8px;align-items:center;padding:8px 14px;border-top:1px solid var(--line)}",
    ".ph-vrow span{font-size:13px}",
    ".ph-vrow.off span{color:#94a3b8;text-decoration:line-through}",
    ".ph-sw{position:relative;width:40px;height:24px;flex:0 0 auto}",
    ".ph-sw input{opacity:0;width:0;height:0;position:absolute}",
    ".ph-sw i{position:absolute;inset:0;border-radius:999px;background:#cbd5e1;transition:.15s;cursor:pointer}",
    ".ph-sw i::after{content:'';position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:.15s}",
    ".ph-sw input:checked+i{background:#16a34a}.ph-sw input:checked+i::after{transform:translateX(16px)}",
    "[dir=rtl] .ph-sw input:checked+i::after{transform:translateX(-16px)}[dir=rtl] .ph-sw i::after{left:auto;right:3px}",
    ".ph-xrow{display:grid;grid-template-columns:minmax(120px,1fr) 110px auto auto;gap:8px;align-items:center;margin-bottom:8px}",
    ".ph-note{font-size:12.5px;color:var(--mut);margin:6px 0 0}",
    ".ph-danger{border-color:#fecaca}",
    "@media (max-width:640px){.ph-vrow{grid-template-columns:1fr 1fr 1fr auto;padding:8px 10px}.ph-vrow span{grid-column:1/-1}.ph-xrow{grid-template-columns:1fr 90px auto auto}}"
  ].join("\n");
  function ensureCss() {
    if (document.getElementById("ph-css")) return;
    document.head.appendChild(HT.el("style", { id: "ph-css", text: CSS }));
  }

  function labels(list) { return (Array.isArray(list) ? list : []).filter(function (o) { return o && o.label && o.active !== false && o.enabled !== false; }).map(function (o) { return String(o.label); }); }
  function opt(label, extra) { return Object.assign({ label: label, active: true, enabled: true, available: true, priceDelta: 0, image: "", description: "" }, extra || {}); }
  function key(c, col, s) { return [c || "", col || "", s || ""].join("\u0001"); }
  function num(v) { var n = Number(v); return v === "" || v == null || !isFinite(n) ? null : n; }
  function firstPhoto(p) {
    var g = p.colorGalleryImages || {};
    for (var c in g) if (Array.isArray(g[c]) && g[c].filter(Boolean)[0]) return g[c].filter(Boolean)[0];
    var ci = p.colorImages || {};
    for (var c2 in ci) if (ci[c2]) return ci[c2];
    var o = (p.colorOptions || []).filter(function (x) { return x && x.image; })[0];
    if (o) return o.image;
    return (p.images || []).filter(Boolean)[0] || "";
  }
  function stockTotal(p) {
    return (p.variantPrices || []).reduce(function (s, r) { var q = Number(r && r.stock); return s + (r && r.active !== false && q > 0 ? Math.floor(q) : 0); }, 0);
  }
  function minPrice(p) {
    var ps = (p.variantPrices || []).filter(function (r) { return r && r.active !== false && r.available !== false && Number(r.price) > 0; }).map(function (r) { return Number(r.price); });
    return ps.length ? Math.min.apply(null, ps) : null;
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function size(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.round(n / 1024) + " kB"; }

  HT.pages.phones = {
    render: function (view) {
      ensureCss();
      var data = null, phones = [], query = "", brand = "Alle", dirty = false;

      function api(method, body) {
        return HT.api("/api/site", { method: method, body: body, headers: { "X-Homs-Admin-Section": "phones" } });
      }
      function sharedData() {
        return { phoneFolders: data.phoneFolders || [], globalConditionDetails: data.globalConditionDetails || [], globalConditionOverviewImage: data.globalConditionOverviewImage || "" };
      }
      window.addEventListener("beforeunload", function (e) { if (dirty && view.isConnected) { e.preventDefault(); e.returnValue = ""; } });

      /* ---------- list ---------- */
      function paintList() {
        dirty = false;
        view.textContent = "";
        view.appendChild(HT.el("div.page-head", null, [
          HT.el("div", null, [HT.el("h1", { text: t("Telefoons & prijzen") }), HT.el("p", { text: t("De telefoons die je op de website verkoopt: uitvoeringen, foto's, prijzen en voorraad.") })]),
          HT.el("div.rb-head-actions", null, [HT.el("button.btn.btn-primary", { type: "button", html: HT.icon("plus", 16) + "<span>" + esc(t("Telefoon toevoegen")) + "</span>", onclick: function () { openEditor(-1); } })])
        ]));
        var search = HT.el("input.input", { type: "search", value: query, placeholder: t("Zoek op model…"), "aria-label": t("Zoeken") });
        var chips = HT.el("div.ph-chips");
        var grid = HT.el("div.ph-grid");
        view.appendChild(HT.el("div.ph-tools", null, [search, chips]));
        view.appendChild(grid);
        var brands = ["Alle"].concat(BRANDS.filter(function (b) { return phones.some(function (p) { return (p.brand || "Overige") === b; }); }));
        function paint() {
          chips.textContent = "";
          brands.forEach(function (b) { chips.appendChild(HT.el("button.ph-chip" + (brand === b ? ".on" : ""), { type: "button", text: t(b), onclick: function () { brand = b; paint(); } })); });
          grid.textContent = "";
          var rows = phones.map(function (p, i) { return [p, i]; }).filter(function (x) {
            var p = x[0];
            if (brand !== "Alle" && (p.brand || "Overige") !== brand) return false;
            return !query || String(p.name || "").toLowerCase().indexOf(query) > -1;
          });
          if (!rows.length) { grid.appendChild(HT.el("p.empty", { text: phones.length ? t("Geen telefoons gevonden.") : t("Nog geen telefoons. Voeg je eerste telefoon toe.") })); return; }
          rows.forEach(function (x) {
            var p = x[0], i = x[1], img = firstPhoto(p), st = stockTotal(p), mp = minPrice(p);
            var stock = st === 0 ? HT.el("span.ph-pill.bad", { text: t("Uitverkocht") }) : st <= 3 ? HT.el("span.ph-pill.low", { text: t("Laag") + " · " + st }) : HT.el("span.ph-pill.ok", { text: t("Op voorraad") + " · " + st });
            grid.appendChild(HT.el("button.ph-card" + (p.active === false ? ".off" : ""), { type: "button", onclick: function () { openEditor(i); } }, [
              HT.el("span.ph-img", { html: img ? '<img alt="" loading="lazy" src="' + esc(img) + '">' : HT.icon("phone", 26) }),
              HT.el("span.ph-mid", null, [
                HT.el("strong", { text: p.name || t("Zonder naam") }),
                HT.el("small", { text: (p.brand || "") + " · " + labels(p.colorOptions).length + " " + t("kleuren") + " · " + labels(p.storageOptions).join(", ") }),
                HT.el("span.ph-row", null, [stock, mp != null ? HT.el("span.ph-pill", { text: t("vanaf") + " " + HT.money(mp, 0) }) : HT.el("span.ph-pill.bad", { text: t("Geen prijs") }), p.active === false ? HT.el("span.ph-pill", { text: t("Offline") }) : null])
              ])
            ]));
          });
        }
        search.addEventListener("input", function () { query = search.value.trim().toLowerCase(); paint(); });
        paint();
      }

      /* ---------- editor ---------- */
      function openEditor(index) {
        var isNew = index < 0;
        var original = isNew ? null : phones[index];
        var p = isNew ? {
          id: "phone-" + Date.now().toString(36), name: "", brand: "Apple", category: "Smartphones", active: true, warranty: "12 maanden", subtitle: "", description: "", sku: "",
          price: "", storage: "", color: "", condition: COND_DEFAULT[0], stock: 0, stockStatus: "available", pricingMode: "variant",
          images: ["", "", "", ""], colorImages: {}, colorGalleryImages: {}, colorGallery: {}, galleryImages: [], variantImages: {}, specifications: [],
          colorOptions: [], storageOptions: [], conditionOptions: COND_DEFAULT.map(function (c) { return opt(c, { basePrice: 0 }); }), variantPrices: [],
          batteryOptions: [opt("Standaard"), opt("Nieuw (100%)", { priceDelta: 30 })],
          vatOptions: [opt("Zonder BTW")], tradeInOptions: [opt("Nee")]
        } : clone(original);
        var identity = isNew ? null : { name: original.name || "", brand: original.brand || "" };
        ["colorOptions", "storageOptions", "conditionOptions", "variantPrices", "batteryOptions", "vatOptions", "tradeInOptions"].forEach(function (k) { if (!Array.isArray(p[k])) p[k] = []; });
        ["colorImages", "colorGalleryImages"].forEach(function (k) { if (!p[k] || typeof p[k] !== "object" || Array.isArray(p[k])) p[k] = {}; });
        delete p.setupWizard; delete p.setupStep; delete p.setupDone; delete p.setupColors; delete p.setupStorages; delete p.setupConditions;
        p.pricingMode = "variant";
        dirty = isNew;

        view.textContent = "";
        var state = HT.el("small.rb-state", { text: isNew ? t("Nog niet opgeslagen") : t("Alles opgeslagen") });
        var saveBtn = HT.el("button.btn.btn-primary", { type: "button", html: HT.icon("check", 16) + "<span>" + esc(t("Opslaan")) + "</span>" });
        function mark() { dirty = true; state.textContent = t("Niet opgeslagen wijzigingen"); state.className = "rb-state warn"; }
        var title = HT.el("h1", { text: p.name || t("Nieuwe telefoon") });
        view.appendChild(HT.el("div.ph-bar", null, [
          HT.el("button.btn.btn-sm", { type: "button", "aria-label": t("Terug"), html: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>', onclick: function () {
            if (dirty && !window.confirm(t("Wijzigingen niet opslaan en terug naar de lijst?"))) return;
            paintList();
          } }),
          title, HT.el("div.rb-save", null, [state, saveBtn])
        ]));
        function sec(h, hint, kids) { return HT.el("section.ph-sec", null, [HT.el("h2", { text: t(h) }), hint ? HT.el("p.hint", { text: t(hint) }) : null].concat(kids)); }
        function field(label, input, hint) { return HT.el("label.field", null, [HT.el("span", { text: t(label) }), input, hint ? HT.el("small.hint", { text: t(hint) }) : null]); }
        function text(k, ph, onChange) {
          var el = HT.el("input.input", { value: p[k] == null ? "" : p[k], placeholder: ph ? t(ph) : "" });
          el.addEventListener("input", function () { p[k] = el.value; mark(); onChange && onChange(); });
          return el;
        }
        function sw(checked, onChange) {
          var inp = HT.el("input", { type: "checkbox" }); inp.checked = !!checked;
          inp.addEventListener("change", function () { onChange(inp.checked); mark(); });
          return HT.el("label.ph-sw", null, [inp, HT.el("i")]);
        }

        /* 1. Basis */
        var brandSel = HT.el("select.input", null, BRANDS.map(function (b) { return HT.el("option", { value: b, text: t(b), selected: (p.brand || "Apple") === b }); }));
        if (BRANDS.indexOf(p.brand) < 0 && p.brand) brandSel.appendChild(HT.el("option", { value: p.brand, text: p.brand, selected: true }));
        brandSel.addEventListener("change", function () { p.brand = brandSel.value; mark(); });
        var desc = HT.el("textarea.input", { rows: 4, placeholder: t("Korte omschrijving voor op de productpagina (optioneel)") }); desc.value = p.description || "";
        desc.addEventListener("input", function () { p.description = desc.value; mark(); });
        view.appendChild(sec("Basisgegevens", null, [
          HT.el("div.ph-f", null, [
            field("Naam / model", text("name", "Bijv. iPhone 13", function () { title.textContent = p.name || t("Nieuwe telefoon"); })),
            field("Merk", brandSel),
            field("Garantie", text("warranty", "12 maanden")),
            field("Categorie", text("category", "Smartphones")),
            field("Ondertitel (optioneel)", text("subtitle", "")),
            HT.el("label.field", null, [HT.el("span", { text: t("Zichtbaar op de website") }), HT.el("div", { style: "display:flex;align-items:center;gap:10px;min-height:42px" }, [sw(p.active !== false, function (v) { p.active = v; }), HT.el("small.hint", { text: t("Uit = verborgen voor klanten") })])])
          ]),
          field("Omschrijving", desc)
        ]));

        /* 2. Uitvoeringen */
        var optBox = HT.el("div");
        var photoSec = HT.el("div"), priceSec = HT.el("div"), variantSec = HT.el("div");
        function tagEditor(k, label, ph) {
          var wrap = HT.el("div.ph-group");
          function paint() {
            wrap.textContent = "";
            var tags = HT.el("div.ph-tags");
            p[k].forEach(function (o, i) {
              if (!o || !o.label) return;
              tags.appendChild(HT.el("span.ph-tag", null, [o.label, HT.el("button", { type: "button", "aria-label": t("Verwijderen"), text: "×", onclick: function () {
                var used = p.variantPrices.some(function (r) { return (k === "colorOptions" ? r.color : k === "storageOptions" ? r.storage : r.condition) === o.label && Number(r.stock) > 0; });
                if (used && !window.confirm(t("Er is nog voorraad voor deze keuze. Toch verwijderen?"))) return;
                p[k].splice(i, 1);
                if (k === "colorOptions") { delete p.colorImages[o.label]; delete p.colorGalleryImages[o.label]; }
                rebuild(); mark(); paint(); repaintAll();
              } })]));
            });
            var inp = HT.el("input.input", { placeholder: t(ph) });
            function add() {
              var v = inp.value.trim(); if (!v) return;
              if (p[k].some(function (o) { return o && String(o.label).toLowerCase() === v.toLowerCase(); })) { HT.toast(t("Bestaat al."), "bad"); return; }
              p[k].push(opt(v, k === "conditionOptions" ? { basePrice: 0 } : null));
              inp.value = ""; rebuild(); mark(); paint(); repaintAll();
            }
            inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); add(); } });
            wrap.append(HT.el("b", { text: t(label) }), tags, HT.el("div.ph-tag-in", null, [inp, HT.el("button.btn.btn-sm", { type: "button", html: HT.icon("plus", 14) + "<span>" + esc(t("Toevoegen")) + "</span>", onclick: add })]));
          }
          paint();
          return wrap;
        }
        optBox.append(tagEditor("colorOptions", "Kleuren", "Bijv. Zwart"), tagEditor("storageOptions", "Geheugen", "Bijv. 128 GB"), tagEditor("conditionOptions", "Conditie", "Bijv. Zo goed als nieuw"));
        view.appendChild(sec("Uitvoeringen", "Kleuren, geheugen en condities. Elke combinatie krijgt hieronder een eigen prijs en voorraad.", [optBox]));

        /* keep variantPrices = conditions × colors × storages */
        function rebuild() {
          var cs = labels(p.conditionOptions), cols = labels(p.colorOptions), sts = labels(p.storageOptions);
          var old = {}; p.variantPrices.forEach(function (r) { old[key(r.condition, r.color, r.storage)] = r; });
          var rows = [];
          cs.forEach(function (c) { cols.forEach(function (col) { sts.forEach(function (s) {
            var prev = old[key(c, col, s)];
            if (prev) { rows.push(prev); return; }
            var same = p.variantPrices.filter(function (r) { return r.condition === c && r.storage === s && Number(r.price) > 0; })[0];
            rows.push({ condition: c, color: col, storage: s, price: same ? same.price : "", stock: 0, active: true, available: true, images: ["", "", "", ""] });
          }); }); });
          p.variantPrices = rows;
        }

        /* 3. Foto's per kleur */
        function paintPhotos() {
          photoSec.textContent = "";
          var cols = labels(p.colorOptions);
          var body = cols.length ? cols.map(function (col) {
            var list = (p.colorGalleryImages[col] || []).filter(Boolean);
            if (!list.length && p.colorImages[col]) list = [p.colorImages[col]];
            var row = HT.el("div.ph-photos");
            function commit() {
              var clean = list.filter(Boolean).slice(0, 4);
              p.colorGalleryImages[col] = clean;
              if (clean[0]) p.colorImages[col] = clean[0]; else delete p.colorImages[col];
              p.colorOptions.forEach(function (o) { if (o && o.label === col) o.image = clean[0] || ""; });
              mark(); paintPhotos();
            }
            list.forEach(function (src, i) {
              row.appendChild(HT.el("div.ph-ph" + (i === 0 ? ".ph-main" : ""), { title: i ? t("Klik om hoofdfoto te maken") : "" }, [
                HT.el("img", { src: src, alt: col, onclick: function () { if (!i) return; list.unshift(list.splice(i, 1)[0]); commit(); } }),
                HT.el("button", { type: "button", "aria-label": t("Foto verwijderen"), text: "×", onclick: function () { list.splice(i, 1); commit(); } })
              ]));
            });
            if (list.length < 4) {
              var pick = HT.el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", multiple: true, hidden: true });
              pick.addEventListener("change", function () {
                var files = Array.prototype.slice.call(pick.files, 0, 4 - list.length);
                Promise.all(files.map(function (f) { return HT.compressImage(f); })).then(function (urls) { urls.forEach(function (u) { list.push(u); }); commit(); })
                  .catch(function (e) { HT.toast(e.message, "bad"); });
              });
              row.append(pick, HT.el("button.ph-add", { type: "button", text: "+ " + t("Foto"), onclick: function () { pick.click(); } }));
            }
            return HT.el("div.ph-group", null, [HT.el("b", { text: col + " · " + list.length + "/4" }), row]);
          }) : [HT.el("p.ph-note", { text: t("Voeg eerst kleuren toe.") })];
          photoSec.appendChild(sec("Foto's per kleur", "Maximaal 4 foto's per kleur. De eerste foto is de hoofdfoto; klik op een andere foto om die eerst te zetten.", body));
        }

        /* 4. Prijzen: one price per geheugen × conditie (for all colours) */
        function paintPrices() {
          priceSec.textContent = "";
          var cs = labels(p.conditionOptions), sts = labels(p.storageOptions);
          if (!cs.length || !sts.length || !labels(p.colorOptions).length) {
            priceSec.appendChild(sec("Prijzen", null, [HT.el("p.ph-note", { text: t("Voeg kleuren, geheugen en condities toe om prijzen in te vullen.") })]));
            return;
          }
          var table = HT.el("table.ph-matrix");
          table.appendChild(HT.el("thead", null, [HT.el("tr", null, [HT.el("th", { text: t("Geheugen") })].concat(cs.map(function (c) { return HT.el("th", { text: t(c) }); })))]));
          var tb = HT.el("tbody");
          sts.forEach(function (s) {
            tb.appendChild(HT.el("tr", null, [HT.el("td", null, [HT.el("strong", { text: s })])].concat(cs.map(function (c) {
              var rows = p.variantPrices.filter(function (r) { return r.condition === c && r.storage === s; });
              var vals = rows.map(function (r) { return num(r.price); });
              var same = vals.every(function (v) { return v === vals[0]; });
              var inp = HT.el("input.input", { type: "number", min: "0", step: "1", inputmode: "decimal", value: same && vals[0] != null ? vals[0] : "", placeholder: same ? "€" : t("verschilt"), "aria-label": s + " · " + c });
              inp.addEventListener("input", function () { var v = num(inp.value); rows.forEach(function (r) { r.price = v == null ? "" : v; }); mark(); paintVariants(); });
              return HT.el("td", null, [inp]);
            }))));
          });
          table.appendChild(tb);
          priceSec.appendChild(sec("Prijzen", "Eén prijs per geheugen en conditie, voor alle kleuren tegelijk. Een afwijkende prijs voor één kleur zet je hieronder.", [HT.el("div.ph-scroll", null, [table])]));
        }

        /* 5. Voorraad per uitvoering */
        function paintVariants() {
          var open = {};
          variantSec.querySelectorAll("details[open]").forEach(function (d) { open[d.getAttribute("data-col")] = 1; });
          variantSec.textContent = "";
          var cols = labels(p.colorOptions);
          if (!p.variantPrices.length) return;
          var total = HT.el("strong", { text: String(stockTotal(p)) });
          var body = cols.map(function (col) {
            var rows = p.variantPrices.filter(function (r) { return r.color === col; });
            var sum = rows.reduce(function (s, r) { return s + (r.active !== false && Number(r.stock) > 0 ? Number(r.stock) : 0); }, 0);
            var d = HT.el("details.ph-acc", { "data-col": col, open: open[col] ? true : null }, [HT.el("summary", null, [col, HT.el("small", { text: t("Voorraad") + ": " + sum })])]);
            rows.forEach(function (r) {
              var row = HT.el("div.ph-vrow" + (r.active === false || r.available === false ? ".off" : ""));
              var price = HT.el("input.input", { type: "number", min: "0", step: "1", value: num(r.price) == null ? "" : r.price, placeholder: "€", "aria-label": t("Prijs") });
              price.addEventListener("input", function () { var v = num(price.value); r.price = v == null ? "" : v; mark(); });
              price.addEventListener("change", paintPrices);
              var stock = HT.el("input.input", { type: "number", min: "0", step: "1", value: r.stock == null ? 0 : r.stock, "aria-label": t("Voorraad") });
              stock.addEventListener("input", function () { r.stock = Math.max(0, Math.floor(Number(stock.value) || 0)); mark(); total.textContent = String(stockTotal(p)); });
              stock.addEventListener("change", paintVariants);
              row.append(HT.el("span", { text: r.storage + " · " + t(r.condition) }), price, stock, sw(r.active !== false && r.available !== false, function (v) { r.active = v; r.available = v; row.classList.toggle("off", !v); }));
              d.appendChild(row);
            });
            return d;
          });
          variantSec.appendChild(sec("Voorraad per uitvoering", "Per kleur: prijs, voorraad en of de uitvoering te koop is.", [HT.el("p.ph-note", { style: "margin:0 0 10px" }, [t("Totale voorraad") + ": ", total])].concat(body)));
        }

        function repaintAll() { paintPhotos(); paintPrices(); paintVariants(); }
        view.append(photoSec, priceSec, variantSec);

        /* 6. Extra keuzes */
        function extraList(k, h, hint, deltaLabel) {
          var box = HT.el("div");
          function paint() {
            box.textContent = "";
            p[k].forEach(function (o, i) {
              var lab = HT.el("input.input", { value: o.label || "", "aria-label": t("Naam") });
              lab.addEventListener("input", function () { o.label = lab.value; mark(); });
              var d = HT.el("input.input", { type: "number", step: "1", value: o.priceDelta || 0, "aria-label": t(deltaLabel) });
              d.addEventListener("input", function () { o.priceDelta = Number(d.value) || 0; mark(); });
              box.appendChild(HT.el("div.ph-xrow", null, [lab, d, sw(o.active !== false, function (v) { o.active = v; o.enabled = v; o.available = v; }),
                HT.el("button.btn.btn-sm.btn-danger", { type: "button", "aria-label": t("Verwijderen"), html: HT.icon("trash", 14), onclick: function () { p[k].splice(i, 1); mark(); paint(); } })]));
            });
            box.appendChild(HT.el("button.btn.btn-sm", { type: "button", html: HT.icon("plus", 14) + "<span>" + esc(t("Optie toevoegen")) + "</span>", onclick: function () { p[k].push(opt(t("Nieuwe optie"))); mark(); paint(); } }));
          }
          paint();
          return HT.el("div.ph-group", null, [HT.el("b", { text: t(h) }), HT.el("p.ph-note", { style: "margin:0 0 8px", text: t(hint) }), box]);
        }
        view.appendChild(sec("Extra keuzes voor de klant", "Naam en meerprijs in euro. Zet uit om tijdelijk te verbergen.", [
          extraList("batteryOptions", "Batterij", "Bijv. Standaard (+€0) of Nieuwe batterij (+€30).", "Meerprijs (€)"),
          extraList("vatOptions", "BTW", "Bijv. Zonder BTW (marge) of Met BTW.", "Meerprijs (€)"),
          extraList("tradeInOptions", "Inruil", "Of de klant een oud toestel kan inruilen.", "Prijsverschil (€)")
        ]));

        /* 7. Specificaties */
        view.appendChild(sec("Specificaties", "Optioneel. Wordt op de productpagina getoond.", [HT.el("div.ph-f", null, [
          field("Schermgrootte", text("screenSize", "6.1 inch")), field("Werkgeheugen (RAM)", text("memory", "4 GB")), field("Processor", text("processor", "A15 Bionic")),
          field("Connectiviteit", text("connectivity", "5G, Wi-Fi 6")), field("Jaar", text("releaseYear", "2021")), field("SKU", text("sku", "HT-IPH13"))
        ])]));

        /* 8. Delete + advanced */
        if (!isNew) {
          var adv = (p.optionGroups || []).length || (p.addonGroups || []).length;
          view.appendChild(HT.el("section.ph-sec.ph-danger", null, [
            HT.el("h2", { text: t("Meer") }),
            adv ? HT.el("p.hint", { text: t("Dit product heeft extra eigen opties. Die blijven bewaard; bewerken kan in de uitgebreide editor.") }) : null,
            HT.el("div", { style: "display:flex;gap:8px;flex-wrap:wrap" }, [
              HT.el("a.btn.btn-sm", { href: "#/s-phones-legacy", text: t("Uitgebreide editor") }),
              HT.el("button.btn.btn-sm.btn-danger", { type: "button", html: HT.icon("trash", 14) + "<span>" + esc(t("Telefoon verwijderen")) + "</span>", onclick: function () {
                if (!window.confirm(t("Deze telefoon definitief van de website verwijderen?"))) return;
                var rest = phones.filter(function (_, i) { return i !== index; });
                api("PUT", { phones: rest, sharedData: sharedData() }).then(function () {
                  phones = rest; dirty = false; HT.toast(t("Telefoon verwijderd."), "ok"); paintList();
                }).catch(function (e) { HT.toast(e.message, "bad"); });
              } })
            ])
          ]));
        }

        saveBtn.addEventListener("click", function () {
          if (!String(p.name || "").trim()) return HT.toast(t("Vul eerst de naam van de telefoon in."), "bad");
          if (!labels(p.colorOptions).length || !labels(p.storageOptions).length || !labels(p.conditionOptions).length) return HT.toast(t("Voeg minimaal één kleur, geheugen en conditie toe."), "bad");
          rebuild();
          var cs = labels(p.conditionOptions), cols = labels(p.colorOptions), sts = labels(p.storageOptions);
          p.stock = stockTotal(p);
          p.condition = cs[0]; p.color = cols[0]; p.storage = sts[0];
          var mp = minPrice(p); p.price = mp == null ? "" : mp;
          var idx = isNew ? phones.length : index;
          var body = { phoneItem: p, phoneIndex: idx, phoneIdentity: identity || { name: p.name, brand: p.brand }, sharedData: sharedData() };
          var bytes = new Blob([JSON.stringify(body)]).size;
          if (bytes > 14 * 1048576) return HT.toast(t("Te veel of te grote foto's") + " (" + size(bytes) + ").", "bad");
          saveBtn.disabled = true; state.textContent = t("Opslaan…");
          api("PUT", body).then(function (r) {
            var saved = r && r.phone ? r.phone : p;
            if (isNew) { phones.push(saved); index = idx; isNew = false; } else phones[index] = saved;
            identity = { name: saved.name || "", brand: saved.brand || "" };
            original = saved;
            dirty = false; state.textContent = t("Alles opgeslagen"); state.className = "rb-state";
            HT.toast(t("Opgeslagen. De telefoon staat bijgewerkt op de website."), "ok");
          }).catch(function (e) {
            state.textContent = t("Niet opgeslagen"); state.className = "rb-state warn";
            HT.toast(e.message || t("Opslaan mislukt."), "bad");
          }).then(function () { saveBtn.disabled = false; });
        });

        rebuild();
        repaintAll();
        window.scrollTo(0, 0);
      }

      view.appendChild(HT.el("p.empty", { text: t("Laden…") }));
      HT.api(API).then(function (r) {
        data = r || {};
        phones = Array.isArray(data.phones) ? data.phones : [];
        paintList();
      }).catch(function (e) { view.textContent = ""; view.appendChild(HT.el("p.empty", { text: e.message || t("Laden mislukt.") })); });
    }
  };
})();
