/* HOMS TECH admin v2: Voorraad as product cards with a stock bar, low-stock alerts and quick movements. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var API = "/api/admin/inventory";
  var MOVES = [
    ["purchase", "Inkoop / ontvangst (+)"],
    ["return", "Retour (+)"],
    ["sale", "Verkoop buiten de webshop (−)"],
    ["damage", "Defect / verlies (−)"],
    ["correction", "Correctie (+ of −)"]
  ];
  var MOVE_LABEL = { purchase: "Inkoop", return: "Retour", sale: "Verkoop", damage: "Defect", correction: "Correctie", webshop_sale: "Webshopverkoop" };

  /* Group the variant rows the API returns into one card per product. */
  function group(items) {
    var map = {}, out = [];
    items.forEach(function (it) {
      var key = it.itemType + ":" + it.productId;
      if (!map[key]) { map[key] = { key: key, itemType: it.itemType, productId: it.productId, name: it.name, category: it.category || "", variants: [] }; out.push(map[key]); }
      map[key].variants.push(it);
    });
    out.forEach(function (g) {
      var tracked = g.variants.filter(function (v) { return v.stock !== null && v.stock !== undefined; });
      g.tracked = tracked.length > 0;
      g.total = tracked.reduce(function (s, v) { return s + (Number(v.stock) || 0); }, 0);
      g.out = tracked.filter(function (v) { return Number(v.stock) === 0; });
    });
    return out;
  }
  function colorOf(v) { var parts = String(v.variantKey || "").split("::"); return parts[1] || ""; }
  function imageUrl(g) {
    if (g.itemType === "shop") return "/api/shop/image/" + encodeURIComponent(g.productId);
    var color = colorOf(g.variants[0] || {});
    return "/api/devices/image/" + encodeURIComponent(g.productId) + (color ? "?color=" + encodeURIComponent(color) : "");
  }
  function state(g, threshold) {
    if (!g.tracked) return ["Niet bijgehouden", "mut"];
    if (g.total === 0) return ["Uitverkocht", "bad"];
    if (g.total <= threshold) return ["Bijna op", "warn"];
    return ["Op voorraad", "ok"];
  }

  HT.pages.stock = {
    render: function (view) {
      var st = { data: null, q: "", filter: "", type: "", threshold: 2 };
      var kpis = HT.el("div.kpis");
      var bar = HT.el("div.board-bar");
      var grid = HT.el("div.stock-grid");
      var hist = HT.el("section.card");
      view.append(kpis, bar, grid, hist);

      var search = HT.el("input.input", { type: "search", placeholder: t("Zoek product of SKU…"), "aria-label": t("Zoeken") });
      search.addEventListener("input", function () { st.q = search.value.trim().toLowerCase(); paint(); });
      var seg = HT.el("div.seg");
      var typeSel = HT.el("select.input", { "aria-label": t("Soort") }, [["", "Alles"], ["phone", "Telefoons"], ["shop", "Shop"]].map(function (o) { return HT.el("option", { value: o[0], text: t(o[1]) }); }));
      typeSel.addEventListener("change", function () { st.type = typeSel.value; paint(); });
      bar.append(seg, typeSel, search, HT.el("button.btn.btn-sm", { type: "button", title: t("Vernieuwen"), "aria-label": t("Vernieuwen"), html: HT.icon("refresh", 15), onclick: load }));

      function kpi(label, value, ico, tone) {
        return HT.el("div.card.kpi", null, [HT.el("span.ico." + tone, { html: HT.icon(ico, 24) }), HT.el("div", null, [HT.el("small", { text: t(label) }), HT.el("strong", { text: String(value) })])]);
      }
      function paint() {
        if (!st.data) return;
        var s = st.data.summary || {}, groups = group(st.data.items || []);
        groups.forEach(function (g) { g.low = g.variants.filter(function (v) { return v.stock !== null && v.stock > 0 && v.stock <= st.threshold; }); });
        kpis.textContent = "";
        kpis.append(kpi("Producten", groups.length, "box", "blue"), kpi("Totaal stuks", s.totalUnits || 0, "layers", "teal"),
          kpi("Bijna op", groups.filter(function (g) { return state(g, st.threshold)[0] === "Bijna op"; }).length, "stock", "sky"),
          kpi("Uitverkocht", groups.filter(function (g) { return g.tracked && g.total === 0; }).length, "close", "purple"));
        seg.textContent = "";
        [["", "Alle"], ["low", "Bijna op"], ["out", "Uitverkocht"]].forEach(function (d) {
          seg.appendChild(HT.el("button" + (st.filter === d[0] ? ".on" : ""), { type: "button", text: t(d[1]), onclick: function () { st.filter = d[0]; paint(); } }));
        });
        var list = groups.filter(function (g) {
          if (st.type && g.itemType !== st.type) return false;
          var s2 = state(g, st.threshold)[0];
          if (st.filter === "low" && s2 !== "Bijna op") return false;
          if (st.filter === "out" && s2 !== "Uitverkocht") return false;
          if (!st.q) return true;
          return [g.name, g.category].concat(g.variants.map(function (v) { return v.sku + " " + v.variantLabel; })).join(" ").toLowerCase().indexOf(st.q) > -1;
        });
        grid.textContent = "";
        if (!list.length) { grid.appendChild(HT.el("p.empty", { text: t("Geen producten gevonden.") })); return; }
        list.forEach(function (g) { grid.appendChild(cardFor(g)); });
        paintHistory();
      }
      function cardFor(g) {
        /* Bar: full at 20 pieces or more, so small stock levels stay visible. */
        var s = state(g, st.threshold), pct = g.tracked ? Math.max(g.total > 0 ? 6 : 0, Math.min(100, Math.round((g.total / 20) * 100))) : 0;
        var c = HT.el("section.card.stock-card.tone-" + s[1]);
        var img = HT.el("img", { src: imageUrl(g), alt: "", loading: "lazy" });
        img.addEventListener("error", function () { img.replaceWith(HT.el("span.ph", { text: g.itemType === "shop" ? "📦" : "📱" })); });
        c.appendChild(HT.el("div.sc-head", null, [HT.el("div.sc-img", null, [img]), HT.el("div", null, [
          HT.el("strong", { text: g.name || "—" }), HT.el("small", { text: t(g.itemType === "shop" ? "Shop" : "Telefoon") + (g.category && g.category !== "Telefoons" ? " · " + g.category : "") })
        ])]));
        c.appendChild(HT.el("div.sc-stock", null, [HT.el("span", { text: t("Voorraad") }), HT.el("b", { text: g.tracked ? g.total + " " + t("stuks") : "—" }), HT.el("span", { html: HT.pill(s[0], s[1]) })]));
        c.appendChild(HT.el("div.sc-bar", null, [HT.el("i", { style: "width:" + pct + "%" })]));
        /* Refurbished phones are unique units (usually 1 per storage/colour/condition), so a
           per-version alert would always fire; only shop options get a low-stock alert. */
        var alerts = g.itemType === "shop" ? g.variants.filter(function (v) { return v.stock !== null && v.stock <= st.threshold; }) : [];
        if (alerts.length) c.appendChild(HT.el("p.sc-alert", { text: "▲ " + alerts.length + " " + t(alerts.length === 1 ? "uitvoering bijna op" : "uitvoeringen bijna op") }));
        var det = HT.el("details.sc-variants", null, [HT.el("summary", { text: g.variants.length + " " + t(g.variants.length === 1 ? "uitvoering" : "uitvoeringen") })]);
        g.variants.slice().sort(function (a, b) { return (a.stock == null ? 1e9 : a.stock) - (b.stock == null ? 1e9 : b.stock); }).forEach(function (v) {
          var tone = v.stock == null ? "mut" : v.stock === 0 ? "bad" : v.stock <= st.threshold ? "warn" : "ok";
          det.appendChild(HT.el("div.sc-row", null, [
            HT.el("span", { text: v.variantLabel || v.sku || t("Standaard") }),
            HT.el("span", { html: HT.pill(v.stock == null ? "—" : String(v.stock), tone) }),
            HT.can("site.save") ? HT.el("button.btn.btn-sm", { type: "button", text: "±", title: t("Voorraad muteren"), "aria-label": t("Voorraad muteren"), onclick: function () { move(v); } }) : null
          ]));
        });
        if (alerts.length) det.open = g.variants.length <= 6;
        c.appendChild(det);
        return c;
      }
      function move(v) {
        var dr = HT.drawer(t("Voorraad muteren"));
        var type = HT.el("select.input", null, MOVES.map(function (m) { return HT.el("option", { value: m[0], text: t(m[1]) }); }));
        var qty = HT.el("input.input", { type: "number", step: "1", value: "1" });
        var note = HT.el("input.input", { type: "text", maxlength: "500", placeholder: t("Bijv. leverancier, bonnummer of reden") });
        var ref = HT.el("input.input", { type: "text", maxlength: "100", placeholder: t("Referentie (optioneel)") });
        var btn = HT.el("button.btn.btn-primary", { type: "button", text: t("Opslaan"), onclick: function () {
          btn.disabled = true;
          HT.api(API + "/movements", { method: "POST", body: { itemType: v.itemType, productId: v.productId, variantId: v.variantId || "", variantKey: v.variantKey || "", movementType: type.value, quantity: Number(qty.value), note: note.value.trim(), reference: ref.value.trim() } })
            .then(function () { HT.toast(t("Voorraad bijgewerkt."), "ok"); dr.close(); load(); })
            .catch(function (e) { HT.toast(e.message, "bad"); btn.disabled = false; });
        } });
        dr.body.appendChild(HT.el("section.card", { style: "max-width:520px" }, [
          HT.el("p", { html: "<strong>" + esc(v.name) + "</strong><br><span class='hint'>" + esc(v.variantLabel || v.sku || "") + " · " + esc(t("nu")) + " " + esc(v.stock == null ? "—" : String(v.stock)) + " " + esc(t("stuks")) + "</span>", style: "margin:0 0 14px" }),
          HT.el("div.field", null, [HT.el("label", { text: t("Soort mutatie") }), type]),
          HT.el("div.field", null, [HT.el("label", { text: t("Aantal") }), qty, HT.el("span.hint", { text: t("Bij een correctie mag het aantal negatief zijn.") })]),
          HT.el("div.field", null, [HT.el("label", { text: t("Notitie") }), note]),
          HT.el("div.field", null, [HT.el("label", { text: t("Referentie") }), ref]),
          btn
        ]));
      }
      function paintHistory() {
        var rows = (st.data.movements || []).slice(0, 12);
        hist.textContent = "";
        hist.appendChild(HT.el("h3", { text: t("Laatste voorraadmutaties"), style: "margin-bottom:10px" }));
        if (!rows.length) { hist.appendChild(HT.el("p.hint", { text: t("Nog geen voorraadmutaties.") })); return; }
        var tb = rows.map(function (m) {
          var q = Number(m.quantity) || 0;
          return "<tr><td>" + esc(HT.date(m.created_at)) + "</td><td><b>" + esc(m.product_name || "") + "</b><br><small class='hint'>" + esc(m.variant_label || m.sku || "") + "</small></td><td>" + esc(t(MOVE_LABEL[m.movement_type] || m.movement_type)) +
            "</td><td><b style='color:" + (q < 0 ? "var(--bad)" : "var(--ok)") + "'>" + (q > 0 ? "+" : "") + q + "</b></td><td>" + esc(String(m.stock_before)) + " → " + esc(String(m.stock_after)) + "</td><td class='hide-s'>" + esc(m.reference || m.note || "") + "</td></tr>";
        }).join("");
        hist.appendChild(HT.el("div", { style: "overflow-x:auto", html: "<table class='table'><thead><tr><th>" + [t("Datum"), t("Product"), t("Soort"), t("Aantal"), t("Voorraad")].join("</th><th>") + "</th><th class='hide-s'>" + esc(t("Referentie")) + "</th></tr></thead><tbody>" + tb + "</tbody></table>" }));
      }
      function load() {
        grid.textContent = "";
        grid.appendChild(HT.el("p.empty", { text: t("Laden…") }));
        return HT.api(API + "?threshold=" + st.threshold).then(function (r) { st.data = r; paint(); })
          .catch(function (e) { grid.textContent = ""; grid.appendChild(HT.el("p.empty", { text: e.message })); });
      }
      load();
    }
  };
})();
