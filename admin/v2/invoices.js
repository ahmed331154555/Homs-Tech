/* HOMS TECH admin v2: invoices (Facturen). Archive with concept, definitief and verstuurd states; create form with per-line VAT; PDF and e-mail. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var BASE = "/api/admin/invoices";
  var SETTINGS = "/api/admin/invoice-settings";
  var CONCEPT = "Concept / test";
  var SELLER_FIELDS = ["legalName", "tradeName", "address", "postalCode", "city", "country", "kvkNumber", "vatId", "iban", "email", "phone", "website"];
  var SELLER_LABELS = { legalName: "Juridische naam", tradeName: "Handelsnaam", address: "Vestigingsadres", postalCode: "Postcode", city: "Plaats", country: "Land", kvkNumber: "KvK-nummer", vatId: "BTW-nummer", iban: "IBAN", email: "E-mail", phone: "Telefoon", website: "Website" };
  var STATES = [
    { key: "", label: "Alle" },
    { key: CONCEPT, label: "Concept" },
    { key: "definitief", label: "Definitief" },
    { key: "sent", label: "Verstuurd" }
  ];
  var VAT_RATES = [21, 9, 0];
  var PAYMENT = [["bank", "Bankoverschrijving"], ["cash", "Contant"], ["pin", "Pin"], ["online", "Online"], ["other", "Overig"]];
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /* ---- pure helpers (exposed for tests) ---- */
  function statusOf(inv) { return inv.status || CONCEPT; }
  function stateLabel(s) {
    var m = STATES.filter(function (x) { return x.key === s; })[0];
    return m && m.key ? m.label : "Concept";
  }
  function stateTone(s) { return s === "sent" ? "violet" : s === "definitief" ? "info" : "warn"; }
  function matches(inv, q) {
    if (!q) return true;
    var hay = [inv.invoice_number, inv.customer_name, inv.customer_company_name, inv.customer_email].join(" ").toLowerCase();
    return hay.indexOf(String(q).toLowerCase()) > -1;
  }
  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  /* Same arithmetic as the server: round each line to cents, then add. */
  function totals(lines) {
    var sub = 0, vat = 0;
    (lines || []).forEach(function (l) {
      var ls = round2(Number(l.quantity) * Number(l.unitPrice));
      sub = round2(sub + ls);
      vat = round2(vat + round2(ls * Number(l.vatRate) / 100));
    });
    return { subtotal: sub, vatTotal: vat, total: round2(sub + vat) };
  }
  /* Returns an error message in Dutch (the same rules the server enforces), or null. */
  function validate(b) {
    if (!String(b.customerName || b.customerCompanyName || "").trim()) return "Vul een naam of bedrijfsnaam in.";
    if (b.customerType === "business" && !String(b.customerCompanyName || "").trim()) return "Vul de bedrijfsnaam in voor een zakelijke klant.";
    if (b.customerEmail && !EMAIL.test(String(b.customerEmail).trim())) return "Vul een geldig e-mailadres in.";
    if (!b.lines || !b.lines.length) return "Voeg minimaal één factuurregel toe.";
    for (var i = 0; i < b.lines.length; i++) {
      var l = b.lines[i];
      if (!String(l.description || "").trim()) return "Elke regel heeft een omschrijving nodig.";
      if (!(Number.isInteger(Number(l.quantity)) && Number(l.quantity) >= 1 && Number(l.quantity) <= 999)) return "Het aantal moet een geheel getal tussen 1 en 999 zijn.";
      if (!(Number(l.unitPrice) >= 0 && Number(l.unitPrice) <= 1000000)) return "De prijs per stuk moet tussen 0 en 1.000.000 liggen.";
      if (VAT_RATES.indexOf(Number(l.vatRate)) === -1) return "Kies een geldig BTW-tarief (0%, 9% of 21%).";
    }
    return null;
  }
  HT.invoices = { stateLabel: stateLabel, stateTone: stateTone, matches: matches, totals: totals, validate: validate, STATES: STATES, VAT_RATES: VAT_RATES, round2: round2 };

  /* ---- small DOM helpers ---- */
  function when(v) { return v ? HT.date(v) : ""; }
  function kv(label, valueHtml) { return '<div class="kv"><span>' + esc(t(label)) + "</span><strong>" + valueHtml + "</strong></div>"; }
  function card(title, children) {
    var c = HT.el("section.card");
    c.appendChild(HT.el("h3", { text: t(title), style: "margin-bottom:12px" }));
    (children || []).forEach(function (n) { if (n) c.appendChild(n); });
    return c;
  }
  function field(label, el) { return HT.el("div.field", null, [HT.el("label", { text: t(label) }), el]); }
  function input(attrs, value) { var el = HT.el("input.input", attrs); el.value = value == null ? "" : value; return el; }
  function select(options, value) {
    return HT.el("select.input", null, options.map(function (o) {
      return HT.el("option", { value: o[0], text: t(o[1]), selected: o[0] === value });
    }));
  }
  /* Runs one write, toasts the result and then calls reload(); the button stays disabled while it runs. */
  function act(btn, request, okMsg, reload) {
    var label = btn.textContent;
    btn.disabled = true;
    return request().then(function (r) {
      HT.toast(t(okMsg), "ok");
      return reload(r);
    }).catch(function (e) {
      HT.toast(e.message, "bad");
      btn.disabled = false;
      btn.textContent = label;
    });
  }

  /* ---- seller settings (site.save) ---- */
  function settingsCard() {
    var d = HT.el("details.card");
    d.appendChild(HT.el("summary", { text: t("Bedrijfsgegevens op de factuur"), style: "cursor:pointer;font-weight:700" }));
    var inputs = {};
    var grid = HT.el("div.grid2");
    SELLER_FIELDS.forEach(function (f) {
      inputs[f] = input({ type: "text", maxlength: f === "address" ? "300" : "180" });
      grid.appendChild(field(SELLER_LABELS[f], inputs[f]));
    });
    var save = HT.el("button.btn.btn-primary", { type: "button", text: t("Gegevens opslaan"), onclick: function (e) {
      var payload = {};
      SELLER_FIELDS.forEach(function (f) { payload[f] = inputs[f].value.trim(); });
      act(e.currentTarget, function () { return HT.api(SETTINGS, { method: "PUT", body: payload }); }, "Bedrijfsgegevens opgeslagen.", function () {});
    } });
    d.appendChild(HT.el("div.stack", { style: "margin-top:12px" }, [
      HT.el("p.hint", { text: t("Deze gegevens staan op elke factuur. Een factuur kan pas worden verstuurd als de juridische naam, het adres en (bij bankbetaling) het IBAN zijn ingevuld."), style: "margin:0" }),
      grid,
      HT.el("div", null, [save])
    ]));
    d.addEventListener("toggle", function () {
      if (!d.open || d.dataset.loaded) return;
      d.dataset.loaded = "1";
      HT.api(SETTINGS).then(function (r) {
        SELLER_FIELDS.forEach(function (f) { inputs[f].value = (r.settings && r.settings[f]) || ""; });
      }).catch(function (e) { HT.toast(e.message, "bad"); });
    });
    return d;
  }

  /* ---- create form ---- */
  function createForm(onSaved) {
    var state = { type: "individual", lines: [{ description: "", quantity: 1, unitPrice: 0, vatRate: 21 }] };
    var f = {
      customerName: input({ type: "text", maxlength: "160" }),
      customerCompanyName: input({ type: "text", maxlength: "180" }),
      customerContactPerson: input({ type: "text", maxlength: "160" }),
      customerEmail: input({ type: "email", maxlength: "254" }),
      customerPhone: input({ type: "tel", maxlength: "40" }),
      customerAddress: input({ type: "text", maxlength: "300" }),
      customerPostalCode: input({ type: "text", maxlength: "20" }),
      customerCity: input({ type: "text", maxlength: "100" }),
      customerKvkNumber: input({ type: "text", maxlength: "30" }),
      customerVatId: input({ type: "text", maxlength: "40" }),
      reference: input({ type: "text", maxlength: "120" }),
      dueDate: input({ type: "date" }),
      deliveryDate: input({ type: "date" }),
      paymentMethod: select(PAYMENT, "bank"),
      paymentStatus: select([["unpaid", "Onbetaald"], ["paid", "Betaald"], ["partial", "Deels betaald"]], "unpaid"),
      notes: HT.el("textarea.input", { rows: "2", maxlength: "1200" })
    };
    var businessFields = {
      customerCompanyName: field("Bedrijfsnaam", f.customerCompanyName),
      customerContactPerson: field("Contactpersoon", f.customerContactPerson),
      customerKvkNumber: field("KvK-nummer", f.customerKvkNumber),
      customerVatId: field("BTW-nummer", f.customerVatId)
    };
    var typeRow = HT.el("div.seg", { role: "group", "aria-label": t("Klanttype") });
    var linesBox = HT.el("div.stack");
    var sumBox = HT.el("div.card", { style: "padding:12px" });

    function paintType() {
      typeRow.textContent = "";
      [["individual", "Particulier"], ["business", "Zakelijk"]].forEach(function (o) {
        var on = state.type === o[0];
        typeRow.appendChild(HT.el("button.seg-btn" + (on ? ".on" : ""), { type: "button", "aria-pressed": on ? "true" : "false", text: t(o[1]), onclick: function () { state.type = o[0]; paintType(); } }));
      });
      Object.keys(businessFields).forEach(function (k) { businessFields[k].style.display = state.type === "business" ? "" : "none"; });
    }
    function paintSum() {
      var tt = totals(state.lines);
      sumBox.innerHTML = kv("Subtotaal excl. BTW", esc(HT.money(tt.subtotal))) + kv("BTW", esc(HT.money(tt.vatTotal))) + kv("Totaal", "<b>" + esc(HT.money(tt.total)) + "</b>");
    }
    function paintLines() {
      linesBox.textContent = "";
      state.lines.forEach(function (l, i) {
        var desc = input({ type: "text", maxlength: "240", placeholder: t("Omschrijving"), "aria-label": t("Omschrijving") }, l.description);
        var qty = input({ type: "number", min: "1", max: "999", step: "1", "aria-label": t("Aantal") }, l.quantity);
        var price = input({ type: "number", min: "0", max: "1000000", step: "0.01", "aria-label": t("Prijs") }, l.unitPrice);
        var vat = select(VAT_RATES.map(function (r) { return [String(r), r + "%"]; }), String(l.vatRate));
        desc.addEventListener("input", function () { l.description = desc.value; });
        qty.addEventListener("input", function () { l.quantity = Number(qty.value); paintSum(); });
        price.addEventListener("input", function () { l.unitPrice = Number(price.value); paintSum(); });
        vat.addEventListener("change", function () { l.vatRate = Number(vat.value); paintSum(); });
        linesBox.appendChild(HT.el("div.inv-line", { style: "display:grid;grid-template-columns:minmax(0,1fr) 70px 110px 80px auto;gap:8px;align-items:center" }, [
          desc, qty, price, vat,
          HT.el("button.btn.btn-sm", { type: "button", text: "×", title: t("Regel verwijderen"), "aria-label": t("Regel verwijderen"), disabled: state.lines.length === 1, onclick: function () { state.lines.splice(i, 1); paintLines(); } })
        ]));
      });
      paintSum();
    }
    function collect() {
      var body = { customerType: state.type, lines: state.lines.map(function (l) {
        return { description: String(l.description || "").trim(), quantity: Number(l.quantity), unitPrice: Number(l.unitPrice), vatRate: Number(l.vatRate) };
      }) };
      Object.keys(f).forEach(function (k) { body[k] = f[k].value.trim(); });
      if (state.type !== "business") { body.customerCompanyName = ""; body.customerContactPerson = ""; body.customerKvkNumber = ""; body.customerVatId = ""; }
      return body;
    }

    var addLine = HT.el("button.btn", { type: "button", text: t("+ Regel toevoegen"), onclick: function () {
      if (state.lines.length < 80) { state.lines.push({ description: "", quantity: 1, unitPrice: 0, vatRate: 21 }); paintLines(); }
    } });
    var save = HT.el("button.btn.btn-primary", { type: "button", text: t("Concept opslaan"), onclick: function (e) {
      var body = collect();
      var err = validate(body);
      if (err) { HT.toast(t(err), "bad"); return; }
      act(e.currentTarget, function () { return HT.api(BASE, { method: "POST", body: body }); }, "Concept opgeslagen.", function (r) { return onSaved(r && r.invoice ? r.invoice.id : null); });
    } });

    paintType(); paintLines();
    return HT.el("div.stack", null, [
      HT.el("p.hint", { text: t("Een factuur wordt eerst als concept opgeslagen. Maak hem definitief voordat u hem verstuurt."), style: "margin:0" }),
      card("Klant", [typeRow, HT.el("div.grid2", null, [
        field("Naam", f.customerName), businessFields.customerCompanyName, businessFields.customerContactPerson,
        field("E-mailadres", f.customerEmail), field("Telefoon", f.customerPhone), field("Adres", f.customerAddress),
        field("Postcode", f.customerPostalCode), field("Plaats", f.customerCity), businessFields.customerKvkNumber, businessFields.customerVatId
      ])]),
      card("Factuurregels", [linesBox, HT.el("div", { style: "margin-top:8px" }, [addLine]), sumBox]),
      card("Betaling en details", [HT.el("div.grid2", null, [
        field("Betaalmethode", f.paymentMethod), field("Betaalstatus", f.paymentStatus), field("Vervaldatum", f.dueDate), field("Leverdatum", f.deliveryDate), field("Referentie", f.reference)
      ]), field("Opmerkingen (op de factuur)", f.notes)]),
      HT.el("div", null, [save])
    ]);
  }

  /* ---- invoice detail ---- */
  function detail(inv, ctx) {
    var wrap = HT.el("div.detail"), main = HT.el("div.stack"), side = HT.el("div.stack");
    var canEdit = HT.can("site.save");
    var base = BASE + "/" + encodeURIComponent(inv.id);
    var st = statusOf(inv);
    var lines = Array.isArray(inv.lines) ? inv.lines : [];
    var tt = totals(lines);
    var who = [inv.customer_company_name, inv.customer_name].filter(function (v, i, a) { return v && a.indexOf(v) === i; }).join(" · ");
    var address = [inv.customer_address, [inv.customer_postal_code, inv.customer_city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    var payment = (PAYMENT.filter(function (p) { return p[0] === inv.payment_method; })[0] || PAYMENT[4])[1];

    main.appendChild(HT.el("div.page-head", { style: "margin-bottom:0" }, [
      HT.el("div", null, [
        HT.el("h1", { html: esc(inv.invoice_number || "—") + " " + HT.pill(stateLabel(st), stateTone(st)), style: "font-size:22px;display:flex;gap:10px;align-items:center;flex-wrap:wrap" }),
        HT.el("p", { text: (inv.customer_type === "business" ? t("Zakelijk") : t("Particulier")) + " · " + when(inv.created_at) })
      ])
    ]));
    var cust = HT.el("section.card");
    cust.innerHTML = "<h3 style='margin-bottom:6px'>" + esc(t("Klant")) + "</h3>" +
      kv("Naam", esc(who || "—")) +
      kv("E-mail", inv.customer_email ? '<a href="mailto:' + esc(inv.customer_email) + '">' + esc(inv.customer_email) + "</a>" : "—") +
      kv("Telefoon", esc(inv.customer_phone || "—")) +
      kv("Adres", esc(address || "—")) +
      kv("Betaalmethode", esc(t(payment))) +
      kv("Vervaldatum", esc(inv.due_date ? HT.date(inv.due_date) : "—"));
    main.appendChild(cust);

    var rows = lines.map(function (l) {
      var ls = round2(Number(l.quantity) * Number(l.unitPrice));
      return "<tr><td>" + esc(l.description || "") + "</td><td class='num'>" + esc(String(l.quantity)) + "</td><td class='num'>" + esc(HT.money(l.unitPrice)) + "</td><td class='num'>" + esc(String(l.vatRate)) + "%</td><td class='num'>" + esc(HT.money(ls)) + "</td></tr>";
    }).join("");
    var tbl = HT.el("section.card");
    tbl.innerHTML = "<h3 style='margin-bottom:10px'>" + esc(t("Factuurregels")) + "</h3>" +
      '<div style="overflow-x:auto"><table class="table"><thead><tr><th>' + esc(t("Omschrijving")) + "</th><th class='num'>" + esc(t("Aantal")) + "</th><th class='num'>" + esc(t("Prijs")) + "</th><th class='num'>" + esc(t("BTW")) + "</th><th class='num'>" + esc(t("Bedrag")) + "</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
      '<div style="margin-top:12px">' + kv("Subtotaal excl. BTW", esc(HT.money(tt.subtotal))) + kv("BTW", esc(HT.money(tt.vatTotal))) + kv("Totaal", "<b>" + esc(HT.money(tt.total)) + "</b>") + "</div>";
    main.appendChild(tbl);

    var actions = [HT.el("a.btn", { href: base + "/pdf", target: "_blank", rel: "noopener noreferrer", text: t("PDF bekijken") })];
    if (canEdit && st === CONCEPT) {
      actions.push(HT.el("button.btn.btn-primary", { type: "button", text: t("Definitief maken"), onclick: function (e) {
        if (!window.confirm(t("Na definitief maken kan de factuur niet meer worden bewerkt of verwijderd. Doorgaan?"))) return;
        act(e.currentTarget, function () { return HT.api(base + "/finalize", { method: "POST", body: {} }); }, "Factuur is definitief.", ctx.reload);
      } }));
      actions.push(HT.el("p.hint", { text: t("Een concept kun je pas per e-mail versturen nadat je hem definitief hebt gemaakt."), style: "margin:0" }));
      actions.push(HT.el("button.btn.btn-danger", { type: "button", text: t("Concept verwijderen"), onclick: function (e) {
        if (!window.confirm(t("Dit concept definitief verwijderen?"))) return;
        act(e.currentTarget, function () { return HT.api(base, { method: "DELETE" }); }, "Concept verwijderd.", function () { ctx.close(); return ctx.reload(); });
      } }));
    }
    if (canEdit && st !== CONCEPT) {
      actions.push(HT.el("button.btn.btn-primary", { type: "button", text: t("E-mail versturen"), onclick: function (e) {
        if (!inv.customer_email) { HT.toast(t("Voor deze klant is geen e-mailadres opgeslagen."), "bad"); return; }
        act(e.currentTarget, function () { return HT.api(base + "/test-send", { method: "POST", body: {} }); }, "Factuur verstuurd.", ctx.reload);
      } }));
    }
    side.appendChild(card("Acties", [HT.el("div.stack", null, actions)]));
    if (inv.reference || inv.notes) {
      side.appendChild(card("Details", [HT.el("div", { html: kv("Referentie", esc(inv.reference || "—")) + kv("Opmerkingen", esc(inv.notes || "—")) })]));
    }
    wrap.appendChild(main);
    wrap.appendChild(side);
    return wrap;
  }

  /* ---- page ---- */
  HT.pages.invoices = {
    render: function (view) {
      var state = { all: [], status: "", q: "", sel: null, first: true };
      var wide = function () { return window.matchMedia("(min-width:1100px)").matches; };
      var tabs = HT.el("div.tabs.compact", { role: "tablist" });
      var search = HT.el("input.input", { type: "search", placeholder: t("Zoeken…"), "aria-label": t("Zoeken") });
      var rowsBox = HT.el("div.ow-rows"), pane = HT.el("div.ow-pane"), count = HT.el("span.ow-count");
      var canCreate = HT.can("site.save");
      var addBtn = canCreate ? HT.el("button.btn.btn-primary.btn-sm", { type: "button", text: t("+ Factuur"), onclick: function () { openCreate(); } }) : null;
      var left = HT.el("aside.card.ow-list", null, [
        HT.el("div.ow-head", null, [
          HT.el("h2", { html: HT.icon("invoice", 20) + "<span>" + esc(t("Facturen")) + "</span>" }), count, addBtn,
          HT.el("button.btn.btn-sm", { type: "button", title: t("Vernieuwen"), "aria-label": t("Vernieuwen"), html: HT.icon("refresh", 15), onclick: function () { load(); } })
        ]),
        tabs, HT.el("div.ow-search", null, [search]), rowsBox
      ]);
      view.appendChild(settingsCard());
      view.appendChild(HT.el("div.ow", null, [left, pane]));
      placeholder();
      search.addEventListener("input", function () { state.q = search.value.trim(); paint(); });

      function placeholder() {
        pane.textContent = "";
        pane.appendChild(HT.el("div.card.ow-empty", null, [HT.el("p.empty", { text: t("Selecteer een factuur om de details te zien.") })]));
      }
      function find(id) { return state.all.filter(function (x) { return String(x.id) === String(id); })[0]; }
      function visible() {
        return state.all.filter(function (x) { return (!state.status || statusOf(x) === state.status) && matches(x, state.q); });
      }
      function paint() {
        tabs.textContent = "";
        STATES.forEach(function (s) {
          var n = state.all.filter(function (x) { return !s.key || statusOf(x) === s.key; }).length;
          tabs.appendChild(HT.el("button.tab" + (state.status === s.key ? ".on" : ""), { type: "button", role: "tab", "aria-selected": state.status === s.key ? "true" : "false",
            onclick: function () { state.status = s.key; paint(); }, html: esc(t(s.label)) + " <b>" + n + "</b>" }));
        });
        count.textContent = String(state.all.length);
        rowsBox.textContent = "";
        var rows = visible();
        if (!state.all.length) { rowsBox.appendChild(HT.el("p.empty", { text: t("Nog geen facturen.") })); return; }
        if (!rows.length) { rowsBox.appendChild(HT.el("p.empty", { text: t("Geen facturen gevonden.") })); return; }
        rows.forEach(function (x) {
          var st = statusOf(x);
          var r = HT.el("button.ow-row" + (String(state.sel) === String(x.id) ? ".on" : ""), { type: "button", "data-id": x.id, onclick: function () { select(x.id); } });
          r.innerHTML = '<span class="no">' + esc(x.invoice_number || "—") + "</span>" +
            '<span class="who"><strong>' + esc(x.customer_company_name || x.customer_name || "—") + "</strong><small>" + esc(when(x.created_at)) + "</small></span>" +
            '<span class="amt">' + esc(HT.money(x.total)) + "</span>" +
            '<span class="st">' + HT.pill(stateLabel(st), stateTone(st)) + "</span>";
          rowsBox.appendChild(r);
        });
      }
      function showPane(id) {
        var inv = find(id);
        if (!inv) { placeholder(); return; }
        pane.textContent = "";
        pane.appendChild(detail(inv, {
          reload: function () { return load(); },
          close: function () { state.sel = null; paint(); placeholder(); }
        }));
      }
      function openDrawer(id) {
        var inv = find(id);
        if (!inv) return;
        var dr = HT.drawer(t("Factuur") + " " + (inv.invoice_number || ""), function () { load(); });
        dr.body.appendChild(detail(inv, {
          reload: function () { dr.close(); return load(); },
          close: function () { dr.close(); }
        }));
      }
      function select(id) {
        state.sel = id;
        paint();
        if (wide()) showPane(id); else openDrawer(id);
      }
      function openCreate() {
        state.sel = null;
        paint();
        if (wide()) {
          pane.textContent = "";
          pane.appendChild(createForm(function (newId) { return load(newId); }));
          return;
        }
        var dr = HT.drawer(t("Factuur aanmaken"), null);
        dr.body.appendChild(createForm(function (newId) { dr.close(); return load(newId); }));
      }
      function load(selectId) {
        rowsBox.textContent = "";
        rowsBox.appendChild(HT.el("p.empty", { text: t("Laden…") }));
        return HT.api(BASE).then(function (r) {
          state.all = r.invoices || [];
          if (selectId != null) state.sel = selectId;
          paint();
          if (state.sel != null && wide()) showPane(state.sel);
          else if (state.first && wide() && state.all.length) { state.first = false; select(state.all[0].id); }
          else if (state.sel == null && wide() && !pane.firstChild) placeholder();
          state.first = false;
        }).catch(function (e) {
          rowsBox.textContent = "";
          rowsBox.appendChild(HT.el("p.empty", { text: e.message }));
        });
      }
      load();
    }
  };
})();
