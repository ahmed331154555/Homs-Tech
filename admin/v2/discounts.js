/* HOMS TECH admin v2: Kortingen — temporary discounts on shop products and phones.
 * Reads and writes /api/admin/discounts (the server validates every discount). */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var API = "/api/admin/discounts";

  var CSS = [
    ".dc-list{display:flex;flex-direction:column;gap:10px}",
    ".dc-card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 16px;display:flex;gap:14px;align-items:center;flex-wrap:wrap}",
    ".dc-val{width:64px;height:64px;border-radius:14px;background:#fff7ed;color:#c2410c;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px;flex:0 0 auto;text-align:center;line-height:1.1}",
    ".dc-card.off .dc-val{background:#f1f5f9;color:#94a3b8}",
    ".dc-mid{flex:1;min-width:180px}",
    ".dc-mid strong{display:block;font-size:15px}",
    ".dc-mid small{display:block;color:var(--mut);font-size:13px;margin-top:2px}",
    ".dc-bar{height:6px;border-radius:999px;background:#eef2f7;overflow:hidden;margin-top:8px;max-width:260px}",
    ".dc-bar i{display:block;height:100%;background:#f97316}",
    ".dc-act{display:flex;gap:8px;align-items:center;flex-wrap:wrap}",
    ".dc-pill{font-size:12px;font-weight:750;border-radius:999px;padding:4px 10px}",
    ".dc-pill.ok{background:#dcfce7;color:#166534}.dc-pill.wait{background:#e0f2fe;color:#075985}.dc-pill.mut{background:#f1f5f9;color:#64748b}",
    ".dc-form{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px;margin-bottom:14px}",
    ".dc-form h2{margin:0 0 12px;font-size:17px}",
    ".dc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}",
    ".dc-seg{display:flex;background:var(--soft);padding:3px;border-radius:10px;gap:3px}",
    ".dc-seg button{flex:1;border:0;background:transparent;border-radius:8px;padding:8px;font:inherit;font-weight:650;color:var(--mut);cursor:pointer}",
    ".dc-seg button.on{background:#fff;color:var(--ink);box-shadow:0 1px 3px rgba(15,23,42,.1)}",
    ".dc-foot{display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}",
    ".dc-empty{background:#fff;border:1px dashed #cbd5e1;border-radius:14px;padding:36px 16px;text-align:center;color:var(--mut)}",
    ".dc-empty b{display:block;font-size:34px;color:#f97316;margin-bottom:6px}"
  ].join("\n");

  function ensureCss() {
    if (document.getElementById("dc-css")) return;
    document.head.appendChild(HT.el("style", { id: "dc-css", text: CSS }));
  }
  function localInput(iso) {
    var d = new Date(iso); if (isNaN(d)) d = new Date();
    var p = function (n) { return String(n).padStart(2, "0"); };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function state(x) {
    var now = Date.now();
    if (x.active === false) return ["Uit", "mut"];
    if (x.usageLimit != null && Number(x.usageCount || 0) >= Number(x.usageLimit)) return ["Op", "mut"];
    if (now < Date.parse(x.startsAt)) return ["Gepland", "wait"];
    if (now >= Date.parse(x.endsAt)) return ["Verlopen", "mut"];
    return ["Actief", "ok"];
  }

  HT.pages.discounts = {
    render: function (view) {
      ensureCss();
      var rows = [], products = [], filter = "all";
      var addBtn = HT.el("button.btn.btn-primary", { type: "button", html: HT.icon("plus", 16) + "<span>" + esc(t("Nieuwe korting")) + "</span>", onclick: function () { edit(null); } });
      view.appendChild(HT.el("div.page-head", null, [
        HT.el("div", null, [HT.el("h1", { text: t("Kortingen") }), HT.el("p", { text: t("Tijdelijke korting op één product of de hele shop. De korting staat automatisch op de website en wordt bij het afrekenen verrekend.") })]),
        HT.el("div.rb-head-actions", null, [addBtn])
      ]));
      var formBox = HT.el("div");
      var tabs = HT.el("div.dc-seg", { style: "max-width:420px;margin-bottom:12px" });
      var listBox = HT.el("div.dc-list");
      view.append(formBox, tabs, listBox);

      function productName(id) {
        var p = products.filter(function (x) { return String(x.id) === String(id); })[0];
        return p ? p.name : t("Product");
      }
      function save(next, msg) {
        return HT.api(API, { method: "PUT", body: { discounts: next } }).then(function (r) {
          rows = Array.isArray(r.discounts) ? r.discounts : next;
          HT.toast(t(msg), "ok"); paint();
        });
      }
      function paint() {
        tabs.textContent = "";
        [["all", "Alle"], ["active", "Actief"], ["other", "Gepland & verlopen"]].forEach(function (f) {
          tabs.appendChild(HT.el("button" + (filter === f[0] ? ".on" : ""), { type: "button", text: t(f[1]), onclick: function () { filter = f[0]; paint(); } }));
        });
        listBox.textContent = "";
        var list = rows.filter(function (x) {
          var s = state(x)[0];
          return filter === "all" || (filter === "active" ? s === "Actief" : s !== "Actief");
        }).sort(function (a, b) { return Date.parse(b.startsAt) - Date.parse(a.startsAt); });
        if (!list.length) {
          listBox.appendChild(HT.el("div.dc-empty", null, [HT.el("b", { text: "%" }), HT.el("strong", { text: t("Geen kortingen") }), HT.el("p", { text: t("Maak een korting aan voor één product of voor de hele shop.") })]));
          return;
        }
        list.forEach(function (x) {
          var st = state(x);
          var value = x.type === "percent" ? Number(x.value) + "%" : HT.money(x.value, 0);
          var used = x.usageLimit != null ? Math.min(100, Math.round(100 * Number(x.usageCount || 0) / Number(x.usageLimit))) : null;
          listBox.appendChild(HT.el("article.dc-card" + (st[1] === "ok" ? "" : ".off"), null, [
            HT.el("div.dc-val", { text: "−" + value }),
            HT.el("div.dc-mid", null, [
              HT.el("strong", { text: x.name || t("Korting") }),
              HT.el("small", { text: (x.scope === "all" ? t("Hele shop") : productName(x.productId)) }),
              HT.el("small", { text: HT.date(x.startsAt) + " – " + HT.date(x.endsAt) }),
              used != null ? HT.el("small", { text: t("Gebruikt") + ": " + Number(x.usageCount || 0) + " / " + x.usageLimit }) : null,
              used != null ? HT.el("div.dc-bar", null, [HT.el("i", { style: "width:" + used + "%" })]) : null
            ]),
            HT.el("div.dc-act", null, [
              HT.el("span.dc-pill." + st[1], { text: t(st[0]) }),
              HT.el("button.btn.btn-sm", { type: "button", text: t(x.active === false ? "Aanzetten" : "Uitzetten"), onclick: function () {
                var next = rows.map(function (r) { return r.id === x.id ? Object.assign({}, r, { active: r.active === false }) : r; });
                save(next, "Kortingsstatus bijgewerkt.").catch(function (e) { HT.toast(e.message, "bad"); });
              } }),
              HT.el("button.btn.btn-sm", { type: "button", text: t("Wijzigen"), onclick: function () { edit(x); } }),
              HT.el("button.btn.btn-sm.btn-danger", { type: "button", "aria-label": t("Verwijderen"), html: HT.icon("trash", 15), onclick: function () {
                if (!window.confirm(t("Deze korting verwijderen?"))) return;
                save(rows.filter(function (r) { return r.id !== x.id; }), "Korting verwijderd.").catch(function (e) { HT.toast(e.message, "bad"); });
              } })
            ])
          ]));
        });
      }

      function field(label, input, hint) {
        return HT.el("label.field", null, [HT.el("span", { text: t(label) }), input, hint ? HT.el("small.hint", { text: t(hint) }) : null]);
      }
      function edit(item) {
        var d = item || { id: "discount-" + Date.now(), name: "", type: "percent", scope: "product", productId: "", value: 10, startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 30 * 86400000).toISOString(), usageLimit: null, active: true, usageCount: 0 };
        var type = d.type, scope = d.scope;
        formBox.textContent = "";
        var name = HT.el("input.input", { maxlength: 120, value: d.name || "", placeholder: t("Bijv. Black Friday") });
        var val = HT.el("input.input", { type: "number", min: "0.01", step: "0.01", value: d.value });
        var start = HT.el("input.input", { type: "datetime-local", value: localInput(d.startsAt) });
        var end = HT.el("input.input", { type: "datetime-local", value: localInput(d.endsAt) });
        var limit = HT.el("input.input", { type: "number", min: "1", step: "1", value: d.usageLimit == null ? "" : d.usageLimit, placeholder: t("Onbeperkt") });
        var groups = { shop: [], phone: [] };
        products.forEach(function (p) { (groups[p.type] || groups.shop).push(p); });
        var prod = HT.el("select.input", null, [HT.el("option", { value: "", text: t("Kies een product…") })].concat(
          [["phone", "Telefoons"], ["shop", "Shopproducten"]].map(function (g) {
            return HT.el("optgroup", { label: t(g[1]) }, groups[g[0]].map(function (p) { return HT.el("option", { value: p.id, text: p.name, selected: String(p.id) === String(d.productId) && (d.productType ? d.productType === p.type : true) }); }));
          })));
        var prodField = field("Product", prod);
        var typeSeg = HT.el("div.dc-seg"), scopeSeg = HT.el("div.dc-seg");
        function paintSeg() {
          typeSeg.textContent = ""; scopeSeg.textContent = "";
          [["percent", "Percentage (%)"], ["fixed", "Vast bedrag (€)"]].forEach(function (o) { typeSeg.appendChild(HT.el("button" + (type === o[0] ? ".on" : ""), { type: "button", text: t(o[1]), onclick: function () { type = o[0]; val.max = type === "percent" ? "100" : ""; paintSeg(); } })); });
          [["product", "Eén product"], ["all", "Hele shop"]].forEach(function (o) { scopeSeg.appendChild(HT.el("button" + (scope === o[0] ? ".on" : ""), { type: "button", text: t(o[1]), onclick: function () { scope = o[0]; paintSeg(); } })); });
          prodField.hidden = scope !== "product";
        }
        paintSeg();
        var saveBtn = HT.el("button.btn.btn-primary", { type: "button", html: HT.icon("check", 16) + "<span>" + esc(t("Opslaan")) + "</span>", onclick: function () {
          var item2 = { id: d.id, name: name.value.trim(), scope: scope, type: type, value: Number(val.value), productId: scope === "product" ? prod.value : "", startsAt: new Date(start.value).toISOString(), endsAt: new Date(end.value).toISOString(), usageLimit: limit.value === "" ? null : Number(limit.value), usageCount: d.usageCount || 0, active: d.active !== false, createdAt: d.createdAt };
          if (scope === "product" && !prod.value) return HT.toast(t("Kies een product voor deze korting."), "bad");
          saveBtn.disabled = true;
          save(rows.filter(function (r) { return r.id !== d.id; }).concat(item2), "Korting opgeslagen.").then(function () { formBox.textContent = ""; })
            .catch(function (e) { HT.toast(e.message, "bad"); }).then(function () { saveBtn.disabled = false; });
        } });
        formBox.appendChild(HT.el("section.dc-form", null, [
          HT.el("h2", { text: t(item ? "Korting wijzigen" : "Nieuwe korting") }),
          HT.el("div.dc-grid", null, [
            field("Naam", name),
            field("Soort korting", typeSeg),
            field("Waarde", val),
            field("Toepassen op", scopeSeg),
            prodField,
            field("Vanaf", start),
            field("Tot en met", end),
            field("Maximaal aantal keer (optioneel)", limit, "Leeg = onbeperkt")
          ]),
          HT.el("div.dc-foot", null, [HT.el("button.btn", { type: "button", text: t("Annuleren"), onclick: function () { formBox.textContent = ""; } }), saveBtn])
        ]));
        name.focus();
        formBox.scrollIntoView({ behavior: "smooth", block: "start" });
      }

      HT.api(API).then(function (r) {
        rows = Array.isArray(r.discounts) ? r.discounts : [];
        products = Array.isArray(r.products) ? r.products : [];
        paint();
      }).catch(function (e) { listBox.appendChild(HT.el("div.dc-empty", { text: e.message || t("Laden mislukt.") })); });
    }
  };
})();
