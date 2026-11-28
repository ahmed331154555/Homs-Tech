/* HOMS TECH admin: "Overzicht" landing page.
 * Shows what needs attention, key numbers, a 12-month chart, top repair
 * services and the latest orders. It only reads data through the existing
 * admin APIs and only for the sections the signed-in admin may see.
 */
(function () {
  "use strict";
  var DONE = ["voltooid", "afgerond", "verzonden", "afgeleverd", "geannuleerd", "mislukt", "klant niet akkoord"];
  var BAD = ["geannuleerd", "mislukt", "klant niet akkoord", "failed"];
  var GOOD = ["voltooid", "afgerond", "verzonden", "afgeleverd", "paid"];
  var loaded = false, loading = false;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function can(p) { return typeof hasPermission === "function" && hasPermission(p); }
  function api(url) {
    return fetch(url, { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || "HTTP " + r.status); return d; }); });
  }
  function low(v) { return String(v || "").trim().toLowerCase(); }
  function money(n) {
    try { return new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n || 0); }
    catch (e) { return "€ " + Math.round(n || 0); }
  }
  function when(v) {
    var d = new Date(v);
    return isNaN(d) ? "" : d.toLocaleDateString("nl-NL", { day: "2-digit", month: "short" });
  }
  function badgeClass(status) {
    var s = low(status);
    if (BAD.indexOf(s) > -1) return "is-bad";
    if (GOOD.indexOf(s) > -1) return "is-ok";
    if (s === "nieuw" || s === "wacht op klant" || s === "wacht op leverancier") return "is-warn";
    return "is-info";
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
      '<div class="ov-head"><div><h2>Overzicht</h2><p class="small">Alles wat vandaag aandacht nodig heeft.</p></div>' +
      '<button type="button" class="btn btn-light" id="ovRefresh">↻ Vernieuwen</button></div>' +
      '<div id="ovAttention" class="ov-attention"></div>' +
      '<div id="ovKpis" class="ov-kpis"></div>' +
      '<div class="ov-grid">' +
      '<div class="ov-card"><h3>Aanvragen per maand</h3><div id="ovChart" class="ov-chart"></div></div>' +
      '<div class="ov-card"><h3>Populairste reparaties</h3><div id="ovTop" class="ov-top"></div></div>' +
      '</div>' +
      '<div class="ov-card"><h3>Laatste aanvragen</h3><div id="ovRecent" class="ov-recent"></div></div>';
    container.insertBefore(section, container.firstChild);
    section.querySelector("#ovRefresh").addEventListener("click", function () { load(true); });

    var nav = document.getElementById("adminNav");
    if (nav && !nav.querySelector('[data-page="overview"]')) {
      var b = el("button", "nav-btn", "📊 Overzicht");
      b.type = "button";
      b.setAttribute("data-page", "overview");
      b.setAttribute("data-permission", "orders.view");
      b.setAttribute("onclick", "showPage('overview')");
      var first = nav.querySelector(".admin-nav-section");
      if (first) first.parentNode.insertBefore(b, first); else nav.appendChild(b);
    }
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
  function kpi(label, value, note) {
    var c = el("div", "ov-kpi");
    c.appendChild(el("span", "ov-kpi-label", label));
    c.appendChild(el("strong", "ov-kpi-value", value));
    if (note) c.appendChild(el("span", "ov-kpi-note", note));
    return c;
  }

  function render(d) {
    var att = document.getElementById("ovAttention");
    var kp = document.getElementById("ovKpis");
    att.textContent = ""; kp.textContent = "";

    var repair = d.repair || [], shop = d.shop || [], buy = d.buy || [], chats = d.chats || [];
    var items = [];
    var newRepair = repair.filter(function (o) { return low(o.status) === "nieuw"; }).length;
    var agreed = repair.filter(function (o) { return low(o.status) === "akkoord door klant"; }).length;
    var toShip = shop.filter(function (o) {
      return low(o.payment_status) === "paid" && DONE.indexOf(low(o.status)) < 0;
    }).length;
    var buyOpen = buy.filter(function (o) { return DONE.indexOf(low(o.status)) < 0 && low(o.status) !== "aanbod verzonden"; }).length;
    var openChats = chats.filter(function (c) { return low(c.status) !== "closed"; }).length;

    if (d.repair && newRepair) items.push(attentionItem(newRepair, "nieuwe reparatieaanvragen", "warn", "repair-requests"));
    if (d.repair && agreed) items.push(attentionItem(agreed, "klanten akkoord met offerte, klaar om te repareren", "info", "repair-requests"));
    if (d.shop && toShip) items.push(attentionItem(toShip, "betaalde bestellingen om te verzenden", "warn", "webshop-orders"));
    if (d.buy && buyOpen) items.push(attentionItem(buyOpen, "inkoopaanvragen om te beoordelen", "info", "buyback-orders"));
    if (d.chats && openChats) items.push(attentionItem(openChats, "open chatgesprekken", "info", "chat"));

    var head = el("h3", "", "Vraagt uw aandacht");
    att.appendChild(head);
    if (items.length) { var wrap = el("div", "ov-att-list"); items.forEach(function (i) { wrap.appendChild(i); }); att.appendChild(wrap); }
    else att.appendChild(el("p", "ov-empty", "Alles is bijgewerkt. Er is nu niets dat aandacht nodig heeft. ✓"));

    var now = Date.now(), d30 = now - 30 * 864e5;
    var openRepair = repair.filter(function (o) { return DONE.indexOf(low(o.status)) < 0; }).length;
    var shop30 = shop.filter(function (o) { return new Date(o.created_at).getTime() >= d30; });
    var revenue = shop30.filter(function (o) { return low(o.payment_status) === "paid"; })
      .reduce(function (s, o) { return s + (Number(o.total) || 0); }, 0);
    if (d.repair) kp.appendChild(kpi("Open reparaties", String(openRepair), repair.length + " in totaal"));
    if (d.shop) {
      kp.appendChild(kpi("Bestellingen (30 dagen)", String(shop30.length), "webshop"));
      kp.appendChild(kpi("Omzet (30 dagen)", money(revenue), "alleen betaald"));
    }
    if (d.buy) kp.appendChild(kpi("Inkoopaanvragen", String(buyOpen), "wachten op actie"));
    if (d.chats) kp.appendChild(kpi("Open chats", String(openChats), ""));

    // 12 month chart
    var months = [], map = {}, base = new Date();
    for (var i = 11; i >= 0; i--) {
      var m = new Date(base.getFullYear(), base.getMonth() - i, 1);
      var key = m.getFullYear() + "-" + (m.getMonth() + 1);
      map[key] = months.length;
      months.push({ label: m.toLocaleDateString("nl-NL", { month: "short" }), n: 0 });
    }
    repair.concat(shop, buy).forEach(function (o) {
      var t = new Date(o.created_at);
      if (isNaN(t)) return;
      var k = t.getFullYear() + "-" + (t.getMonth() + 1);
      if (k in map) months[map[k]].n++;
    });
    var max = Math.max.apply(null, months.map(function (m) { return m.n; }).concat([1]));
    var chart = document.getElementById("ovChart");
    chart.textContent = "";
    months.forEach(function (m) {
      var col = el("div", "ov-col");
      var val = el("span", "ov-val", m.n ? String(m.n) : "");
      var bar = el("div", "ov-bar");
      bar.style.height = Math.max(m.n ? 6 : 2, Math.round((m.n / max) * 100)) + "%";
      col.appendChild(val); col.appendChild(bar); col.appendChild(el("span", "ov-mon", m.label));
      chart.appendChild(col);
    });

    // top services
    var counts = {};
    repair.forEach(function (o) { var n = String(o.service_name || "").trim() || "Onbekend"; counts[n] = (counts[n] || 0) + 1; });
    var top = Object.keys(counts).map(function (k) { return [k, counts[k]]; })
      .sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5);
    var topBox = document.getElementById("ovTop");
    topBox.textContent = "";
    if (!top.length) topBox.appendChild(el("p", "ov-empty", "Nog geen gegevens."));
    top.forEach(function (t) {
      var row = el("div", "ov-top-row");
      row.appendChild(el("span", "ov-top-name", t[0]));
      var track = el("div", "ov-track"), fill = el("div", "ov-fill");
      fill.style.width = Math.round((t[1] / top[0][1]) * 100) + "%";
      track.appendChild(fill); row.appendChild(track);
      row.appendChild(el("b", "", String(t[1])));
      topBox.appendChild(row);
    });

    // recent
    var all = [];
    repair.forEach(function (o) { all.push({ t: "Repair", s: "repair-requests", o: o, label: o.service_name || "Reparatie" }); });
    shop.forEach(function (o) { all.push({ t: "Shop", s: "webshop-orders", o: o, label: o.total != null ? money(Number(o.total)) : "Bestelling" }); });
    buy.forEach(function (o) { all.push({ t: "Inkoop", s: "buyback-orders", o: o, label: o.device || "Inkoop" }); });
    all.sort(function (a, b) { return new Date(b.o.created_at) - new Date(a.o.created_at); });
    var box = document.getElementById("ovRecent");
    box.textContent = "";
    if (!all.length) box.appendChild(el("p", "ov-empty", "Nog geen aanvragen."));
    all.slice(0, 8).forEach(function (r) {
      var row = el("button", "ov-row");
      row.type = "button";
      row.appendChild(el("span", "ov-tag", r.t));
      var main = el("span", "ov-main");
      main.appendChild(el("b", "", "#" + r.o.id + " · " + (r.o.name || "Klant")));
      main.appendChild(el("small", "", r.label));
      row.appendChild(main);
      row.appendChild(el("span", "ov-pill " + badgeClass(r.o.status || r.o.payment_status), r.o.status || r.o.payment_status || ""));
      row.appendChild(el("time", "", when(r.o.created_at)));
      row.addEventListener("click", function () { open(r.s); });
      box.appendChild(row);
    });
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
    var keys = Object.keys(jobs);
    Promise.all(keys.map(function (k) { return jobs[k].then(function (v) { return [k, v]; }, function () { return [k, null]; }); }))
      .then(function (pairs) {
        var out = {};
        pairs.forEach(function (p) { if (p[1]) out[p[0]] = p[1]; });
        render(out);
        loaded = true;
      })
      .then(function () { loading = false; }, function () { loading = false; });
  }

  function style() {
    var s = document.createElement("style");
    s.id = "ovStyle";
    s.textContent =
      "#page-overview .ov-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:16px}" +
      "#page-overview .ov-head h2{margin:0 0 4px}#page-overview .ov-head p{margin:0}" +
      ".ov-attention{background:#0f172a;color:#fff;border-radius:16px;padding:18px;margin-bottom:16px}" +
      "#page-overview .ov-attention h3{margin:0 0 12px;color:#fff;font-size:16px}" +
      ".ov-att-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}" +
      ".ov-att{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;padding:10px 14px;border:0;border-radius:12px;background:#1e293b;color:#fff;font:inherit;text-align:start;cursor:pointer}" +
      ".ov-att:hover{background:#273449}" +
      ".ov-att strong{flex:0 0 auto;min-width:34px;height:34px;border-radius:10px;display:grid;place-items:center;font-size:16px;background:#2563eb;color:#fff}" +
      ".ov-att.is-warn strong{background:#f59e0b;color:#1a1208}" +
      ".ov-att span{flex:1;font-size:14px;line-height:1.3}.ov-att i{font-style:normal;font-size:20px;color:#94a3b8}" +
      "html[dir=rtl] .ov-att i{transform:scaleX(-1)}" +
      ".ov-empty{margin:0;color:#94a3b8;font-size:14px}" +
      ".ov-card .ov-empty{color:#64748b}" +
      ".ov-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:12px;margin-bottom:16px}" +
      ".ov-kpi{background:#fff;border:1px solid #e3eaf2;border-radius:14px;padding:16px;box-shadow:0 1px 2px #0000000d,0 6px 20px #0000000a;display:flex;flex-direction:column;gap:4px}" +
      ".ov-kpi-label{font-size:13px;color:#64748b;font-weight:600}.ov-kpi-value{font-size:28px;line-height:1.1;color:#0f172a}.ov-kpi-note{font-size:12px;color:#94a3b8}" +
      ".ov-grid{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:12px;margin-bottom:12px}" +
      ".ov-card{background:#fff;border:1px solid #e3eaf2;border-radius:14px;padding:16px;box-shadow:0 1px 2px #0000000d,0 6px 20px #0000000a;margin-bottom:12px}" +
      ".ov-grid .ov-card{margin-bottom:0}.ov-card h3{margin:0 0 14px;font-size:16px}" +
      ".ov-chart{direction:ltr;display:flex;align-items:flex-end;gap:6px;height:180px}" +
      ".ov-col{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px}" +
      ".ov-bar{width:100%;max-width:34px;border-radius:6px 6px 2px 2px;background:#2563eb;min-height:2px}" +
      ".ov-val{font-size:11px;color:#475569;min-height:14px}.ov-mon{font-size:11px;color:#64748b;white-space:nowrap}" +
      ".ov-top-row{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) auto;align-items:center;gap:10px;padding:7px 0;font-size:14px}" +
      ".ov-top-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
      ".ov-track{height:8px;border-radius:99px;background:#eef2f7;overflow:hidden}.ov-fill{height:100%;background:#2563eb;border-radius:99px}" +
      ".ov-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center;gap:12px;width:100%;padding:11px 4px;border:0;border-top:1px solid #eef2f7;background:none;font:inherit;color:inherit;text-align:start;cursor:pointer}" +
      ".ov-row:first-child{border-top:0}.ov-row:hover{background:#f8fafc}" +
      ".ov-tag{background:#eef2f7;color:#334155;border-radius:99px;padding:3px 10px;font-size:12px;font-weight:700}" +
      ".ov-main{display:flex;flex-direction:column;min-width:0}.ov-main b,.ov-main small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ov-main small{color:#64748b}" +
      ".ov-row time{font-size:12px;color:#64748b}" +
      ".ov-pill{border-radius:99px;padding:3px 10px;font-size:12px;font-weight:700;white-space:nowrap}" +
      ".ov-pill.is-warn{background:#fef3c7;color:#92400e}.ov-pill.is-info{background:#dbeafe;color:#1e40af}.ov-pill.is-ok{background:#dcfce7;color:#166534}.ov-pill.is-bad{background:#fee2e2;color:#991b1b}" +
      "@media(max-width:760px){.ov-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.ov-kpi{padding:14px}.ov-kpi-value{font-size:24px}.ov-mon{font-size:10px}.ov-chart{gap:3px}.ov-grid{grid-template-columns:minmax(0,1fr)}.ov-row{grid-template-columns:auto minmax(0,1fr) auto}.ov-row time{display:none}.ov-chart{height:150px}.ov-val{display:none}}";
    document.head.appendChild(s);
  }

  function init() {
    style();
    build();
    if (typeof window.showPage === "function") {
      var orig = window.showPage;
      window.showPage = function (page) {
        var res = orig.apply(this, arguments);
        if (page === "overview" && document.getElementById("page-overview") &&
            document.getElementById("page-overview").classList.contains("active")) load(false);
        return res;
      };
    }
    // The admin may already have rendered the current page before this script ran.
    var current = document.getElementById("page-overview");
    if (current && current.classList.contains("active")) load(false);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
