/* HOMS TECH admin: Dashboard (landing page).
 * Welcome header, "needs attention" list, KPI cards with 30-day trend, revenue
 * chart, sales split, and the latest orders and repairs. Data comes from the
 * existing admin APIs, only for sections the signed-in admin may see. It also
 * feeds the badge counts of the sidebar (window.HOMS_SHELL).
 */
(function () {
  "use strict";
  var DONE = ["voltooid", "afgerond", "verzonden", "afgeleverd", "geannuleerd", "mislukt", "klant niet akkoord"];
  var BAD = ["geannuleerd", "mislukt", "klant niet akkoord", "failed"];
  var GOOD = ["voltooid", "afgerond", "verzonden", "afgeleverd", "paid"];
  var DAY = 864e5;
  var loaded = false, loading = false;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function can(p) { return typeof hasPermission === "function" && hasPermission(p); }
  function icon(name, size) { return typeof window.HOMS_ICON === "function" ? window.HOMS_ICON(name, size) : ""; }
  function api(url) {
    return fetch(url, { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || "HTTP " + r.status); return d; }); });
  }
  function low(v) { return String(v || "").trim().toLowerCase(); }
  function money(n, digits) {
    try { return new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", minimumFractionDigits: digits || 0, maximumFractionDigits: digits || 0 }).format(n || 0); }
    catch (e) { return "€ " + Math.round(n || 0); }
  }
  function dayLabel(d) { return d.toLocaleDateString("nl-NL", { day: "numeric", month: "short" }); }
  function badgeClass(status) {
    var s = low(status);
    if (BAD.indexOf(s) > -1) return "is-bad";
    if (GOOD.indexOf(s) > -1) return "is-ok";
    if (s === "nieuw" || s === "wacht op klant" || s === "wacht op leverancier") return "is-warn";
    return "is-info";
  }
  function inRange(o, from, to) {
    var t = new Date(o.created_at).getTime();
    return !isNaN(t) && t >= from && t < to;
  }
  function trend(cur, prev) {
    if (!prev && !cur) return { text: "—", cls: "is-flat" };
    if (!prev) return { text: "Nieuw", cls: "is-up" };
    var pct = Math.round(((cur - prev) / prev) * 100);
    return { text: (pct >= 0 ? "↑ +" : "↓ ") + pct + "%", cls: pct >= 0 ? "is-up" : "is-down" };
  }
  function matchesType(o, type) {
    try { return typeof webshopOrderMatchesType === "function" ? webshopOrderMatchesType(o, type) : type === "shop"; }
    catch (e) { return type === "shop"; }
  }

  function open(section) {
    if (section === "chat") { showPage("live-chat"); return; }
    showPage("all-orders");
    if (typeof showUnifiedOrderSection === "function") showUnifiedOrderSection(section, true);
  }

  function build() {
    var container = document.querySelector("#dashboard .container");
    if (!container || document.getElementById("page-overview")) return;
    var section = el("section", "section admin-page");
    section.id = "page-overview";
    section.innerHTML =
      '<div class="ov-head"><div><h2 id="ovWelcome">Welkom 👋</h2><p class="small">Beheer je winkel, reparaties, producten en bestellingen.</p></div>' +
      '<button type="button" class="btn btn-light" id="ovRefresh">↻ Vernieuwen</button></div>' +
      '<div id="ovAttention" class="ov-attention"></div>' +
      '<div id="ovKpis" class="ov-kpis"></div>' +
      '<div class="ov-grid">' +
      '<div class="ov-card"><div class="ov-card-head"><div><h3>Omzet <span>(laatste 30 dagen)</span></h3><div class="ov-big" id="ovRevenueBig"></div></div><span id="ovRevenueTrend"></span></div><div id="ovRevenue" class="ov-revenue"></div></div>' +
      '<div class="ov-card"><h3>Verkoop per categorie</h3><div id="ovDonut" class="ov-donut"></div></div>' +
      '</div>' +
      '<div class="ov-grid ov-grid-even">' +
      '<div class="ov-card"><div class="ov-card-head"><h3>Recente bestellingen</h3><button type="button" class="ov-link" data-open="shop">Alles bekijken →</button></div><div id="ovOrders" class="ov-table"></div></div>' +
      '<div class="ov-card"><div class="ov-card-head"><h3>Recente reparaties</h3><button type="button" class="ov-link" data-open="repair">Alles bekijken →</button></div><div id="ovRepairs" class="ov-table"></div></div>' +
      '</div>';
    container.insertBefore(section, container.firstChild);
    section.querySelector("#ovRefresh").addEventListener("click", function () { load(true); });
    section.querySelector('[data-open="shop"]').addEventListener("click", function () { open("webshop-orders"); });
    section.querySelector('[data-open="repair"]').addEventListener("click", function () { open("repair-requests"); });
  }

  function attentionItem(count, label, tone, section) {
    var b = el("button", "ov-att is-" + tone);
    b.type = "button";
    b.appendChild(el("strong", "", String(count)));
    b.appendChild(el("span", "", label));
    b.appendChild(el("i", "", "›"));
    b.addEventListener("click", function () { open(section); });
    return b;
  }
  function kpi(label, value, ico, tone, tr, note) {
    var c = el("div", "ov-kpi");
    var tile = el("span", "ov-kpi-ico is-" + tone);
    tile.innerHTML = icon(ico, 26);
    var body = el("div", "ov-kpi-body");
    body.appendChild(el("span", "ov-kpi-label", label));
    body.appendChild(el("strong", "ov-kpi-value", value));
    if (tr) body.appendChild(el("span", "ov-trend " + tr.cls, tr.text));
    else if (note) body.appendChild(el("span", "ov-kpi-note", note));
    c.appendChild(tile); c.appendChild(body);
    return c;
  }

  function revenueChart(shop, now) {
    var box = document.getElementById("ovRevenue");
    box.textContent = "";
    var days = [], idx = {};
    for (var i = 29; i >= 0; i--) {
      var d = new Date(now - i * DAY);
      idx[d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate()] = days.length;
      days.push({ d: d, v: 0 });
    }
    shop.forEach(function (o) {
      if (low(o.payment_status) !== "paid") return;
      var t = new Date(o.created_at);
      var k = t.getFullYear() + "-" + t.getMonth() + "-" + t.getDate();
      if (k in idx) days[idx[k]].v += Number(o.total) || 0;
    });
    var max = Math.max.apply(null, days.map(function (x) { return x.v; }).concat([1]));
    var step = max <= 100 ? 25 : max <= 500 ? 100 : max <= 2000 ? 500 : max <= 10000 ? 2500 : 5000;
    var top = Math.ceil(max / step) * step;
    var W = 640, H = 230, L = 54, R = 12, T = 12, B = 28;
    var pw = W - L - R, ph = H - T - B;
    function x(i) { return L + (pw * i) / 29; }
    function y(v) { return T + ph - (ph * v) / top; }
    var ns = "http://www.w3.org/2000/svg";
    var s = document.createElementNS(ns, "svg");
    s.setAttribute("viewBox", "0 0 " + W + " " + H);
    s.setAttribute("class", "ov-svg");
    s.setAttribute("role", "img");
    s.setAttribute("aria-label", "Omzet per dag, laatste 30 dagen");
    function add(tag, attrs, text) {
      var n = document.createElementNS(ns, tag);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
      if (text != null) n.textContent = text;
      s.appendChild(n);
      return n;
    }
    var defs = add("defs", {});
    var grad = document.createElementNS(ns, "linearGradient");
    grad.setAttribute("id", "ovGrad"); grad.setAttribute("x1", "0"); grad.setAttribute("x2", "0"); grad.setAttribute("y1", "0"); grad.setAttribute("y2", "1");
    grad.innerHTML = '<stop offset="0" stop-color="#2563eb" stop-opacity=".28"/><stop offset="1" stop-color="#2563eb" stop-opacity="0"/>';
    defs.appendChild(grad);
    for (var g = 0; g <= top; g += step) {
      add("line", { x1: L, x2: W - R, y1: y(g), y2: y(g), stroke: "#e8edf5", "stroke-width": 1 });
      add("text", { x: L - 8, y: y(g) + 4, "text-anchor": "end", direction: "ltr", "font-size": 11, fill: "#7b8798" }, money(g));
    }
    var pts = days.map(function (p, i) { return x(i) + "," + y(p.v); });
    add("polygon", { points: L + "," + y(0) + " " + pts.join(" ") + " " + x(29) + "," + y(0), fill: "url(#ovGrad)" });
    add("polyline", { points: pts.join(" "), fill: "none", stroke: "#2563eb", "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round" });
    days.forEach(function (p, i) {
      if (i % 5 === 0 || i === 29) add("text", { x: x(i), y: H - 8, "text-anchor": i === 29 ? "end" : "middle", direction: "ltr", "font-size": 11, fill: "#7b8798" }, dayLabel(p.d));
      var hit = add("circle", { cx: x(i), cy: y(p.v), r: 9, fill: "transparent" });
      var t = document.createElementNS(ns, "title");
      t.textContent = dayLabel(p.d) + ": " + money(p.v);
      hit.appendChild(t);
      if (p.v > 0) add("circle", { cx: x(i), cy: y(p.v), r: 3.5, fill: "#fff", stroke: "#2563eb", "stroke-width": 2, "pointer-events": "none" });
    });
    box.appendChild(s);
  }

  function donut(parts) {
    var box = document.getElementById("ovDonut");
    box.textContent = "";
    var total = parts.reduce(function (a, p) { return a + p.n; }, 0);
    var colors = ["#1d4ed8", "#3b82f6", "#93c5fd", "#c7d9ff"];
    var ns = "http://www.w3.org/2000/svg", R = 52, C = 2 * Math.PI * R;
    var s = document.createElementNS(ns, "svg");
    s.setAttribute("viewBox", "0 0 140 140"); s.setAttribute("class", "ov-donut-svg"); s.setAttribute("role", "img");
    s.setAttribute("aria-label", "Verdeling van aanvragen");
    function circle(stroke, dash, offset) {
      var c = document.createElementNS(ns, "circle");
      c.setAttribute("cx", 70); c.setAttribute("cy", 70); c.setAttribute("r", R);
      c.setAttribute("fill", "none"); c.setAttribute("stroke", stroke); c.setAttribute("stroke-width", 22);
      if (dash != null) {
        c.setAttribute("stroke-dasharray", dash + " " + C);
        c.setAttribute("stroke-dashoffset", -offset);
        c.setAttribute("transform", "rotate(-90 70 70)");
      }
      s.appendChild(c);
    }
    circle("#eef2f8");
    var offset = 0;
    parts.forEach(function (p, i) {
      if (!p.n || !total) return;
      var len = (p.n / total) * C;
      circle(colors[i % colors.length], Math.max(len - 1.5, 0.5), offset);
      offset += len;
    });
    function text(y, size, weight, fill, value) {
      var t = document.createElementNS(ns, "text");
      t.setAttribute("x", 70); t.setAttribute("y", y); t.setAttribute("text-anchor", "middle");
      t.setAttribute("font-size", size); t.setAttribute("font-weight", weight); t.setAttribute("fill", fill);
      t.textContent = value;
      s.appendChild(t);
    }
    text(72, 26, 800, "#0f172a", String(total));
    text(90, 11, 500, "#64748b", "aanvragen");
    box.appendChild(s);
    var legend = el("div", "ov-legend");
    parts.forEach(function (p, i) {
      var row = el("div", "ov-legend-row");
      var dot = el("i", "");
      dot.style.background = colors[i % colors.length];
      row.appendChild(dot);
      row.appendChild(el("span", "", p.label));
      row.appendChild(el("b", "", total ? Math.round((p.n / total) * 100) + "%" : "0%"));
      legend.appendChild(row);
    });
    box.appendChild(legend);
    if (!total) box.appendChild(el("p", "ov-empty", "Nog geen aanvragen in de laatste 30 dagen."));
  }

  function table(box, head, rows, openFn) {
    box.textContent = "";
    if (!rows.length) { box.appendChild(el("p", "ov-empty", "Nog geen gegevens.")); return; }
    var t = el("table", "ov-t");
    var thead = el("thead"), hr = el("tr");
    head.forEach(function (h) { hr.appendChild(el("th", h.cls || "", h.label)); });
    thead.appendChild(hr); t.appendChild(thead);
    var tb = el("tbody");
    rows.forEach(function (r) {
      var tr = el("tr");
      tr.tabIndex = 0;
      r.forEach(function (cell, i) {
        var td = el("td", head[i].cls || "");
        if (cell && cell.pill !== undefined) td.appendChild(el("span", "ov-pill " + badgeClass(cell.pill), cell.pill));
        else td.textContent = cell == null ? "" : String(cell);
        tr.appendChild(td);
      });
      tr.addEventListener("click", openFn);
      tr.addEventListener("keydown", function (e) { if (e.key === "Enter") openFn(); });
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    box.appendChild(t);
  }

  function render(d) {
    var repair = d.repair || [], shop = d.shop || [], buy = d.buy || [], chats = d.chats || [];
    var now = Date.now(), d30 = now - 30 * DAY, d60 = now - 60 * DAY;

    var name = (typeof currentUser === "object" && currentUser.username) || "";
    var wel = document.getElementById("ovWelcome");
    if (wel) wel.textContent = "Welkom" + (name ? ", " + name : "") + " 👋";

    var newRepair = repair.filter(function (o) { return low(o.status) === "nieuw"; }).length;
    var agreed = repair.filter(function (o) { return low(o.status) === "akkoord door klant"; }).length;
    var toShip = shop.filter(function (o) { return low(o.payment_status) === "paid" && DONE.indexOf(low(o.status)) < 0; });
    var toShipShop = toShip.filter(function (o) { return matchesType(o, "shop"); }).length;
    var toShipPhone = toShip.length - toShipShop;
    var buyOpen = buy.filter(function (o) { return DONE.indexOf(low(o.status)) < 0 && low(o.status) !== "aanbod verzonden"; }).length;
    var openChats = chats.filter(function (c) { return low(c.status) !== "closed"; }).length;

    var att = document.getElementById("ovAttention");
    att.textContent = "";
    var items = [];
    if (d.repair && newRepair) items.push(attentionItem(newRepair, "nieuwe reparatieaanvragen", "warn", "repair-requests"));
    if (d.repair && agreed) items.push(attentionItem(agreed, "klanten akkoord met offerte, klaar om te repareren", "info", "repair-requests"));
    if (d.shop && toShipShop) items.push(attentionItem(toShipShop, "betaalde shopbestellingen om te verzenden", "warn", "webshop-orders"));
    if (d.shop && toShipPhone) items.push(attentionItem(toShipPhone, "betaalde telefoonbestellingen om te verzenden", "warn", "phone-orders"));
    if (d.buy && buyOpen) items.push(attentionItem(buyOpen, "inkoopaanvragen om te beoordelen", "info", "buyback-orders"));
    if (d.chats && openChats) items.push(attentionItem(openChats, "open chatgesprekken", "info", "chat"));
    att.appendChild(el("h3", "", "Vraagt uw aandacht"));
    if (items.length) { var wrap = el("div", "ov-att-list"); items.forEach(function (i) { wrap.appendChild(i); }); att.appendChild(wrap); }
    else att.appendChild(el("p", "ov-empty", "Alles is bijgewerkt. Er is nu niets dat aandacht nodig heeft. ✓"));

    if (window.HOMS_SHELL) window.HOMS_SHELL.setBadges({
      phone: toShipPhone, shop: toShipShop, repair: newRepair, buy: buyOpen, chat: openChats, attention: items.length
    });

    var kp = document.getElementById("ovKpis");
    kp.textContent = "";
    var shopCur = shop.filter(function (o) { return inRange(o, d30, now + DAY); });
    var shopPrev = shop.filter(function (o) { return inRange(o, d60, d30); });
    var paidSum = function (list) {
      return list.filter(function (o) { return low(o.payment_status) === "paid"; })
        .reduce(function (s, o) { return s + (Number(o.total) || 0); }, 0);
    };
    var revCur = paidSum(shopCur), revPrev = paidSum(shopPrev);
    var openRepair = repair.filter(function (o) { return DONE.indexOf(low(o.status)) < 0; }).length;
    var repCur = repair.filter(function (o) { return inRange(o, d30, now + DAY); }).length;
    var repPrev = repair.filter(function (o) { return inRange(o, d60, d30); }).length;
    if (d.shop) kp.appendChild(kpi("Bestellingen", String(shopCur.length), "cart", "blue", trend(shopCur.length, shopPrev.length)));
    if (d.repair) kp.appendChild(kpi("Reparaties (open)", String(openRepair), "wrench", "indigo", trend(repCur, repPrev)));
    if (d.shop) kp.appendChild(kpi("Omzet (30 dagen)", money(revCur), "tag", "green", trend(revCur, revPrev)));
    if (typeof d.customers === "number") kp.appendChild(kpi("Klanten", String(d.customers), "users", "purple", null, "geregistreerd"));
    else if (d.buy) kp.appendChild(kpi("Inkoop", String(buyOpen), "download", "purple", null, "wachten op actie"));

    var big = document.getElementById("ovRevenueBig"), tr = document.getElementById("ovRevenueTrend");
    var rt = trend(revCur, revPrev);
    if (big) big.textContent = money(revCur, 2);
    if (tr) { tr.textContent = rt.text === "—" ? "" : rt.text; tr.className = "ov-trend " + rt.cls; }
    if (d.shop) revenueChart(shop, now);
    else document.getElementById("ovRevenue").textContent = "";
    donut([
      { label: "Shop", n: shopCur.filter(function (o) { return matchesType(o, "shop"); }).length },
      { label: "Telefoons", n: shopCur.filter(function (o) { return !matchesType(o, "shop"); }).length },
      { label: "Reparaties", n: repCur },
      { label: "Inkoop", n: buy.filter(function (o) { return inRange(o, d30, now + DAY); }).length }
    ]);

    function byDate(a, b) { return new Date(b.created_at) - new Date(a.created_at); }
    table(document.getElementById("ovOrders"),
      [{ label: "#" }, { label: "Klant" }, { label: "Bedrag", cls: "ov-hide-s" }, { label: "Status" }],
      shop.slice().sort(byDate).slice(0, 5).map(function (o) {
        return ["#" + o.id, o.name || "Klant", o.total != null ? money(Number(o.total), 2) : "", { pill: o.status || o.payment_status || "" }];
      }), function () { open("webshop-orders"); });
    table(document.getElementById("ovRepairs"),
      [{ label: "#" }, { label: "Apparaat" }, { label: "Klant", cls: "ov-hide-s" }, { label: "Status" }],
      repair.slice().sort(byDate).slice(0, 5).map(function (o) {
        return ["#" + o.id, o.service_name || "Reparatie", o.name || "", { pill: o.status || "" }];
      }), function () { open("repair-requests"); });
  }

  function load(force) {
    if (loading || (loaded && !force)) return;
    loading = true;
    var jobs = {};
    if (can("orders.view")) {
      jobs.repair = api("/api/admin/orders").then(function (r) {
        var list = Array.isArray(r.orders) ? r.orders : [];
        return typeof isRepairQuoteOrder === "function" ? list.filter(isRepairQuoteOrder) : list;
      });
      jobs.chats = api("/api/admin/live-chat").then(function (r) { return r.conversations || []; });
    }
    if (can("webshop_orders.view")) jobs.shop = api("/api/admin/webshop-orders").then(function (r) { return r.orders || []; });
    if (can("buyback_orders.view")) jobs.buy = api("/api/admin/buyback-orders").then(function (r) { return r.orders || []; });
    if (can("customers.view")) jobs.customers = api("/api/admin/customers").then(function (r) { return (r.customers || []).length; });
    var keys = Object.keys(jobs);
    Promise.all(keys.map(function (k) { return jobs[k].then(function (v) { return [k, v]; }, function () { return [k, null]; }); }))
      .then(function (pairs) {
        var out = {};
        pairs.forEach(function (p) { if (p[1] !== null) out[p[0]] = p[1]; });
        render(out);
        loaded = true;
      })
      .then(function () { loading = false; }, function () { loading = false; });
  }

  function style() {
    var s = document.createElement("style");
    s.id = "ovStyle";
    s.textContent =
      "#page-overview .ov-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:18px}" +
      "#page-overview .ov-head h2{margin:0 0 4px;font-size:26px;letter-spacing:-.01em}#page-overview .ov-head p{margin:0}" +
      ".ov-attention{background:#fff;border:1px solid #e3eaf2;border-radius:14px;padding:16px;margin-bottom:16px;box-shadow:0 1px 2px #0000000d,0 6px 20px #0000000a}" +
      "#page-overview .ov-attention h3{margin:0 0 12px;font-size:16px;color:#0f172a}" +
      ".ov-att-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px}" +
      ".ov-att{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;padding:9px 14px;border:1px solid #e3eaf2;border-radius:12px;background:#f7f9fd;color:#0f172a;font:inherit;text-align:start;cursor:pointer}" +
      ".ov-att:hover{background:#eef3fd;border-color:#cfdcf5}" +
      ".ov-att strong{flex:0 0 auto;min-width:34px;height:34px;border-radius:10px;display:grid;place-items:center;font-size:16px;background:#2563eb;color:#fff}" +
      ".ov-att.is-warn strong{background:#f59e0b;color:#1a1208}" +
      ".ov-att span{flex:1;font-size:14px;line-height:1.3}.ov-att i{font-style:normal;font-size:20px;color:#94a3b8}" +
      "html[dir=rtl] .ov-att i{transform:scaleX(-1)}" +
      ".ov-empty{margin:0;color:#64748b;font-size:14px}" +
      ".ov-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:14px;margin-bottom:16px}" +
      ".ov-kpi{display:flex;align-items:center;gap:14px;background:#fff;border:1px solid #e3eaf2;border-radius:14px;padding:16px;box-shadow:0 1px 2px #0000000d,0 6px 20px #0000000a}" +
      ".ov-kpi-ico{display:grid;place-items:center;flex:0 0 auto;width:56px;height:56px;border-radius:14px;color:#fff}" +
      ".ov-kpi-ico.is-blue{background:#2563eb}.ov-kpi-ico.is-indigo{background:#3b82f6}.ov-kpi-ico.is-green{background:#0ea5a4}.ov-kpi-ico.is-purple{background:#6d4fd8}" +
      ".ov-kpi-body{display:flex;flex-direction:column;min-width:0;gap:2px}" +
      ".ov-kpi-label{font-size:13px;color:#475569;font-weight:600}.ov-kpi-value{font-size:27px;line-height:1.1;color:#0f172a}.ov-kpi-note{font-size:12px;color:#94a3b8}" +
      ".ov-trend{font-size:12.5px;font-weight:700}.ov-trend.is-up{color:#16935a}.ov-trend.is-down{color:#d23b3b}.ov-trend.is-flat{color:#94a3b8}" +
      "#ovRevenueTrend.ov-trend.is-up{background:#dcfce7;padding:3px 10px;border-radius:999px}#ovRevenueTrend.ov-trend.is-down{background:#fee2e2;padding:3px 10px;border-radius:999px}" +
      ".ov-grid{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:14px;margin-bottom:14px}.ov-grid-even{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}" +
      ".ov-card{background:#fff;border:1px solid #e3eaf2;border-radius:14px;padding:18px;box-shadow:0 1px 2px #0000000d,0 6px 20px #0000000a;min-width:0}" +
      ".ov-card h3{margin:0;font-size:17px;color:#0f172a}.ov-card h3 span{font-weight:500;color:#64748b;font-size:14px}" +
      ".ov-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:12px}" +
      ".ov-big{font-size:26px;font-weight:800;margin-top:4px;color:#0f172a}" +
      ".ov-link{border:0!important;background:none!important;box-shadow:none!important;min-height:0!important;color:#2563eb;font:600 13px/1.2 inherit;font-family:inherit;cursor:pointer;padding:4px 0;white-space:nowrap}" +
      ".ov-svg{width:100%;height:auto;display:block}" +
      ".ov-donut{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-top:14px}.ov-donut-svg{width:150px;height:150px;flex:0 0 auto}" +
      ".ov-legend{display:flex;flex-direction:column;gap:9px;flex:1;min-width:130px}.ov-legend-row{display:flex;align-items:center;gap:9px;font-size:14px}" +
      ".ov-legend-row i{width:12px;height:12px;border-radius:4px;flex:0 0 auto}.ov-legend-row span{flex:1}.ov-legend-row b{color:#0f172a}" +
      ".ov-t{width:100%;border-collapse:collapse;font-size:14px}.ov-t th{text-align:start;font-size:12.5px;color:#64748b;font-weight:700;padding:8px 8px;border-bottom:1px solid #eef2f7}" +
      ".ov-t td:first-child{white-space:nowrap}.ov-t td{padding:11px 8px;border-bottom:1px solid #f0f3f8;color:#0f172a}.ov-t tr:last-child td{border-bottom:0}" +
      ".ov-t tbody tr{cursor:pointer}.ov-t tbody tr:hover{background:#f7f9fd}" +
      ".ov-pill{border-radius:99px;padding:3px 10px;font-size:12px;font-weight:700;white-space:nowrap;display:inline-block}" +
      ".ov-pill.is-warn{background:#fef3c7;color:#92400e}.ov-pill.is-info{background:#dbeafe;color:#1e40af}.ov-pill.is-ok{background:#dcfce7;color:#166534}.ov-pill.is-bad{background:#fee2e2;color:#991b1b}" +
      "@media(max-width:980px){.ov-grid,.ov-grid-even{grid-template-columns:minmax(0,1fr)}}" +
      "@media(max-width:760px){#page-overview .ov-head h2{font-size:22px}.ov-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.ov-kpi{flex-direction:column;align-items:flex-start;gap:10px;padding:14px}.ov-kpi-ico{width:46px;height:46px}.ov-kpi-value{font-size:23px}.ov-hide-s{display:none}.ov-big{font-size:22px}.ov-card{padding:14px}}";
    document.head.appendChild(s);
  }

  function init() {
    style();
    build();
    if (typeof window.showPage === "function") {
      var orig = window.showPage;
      window.showPage = function () {
        var res = orig.apply(this, arguments);
        // Load once after sign-in (also feeds the sidebar badges).
        if (document.body.classList.contains("admin-authenticated")) load(false);
        return res;
      };
    }
    // Keep sidebar badges fresh while the tab is visible.
    setInterval(function () {
      if (!document.hidden && document.body.classList.contains("admin-authenticated")) load(true);
    }, 3 * 60 * 1000);
    if (document.body.classList.contains("admin-authenticated")) load(false);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
