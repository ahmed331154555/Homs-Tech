/* HOMS TECH admin v2: Reparatiepagina — texts and photos of repair.html.
 * Reads and writes /api/admin/site-data/repair (field repairPage). Only the parts
 * that the public page shows are editable; other saved fields are kept as they are. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var API = "/api/admin/site-data/repair";
  var DEF = {
    hero: { eyebrow: "Snel / Betrouwbaar / Professioneel", title: "Uw telefoon kapot?", accent: "voor u op.", subtitle: "Kies de reparatieservice die bij u past. Aan huis of stuur uw toestel veilig naar HOMS TECH.", checks: ["Originele en hoogwaardige onderdelen", "Ervaren monteurs", "Snelle en betrouwbare service", "Aan huis of opsturen"], image: "" },
    options: [
      { method: "home", title: "Reparatie aan huis", description: "Onze monteur komt bij u thuis of op locatie om uw telefoon te repareren.", image: "" },
      { method: "send", title: "Stuur uw toestel naar ons", description: "Liever uw telefoon opsturen? Geen probleem. U meldt uw reparatie online aan en wij houden u op de hoogte.", image: "" }
    ],
    features: [
      { title: "Snelle service", text: "Vaak dezelfde dag gerepareerd" },
      { title: "Betrouwbaar", text: "Originele en hoogwaardige onderdelen" },
      { title: "Ervaren monteurs", text: "Jarenlange ervaring" },
      { title: "Aan huis of opsturen", text: "Aan huis in Rotterdam e.o., opsturen vanuit heel Nederland" }
    ]
  };
  var DEFAULT_HERO_IMG = "/assets/repair-van-hero.webp";

  var CSS = [
    ".rpa-grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:12px;align-items:start}",
    ".rpa-col{display:flex;flex-direction:column;gap:12px;min-width:0}",
    ".rpa-sec{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px;min-width:0}",
    ".rpa-sec>h2{margin:0 0 2px;font-size:16px}",
    ".rpa-sec>p.hint{margin:0 0 12px;color:var(--mut);font-size:13px}",
    ".rpa-f{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}",
    ".rpa-f .full{grid-column:1/-1}",
    ".rpa-list{display:flex;flex-direction:column;gap:6px}",
    ".rpa-li{display:flex;gap:6px;align-items:center}",
    ".rpa-li .input{flex:1;min-width:0}",
    ".rpa-x{border:1px solid var(--line);background:#fff;color:#94a3b8;width:38px;height:38px;border-radius:10px;cursor:pointer;font-size:18px;flex:0 0 auto}",
    ".rpa-x:hover{color:#b91c1c;border-color:#fecaca;background:#fef2f2}",
    ".rpa-img{display:flex;gap:12px;align-items:center}",
    ".rpa-img .ph{width:96px;height:72px;border-radius:12px;background:#f1f5f9 center/cover no-repeat;border:1px solid var(--line);flex:0 0 auto}",
    ".rpa-img .ph.round{width:72px;height:72px;border-radius:50%}",
    ".rpa-opt{border:1px solid var(--line);border-radius:14px;padding:12px;display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:start}",
    ".rpa-opt+.rpa-opt{margin-top:10px}",
    ".rpa-tag{display:inline-block;font-size:11.5px;font-weight:750;border-radius:999px;padding:2px 8px;background:#e8f1fd;color:#1d4ed8;margin-bottom:6px}",
    ".rpa-feat{display:grid;grid-template-columns:28px minmax(0,1fr) minmax(0,1.4fr);gap:8px;align-items:center}",
    ".rpa-feat+.rpa-feat{margin-top:8px}",
    ".rpa-num{width:28px;height:28px;border-radius:50%;background:#eef2f7;color:#475569;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px}",
    /* preview */
    ".rpa-prev{position:sticky;top:12px}",
    ".rpa-hero{border-radius:16px;overflow:hidden;background:linear-gradient(135deg,#071d2d,#0b3a66);color:#fff;padding:18px;display:grid;grid-template-columns:minmax(0,1fr) 110px;gap:10px;align-items:center}",
    ".rpa-hero small{display:block;color:#93c5fd;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase}",
    ".rpa-hero h3{margin:6px 0;font-size:22px;line-height:1.15;letter-spacing:-.02em;color:#fff}",
    ".rpa-hero h3 span{color:#60a5fa}",
    ".rpa-hero p{margin:0 0 8px;font-size:12.5px;color:#cbd5e1;line-height:1.45}",
    ".rpa-hero ul{list-style:none;margin:0;padding:0;font-size:12px;color:#e2e8f0}",
    ".rpa-hero li::before{content:'✓ ';color:#4ade80;font-weight:800}",
    ".rpa-hero img{width:110px;height:110px;object-fit:contain}",
    ".rpa-cards{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}",
    ".rpa-card{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px;display:flex;gap:8px;align-items:center;min-width:0}",
    ".rpa-card i{width:38px;height:38px;border-radius:50%;background:#e8f1fd center/cover no-repeat;flex:0 0 auto}",
    ".rpa-card b{display:block;font-size:12.5px;line-height:1.25}",
    ".rpa-card small{display:block;font-size:11px;color:var(--mut);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}",
    ".rpa-note{font-size:13px;color:var(--mut);background:#f8fafc;border:1px solid var(--line);border-radius:12px;padding:10px 12px}",
    "@media (max-width:980px){.rpa-grid{grid-template-columns:1fr}.rpa-prev{position:static}}",
    "@media (max-width:600px){.rpa-opt{grid-template-columns:1fr}.rpa-f{grid-template-columns:1fr}.rpa-feat{grid-template-columns:28px minmax(0,1fr)}.rpa-feat .input:last-child{grid-column:2}}"
  ].join("\n");
  function ensureCss() {
    if (document.getElementById("rpa-css")) return;
    document.head.appendChild(HT.el("style", { id: "rpa-css", text: CSS }));
  }
  function str(v, d) { return v == null || v === "" ? (d || "") : String(v); }
  function imgUrl(v) { return v ? (/^(data:|https?:|\/)/.test(v) ? v : "/" + v) : ""; }

  HT.pages.repairPage = {
    render: function (view) {
      ensureCss();
      var page = null, dirty = false;
      var saveBtn = HT.el("button.btn.btn-primary", { type: "button", disabled: true, html: HT.icon("check", 16) + "<span>" + esc(t("Opslaan")) + "</span>" });
      var stateEl = HT.el("small.rb-state", { text: t("Alles opgeslagen") });
      function mark() { dirty = true; saveBtn.disabled = false; stateEl.textContent = t("Niet opgeslagen wijzigingen"); stateEl.className = "rb-state warn"; paintPreview(); }
      window.addEventListener("beforeunload", function (e) { if (dirty && view.isConnected) { e.preventDefault(); e.returnValue = ""; } });

      view.appendChild(HT.el("div.page-head", null, [
        HT.el("div", null, [HT.el("h1", { text: t("Reparatiepagina") }), HT.el("p", { text: t("Teksten en foto's van de pagina Reparaties. Het boeken, de prijzen en de agenda staan bij Reparatieprijzen en Agenda.") })]),
        HT.el("div.rb-head-actions", null, [
          HT.el("a.btn", { href: "/repair.html", target: "_blank", rel: "noopener", html: HT.icon("ext", 16) + "<span>" + esc(t("Bekijk pagina")) + "</span>" }),
          HT.el("div.rb-save", null, [stateEl, saveBtn])
        ])
      ]));
      var body = HT.el("div", null, [HT.el("p.empty", { text: t("Laden…") })]);
      view.appendChild(body);
      var preview = HT.el("div.rpa-prev");

      function sec(title, hint, kids) { return HT.el("section.rpa-sec", null, [HT.el("h2", { text: t(title) }), hint ? HT.el("p.hint", { text: t(hint) }) : null].concat(kids)); }
      function field(label, input, cls) { return HT.el("label.field" + (cls ? "." + cls : ""), null, [HT.el("span", { text: t(label) }), input]); }
      function bind(obj, key, ph, area) {
        var el = HT.el(area ? "textarea.input" : "input.input", { placeholder: ph ? t(ph) : "", rows: area ? 3 : null, maxlength: area ? 400 : 120 });
        el.value = str(obj[key]);
        el.addEventListener("input", function () { obj[key] = el.value; mark(); });
        return el;
      }
      function imagePicker(obj, key, round, fallback) {
        var ph = HT.el("span.ph" + (round ? ".round" : ""));
        function show() { var u = imgUrl(obj[key]) || fallback || ""; ph.style.backgroundImage = u ? "url('" + u.replace(/'/g, "%27") + "')" : ""; }
        var pick = HT.el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", hidden: true });
        pick.addEventListener("change", function () {
          var f = pick.files[0]; pick.value = ""; if (!f) return;
          HT.compressImage(f).then(function (url) { obj[key] = url; show(); mark(); }).catch(function (e) { HT.toast(e.message, "bad"); });
        });
        show();
        return HT.el("div.rpa-img", null, [ph, HT.el("div", { style: "display:flex;gap:6px;flex-wrap:wrap" }, [pick,
          HT.el("button.btn.btn-sm", { type: "button", text: t("Andere foto"), onclick: function () { pick.click(); } }),
          obj[key] && fallback !== undefined ? HT.el("button.btn.btn-sm", { type: "button", text: t("Standaardfoto"), onclick: function (e) { obj[key] = ""; show(); mark(); e.currentTarget.remove(); } }) : null])]);
      }

      function paintPreview() {
        if (!page) return;
        var h = page.hero;
        preview.textContent = "";
        var hero = HT.el("div.rpa-hero", null, [
          HT.el("div", null, [
            HT.el("small", { text: h.eyebrow }),
            HT.el("h3", null, [h.title + " ", HT.el("span", { text: h.accent })]),
            HT.el("p", { text: h.subtitle }),
            HT.el("ul", null, (h.checks || []).filter(Boolean).slice(0, 4).map(function (c) { return HT.el("li", { text: c }); }))
          ]),
          HT.el("img", { src: imgUrl(h.image) || DEFAULT_HERO_IMG, alt: "" })
        ]);
        var cards = HT.el("div.rpa-cards", null, page.options.slice(0, 2).map(function (o) {
          var u = imgUrl(o.image);
          return HT.el("div.rpa-card", null, [HT.el("i", { style: u ? "background-image:url('" + u.replace(/'/g, "%27") + "')" : "" }), HT.el("span", { style: "min-width:0" }, [HT.el("b", { text: o.title }), HT.el("small", { text: String(o.description || "").split(/(?<=[.!?])\s/)[0] })])]);
        }));
        preview.append(HT.el("section.rpa-sec", null, [HT.el("h2", { text: t("Voorbeeld") }), HT.el("p.hint", { text: t("Zo ziet de bovenkant van de pagina eruit.") }), hero, cards]));
      }

      function paint() {
        body.textContent = "";
        var h = page.hero;

        /* hero */
        var checks = HT.el("div.rpa-list");
        function paintChecks() {
          checks.textContent = "";
          h.checks.forEach(function (c, i) {
            var inp = HT.el("input.input", { value: c, maxlength: 80 });
            inp.addEventListener("input", function () { h.checks[i] = inp.value; mark(); });
            checks.appendChild(HT.el("div.rpa-li", null, [HT.el("span", { style: "color:#16a34a;font-weight:800", text: "✓" }), inp,
              HT.el("button.rpa-x", { type: "button", "aria-label": t("Verwijderen"), text: "×", onclick: function () { h.checks.splice(i, 1); mark(); paintChecks(); } })]));
          });
          if (h.checks.length < 6) checks.appendChild(HT.el("button.btn.btn-sm", { type: "button", style: "align-self:flex-start", html: HT.icon("plus", 14) + "<span>" + esc(t("Punt toevoegen")) + "</span>", onclick: function () { h.checks.push(""); mark(); paintChecks(); } }));
        }
        paintChecks();
        var heroSec = sec("Bovenkant", "Titel, tekst, vinkjes en foto bovenaan de pagina.", [
          HT.el("div.rpa-f", null, [
            field("Klein label boven de titel", bind(h, "eyebrow", "Snel / Betrouwbaar / Professioneel"), "full"),
            field("Titel", bind(h, "title", "Uw telefoon kapot?")),
            field("Blauw deel van de titel", bind(h, "accent", "voor u op.")),
            field("Tekst onder de titel", bind(h, "subtitle", "", true), "full"),
            HT.el("div.field.full", null, [HT.el("span", { text: t("Vinkjes") }), checks]),
            HT.el("div.field.full", null, [HT.el("span", { text: t("Foto") }), imagePicker(h, "image", false, DEFAULT_HERO_IMG)])
          ])
        ]);

        /* cards */
        var optWrap = HT.el("div");
        page.options.slice(0, 2).forEach(function (o, i) {
          var send = o.method === "send" || (!o.method && i === 1);
          optWrap.appendChild(HT.el("div.rpa-opt", null, [
            imagePicker(o, "image", true),
            HT.el("div", { style: "min-width:0" }, [
              HT.el("span.rpa-tag", { text: t(send ? "Opsturen" : "Aan huis") }),
              field("Titel", bind(o, "title", send ? "Stuur uw toestel naar ons" : "Reparatie aan huis")),
              field("Korte tekst", bind(o, "description", "", true))
            ])
          ]));
        });
        var cardSec = sec("De twee keuzes", "Onder de reparatiekeuze: aan huis en opsturen. Alleen de eerste zin van de tekst wordt getoond.", [optWrap]);

        /* features */
        var featWrap = HT.el("div");
        page.features.slice(0, 4).forEach(function (f, i) {
          featWrap.appendChild(HT.el("div.rpa-feat", null, [HT.el("span.rpa-num", { text: String(i + 1) }), bind(f, "title", "Titel"), bind(f, "text", "Korte tekst")]));
        });
        var featSec = sec("Voordelen onderaan", "Vier korte punten onderaan de pagina, elk met een eigen icoon.", [featWrap]);

        var note = HT.el("p.rpa-note", null, [t("Werkgebied en postcodes voor reparatie aan huis stel je in bij") + " ", HT.el("a", { href: "#/repair-agenda", text: t("Agenda") }), "."]);

        body.appendChild(HT.el("div.rpa-grid", null, [HT.el("div.rpa-col", null, [heroSec, cardSec, featSec, note]), HT.el("div.rpa-col", null, [preview])]));
        paintPreview();
      }

      saveBtn.addEventListener("click", function () {
        page.hero.checks = page.hero.checks.map(function (c) { return String(c || "").trim(); }).filter(Boolean);
        var out = Object.assign({}, raw, { hero: page.hero, options: page.options, features: page.features });
        saveBtn.disabled = true; stateEl.textContent = t("Opslaan…");
        HT.api(API, { method: "PUT", body: { repairPage: out } }).then(function () {
          raw = out; dirty = false; stateEl.textContent = t("Alles opgeslagen"); stateEl.className = "rb-state";
          HT.toast(t("Opgeslagen. De reparatiepagina is bijgewerkt."), "ok");
        }).catch(function (e) { saveBtn.disabled = false; stateEl.textContent = t("Niet opgeslagen"); stateEl.className = "rb-state warn"; HT.toast(e.message || t("Opslaan mislukt."), "bad"); });
      });

      var raw = {};
      HT.api(API).then(function (r) {
        raw = r && r.repairPage && typeof r.repairPage === "object" ? r.repairPage : {};
        var hero = Object.assign({}, DEF.hero, raw.hero || {});
        hero.checks = Array.isArray(hero.checks) && hero.checks.length ? hero.checks.slice(0, 6).map(String) : DEF.hero.checks.slice();
        hero.checks = hero.checks.map(function (x) { return /^door heel nederland$/i.test(x.trim()) ? "Aan huis of opsturen" : x; });
        var options = (Array.isArray(raw.options) && raw.options.length ? raw.options : DEF.options).map(function (o, i) { return Object.assign({}, DEF.options[i % 2], o); });
        while (options.length < 2) options.push(Object.assign({}, DEF.options[options.length]));
        var features = (Array.isArray(raw.features) && raw.features.length ? raw.features : DEF.features).map(function (f, i) { return Object.assign({}, DEF.features[i % 4], f); });
        while (features.length < 4) features.push(Object.assign({}, DEF.features[features.length]));
        features.forEach(function (f) { if (/^door heel nederland$/i.test(String(f.title || "").trim())) { f.title = "Aan huis of opsturen"; f.text = "Aan huis in Rotterdam e.o., opsturen vanuit heel Nederland"; } });
        page = { hero: hero, options: options, features: features };
        paint();
      }).catch(function (e) { body.textContent = ""; body.appendChild(HT.el("p.empty", { text: e.message || t("Laden mislukt.") })); });
    }
  };
})();
