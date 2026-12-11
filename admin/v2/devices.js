/* HOMS TECH admin v2: Catalogus › Toestellen.
 * Stock of bought/refurbished devices from the device register: IMEI, cost
 * (purchase + parts/repairs), sale price and margin per device. Bought-in
 * devices arrive here automatically when a buyback is paid out. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var API = "/api/admin/device-register";
  /* Stored values (from the register) → Dutch labels and tones. */
  var STATUS = [
    ["تم الشراء", "Ingekocht", "info"],
    ["قيد الفحص", "In controle", "warn"],
    ["قيد التجديد", "Wordt opgeknapt", "warn"],
    ["جاهز للبيع", "Klaar voor verkoop", "ok"],
    ["تم البيع", "Verkocht", "mut"]
  ];
  function label(s) { var x = STATUS.filter(function (r) { return r[0] === s; })[0]; return x ? t(x[1]) : s; }
  function tone(s) { var x = STATUS.filter(function (r) { return r[0] === s; })[0]; return x ? x[2] : "info"; }
  function num(v) { var n = Number(String(v == null ? "" : v).replace(",", ".")); return isFinite(n) ? n : 0; }
  function cost(d) { return num(d.purchase_cost) + num(d.recorded_cost); }
  function margin(d) { return num(d.sale_price) - cost(d); }
  function idLabel(d) { return d.identifier_type === "barcode" && /^HT-BUYBACK-/.test(d.identifier_value) ? t("Nog geen IMEI") : (d.identifier_type === "imei" ? "IMEI " : d.identifier_type === "serial" ? "SN " : "") + d.identifier_value; }

  HT.pages.devices = {
    render: function (view) {
      var st = { list: [], summary: {}, status: "", q: "" };
      var canEdit = HT.can("device_register.update");
      var addBtn = HT.el("button.btn.btn-primary", { type: "button", disabled: !canEdit, html: HT.icon("plus", 16) + "<span>" + esc(t("Toestel toevoegen")) + "</span>", onclick: function () { editor(null); } });
      view.appendChild(HT.el("div.page-head", null, [
        HT.el("div", null, [HT.el("h1", { text: t("Toestellen") }), HT.el("p", { text: t("Ingekochte en opgeknapte toestellen met IMEI, kosten, verkoopprijs en winst per toestel.") })]),
        addBtn
      ]));
      var kpis = HT.el("div.crm-kpis"), chips = HT.el("div.rp-chips.dv-chips");
      var search = HT.el("input.input", { type: "search", placeholder: t("Zoek op model of IMEI"), "aria-label": t("Zoeken") });
      search.addEventListener("input", function () { st.q = search.value.trim().toLowerCase(); paint(); });
      var grid = HT.el("div.dv-list");
      view.append(kpis, HT.el("section.card.rp-bar", null, [search, chips]), grid);

      function paint() {
        var s = st.summary || {};
        kpis.innerHTML = '<div><small>' + esc(t("Op voorraad")) + "</small><b>" + (num(s.total) - num(s.sold)) + "</b></div>" +
          '<div><small>' + esc(t("Klaar voor verkoop")) + "</small><b>" + num(s.ready) + "</b></div>" +
          '<div><small>' + esc(t("Geïnvesteerd")) + "</small><b>" + HT.money(num(s.invested)) + "</b></div>" +
          '<div><small>' + esc(t("Winst (verkocht)")) + "</small><b>" + HT.money(num(s.realized_profit)) + "</b></div>";
        chips.textContent = "";
        [["", "Alle"]].concat(STATUS.map(function (r) { return [r[0], r[1]]; })).forEach(function (c) {
          var n = c[0] ? st.list.filter(function (d) { return d.status === c[0]; }).length : st.list.length;
          chips.appendChild(HT.el("button.rb-chip" + (st.status === c[0] ? ".on" : ""), { type: "button", text: t(c[1]) + " · " + n, onclick: function () { st.status = c[0]; paint(); } }));
        });
        grid.textContent = "";
        var list = st.list.filter(function (d) {
          if (st.status && d.status !== st.status) return false;
          if (!st.q) return true;
          return [d.model, d.brand, d.identifier_value, d.storage, d.color].join(" ").toLowerCase().indexOf(st.q) > -1;
        });
        if (!list.length) { grid.appendChild(HT.el("p.empty", { text: t("Nog geen toestellen. Ingekochte toestellen komen hier automatisch bij het afronden van een inkoop.") })); return; }
        list.forEach(function (d) {
          var sold = d.status === "تم البيع", m = margin(d);
          var row = HT.el("button.dv-row", { type: "button", onclick: function () { editor(d); } });
          row.innerHTML = '<span class="dv-main"><strong>' + esc([d.brand && d.brand !== "Apple" ? d.brand : "", d.model].filter(Boolean).join(" ")) + "</strong>" +
            "<small>" + esc([d.storage, d.color, d.device_condition].filter(Boolean).join(" · ") || "—") + "</small>" +
            '<small class="dv-id' + (/^HT-BUYBACK-/.test(d.identifier_value) ? " warn" : "") + '">' + esc(idLabel(d)) + "</small></span>" +
            '<span class="dv-st">' + HT.pill(label(d.status), tone(d.status)) + (d.source_buyback_order_id ? '<small>' + esc(t("Uit inkoop")) + "</small>" : "") + "</span>" +
            '<span class="dv-num"><small>' + esc(t("Kosten")) + "</small><b>" + HT.money(cost(d)) + "</b></span>" +
            '<span class="dv-num"><small>' + esc(t(sold ? "Verkocht voor" : "Verkoopprijs")) + "</small><b>" + (num(d.sale_price) ? HT.money(num(d.sale_price)) : "—") + "</b></span>" +
            '<span class="dv-num"><small>' + esc(t(sold ? "Winst" : "Verwachte winst")) + '</small><b class="' + (num(d.sale_price) ? (m < 0 ? "neg" : "pos") : "") + '">' + (num(d.sale_price) ? HT.money(m) : "—") + "</b></span>";
          grid.appendChild(row);
        });
      }

      function editor(d) {
        var isNew = !d, sold = d && d.status === "تم البيع";
        var dr = HT.drawer(isNew ? t("Toestel toevoegen") : [d.model, d.storage].filter(Boolean).join(" "));
        function inp(val, ph, opt) { opt = opt || {}; return HT.el("input.input", { value: val == null ? "" : String(val), placeholder: ph || "", inputmode: opt.mode || null, maxlength: opt.max || 120, disabled: !canEdit || sold, autocomplete: "off" }); }
        var idType = HT.el("select.input", { disabled: !canEdit || sold }, [["imei", "IMEI"], ["serial", "Serienummer"], ["barcode", "Eigen code"]].map(function (x) { return HT.el("option", { value: x[0], text: t(x[1]), selected: (d ? d.identifier_type : "imei") === x[0] }); }));
        var idVal = inp(d && !/^HT-BUYBACK-/.test(d.identifier_value) ? d.identifier_value : "", "35…", { max: 100 });
        var brand = inp(d ? d.brand : "Apple", "Apple"), model = inp(d ? d.model : "", "iPhone 13");
        var storage = inp(d ? d.storage : "", "128GB", { max: 40 }), color = inp(d ? d.color : "", t("Zwart"), { max: 60 }), cond = inp(d ? d.device_condition : "", t("Goed"), { max: 60 });
        var buy = inp(d ? String(num(d.purchase_cost)).replace(".", ",") : "", "0,00", { mode: "decimal" }), sell = inp(d && num(d.sale_price) ? String(num(d.sale_price)).replace(".", ",") : "", "0,00", { mode: "decimal" });
        var status = HT.el("select.input", { disabled: !canEdit || sold }, STATUS.filter(function (r) { return r[0] !== "تم البيع" || sold; }).map(function (r) { return HT.el("option", { value: r[0], text: t(r[1]), selected: (d ? d.status : "تم الشراء") === r[0] }); }));
        function f(l, el) { return HT.el("label.field", null, [HT.el("span", { text: t(l) }), el]); }
        var marginBox = HT.el("div.wo-sum");
        function paintMargin() {
          var c = num(buy.value) + (d ? num(d.recorded_cost) : 0), s = num(sell.value), m = s - c;
          marginBox.innerHTML = "<div><span>" + esc(t("Inkoop + kosten")) + "</span><b>" + HT.money(c) + "</b></div><div><span>" + esc(t(sold ? "Verkocht voor" : "Verkoopprijs")) + "</span><b>" + (s ? HT.money(s) : "—") + '</b></div><div class="' + (m < 0 ? "neg" : "pos") + '"><span>' + esc(t("Winst")) + "</span><b>" + (s ? HT.money(m) : "—") + "</b></div>";
        }
        buy.addEventListener("input", paintMargin); sell.addEventListener("input", paintMargin); paintMargin();
        var save = HT.el("button.btn.btn-primary", { type: "button", disabled: !canEdit || sold, text: t(isNew ? "Toevoegen" : "Opslaan"), onclick: function () {
          var idv = idVal.value.trim() || (d && d.identifier_value) || "";
          if (!idv) { HT.toast(t("Vul het IMEI of serienummer in."), "bad"); idVal.focus(); return; }
          if (!model.value.trim()) { HT.toast(t("Vul het model in."), "bad"); model.focus(); return; }
          var body = { deviceType: "commercial", identifierType: idVal.value.trim() ? idType.value : (d ? d.identifier_type : idType.value), identifierValue: idv, model: model.value.trim(), brand: brand.value.trim() || "Apple", status: status.value,
            purchaseCost: num(buy.value), salePrice: num(sell.value), storage: storage.value.trim(), color: color.value.trim(), deviceCondition: cond.value.trim() };
          save.disabled = true;
          HT.api(isNew ? API : API + "/" + d.id, { method: isNew ? "POST" : "PUT", body: body }).then(function () { HT.toast(t("Opgeslagen."), "ok"); dr.close(); load(); })
            .catch(function (e) { save.disabled = false; HT.toast(e.message, "bad"); });
        } });
        dr.body.append(
          HT.el("section.card", null, [
            sold ? HT.el("p.hint", { text: t("Dit toestel is verkocht en kan niet meer worden aangepast.") }) : null,
            HT.el("div.wo-grid", null, [f("Merk", brand), f("Model", model), f("Opslag", storage), f("Kleur", color)]),
            HT.el("div.wo-grid", null, [f("Soort nummer", idType), f("IMEI / serienummer", idVal), f("Staat", cond), f("Status", status)]),
            HT.el("div.wo-grid", null, [f("Inkoopprijs (€)", buy), f("Verkoopprijs (€)", sell)]),
            marginBox, HT.el("div.wo-actions", null, [save])
          ])
        );
        if (isNew) return;
        if (d.source_buyback_order_id) dr.body.appendChild(HT.el("a.btn.btn-sm", { href: "#/buyback?id=" + d.source_buyback_order_id, style: "margin:10px 0", html: HT.icon("download", 14) + "<span>" + esc(t("Bekijk inkoop")) + "</span>", onclick: function () { dr.close(); } }));
        /* add a cost (parts / refurbishment) */
        if (!sold && canEdit) {
          var what = HT.el("input.input", { placeholder: t("Bijv. nieuwe batterij, scherm, poetsen"), maxlength: 160 });
          var amt = HT.el("input.input", { placeholder: "€ 0,00", inputmode: "decimal" });
          var add = HT.el("button.btn", { type: "button", text: t("Kosten toevoegen"), onclick: function () {
            if (!what.value.trim() || !num(amt.value)) { HT.toast(t("Vul omschrijving en bedrag in."), "bad"); return; }
            add.disabled = true;
            HT.api(API + "/" + d.id + "/operations", { method: "POST", body: { operationType: "refurbishment", description: what.value.trim(), parts: [{ name: what.value.trim(), quantity: 1, cost: num(amt.value) }], additionalCost: 0 } })
              .then(function () { HT.toast(t("Kosten toegevoegd."), "ok"); dr.close(); load(); }).catch(function (e) { add.disabled = false; HT.toast(e.message, "bad"); });
          } });
          dr.body.appendChild(HT.el("section.card", null, [HT.el("h3", { text: t("Kosten toevoegen"), style: "margin:0 0 6px" }), HT.el("p.hint", { text: t("Onderdelen of reparatie aan dit toestel; telt mee in de winst.") }), HT.el("div.wo-part", null, [what, amt, add])]));
          /* sell */
          var price = HT.el("input.input", { placeholder: "€ 0,00", inputmode: "decimal", value: num(d.sale_price) ? String(num(d.sale_price)).replace(".", ",") : "" });
          var ref = HT.el("input.input", { placeholder: t("Bijv. bestelling HT-12, verkocht in de winkel"), maxlength: 120 });
          var sellBtn = HT.el("button.btn.btn-primary", { type: "button", text: t("Verkocht"), onclick: function () {
            if (!num(price.value)) { HT.toast(t("Vul de verkoopprijs in."), "bad"); return; }
            if (!window.confirm(t("Dit toestel als verkocht registreren?"))) return;
            sellBtn.disabled = true;
            HT.api(API + "/" + d.id + "/sale", { method: "POST", body: { salePrice: num(price.value), reference: ref.value.trim() } })
              .then(function () { HT.toast(t("Verkoop geregistreerd."), "ok"); dr.close(); load(); }).catch(function (e) { sellBtn.disabled = false; HT.toast(e.message, "bad"); });
          } });
          dr.body.appendChild(HT.el("section.card", null, [HT.el("h3", { text: t("Verkoop registreren"), style: "margin:0 0 10px" }), HT.el("div.wo-grid", null, [HT.el("label.field", null, [HT.el("span", { text: t("Verkocht voor (€)") }), price]), HT.el("label.field", null, [HT.el("span", { text: t("Referentie") }), ref])]), HT.el("div.wo-actions", null, [sellBtn])]));
        }
        /* history */
        var hist = HT.el("div.crm-tl");
        dr.body.appendChild(HT.el("section.card", null, [HT.el("h3", { text: t("Geschiedenis"), style: "margin:0 0 10px" }), hist]));
        HT.api(API + "/" + d.id + "/operations").then(function (r) {
          var OP = { purchase: "Inkoop", repair: "Reparatie", refurbishment: "Kosten", sale: "Verkoop", note: "Notitie" };
          (r.operations || []).forEach(function (o) {
            var c = (o.parts || []).reduce(function (s, p) { return s + num(p.cost) * (Number(p.quantity) || 1); }, 0) + num(o.additional_cost);
            var row = HT.el("div.crm-it");
            row.innerHTML = '<span class="crm-ic">' + HT.icon(o.operation_type === "sale" ? "cart" : o.operation_type === "purchase" ? "download" : "wrench", 15) + '</span><span class="crm-txt"><b>' + esc(t(OP[o.operation_type] || o.operation_type)) + (o.status ? " · " + esc(label(o.status)) : "") + "</b><small>" + esc([o.description, HT.date(o.created_at)].filter(Boolean).join(" · ")) + '</small></span><span class="crm-right">' + (o.operation_type === "sale" ? "<b>" + HT.money(num(o.sale_price)) + "</b>" : c ? "<b>− " + HT.money(c) + "</b>" : "") + "</span>";
            hist.appendChild(row);
          });
          if (!hist.children.length) hist.appendChild(HT.el("p.hint", { text: t("Nog geen geschiedenis.") }));
        });
      }

      function load() {
        grid.textContent = ""; grid.appendChild(HT.el("p.empty", { text: t("Laden…") }));
        return HT.api(API + "?type=commercial").then(function (r) { st.list = r.devices || []; st.summary = r.summary || {}; paint(); })
          .catch(function (e) { grid.textContent = ""; grid.appendChild(HT.el("p.empty", { text: e.message })); });
      }
      load();
    }
  };
})();
