/* HOMS TECH admin v2: dashboard + shared stats (also feeds the sidebar badges). */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, DAY = 864e5;
  var DONE = ["voltooid", "afgerond", "verzonden", "afgeleverd", "geannuleerd", "mislukt", "klant niet akkoord"];
  var data = null;

  function low(v) { return String(v || "").trim().toLowerCase(); }
  function isRepair(o) {
    var meta = {};
    try { meta = JSON.parse(o.extra_fields || "{}"); } catch (e) {}
    return meta.repairQuote === true || low(o.service_category) === "reparatie";
  }
  /* Shop = every item is a shop item; anything else counts as a phone order. */
  HT.isShopOrder = function (o) {
    var items = Array.isArray(o.items) ? o.items : [];
    return items.length > 0 && items.every(function (i) { return low(i && i.type || "phone") === "shop"; });
  };
  function inRange(o, from, to) { var x = new Date(o.created_at).getTime(); return !isNaN(x) && x >= from && x < to; }
  function trend(cur, prev) {
    /* No earlier period to compare with: show nothing instead of a dash. */
    if (!prev) return null;
    var p = Math.round(((cur - prev) / prev) * 100);
    return { text: (p >= 0 ? "↑ +" : "↓ ") + p + "%", cls: p >= 0 ? "up" : "down" };
  }
  function get(url, key) {
    return HT.api(url, { noAuthRedirect: true }).then(function (r) { return r[key] || []; }).catch(function () { return null; });
  }

  /* One fetch for the dashboard and the badges; sections the user may not see are skipped. */
  HT.stats = {
    get: function () { return data; },
    refresh: function () {
      var jobs = {
        repair: HT.can("orders.view") ? get("/api/admin/orders", "orders").then(function (l) { return l && l.filter(isRepair); }) : Promise.resolve(null),
        chats: HT.can("orders.view") ? get("/api/admin/live-chat", "conversations") : Promise.resolve(null),
        shop: HT.can("webshop_orders.view") ? get("/api/admin/webshop-orders", "orders") : Promise.resolve(null),
        buy: HT.can("buyback_orders.view") ? get("/api/admin/buyback-orders", "orders") : Promise.resolve(null),
        customers: HT.can("customers.view") ? get("/api/admin/customers", "customers") : Promise.resolve(null)
      };
      var keys = Object.keys(jobs);
      return Promise.all(keys.map(function (k) { return jobs[k]; })).then(function (res) {
        data = {};
        keys.forEach(function (k, i) { data[k] = res[i]; });
        var shop = data.shop || [];
        var paid = shop.filter(function (o) { return low(o.payment_status) === "paid" && DONE.indexOf(low(o.status)) < 0; });
        data.toShipShop = paid.filter(HT.isShopOrder).length;
        data.toShipPhone = paid.length - data.toShipShop;
        data.newRepair = (data.repair || []).filter(function (o) { return low(o.status) === "nieuw"; }).length;
        data.agreed = (data.repair || []).filter(function (o) { return low(o.status) === "akkoord door klant"; }).length;
        data.buyOpen = (data.buy || []).filter(function (o) { return DONE.indexOf(low(o.status)) < 0 && low(o.status) !== "aanbod verzonden"; }).length;
        data.openChats = (data.chats || []).filter(function (c) { return low(c.status) !== "closed"; }).length;
        HT.setBadges({ orders: (data.toShipPhone || 0) + (data.toShipShop || 0), phone: data.toShipPhone, shop: data.toShipShop, repair: data.newRepair, buy: data.buyOpen, chat: data.openChats });
        if (HT.stats.onChange) HT.stats.onChange(data);
        return data;
      });
    }
  };

  function kpi(label, value, ico, tone, tr, note) {
    var body = HT.el("div", null, [HT.el("small", { text: label }), HT.el("strong", { text: value })]);
    if (tr) body.appendChild(HT.el("span.trend." + tr.cls, { text: tr.text }));
    else if (note) body.appendChild(HT.el("small", { text: note }));
    return HT.el("div.card.kpi", null, [HT.el("span.ico." + tone, { html: HT.icon(ico, 26) }), body]);
  }

  function chart(shop, now) {
    var days = [], idx = {}, i;
    for (i = 29; i >= 0; i--) {
      var d = new Date(now - i * DAY);
      idx[d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate()] = days.length;
      days.push({ d: d, v: 0 });
    }
    shop.forEach(function (o) {
      if (low(o.payment_status) !== "paid") return;
      var x = new Date(o.created_at), k = x.getFullYear() + "-" + x.getMonth() + "-" + x.getDate();
      if (k in idx) days[idx[k]].v += Number(o.total) || 0;
    });
    var max = Math.max.apply(null, days.map(function (x) { return x.v; }).concat([1]));
    var step = max <= 100 ? 25 : max <= 500 ? 100 : max <= 2000 ? 500 : max <= 10000 ? 2500 : 5000;
    var top = Math.ceil(max / step) * step, W = 640, H = 230, L = 54, R = 12, T = 12, B = 28, pw = W - L - R, ph = H - T - B;
    function X(n) { return L + (pw * n) / 29; }
    function Y(v) { return T + ph - (ph * v) / top; }
    var out = '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + HT.esc(t("Omzet per dag, laatste 30 dagen")) + '" direction="ltr">' +
      '<defs><linearGradient id="g1" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#2563eb" stop-opacity=".28"/><stop offset="1" stop-color="#2563eb" stop-opacity="0"/></linearGradient></defs>';
    for (var g = 0; g <= top; g += step) {
      out += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(g) + '" y2="' + Y(g) + '" stroke="#e8edf5"/><text x="' + (L - 8) + '" y="' + (Y(g) + 4) + '" text-anchor="end" font-size="11" fill="#7b8798">' + HT.esc(HT.money(g, 0)) + "</text>";
    }
    var pts = days.map(function (p, n) { return X(n) + "," + Y(p.v); }).join(" ");
    out += '<polygon points="' + L + "," + Y(0) + " " + pts + " " + X(29) + "," + Y(0) + '" fill="url(#g1)"/><polyline points="' + pts + '" fill="none" stroke="#2563eb" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>';
    days.forEach(function (p, n) {
      var lab = p.d.toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
      if (n % 5 === 0 || n === 29) out += '<text x="' + X(n) + '" y="' + (H - 8) + '" text-anchor="' + (n === 29 ? "end" : "middle") + '" font-size="11" fill="#7b8798">' + HT.esc(lab) + "</text>";
      out += '<circle cx="' + X(n) + '" cy="' + Y(p.v) + '" r="9" fill="transparent"><title>' + HT.esc(lab + ": " + HT.money(p.v)) + "</title></circle>";
      if (p.v > 0) out += '<circle cx="' + X(n) + '" cy="' + Y(p.v) + '" r="3.5" fill="#fff" stroke="#2563eb" stroke-width="2" pointer-events="none"/>';
    });
    return out + "</svg>";
  }

  function donut(parts) {
    var total = parts.reduce(function (a, p) { return a + p.n; }, 0), colors = ["#1d4ed8", "#3b82f6", "#93c5fd", "#c7d9ff"], R = 52, C = 2 * Math.PI * R, off = 0;
    var s = '<svg width="150" height="150" viewBox="0 0 140 140" role="img" aria-label="' + HT.esc(t("Verdeling van aanvragen")) + '"><circle cx="70" cy="70" r="52" fill="none" stroke="#eef2f8" stroke-width="22"/>';
    parts.forEach(function (p, i) {
      if (!p.n || !total) return;
      var len = (p.n / total) * C;
      s += '<circle cx="70" cy="70" r="52" fill="none" stroke="' + colors[i] + '" stroke-width="22" stroke-dasharray="' + Math.max(len - 1.5, 0.5) + " " + C + '" stroke-dashoffset="' + -off + '" transform="rotate(-90 70 70)"/>';
      off += len;
    });
    s += '<text x="70" y="72" text-anchor="middle" font-size="26" font-weight="800" fill="#0f172a">' + total + '</text><text x="70" y="90" text-anchor="middle" font-size="11" fill="#64748b">' + HT.esc(t("aanvragen")) + "</text></svg>";
    var legend = parts.map(function (p, i) {
      return '<div><i style="background:' + colors[i] + '"></i><span>' + HT.esc(t(p.label)) + "</span><b>" + (total ? Math.round((p.n / total) * 100) : 0) + "%</b></div>";
    }).join("");
    return '<div class="donut">' + s + '<div class="legend">' + legend + "</div></div>" + (total ? "" : '<p class="hint">' + HT.esc(t("Nog geen aanvragen in de laatste 30 dagen.")) + "</p>");
  }

  function table(head, rows, onOpen) {
    if (!rows.length) return HT.el("p.empty", { text: t("Nog geen gegevens.") });
    var tbl = HT.el("table.table");
    tbl.appendChild(HT.el("thead", null, [HT.el("tr", null, head.map(function (h) { return HT.el("th", { text: t(h.l), class: h.s ? "hide-s" : null }); }))]));
    var tb = HT.el("tbody");
    rows.forEach(function (r) {
      var open = function () { onOpen(r.id); };
      var tr = HT.el("tr.row", { tabindex: "0", onclick: open, onkeydown: function (e) { if (e.key === "Enter") open(); } });
      r.cells.forEach(function (cell, i) {
        var td = HT.el("td", { class: head[i].s ? "hide-s" : null });
        if (cell && cell.pill !== undefined) td.innerHTML = HT.pill(cell.pill, HT.statusTone(cell.pill));
        else td.textContent = cell == null ? "" : String(cell);
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
    tbl.appendChild(tb);
    return HT.el("div", { style: "overflow-x:auto" }, [tbl]);
  }

  function render(view) {
    var head = HT.el("div.page-head", null, [
      HT.el("div", null, [HT.el("h1", { id: "welcome" }), HT.el("p", { text: t("Beheer je winkel, reparaties, producten en bestellingen.") })]),
      HT.el("button.btn", { type: "button", html: HT.icon("refresh", 16) + "<span>" + HT.esc(t("Vernieuwen")) + "</span>", onclick: function () { HT.stats.refresh(); } })
    ]);
    var att = HT.el("div.card", { style: "margin-bottom:16px" });
    var kpis = HT.el("div.kpis");
    var c1 = HT.el("div.card"), c2 = HT.el("div.card");
    var o1 = HT.el("div.card"), o2 = HT.el("div.card");
    /* Daily work first (attention, recent orders and repairs), figures and charts after. */
    var perf = HT.el("div.card");
    view.append(head, att, kpis, HT.el("div.dash-grid", null, [c1, c2]), HT.el("div.dash-grid.even", null, [o1, o2]), perf);

    function paint(d) {
      if (!d) return;
      document.getElementById("welcome").textContent = t("Welkom") + (HT.user.username ? ", " + HT.user.username : "") + " 👋";
      var shop = d.shop || [], repair = d.repair || [], buy = d.buy || [], now = Date.now(), d30 = now - 30 * DAY, d60 = now - 60 * DAY;
      function go(r) { return function () { location.hash = "#/" + r; }; }

      att.textContent = "";
      att.appendChild(HT.el("h3", { text: t("Vraagt uw aandacht"), style: "margin-bottom:12px" }));
      var items = [];
      function add(n, label, tone, route) {
        if (!n) return;
        items.push(HT.el("button", { type: "button", onclick: go(route) }, [HT.el("b" + (tone === "warn" ? ".warn" : ""), { text: String(n) }), HT.el("span", { text: t(label) }), HT.el("span", { text: "›", style: "flex:0;color:#94a3b8" })]));
      }
      add(d.newRepair, "nieuwe reparatieaanvragen", "warn", "repairs");
      add(d.agreed, "klanten akkoord met offerte, klaar om te repareren", "info", "repairs");
      add(d.toShipShop, "betaalde shopbestellingen om te verzenden", "warn", "shop-orders");
      add(d.toShipPhone, "betaalde telefoonbestellingen om te verzenden", "warn", "phone-orders");
      add(d.buyOpen, "inkoopaanvragen om te beoordelen", "info", "buyback");
      add(d.openChats, "open chatgesprekken", "info", "chat");
      if (items.length) att.appendChild(HT.el("div.att", null, items));
      else att.appendChild(HT.el("p.hint", { text: t("Alles is bijgewerkt. Er is nu niets dat aandacht nodig heeft. ✓") }));

      var cur = shop.filter(function (o) { return inRange(o, d30, now + DAY); }), prev = shop.filter(function (o) { return inRange(o, d60, d30); });
      var sum = function (l) { return l.filter(function (o) { return low(o.payment_status) === "paid"; }).reduce(function (s, o) { return s + (Number(o.total) || 0); }, 0); };
      var rc = sum(cur), rp = sum(prev);
      var openRepair = repair.filter(function (o) { return DONE.indexOf(low(o.status)) < 0; }).length;
      var repCur = repair.filter(function (o) { return inRange(o, d30, now + DAY); }).length, repPrev = repair.filter(function (o) { return inRange(o, d60, d30); }).length;
      kpis.textContent = "";
      if (d.shop) kpis.append(kpi(t("Bestellingen"), String(cur.length), "cart", "blue", trend(cur.length, prev.length)));
      if (d.repair) kpis.append(kpi(t("Reparaties (open)"), String(openRepair), "wrench", "sky", trend(repCur, repPrev)));
      if (d.shop) kpis.append(kpi(t("Omzet (30 dagen)"), HT.money(rc, 0), "tag", "teal", trend(rc, rp)));
      if (d.customers) kpis.append(kpi(t("Klanten"), String(d.customers.length), "users", "purple", null, t("geregistreerd")));

      var rt = trend(rc, rp);
      c1.innerHTML = '<div class="card-head"><div><h3>' + HT.esc(t("Omzet")) + ' <span style="font-weight:500;color:#64748b;font-size:14px">' + HT.esc(t("(laatste 30 dagen)")) + '</span></h3><div style="font-size:26px;font-weight:800;margin-top:4px">' + HT.money(rc) + '</div></div>' + (rt ? '<span class="trend ' + rt.cls + '">' + HT.esc(rt.text) + "</span>" : "") + "</div>" + (d.shop ? chart(shop, now) : "");
      c2.innerHTML = "<h3>" + HT.esc(t("Verkoop per categorie")) + "</h3>" + '<div style="margin-top:14px">' + donut([
        { label: "Shop", n: cur.filter(HT.isShopOrder).length },
        { label: "Telefoons", n: cur.filter(function (o) { return !HT.isShopOrder(o); }).length },
        { label: "Reparaties", n: repCur },
        { label: "Inkoop", n: buy.filter(function (o) { return inRange(o, d30, now + DAY); }).length }
      ]) + "</div>";

      /* Product performance: revenue per product over the last 30 days (paid orders). */
      var perProduct = {};
      cur.filter(function (o) { return low(o.payment_status) === "paid"; }).forEach(function (o) {
        (Array.isArray(o.items) ? o.items : []).forEach(function (i) {
          var name = String(i.name || i.title || "Product"), q = Math.max(1, Number(i.qty || i.quantity || 1)), u = Number(i.unitPrice != null ? i.unitPrice : i.price) || 0;
          perProduct[name] = (perProduct[name] || 0) + q * u;
        });
      });
      var top = Object.keys(perProduct).map(function (k) { return [k, perProduct[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6);
      var topMax = top.length ? top[0][1] : 1;
      perf.innerHTML = '<div class="card-head"><h3>' + HT.esc(t("Productprestaties")) + ' <span style="font-weight:500;color:#64748b;font-size:14px">' + HT.esc(t("(laatste 30 dagen)")) + "</span></h3></div>" +
        (top.length ? '<div class="perf">' + top.map(function (x) {
          return '<div class="perf-row"><span>' + HT.esc(x[0]) + '</span><div class="perf-bar"><i style="width:' + Math.max(4, Math.round((x[1] / topMax) * 100)) + '%"></i></div><b>' + HT.money(x[1], 0) + "</b></div>";
        }).join("") + "</div>" : '<p class="hint">' + HT.esc(t("Nog geen betaalde verkopen in de laatste 30 dagen.")) + "</p>");

      var byDate = function (a, b) { return new Date(b.created_at) - new Date(a.created_at); };
      o1.textContent = ""; o2.textContent = "";
      o1.append(HT.el("div.card-head", null, [HT.el("h3", { text: t("Recente bestellingen") }), HT.el("a", { href: "#/orders", text: t("Alles bekijken →") })]),
        table([{ l: "#" }, { l: "Klant" }, { l: "Bedrag", s: 1 }, { l: "Status" }],
          shop.slice().sort(byDate).slice(0, 5).map(function (o) { return { id: o.id, cells: [HT.orderNo(o.id), o.name || "Klant", HT.money(o.total), { pill: o.status || "Nieuw" }] }; }),
          function (id) { location.hash = "#/orders?id=" + encodeURIComponent(id); }));
      o2.append(HT.el("div.card-head", null, [HT.el("h3", { text: t("Recente reparaties") }), HT.el("a", { href: "#/repairs", text: t("Alles bekijken →") })]),
        table([{ l: "#" }, { l: "Apparaat" }, { l: "Klant", s: 1 }, { l: "Status" }],
          repair.slice().sort(byDate).slice(0, 5).map(function (o) { return { id: o.id, cells: [HT.orderNo(o.id), o.service_name || "Reparatie", o.name || "", { pill: o.status || "Nieuw" }] }; }),
          function (id) { location.hash = "#/repairs?id=" + encodeURIComponent(id); }));
    }
    paint(HT.stats.get());
    HT.stats.onChange = paint;
    HT.stats.refresh();
  }

  HT.pages.dashboard = { render: function (view) { render(view); } };
})();
