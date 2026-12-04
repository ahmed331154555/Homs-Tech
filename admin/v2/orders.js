/* HOMS TECH admin v2: webshop orders (phones + shop) with a full detail drawer. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var STATUSES = ["Nieuw", "In behandeling", "Verzonden", "Voltooid", "Geannuleerd"];
  var PHONE_TYPES = ["phone", "telefoon", "smartphone", "iphone", "mobile", "device"];
  var CHECKS = [
    ["model_storage_color", "Model, opslag en kleur komen overeen"], ["screen_touch", "Scherm en touchscreen werken correct"],
    ["battery", "Batterij gecontroleerd"], ["face_id_touch_id", "Face ID / Touch ID gecontroleerd"],
    ["cameras", "Voor- en achtercamera gecontroleerd"], ["speakers_microphone", "Luidsprekers en microfoon gecontroleerd"],
    ["charging", "Opladen en laadpoort gecontroleerd"], ["network_wifi_sim", "Netwerk, wifi en simkaart gecontroleerd"],
    ["icloud_activation_lock", "iCloud en activeringsslot gecontroleerd"], ["cosmetic_condition", "Uiterlijke staat gecontroleerd"],
    ["cleaning", "Toestel gereinigd"], ["accessories", "Accessoires gecontroleerd"],
    ["secure_packaging", "Veilig verpakt"], ["shipping_address", "Verzendadres gecontroleerd"]
  ];
  var NEXT = { "Nieuw": ["In behandeling", "▶ Naar in behandeling", "btn-violet"], "In behandeling": ["Verzonden", "Verzenden", "btn-violet"], "Verzonden": ["Voltooid", "✓ Afronden", "btn-green"] };

  function items(o) { return Array.isArray(o.items) ? o.items : []; }
  function hasPhone(o) { return items(o).some(function (i) { return PHONE_TYPES.indexOf(String(i && (i.type || i.product_type || i.category || i.kind) || "").trim().toLowerCase()) > -1; }); }
  function opt(i, k) { var o = i.options && typeof i.options === "object" ? i.options : {}; return o[k] || i[k] || ""; }
  function unit(i) { return Number(i.unitPrice != null ? i.unitPrice : i.unit_price != null ? i.unit_price : i.price) || 0; }
  function qty(i) { return Math.max(1, Number(i.qty || i.quantity || 1)); }
  function img(i) { return i.image || i.image_url || i.imageUrl || i.thumbnail || i.photo || (Array.isArray(i.images) && i.images[0]) || ""; }
  function pillHtml(text, tone) { return HT.pill(text, tone); }
  function fmt(v) { return v ? HT.date(v) : ""; }

  /* ---------------- Master/detail page ---------------- */
  function listPage(kind) {
    return {
      render: function (view) {
        var state = { all: [], status: "", q: "", type: kind || "", sel: null, first: true };
        var wide = function () { return window.matchMedia("(min-width:1100px)").matches; };
        var tabs = HT.el("div.tabs.compact", { role: "tablist" });
        var types = HT.el("div.seg");
        var search = HT.el("input.input", { type: "search", placeholder: t("Zoeken…"), "aria-label": t("Zoeken") });
        var rowsBox = HT.el("div.ow-rows");
        var pane = HT.el("div.ow-pane");
        var count = HT.el("span.ow-count");
        var left = HT.el("aside.card.ow-list", null, [
          HT.el("div.ow-head", null, [HT.el("h2", { html: HT.icon("cart", 20) + "<span>" + esc(t("Bestellingen")) + "</span>" }), count,
            HT.el("button.btn.btn-sm", { type: "button", title: t("Vernieuwen"), "aria-label": t("Vernieuwen"), html: HT.icon("refresh", 15), onclick: function () { reload(); } })]),
          kind ? null : types, tabs, HT.el("div.ow-search", null, [search]), rowsBox
        ]);
        view.appendChild(HT.el("div.ow", null, [left, pane]));
        placeholder();
        search.addEventListener("input", function () { state.q = search.value.trim().toLowerCase(); paint(); });

        function placeholder() { pane.textContent = ""; pane.appendChild(HT.el("div.card.ow-empty", null, [HT.el("p.empty", { text: t("Selecteer een bestelling om de details te zien.") })])); }
        function mine() { return state.all.filter(function (o) { return !state.type || (state.type === "shop" ? HT.isShopOrder(o) : !HT.isShopOrder(o)); }); }
        function visible() {
          return mine().filter(function (o) {
            if (state.status && o.status !== state.status) return false;
            if (!state.q) return true;
            var hay = [o.id, HT.orderNo(o.id), o.name, o.email, o.phone, o.postcode, o.city, items(o).map(function (i) { return i.name || i.title || ""; }).join(" ")].join(" ").toLowerCase();
            return hay.indexOf(state.q) > -1;
          });
        }
        function paint() {
          var list = mine();
          if (!kind) {
            types.textContent = "";
            [["", "Alle types"], ["phone", "Telefoons"], ["shop", "Shop"]].forEach(function (d) {
              types.appendChild(HT.el("button" + (state.type === d[0] ? ".on" : ""), { type: "button", text: t(d[1]), onclick: function () { state.type = d[0]; paint(); } }));
            });
          }
          tabs.textContent = "";
          [["", "Alle"]].concat(STATUSES.map(function (s) { return [s, s]; })).forEach(function (d) {
            var n = d[0] ? list.filter(function (o) { return o.status === d[0]; }).length : list.length;
            tabs.appendChild(HT.el("button.tab" + (state.status === d[0] ? ".on" : ""), { type: "button", role: "tab", "aria-selected": state.status === d[0] ? "true" : "false", onclick: function () { state.status = d[0]; paint(); }, html: esc(t(HT.statusLabel(d[1]))) + " <b>" + n + "</b>" }));
          });
          var rows = visible();
          count.textContent = String(list.length);
          rowsBox.textContent = "";
          if (!rows.length) { rowsBox.appendChild(HT.el("p.empty", { text: t("Geen bestellingen gevonden.") })); return; }
          rows.forEach(function (o) {
            var first = items(o)[0] || {}, p = HT.payInfo(o);
            var name = (first.name || first.title || first.product_name || "") + (items(o).length > 1 ? " +" + (items(o).length - 1) : "");
            var r = HT.el("button.ow-row" + (String(state.sel) === String(o.id) ? ".on" : ""), { type: "button", "data-id": o.id, onclick: function () { select(o.id); } });
            r.innerHTML = '<span class="no">' + esc(HT.orderNo(o.id)) + "</span>" +
              '<span class="who"><strong>' + esc(o.name || "—") + "</strong><small>" + esc([name, HT.date(o.created_at)].filter(Boolean).join(" · ")) + "</small></span>" +
              '<span class="amt">' + HT.money(o.total) + "</span>" +
              '<span class="st">' + pillHtml(o.status || "Nieuw", HT.statusTone(o.status)) + (p[0] === "Betaald" ? "" : pillHtml(p[0], p[1])) + "</span>";
            rowsBox.appendChild(r);
          });
        }
        function select(id) {
          state.sel = id; paint();
          if (wide()) loadPane(id); else openOrder(id, reload);
        }
        function loadPane(id) {
          return HT.api("/api/admin/webshop-orders/" + encodeURIComponent(id)).then(function (r) {
            if (String(state.sel) !== String(id)) return;
            pane.textContent = "";
            pane.appendChild(detail(r.order, {
              reload: function () { return loadPane(id).then(function () { return refreshList(); }); },
              close: function () { state.sel = null; placeholder(); reload(); }
            }));
          }).catch(function (e) { pane.textContent = ""; pane.appendChild(HT.el("p.empty", { text: e.message })); });
        }
        function refreshList() { HT.stats.refresh(); return HT.api("/api/admin/webshop-orders").then(function (r) { state.all = r.orders || []; paint(); }); }
        function load() {
          rowsBox.textContent = "";
          rowsBox.appendChild(HT.el("p.empty", { text: t("Laden…") }));
          return HT.api("/api/admin/webshop-orders").then(function (r) {
            state.all = r.orders || []; paint();
            if (state.first) {
              /* Open the order from a dashboard link (#/orders?id=12); otherwise the newest one on wide screens. */
              var want = HT.hashParam("id"), hit = want && state.all.filter(function (o) { return String(o.id) === want; })[0];
              if (hit) { state.first = false; state.type = ""; select(hit.id); }
              else if (wide()) { var v = visible(); if (v.length) { state.first = false; select(v[0].id); } }
            }
          }).catch(function (e) { rowsBox.textContent = ""; rowsBox.appendChild(HT.el("p.empty", { text: e.message })); });
        }
        function reload() { HT.stats.refresh(); return load(); }
        load();
      }
    };
  }

  /* ---------------- Detail drawer ---------------- */
  function openOrder(id, onChange) {
    var dr = HT.drawer(t("Bestelling") + " " + HT.orderNo(id), null);
    dr.body.appendChild(HT.el("p.empty", { text: t("Laden…") }));
    function load() {
      return HT.api("/api/admin/webshop-orders/" + encodeURIComponent(id)).then(function (r) {
        dr.body.textContent = "";
        dr.body.appendChild(detail(r.order, { reload: function () { return load().then(function () { if (onChange) onChange(); }); }, close: function () { dr.close(); if (onChange) onChange(); } }));
      }).catch(function (e) { dr.body.textContent = ""; dr.body.appendChild(HT.el("p.empty", { text: e.message })); });
    }
    load();
  }

  function line(ic, label, value) { return '<div class="line"><span class="i">' + HT.icon(ic, 15) + "</span><div><small>" + esc(t(label)) + "</small><strong>" + value + "</strong></div></div>"; }
  function kv(label, value) { return '<div class="kv"><span>' + esc(t(label)) + "</span><strong>" + value + "</strong></div>"; }
  function card(title, inner) { var c = HT.el("section.card"); c.innerHTML = "<h3 style='margin-bottom:12px'>" + esc(t(title)) + "</h3>"; if (inner) [].concat(inner).forEach(function (n) { c.appendChild(n); }); return c; }

  /* A card that folds open and closed; the summary shows a short status pill. */
  function fold(title, badge, tone, open, inner) {
    var d = HT.el("details.card.fold", { open: open || null });
    d.appendChild(HT.el("summary", { html: "<h3>" + esc(t(title)) + "</h3>" + (badge ? pillHtml(badge, tone) : "") + HT.icon("chev", 16) }));
    var body = HT.el("div.fold-body");
    [].concat(inner).forEach(function (n) { if (n) body.appendChild(n); });
    d.appendChild(body);
    return d;
  }

  function save(btn, fn, okMsg, ctx) {
    var label = btn.textContent;
    btn.disabled = true;
    return fn().then(function () { HT.toast(t(okMsg), "ok"); return ctx.reload(); })
      .catch(function (e) { HT.toast(e.message, "bad"); btn.disabled = false; btn.textContent = label; });
  }

  function detail(o, ctx) {
    var wrap = HT.el("div.detail"), main = HT.el("div.stack"), side = HT.el("div.stack.side-col");
    var p = HT.payInfo(o), canEdit = HT.can("webshop_orders.update"), paid = p[0] === "Betaald";
    var phoneDigits = String(o.phone || "").replace(/[^\d+]/g, "");
    var a1 = [o.street, o.house_number].filter(Boolean).join(" "), a2 = [o.postcode, o.city].filter(Boolean).join(" ");
    var notes = Array.isArray(o.notes) ? o.notes : [];
    var tracking = o.tracking_number ? (o.tracking_url ? '<a href="' + esc(o.tracking_url) + '" target="_blank" rel="noopener noreferrer">' + esc(o.tracking_number) + "</a>" : esc(o.tracking_number)) : esc(t("Nog niet aangemaakt"));

    /* header */
    var head = HT.el("div.page-head", { style: "margin-bottom:0" }, [
      HT.el("div", null, [
        HT.el("h1", { html: esc(t("Bestelling")) + " " + esc(HT.orderNo(o.id)) + " " + pillHtml(o.status || "Nieuw", HT.statusTone(o.status)), style: "font-size:22px;display:flex;gap:10px;align-items:center;flex-wrap:wrap" }),
        HT.el("p", { text: t("Geplaatst op:") + " " + HT.date(o.created_at) })
      ]),
      HT.el("div", { style: "display:flex;gap:8px" }, [
        HT.el("button.btn", { type: "button", title: t("Kies in het printvenster: Opslaan als PDF"), html: HT.icon("print", 16) + "<span>" + esc(t("Printen / PDF")) + "</span>", onclick: function () { window.print(); } }),
        actionsMenu(o, ctx, canEdit)
      ])
    ]);
    head.classList.add("o-head");
    main.appendChild(head);

    /* customer + order cards */
    var c1 = HT.el("section.card"), c2 = HT.el("section.card");
    c1.innerHTML = "<h3 style='margin-bottom:12px'>" + esc(t("Klantgegevens")) + "</h3>" +
      line("user", "Naam", esc(o.name || "—")) +
      line("mail", "E-mail", o.email ? '<a href="mailto:' + esc(o.email) + '">' + esc(o.email) + "</a>" : "—") +
      line("phone", "Telefoon", o.phone ? '<a href="tel:' + esc(phoneDigits) + '">' + esc(o.phone) + "</a>" : "—") +
      line("truck", "Verzendadres", a1 || a2 ? esc(a1) + "<br>" + esc(a2) + "<br>Nederland" : "—") +
      (phoneDigits ? '<a class="btn btn-sm" target="_blank" rel="noopener noreferrer" href="https://wa.me/' + esc(phoneDigits.replace(/^\+/, "")) + '">WhatsApp</a>' : "");
    c2.innerHTML = "<h3 style='margin-bottom:6px'>" + esc(t("Bestelgegevens")) + "</h3>" +
      kv("Betaalmethode", HT.payChip(o.payment_method) + " " + pillHtml(p[0], p[1])) +
      kv("Verzendmethode", esc(o.shipping_method || t("Nog niet gekozen"))) +
      kv("Track & Trace", tracking) +
      kv("Opmerkingen", notes.length ? esc(notes[0].note) : esc(t("Geen"))) +
      kv("Voorraad", o.inventory_deducted_at ? pillHtml("Bijgewerkt", "ok") : pillHtml("Nog niet verwerkt", "info")) +
      (o.trade_in_order_id ? kv("Inruil", esc(t("Inkoop")) + " #" + esc(o.trade_in_order_id) + " " + pillHtml(o.trade_in_status || "—", "info")) : "");
    main.appendChild(HT.el("div.grid2.o-info", null, [c1, c2]));

    /* products */
    var subtotal = 0;
    var rows = items(o).map(function (i) {
      var q = qty(i), u = unit(i); subtotal += u * q;
      var opts = [["Kleur", opt(i, "color") || opt(i, "colour")], ["Opslag", opt(i, "storage")], ["Kwaliteit", opt(i, "condition")]].filter(function (x) { return x[1]; })
        .map(function (x) { return "<div>" + esc(t(x[0])) + ": <b>" + esc(x[1]) + "</b></div>"; }).join("");
      var im = img(i);
      return "<tr><td data-l='" + esc(t("Product")) + "'><div class='prod'>" + (im ? "<img src='" + esc(im) + "' alt='' loading='lazy' onerror=\"this.style.display='none'\">" : "<span class='ph'>📱</span>") + "<strong>" + esc(i.name || i.title || i.product_name || "Product") + "</strong></div></td>" +
        "<td data-l='" + esc(t("Opties")) + "'>" + (opts || "—") + "</td><td data-l='" + esc(t("Aantal")) + "'>" + q + "</td><td data-l='" + esc(t("Prijs")) + "'>" + HT.money(u) + "</td><td data-l='" + esc(t("Totaal")) + "'><b>" + HT.money(u * q) + "</b></td></tr>";
    }).join("");
    var total = Number(o.total) || 0, credit = Number(o.trade_in_applied_credit) || 0, other = total - (subtotal - credit);
    var prod = HT.el("section.card");
    prod.innerHTML = "<h3 style='margin-bottom:12px'>" + esc(t("Producten")) + "</h3><div style='overflow-x:auto'><table class='table cards'><thead><tr>" + ["Product", "Opties", "Aantal", "Prijs", "Totaal"].map(function (h) { return "<th>" + esc(t(h)) + "</th>"; }).join("") + "</tr></thead><tbody>" + (rows || "<tr><td colspan='5'>—</td></tr>") + "</tbody></table></div>" +
      "<div class='totals'><div><span>" + esc(t("Subtotaal")) + "</span><b>" + HT.money(subtotal) + "</b></div>" +
      (credit > 0 ? "<div><span>" + esc(t("Inruilwaarde")) + "</span><b>− " + HT.money(credit) + "</b></div>" : "") +
      "<div><span>" + esc(t("Verzending & overige kosten")) + "</span><b>" + HT.money(Math.abs(other) > 0.009 ? other : 0) + "</b></div>" +
      "<div class='t'><span>" + esc(t("Totaal")) + "</span><b>" + HT.money(total) + "</b></div></div>";
    main.appendChild(prod);

    /* actions */
    if (canEdit) {
      var actions = HT.el("section.card.actions.next-step", null, [HT.el("h3", { text: t("Volgende stap") })]);
      if (!paid && o.status !== "Geannuleerd") actions.appendChild(HT.el("button.btn.btn-green", { type: "button", text: "✓ " + t("Betaling controleren"), onclick: function () { document.getElementById("v2-payment").scrollIntoView({ behavior: "smooth" }); } }));
      var nx = NEXT[o.status];
      if (nx) actions.appendChild(HT.el("button.btn." + nx[2], { type: "button", id: "nextStep", text: nx[1].indexOf("▶") === 0 || nx[1].indexOf("✓") === 0 ? t(nx[1]) : "🚚 " + t(nx[1]), onclick: function (e) { setStatus(o, nx[0], e.currentTarget, ctx); } }));
      var sel = HT.el("select.input", { id: "statusSel", "aria-label": t("Status wijzigen") }, STATUSES.map(function (s) { return HT.el("option", { value: s, text: t(HT.statusLabel(s)), selected: s === o.status }); }));
      sel.addEventListener("change", function () { setStatus(o, sel.value, sel, ctx, function () { sel.value = o.status; }); });
      actions.appendChild(HT.el("div.field.sel", { style: "margin:0" }, [HT.el("label", { text: t("Status wijzigen") }), sel]));
      side.appendChild(actions);
    }
    side.appendChild(workflow(o, p)).classList.add("o-flow");

    /* phone inspection */
    if (hasPhone(o)) {
      var saved = o.inspection_checks && typeof o.inspection_checks === "object" ? o.inspection_checks : {};
      var boxes = {}, grid = HT.el("div.checks");
      CHECKS.forEach(function (c) {
        var cb = HT.el("input", { type: "checkbox", checked: saved[c[0]] === true, disabled: !canEdit });
        boxes[c[0]] = cb;
        grid.appendChild(HT.el("label.check", null, [cb, t(c[1])]));
      });
      var done = CHECKS.filter(function (c) { return saved[c[0]] === true; }).length;
      var inspBtn = HT.el("button.btn.btn-primary", { type: "button", text: t("Controle opslaan"), disabled: !canEdit, onclick: function (e) {
        var checks = {}; CHECKS.forEach(function (c) { checks[c[0]] = boxes[c[0]].checked; });
        save(e.currentTarget, function () { return HT.api("/api/admin/webshop-orders/" + o.id + "/inspection", { method: "PUT", body: { checks: checks } }); }, "Controle opgeslagen.", ctx);
      } });
      /* Folded away until it is needed: open while the phone is being prepared or when work is half done. */
      main.appendChild(fold("Telefooncontrole", done + " / " + CHECKS.length, done === CHECKS.length ? "ok" : done ? "warn" : "mut",
        o.status === "In behandeling" || (done > 0 && done < CHECKS.length),
        [HT.el("p.hint", { text: t("Alle punten zijn nodig voordat de bestelling kan worden verzonden."), style: "margin:0 0 10px" }), grid, HT.el("div", { style: "margin-top:12px" }, [inspBtn])]));
    }

    /* payment */
    var paySel = HT.el("select.input", { id: "payStatus" }, [["Unpaid", "Niet betaald"], ["Processing", "In behandeling"], ["Paid", "Betaald"], ["Failed", "Mislukt"]].map(function (d) {
      var cur = String(o.payment_status || "Unpaid");
      return HT.el("option", { value: d[0], text: t(d[1]), selected: d[0].toLowerCase() === cur.toLowerCase() });
    }));
    var payCard = card("Betaling", [
      HT.el("div", { html: kv("Betaalmethode", esc(o.payment_method || "—")) + kv("Transactie-ID", esc(o.mollie_payment_id || o.paypal_order_id || "—")) }),
      HT.el("div.field", { style: "margin-top:12px" }, [HT.el("label", { text: t("Betaalstatus aanpassen") }), paySel]),
      HT.el("p.hint", { text: t("Bij Betaald wordt de voorraad automatisch bijgewerkt."), style: "margin:0 0 10px" }),
      HT.el("button.btn.btn-primary", { type: "button", disabled: !canEdit, text: t("Betaalstatus opslaan"), onclick: function (e) {
        save(e.currentTarget, function () { return HT.api("/api/admin/webshop-orders/" + o.id + "/payment", { method: "PUT", body: { payment_status: paySel.value } }); }, "Betaalstatus opgeslagen.", ctx);
      } })
    ]);
    payCard.id = "v2-payment";
    payCard.classList.add("o-pay");
    side.appendChild(payCard);

    /* shipping */
    var car = HT.el("select.input", { id: "carrier" }, [["", "Nog niet gekozen"], ["PostNL", "PostNL"], ["DHL", "DHL"]].map(function (d) { return HT.el("option", { value: d[0], text: t(d[1]), selected: d[0] === (o.shipping_method || "") }); }));
    var trk = HT.el("input.input", { id: "trk", type: "text", maxlength: "160", value: o.tracking_number || "", placeholder: "3SABCD1234567" });
    var url = HT.el("input.input", { id: "trkUrl", type: "url", maxlength: "1000", value: o.tracking_url || "", placeholder: "https://…" });
    side.appendChild(card("Verzending", [
      HT.el("div.grid2", null, [HT.el("div.field", null, [HT.el("label", { text: t("Vervoerder") }), car]), HT.el("div.field", null, [HT.el("label", { text: t("Trackingnummer") }), trk])]),
      HT.el("div.field", null, [HT.el("label", { text: t("Tracking-URL") }), url]),
      HT.el("button.btn.btn-primary", { type: "button", disabled: !canEdit, text: t("Verzending opslaan"), onclick: function (e) {
        save(e.currentTarget, function () {
          return HT.api("/api/admin/webshop-orders/" + o.id + "/shipping", { method: "PUT", body: { shipping_method: car.value, tracking_number: trk.value.trim(), tracking_url: url.value.trim(), payment_status: o.payment_status || "Unpaid" } });
        }, "Verzendgegevens opgeslagen.", ctx);
      } })
    ]));

    /* refunds */
    main.appendChild(refundCard(o, canEdit, ctx));

    /* notes */
    var ta = HT.el("textarea.input", { maxlength: "2000", rows: "3", placeholder: t("Schrijf een interne notitie over deze bestelling…"), id: "noteText" });
    var nList = HT.el("div", null, notes.map(function (n) {
      var d = HT.el("div.note"); d.innerHTML = esc(n.note) + "<small>" + esc(n.created_by || "") + " · " + esc(HT.date(n.created_at)) + "</small>"; return d;
    }));
    side.appendChild(card("Notities", [nList, canEdit ? HT.el("div", null, [ta, HT.el("div", { style: "margin-top:10px" }, [HT.el("button.btn", { type: "button", text: t("Notitie opslaan"), onclick: function (e) {
      if (!ta.value.trim()) { HT.toast(t("Schrijf eerst een notitie."), "bad"); return; }
      save(e.currentTarget, function () { return HT.api("/api/admin/webshop-orders/" + o.id + "/notes", { method: "POST", body: { note: ta.value.trim() } }); }, "Notitie opgeslagen.", ctx);
    } })])]) : null]));

    wrap.append(main, side);
    return wrap;
  }

  function actionsMenu(o, ctx, canEdit) {
    var wrap = HT.el("div.menu"), pop = HT.el("div.menu-pop", { hidden: true });
    var btn = HT.el("button.btn.btn-primary", { type: "button", id: "actionsBtn", "aria-haspopup": "true", html: "<span>" + esc(t("Acties")) + "</span>" + HT.icon("chev", 14), onclick: function (e) { e.stopPropagation(); pop.hidden = !pop.hidden; } });
    function item(text, fn, cls) { pop.appendChild(HT.el("button" + (cls || ""), { type: "button", text: text, onclick: function () { pop.hidden = true; fn(); } })); }
    /* Status changes live in the "Volgende stap" card; this menu only holds rarely used actions. */
    if (HT.can("webshop_orders.delete")) item(t("Bestelling verwijderen"), function () {
      if (!window.confirm(t("Deze bestelling definitief verwijderen?"))) return;
      btn.disabled = true;
      HT.api("/api/admin/webshop-orders/" + o.id, { method: "DELETE" }).then(function () { HT.toast(t("Bestelling verwijderd."), "ok"); ctx.close(); })
        .catch(function (er) { HT.toast(er.message, "bad"); btn.disabled = false; });
    }, ".danger");
    if (!pop.children.length) return document.createComment("no actions");
    wrap.append(btn, pop);
    document.addEventListener("click", function h() { if (!wrap.isConnected) { document.removeEventListener("click", h); return; } pop.hidden = true; });
    return wrap;
  }

  function setStatus(o, status, el, ctx, revert) {
    if (status === o.status) return;
    el.disabled = true;
    HT.api("/api/admin/webshop-orders/" + o.id + "/status", { method: "PUT", body: { status: status } })
      .then(function () { HT.toast(t("Status bijgewerkt:") + " " + t(status), "ok"); return ctx.reload(); })
      .catch(function (e) { HT.toast(e.message, "bad"); el.disabled = false; if (revert) revert(); });
  }

  /* Orderstatus (Workflow): payment, processing, shipping, completion, cancel, refund. */
  function workflow(o, p) {
    var hist = Array.isArray(o.status_history) ? o.status_history : [];
    function last(s) { var l = hist.filter(function (h) { return h.status === s; }); return l.length ? l[l.length - 1] : null; }
    var rank = { "Nieuw": 0, "In behandeling": 1, "Verzonden": 2, "Voltooid": 3 }, cancelled = o.status === "Geannuleerd";
    var reached = cancelled ? Math.max.apply(null, [0].concat(Object.keys(rank).filter(function (k) { return last(k); }).map(function (k) { return rank[k]; }))) : (rank[o.status] || 0);
    var ol = HT.el("ol.timeline");
    function step(cls, dot, title, text, when) {
      var li = HT.el("li" + (cls ? "." + cls : ""), null, [HT.el("span.dot", { text: dot }), HT.el("div", null, [HT.el("strong", { text: title }), HT.el("small", { text: text }), when ? HT.el("small", { text: when }) : null])]);
      ol.appendChild(li);
    }
    function stage(r, title, text) {
      var ev = last(["Nieuw", "In behandeling", "Verzonden", "Voltooid"][r]);
      var done = r < reached || (r === 3 && reached === 3 && !cancelled), cur = !cancelled && r === reached && !done;
      step(done ? "done" : cur ? "cur" : "", done ? "✓" : cur ? "◷" : "", t(title), t(text), ev ? fmt(ev.created_at) : "");
    }
    step("done", "✓", t("Bestelling ontvangen"), t("De bestelling is succesvol geplaatst."), fmt(o.created_at));
    var failed = p[1] === "bad";
    step(p[0] === "Betaald" ? "done" : failed ? "bad" : "", p[0] === "Betaald" ? "✓" : failed ? "!" : "", p[0] === "Betaald" ? t("Betaling bevestigd") : failed ? t("Betaling mislukt") : t("Wacht op betaling"),
      p[0] === "Betaald" ? t("Betaald") + (o.payment_method ? " via " + o.payment_method : "") + "." : t("De bestelling geldt pas als betaald na bevestiging door de betaalprovider."), "");
    stage(1, "In behandeling", "De bestelling wordt klaargemaakt (picken & verpakken).");
    stage(2, "Verzonden", "De bestelling is verzonden naar de klant.");
    stage(3, "Afgeleverd & afgerond", "De bestelling is bij de klant en afgerond.");
    if (cancelled) { var ce = last("Geannuleerd"); step("bad", "!", t("Geannuleerd"), t("Deze bestelling is geannuleerd."), ce ? fmt(ce.created_at) : ""); }
    (o.refunds || []).filter(function (r) { return r.status === "Processed"; }).forEach(function (r) {
      step("done", "↩", t("Terugbetaald"), HT.money(r.amount) + (r.method ? " (" + r.method + ")" : ""), fmt(r.processed_at || r.created_at));
    });
    var c = HT.el("section.card"); c.appendChild(HT.el("h3", { text: t("Orderstatus (Workflow)"), style: "margin-bottom:14px" })); c.appendChild(ol);
    return c;
  }

  function refundCard(o, canEdit, ctx) {
    var refunds = Array.isArray(o.refunds) ? o.refunds : [];
    var reserved = refunds.filter(function (r) { return ["Processing", "Pending manual", "Processed"].indexOf(r.status) > -1; }).reduce(function (s, r) { return s + Number(r.amount || 0); }, 0);
    var remaining = Math.max(0, Number(o.total || 0) - reserved);
    var parts = [];
    refunds.forEach(function (r) {
      var row = HT.el("div.note");
      var state = r.status === "Processed" ? "Terugbetaald" : r.status === "Pending manual" ? "Handmatig uit te voeren" : r.status === "Processing" ? "Wordt verwerkt" : "Mislukt";
      row.innerHTML = "<b>" + HT.money(r.amount) + "</b> · " + esc(t(state)) + " · " + esc(r.method || "") + "<small>" + esc(HT.date(r.created_at)) + (r.reason ? " · " + esc(r.reason) : "") + "</small>";
      if (r.status === "Pending manual" && canEdit) {
        row.appendChild(HT.el("button.btn.btn-sm", { type: "button", style: "margin-top:8px", text: t("Handmatige terugbetaling bevestigen"), onclick: function (e) {
          save(e.currentTarget, function () { return HT.api("/api/admin/webshop-orders/" + o.id + "/refund/" + r.id + "/complete", { method: "PUT", body: {} }); }, "Terugbetaling bevestigd.", ctx);
        } }));
      }
      parts.push(row);
    });
    if (canEdit && HT.payInfo(o)[0] === "Betaald" && remaining > 0.009) {
      var amt = HT.el("input.input", { type: "number", step: "0.01", min: "0.01", max: remaining.toFixed(2), value: remaining.toFixed(2) });
      var canMollie = o.payment_method === "Mollie" && !!o.mollie_payment_id;
      var meth = HT.el("select.input", null, (canMollie ? [HT.el("option", { value: "Mollie", text: t("Automatisch via Mollie") })] : []).concat([HT.el("option", { value: "Manual", text: t("Handmatig (bankoverschrijving)") })]));
      var why = HT.el("input.input", { type: "text", maxlength: "500", placeholder: t("Reden") });
      parts.push(HT.el("div.grid2", null, [HT.el("div.field", null, [HT.el("label", { text: t("Bedrag (€)") }), amt]), HT.el("div.field", null, [HT.el("label", { text: t("Methode") }), meth])]));
      parts.push(HT.el("div.field", null, [HT.el("label", { text: t("Reden") }), why]));
      parts.push(HT.el("button.btn.btn-danger", { type: "button", text: t("Terugbetaling starten"), onclick: function (e) {
        if (!window.confirm(t("Terugbetaling van") + " " + HT.money(amt.value) + " " + t("starten?"))) return;
        save(e.currentTarget, function () { return HT.api("/api/admin/webshop-orders/" + o.id + "/refund", { method: "POST", body: { amount: Number(amt.value), method: meth.value, reason: why.value.trim() } }); }, "Terugbetaling geregistreerd.", ctx);
      } }));
    }
    if (!parts.length) return document.createComment("no refunds");
    var open = refunds.some(function (r) { return r.status === "Pending manual" || r.status === "Processing"; });
    return fold("Terugbetalingen", refunds.length ? String(refunds.length) : "", "mut", open, parts);
  }

  HT.pages.orders = listPage("");
  HT.pages.phoneOrders = listPage("phone");
  HT.pages.shopOrders = listPage("shop");
})();
