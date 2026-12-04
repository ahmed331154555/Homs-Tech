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
        var state = { all: [], status: "", q: "", type: kind || "", sel: null, first: true, mode: "list" };
        try { if (localStorage.getItem("homsOrdersView") === "board" && !HT.hashParam("id")) state.mode = "board"; } catch (e) {}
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
        /* Lijst / Bord switch: the board shows every order as a card in its status column. */
        var modeSeg = HT.el("div.seg.mode-seg");
        var boardBox = HT.el("div.board-wrap");
        var listBox = HT.el("div.ow", null, [left, pane]);
        /* The Lijst / Bord switch sits in the top bar next to the page title, not on its own row. */
        var slot = document.getElementById("topExtra");
        if (slot) slot.appendChild(modeSeg); else view.appendChild(HT.el("div.orders-head", null, [modeSeg]));
        view.appendChild(listBox);
        view.appendChild(boardBox);
        function paintMode() {
          modeSeg.textContent = "";
          [["list", "Lijst", "list"], ["board", "Bord", "dash"]].forEach(function (m) {
            modeSeg.appendChild(HT.el("button" + (state.mode === m[0] ? ".on" : ""), { type: "button", html: HT.icon(m[2], 15) + "<span>" + esc(t(m[1])) + "</span>", onclick: function () {
              state.mode = m[0];
              try { localStorage.setItem("homsOrdersView", m[0]); } catch (e) {}
              paintMode(); paint();
            } }));
          });
          listBox.hidden = state.mode !== "list";
          boardBox.hidden = state.mode !== "board";
        }
        paintMode();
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
          if (state.mode === "board") paintBoard();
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
        function paintBoard() {
          boardBox.textContent = "";
          var bar = HT.el("div.board-bar");
          if (!kind) {
            var seg = HT.el("div.seg");
            [["", "Alle types"], ["phone", "Telefoons"], ["shop", "Shop"]].forEach(function (d) {
              seg.appendChild(HT.el("button" + (state.type === d[0] ? ".on" : ""), { type: "button", text: t(d[1]), onclick: function () { state.type = d[0]; paint(); } }));
            });
            bar.appendChild(seg);
          }
          var bs = HT.el("input.input", { type: "search", placeholder: t("Zoeken…"), "aria-label": t("Zoeken"), value: state.q });
          bs.addEventListener("input", function () { state.q = bs.value.trim().toLowerCase(); search.value = bs.value; paintColumns(); });
          bar.appendChild(bs);
          bar.appendChild(HT.el("button.btn.btn-sm", { type: "button", title: t("Vernieuwen"), "aria-label": t("Vernieuwen"), html: HT.icon("refresh", 15), onclick: function () { reload(); } }));
          var cols = HT.el("div.board");
          boardBox.append(bar, cols, HT.el("p.hint", { text: t("Sleep een kaart naar een andere kolom om de status te wijzigen. Klik op een kaart om de bestelling te openen."), style: "margin:10px 0 0" }));
          function paintColumns() {
            cols.textContent = "";
            var rows = mine().filter(function (o) {
              if (!state.q) return true;
              return [o.id, HT.orderNo(o.id), o.name, o.email, o.phone, items(o).map(function (i) { return i.name || ""; }).join(" ")].join(" ").toLowerCase().indexOf(state.q) > -1;
            });
            STATUSES.forEach(function (st) {
              var list = rows.filter(function (o) { return (o.status || "Nieuw") === st; });
              var body = HT.el("div.board-cards", { "data-status": st });
              var col = HT.el("section.board-col.tone-" + HT.statusTone(st), null, [
                HT.el("header", null, [HT.el("span.dot"), HT.el("strong", { text: t(HT.statusLabel(st)) }), HT.el("b", { text: String(list.length) })]),
                body
              ]);
              body.addEventListener("dragover", function (e) { e.preventDefault(); col.classList.add("drop"); });
              body.addEventListener("dragleave", function () { col.classList.remove("drop"); });
              body.addEventListener("drop", function (e) {
                e.preventDefault(); col.classList.remove("drop");
                var id = e.dataTransfer.getData("text/plain"), o = state.all.filter(function (x) { return String(x.id) === id; })[0];
                if (!o || o.status === st) return;
                if (!HT.can("webshop_orders.update")) { HT.toast(t("Je mag de status niet wijzigen."), "bad"); return; }
                var before = o.status; o.status = st; paintColumns();
                HT.api("/api/admin/webshop-orders/" + o.id + "/status", { method: "PUT", body: { status: st } })
                  .then(function () { HT.toast(t("Status bijgewerkt:") + " " + t(HT.statusLabel(st)), "ok"); HT.stats.refresh(); })
                  .catch(function (er) { o.status = before; paintColumns(); HT.toast(er.message, "bad"); });
              });
              if (!list.length) body.appendChild(HT.el("p.board-empty", { text: t("Geen bestellingen") }));
              list.forEach(function (o) {
                var first = items(o)[0] || {}, p = HT.payInfo(o), im = img(first);
                var c = HT.el("button.board-card", { type: "button", draggable: "true", "data-id": o.id, onclick: function () { state.mode = "list"; try { localStorage.setItem("homsOrdersView", "list"); } catch (e) {} paintMode(); paint(); select(o.id); } });
                c.innerHTML = '<div class="bc-top"><span class="bc-no">' + esc(HT.orderNo(o.id)) + '</span><span class="bc-amt">' + HT.money(o.total) + "</span></div>" +
                  '<div class="bc-who">' + (im ? '<img src="' + esc(im) + '" alt="" loading="lazy">' : '<span class="bc-ph">' + (HT.isShopOrder(o) ? "📦" : "📱") + "</span>") +
                  "<div><strong>" + esc(o.name || "—") + "</strong><small>" + esc((first.name || first.title || "") + (items(o).length > 1 ? " +" + (items(o).length - 1) : "")) + "</small></div></div>" +
                  '<div class="bc-foot"><small>' + esc(HT.date(o.created_at, false)) + "</small>" + pillHtml(p[0], p[1]) + "</div>";
                c.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", String(o.id)); c.classList.add("dragging"); });
                c.addEventListener("dragend", function () { c.classList.remove("dragging"); });
                body.appendChild(c);
              });
              cols.appendChild(col);
            });
          }
          paintColumns();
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

  function kv(label, value) { return '<div class="kv"><span>' + esc(t(label)) + "</span><strong>" + value + "</strong></div>"; }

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

  /* ---------- small UI helpers for the order page ---------- */
  function copyBtn(value, label) {
    return HT.el("button.ox-copy", { type: "button", title: t("Kopiëren") + (label ? ": " + t(label) : ""), "aria-label": t("Kopiëren") + (label ? ": " + t(label) : ""), html: HT.icon("copy", 14), onclick: function (e) {
      e.stopPropagation();
      var text = String(value || "");
      var done = function () { HT.toast(t("Gekopieerd") + ": " + text, "ok"); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
      function fallback() {
        var ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); done(); } catch (er) { HT.toast(t("Kopiëren lukte niet."), "bad"); }
        ta.remove();
      }
    } });
  }
  /* Colour names as customers pick them (Dutch/English) -> a swatch colour. */
  var SWATCH = [
    [/titanium\s*naturel|natural\s*titanium|naturel/i, "#bab3a8"], [/woestijn|desert/i, "#c9a98a"], [/blauw\s*titanium|blue\s*titanium/i, "#3e4a5c"],
    [/wit\s*titanium|white\s*titanium/i, "#f1efea"], [/zwart\s*titanium|black\s*titanium/i, "#3a3a3c"], [/middernacht|midnight/i, "#1e2633"],
    [/sterrenlicht|starlight/i, "#f0e6d6"], [/space\s*gr[ae]y|spacegrijs|grafiet|graphite/i, "#4b4b4f"], [/zilver|silver/i, "#d9dadb"],
    [/goud|gold/i, "#e8d3a7"], [/roze|pink/i, "#f4c6d0"], [/paars|purple|lavendel|lavender/i, "#b9a6d6"], [/rood|red/i, "#c8102e"],
    [/groen|green|alpine/i, "#4e6b5a"], [/geel|yellow/i, "#f6dd75"], [/blauw|blue|pacific|sierra/i, "#3d6ea8"], [/wit|white/i, "#f8f8f6"],
    [/zwart|black/i, "#1d1d1f"], [/grijs|grey|gray/i, "#8e8e93"]
  ];
  function swatch(name) {
    var hit = SWATCH.filter(function (x) { return x[0].test(String(name || "")); })[0];
    return hit ? '<i class="ox-swatch" style="background:' + hit[1] + '"></i>' : "";
  }
  function info(label, valueHtml, extra) {
    var d = HT.el("div.ox-info", null, [HT.el("small", { text: t(label) })]);
    var v = HT.el("div.ox-val", { html: valueHtml });
    if (extra) [].concat(extra).forEach(function (x) { if (x) v.appendChild(x); });
    d.appendChild(v);
    return d;
  }

  /* Progress: Ontvangen -> Betaald -> Wordt klaargemaakt -> Verzonden -> Geleverd. */
  function tracker(o, paid) {
    var rank = { "Nieuw": 0, "In behandeling": 1, "Verzonden": 2, "Voltooid": 3 }[o.status];
    if (rank == null) rank = 0;
    var steps = [
      ["Bestelling ontvangen", true],
      ["Betaald", paid],
      ["Wordt klaargemaakt", rank >= 1],
      ["Verzonden", rank >= 2],
      ["Geleverd", rank >= 3]
    ];
    var cur = -1;
    for (var i = 0; i < steps.length; i++) if (!steps[i][1]) { cur = i; break; }
    var ol = HT.el("ol.ox-track" + (o.status === "Geannuleerd" ? ".cancelled" : ""));
    steps.forEach(function (s, i) {
      ol.appendChild(HT.el("li" + (s[1] ? ".done" : i === cur ? ".cur" : ""), null, [HT.el("span.ox-dot", { html: s[1] ? HT.icon("check", 14) : "" }), HT.el("span.ox-step", { text: t(s[0]) })]));
    });
    return ol;
  }

  /* Order details: header with tracker and actions, a wide main column (phone, money),
     a side column (customer, delivery), and the occasional tools folded below. */
  function detail(o, ctx) {
    var wrap = HT.el("div.ox");
    var p = HT.payInfo(o), canEdit = HT.can("webshop_orders.update"), paid = p[0] === "Betaald";
    var phoneDigits = String(o.phone || "").replace(/[^\d+]/g, "");
    var a1 = [o.street, o.house_number].filter(Boolean).join(" "), a2 = [o.postcode, o.city].filter(Boolean).join(" ");
    var addressLine = [a1, a2, "Nederland"].filter(Boolean).join(", ");
    var notes = Array.isArray(o.notes) ? o.notes : [];
    var tools = HT.el("div.ox-tools");

    /* header */
    var statusBtn = canEdit ? statusMenu(o, ctx) : null;
    var title = HT.el("div.ox-title", null, [
      HT.el("h1", null, [HT.el("span", { text: t("Bestelling") }), HT.el("bdi", { text: "#" + HT.orderNo(o.id) }), copyBtn(HT.orderNo(o.id), "Bestelnummer")]),
      HT.el("span", { html: pillHtml(o.status || "Nieuw", HT.statusTone(o.status)) })
    ]);
    var acts = HT.el("div.ox-actions", null, [
      statusBtn,
      HT.el("button.btn", { type: "button", title: t("Kies in het printvenster: Opslaan als PDF"), html: HT.icon("print", 16) + "<span>" + esc(t("Factuur printen")) + "</span>", onclick: function () { window.print(); } }),
      canEdit ? HT.el("button.btn", { type: "button", html: HT.icon("gear", 16) + "<span>" + esc(t("Bewerken")) + "</span>", onclick: function () {
        if (tools.selectTab) tools.selectTab("v2-payment");
        tools.scrollIntoView({ behavior: "smooth", block: "start" });
      } }) : null,
      moreMenu(o, ctx, canEdit)
    ]);
    wrap.appendChild(HT.el("div.ox-head", null, [title, acts]));
    wrap.appendChild(HT.el("section.card.ox-track-card", null, [HT.el("h3", { text: t("Voortgang van de bestelling") }), tracker(o, paid),
      o.status === "Geannuleerd" ? HT.el("p.ox-cancel", { text: t("Deze bestelling is geannuleerd.") }) : null]));

    /* main column: phone + financials */
    var main = HT.el("div.ox-main"), side = HT.el("div.ox-side");
    var prod = HT.el("section.card.ox-card", null, [HT.el("h3", { text: t(hasPhone(o) ? "Telefoon en bestelling" : "Producten") })]);
    var subtotal = 0;
    items(o).forEach(function (i) {
      var q = qty(i), u = unit(i); subtotal += u * q;
      var im = img(i), color = opt(i, "color") || opt(i, "colour"), storage = opt(i, "storage"), cond = opt(i, "condition");
      var media = HT.el("div.ox-media");
      if (im) { var image = HT.el("img", { src: im, alt: "", loading: "lazy" }); image.addEventListener("error", function () { image.replaceWith(HT.el("span", { text: String(i.type || "").toLowerCase() === "shop" ? "📦" : "📱" })); }); media.appendChild(image); }
      else media.appendChild(HT.el("span", { text: String(i.type || "").toLowerCase() === "shop" ? "📦" : "📱" }));
      var facts = HT.el("div.ox-facts");
      if (color) facts.appendChild(info("Kleur", swatch(color) + esc(color)));
      if (storage) facts.appendChild(info("Opslag", esc(storage)));
      if (cond) facts.appendChild(info("Staat", esc(cond)));
      facts.appendChild(info(q > 1 ? q + " × " + HT.money(u) : "Prijs", "<b>" + HT.money(u * q) + "</b>"));
      prod.appendChild(HT.el("div.ox-item", null, [media, HT.el("div.ox-item-body", null, [HT.el("strong.ox-name", { text: i.name || i.title || i.product_name || "Product" }), facts])]));
    });
    if (!items(o).length) prod.appendChild(HT.el("p.hint", { text: "—" }));
    main.appendChild(prod);

    var total = Number(o.total) || 0, credit = Number(o.trade_in_applied_credit) || 0, other = total - (subtotal - credit);
    var money = HT.el("section.card.ox-card", null, [HT.el("h3", { text: t("Financieel") })]);
    money.appendChild(HT.el("div.ox-row", { html: "<span>" + esc(t("Betaalstatus")) + "</span>" + '<span class="ox-badge ' + p[1] + '">' + esc(t(p[0])) + "</span>" }));
    money.appendChild(HT.el("div.ox-row", { html: "<span>" + esc(t("Betaalmethode")) + "</span>" + HT.payChip(o.payment_method) }));
    money.appendChild(HT.el("div.ox-row", { html: "<span>" + esc(t(hasPhone(o) ? "Prijs toestel" : "Subtotaal")) + "</span><b>" + HT.money(subtotal) + "</b>" }));
    if (credit > 0) money.appendChild(HT.el("div.ox-row", { html: "<span>" + esc(t("Inruilwaarde")) + "</span><b>− " + HT.money(credit) + "</b>" }));
    money.appendChild(HT.el("div.ox-row", { html: "<span>" + esc(t("Verzendkosten en overige")) + "</span><b>" + HT.money(Math.abs(other) > 0.009 ? other : 0) + "</b>" }));
    money.appendChild(HT.el("div.ox-total", { html: "<span>" + esc(t("Totaal")) + "</span><b>" + HT.money(total) + "</b>" }));
    main.appendChild(money);

    /* side column: customer + delivery */
    var cust = HT.el("section.card.ox-card", null, [HT.el("h3", { text: t("Klantgegevens") })]);
    cust.appendChild(info("Naam", "<b>" + esc(o.name || "—") + "</b>"));
    if (o.phone) {
      cust.appendChild(info("Telefoon", '<a href="tel:' + esc(phoneDigits) + '" dir="ltr">' + esc(o.phone) + "</a>", [
        copyBtn(o.phone, "Telefoon"),
        HT.el("a.ox-icon", { href: "tel:" + phoneDigits, title: t("Bellen"), "aria-label": t("Bellen"), html: HT.icon("phone", 15) }),
        phoneDigits ? HT.el("a.ox-icon.wa", { href: "https://wa.me/" + phoneDigits.replace(/^\+/, ""), target: "_blank", rel: "noopener noreferrer", title: "WhatsApp", "aria-label": "WhatsApp", html: HT.icon("chat", 15) }) : null
      ]));
    }
    if (o.email) cust.appendChild(info("E-mail", '<a href="mailto:' + esc(o.email) + '" dir="ltr">' + esc(o.email) + "</a>", [copyBtn(o.email, "E-mail")]));
    side.appendChild(cust);

    var tracking = o.tracking_number ? (o.tracking_url ? '<a href="' + esc(o.tracking_url) + '" target="_blank" rel="noopener noreferrer" dir="ltr">' + esc(o.tracking_number) + "</a>" : '<span dir="ltr">' + esc(o.tracking_number) + "</span>") : esc(t("Nog niet aangemaakt"));
    var ship = HT.el("section.card.ox-card", null, [HT.el("h3", { text: t("Bezorgadres en verzending") })]);
    ship.appendChild(info("Adres", a1 || a2 ? esc(a1) + "<br>" + esc(a2) + "<br>Nederland" : "—", a1 || a2 ? [copyBtn(addressLine, "Adres")] : null));
    ship.appendChild(info("Vervoerder", esc(o.shipping_method || t("Nog niet gekozen"))));
    ship.appendChild(info("Track & Trace", tracking, o.tracking_number ? [copyBtn(o.tracking_number, "Track & Trace")] : null));
    ship.appendChild(info("Besteld op", "<bdi>" + esc(HT.date(o.created_at)) + "</bdi>"));
    if (o.trade_in_order_id) ship.appendChild(info("Inruil", esc(t("Inkoop")) + " #" + esc(o.trade_in_order_id) + " " + pillHtml(o.trade_in_status || "—", "info")));
    side.appendChild(ship);
    wrap.appendChild(HT.el("div.ox-grid", null, [main, side]));

    /* tools */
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
      tools.appendChild(fold("Telefooncontrole", done + " / " + CHECKS.length, done === CHECKS.length ? "ok" : done ? "warn" : "mut",
        o.status === "In behandeling" && done < CHECKS.length,
        [HT.el("p.hint", { text: t("Alle punten zijn nodig voordat de bestelling kan worden verzonden."), style: "margin:0 0 10px" }), grid, HT.el("div", { style: "margin-top:12px" }, [inspBtn])]));
    }
    var paySel = HT.el("select.input", { id: "payStatus" }, [["Unpaid", "Niet betaald"], ["Processing", "In behandeling"], ["Paid", "Betaald"], ["Failed", "Mislukt"]].map(function (d) {
      var cur = String(o.payment_status || "Unpaid");
      return HT.el("option", { value: d[0], text: t(d[1]), selected: d[0].toLowerCase() === cur.toLowerCase() });
    }));
    var payFold = fold("Betaling", p[0], p[1], false, [
      HT.el("div", { html: kv("Betaalmethode", esc(o.payment_method || "—")) + kv("Transactie-ID", '<span dir="ltr">' + esc(o.mollie_payment_id || o.paypal_order_id || "—") + "</span>") }),
      HT.el("div.field", { style: "margin-top:12px" }, [HT.el("label", { text: t("Betaalstatus aanpassen") }), paySel]),
      HT.el("p.hint", { text: t("Bij Betaald wordt de voorraad automatisch bijgewerkt."), style: "margin:0 0 10px" }),
      HT.el("button.btn.btn-primary", { type: "button", disabled: !canEdit, text: t("Betaalstatus opslaan"), onclick: function (e) {
        save(e.currentTarget, function () { return HT.api("/api/admin/webshop-orders/" + o.id + "/payment", { method: "PUT", body: { payment_status: paySel.value } }); }, "Betaalstatus opgeslagen.", ctx);
      } })
    ]);
    payFold.id = "v2-payment"; payFold.dataset.edit = "1";
    tools.appendChild(payFold);
    var car = HT.el("select.input", { id: "carrier" }, [["", "Nog niet gekozen"], ["PostNL", "PostNL"], ["DHL", "DHL"]].map(function (d) { return HT.el("option", { value: d[0], text: t(d[1]), selected: d[0] === (o.shipping_method || "") }); }));
    var trk = HT.el("input.input", { id: "trk", type: "text", maxlength: "160", value: o.tracking_number || "", placeholder: "3SABCD1234567", dir: "ltr" });
    var url = HT.el("input.input", { id: "trkUrl", type: "url", maxlength: "1000", value: o.tracking_url || "", placeholder: "https://…", dir: "ltr" });
    var shipFold = fold("Verzending & Track & Trace", o.tracking_number ? "✓" : "", "ok", o.status === "In behandeling" && paid && !o.tracking_number, [
      HT.el("div.grid2", null, [HT.el("div.field", null, [HT.el("label", { text: t("Vervoerder") }), car]), HT.el("div.field", null, [HT.el("label", { text: t("Trackingnummer") }), trk])]),
      HT.el("div.field", null, [HT.el("label", { text: t("Tracking-URL") }), url]),
      HT.el("button.btn.btn-primary", { type: "button", disabled: !canEdit, text: t("Verzending opslaan"), onclick: function (e) {
        save(e.currentTarget, function () {
          return HT.api("/api/admin/webshop-orders/" + o.id + "/shipping", { method: "PUT", body: { shipping_method: car.value, tracking_number: trk.value.trim(), tracking_url: url.value.trim(), payment_status: o.payment_status || "Unpaid" } });
        }, "Verzendgegevens opgeslagen.", ctx);
      } })
    ]);
    shipFold.dataset.edit = "1";
    tools.appendChild(shipFold);
    var ta = HT.el("textarea.input", { maxlength: "2000", rows: "3", placeholder: t("Schrijf een interne notitie over deze bestelling…"), id: "noteText" });
    var nList = HT.el("div", null, notes.map(function (n) {
      var d = HT.el("div.note"); d.innerHTML = esc(n.note) + "<small>" + esc(n.created_by || "") + " · " + esc(HT.date(n.created_at)) + "</small>"; return d;
    }));
    var notesFold = fold("Notities", notes.length ? String(notes.length) : "", "mut", false, [nList, canEdit ? HT.el("div", null, [ta, HT.el("div", { style: "margin-top:10px" }, [HT.el("button.btn", { type: "button", text: t("Notitie opslaan"), onclick: function (e) {
      if (!ta.value.trim()) { HT.toast(t("Schrijf eerst een notitie."), "bad"); return; }
      save(e.currentTarget, function () { return HT.api("/api/admin/webshop-orders/" + o.id + "/notes", { method: "POST", body: { note: ta.value.trim() } }); }, "Notitie opgeslagen.", ctx);
    } })])]) : null]);
    notesFold.dataset.edit = "1";
    tools.appendChild(notesFold);
    tools.appendChild(refundCard(o, canEdit, ctx));
    tools.appendChild(fold("Geschiedenis", "", "mut", false, [workflow(o, p).querySelector("ol")]));
    asTabs(tools);
    wrap.appendChild(tools);
    return wrap;
  }

  /* Turns the folded tool cards into one card with tabs: one tool visible at a time.
     The tab that matters now opens first (the fold that was marked open), otherwise the first tab. */
  function asTabs(box) {
    var folds = Array.prototype.filter.call(box.children, function (n) { return n.matches && n.matches("details.fold"); });
    if (!folds.length) return;
    var bar = HT.el("div.ox-tabs", { role: "tablist", "aria-label": t("Beheer") });
    var panes = HT.el("div.ox-panes");
    var tabs = [];
    folds.forEach(function (f, i) {
      var sum = f.querySelector("summary"), body = f.querySelector(".fold-body");
      var title = (sum.querySelector("h3") || {}).textContent || "";
      var badge = sum.querySelector(".pill");
      var pane = HT.el("div.ox-pane", { role: "tabpanel", id: f.id || null, hidden: true });
      while (body && body.firstChild) pane.appendChild(body.firstChild);
      var btn = HT.el("button.ox-tab", { type: "button", role: "tab", "aria-selected": "false", onclick: function () { show(i); } }, [HT.el("span", { text: title })]);
      if (badge) btn.appendChild(badge);
      tabs.push({ btn: btn, pane: pane, open: f.open, id: f.id });
      bar.appendChild(btn); panes.appendChild(pane);
      f.remove();
    });
    function show(i) {
      tabs.forEach(function (x, j) { x.btn.classList.toggle("on", i === j); x.btn.setAttribute("aria-selected", i === j ? "true" : "false"); x.pane.hidden = i !== j; });
    }
    var first = tabs.map(function (x) { return x.open; }).indexOf(true);
    show(first < 0 ? 0 : first);
    box.selectTab = function (id) { var k = tabs.map(function (x) { return x.id; }).indexOf(id); if (k > -1) show(k); };
    box.appendChild(HT.el("section.card.ox-toolcard", null, [HT.el("h3", { text: t("Beheer") }), bar, panes]));
  }

  /* "Status wijzigen": next step first, then every other status. */
  function statusMenu(o, ctx) {
    var wrap = HT.el("div.menu"), pop = HT.el("div.menu-pop", { hidden: true });
    var btn = HT.el("button.btn.btn-dark", { type: "button", "aria-haspopup": "true", html: HT.icon("refresh", 16) + "<span>" + esc(t("Status wijzigen")) + "</span>", onclick: function (e) { e.stopPropagation(); pop.hidden = !pop.hidden; } });
    var nx = NEXT[o.status];
    if (nx) pop.appendChild(HT.el("button.next", { type: "button", text: "→ " + t(HT.statusLabel(nx[0])) + "  (" + t("volgende stap") + ")", onclick: function () { pop.hidden = true; setStatus(o, nx[0], btn, ctx); } }));
    STATUSES.forEach(function (s) {
      if (s === o.status || (nx && s === nx[0]) || s === "Geannuleerd") return;
      pop.appendChild(HT.el("button", { type: "button", text: t(HT.statusLabel(s)), onclick: function () { pop.hidden = true; setStatus(o, s, btn, ctx); } }));
    });
    wrap.append(btn, pop);
    document.addEventListener("click", function h() { if (!wrap.isConnected) { document.removeEventListener("click", h); return; } pop.hidden = true; });
    return wrap;
  }
  /* "…": cancel and delete, the actions you rarely need. */
  function moreMenu(o, ctx, canEdit) {
    var wrap = HT.el("div.menu"), pop = HT.el("div.menu-pop", { hidden: true });
    var btn = HT.el("button.btn.icon-btn", { type: "button", "aria-haspopup": "true", title: t("Meer acties"), "aria-label": t("Meer acties"), text: "⋯", onclick: function (e) { e.stopPropagation(); pop.hidden = !pop.hidden; } });
    function item(text, fn, cls) { pop.appendChild(HT.el("button" + (cls || ""), { type: "button", text: text, onclick: function () { pop.hidden = true; fn(); } })); }
    if (canEdit && o.status !== "Geannuleerd") item(t("Bestelling annuleren"), function () {
      if (!window.confirm(t("Deze bestelling annuleren?"))) return;
      setStatus(o, "Geannuleerd", btn, ctx);
    }, ".danger");
    if (HT.can("webshop_orders.delete")) item(t("Bestelling verwijderen"), function () {
      if (!window.confirm(t("Deze bestelling definitief verwijderen?"))) return;
      btn.disabled = true;
      HT.api("/api/admin/webshop-orders/" + o.id, { method: "DELETE" }).then(function () { HT.toast(t("Bestelling verwijderd."), "ok"); ctx.close(); })
        .catch(function (er) { HT.toast(er.message, "bad"); btn.disabled = false; });
    }, ".danger");
    if (!pop.children.length) return null;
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
