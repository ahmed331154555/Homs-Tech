/* HOMS TECH admin v2: customer analytics, computed in the browser from the webshop orders. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var DAYS = ["Maandag", "Dinsdag", "Woensdag", "Donderdag", "Vrijdag", "Zaterdag", "Zondag"];

  function low(v) { return String(v || "").trim().toLowerCase(); }
  function who(o) { return low(o.email) || String(o.phone || "").replace(/\D/g, "") || low(o.name) || "order-" + o.id; }
  function city(o) {
    var c = String(o.city || "").trim();
    return c ? c.charAt(0).toUpperCase() + c.slice(1).toLowerCase() : "";
  }
  /* Orders that count as a real sale: not cancelled and not failed. */
  function counts(o) { return low(o.status) !== "geannuleerd" && low(o.payment_status) !== "failed"; }

  /* Pure summary of a list of orders (exposed for tests). */
  function summarize(orders) {
    var valid = orders.filter(counts), people = {}, cities = {}, products = {}, days = [0, 0, 0, 0, 0, 0, 0], revenue = 0;
    valid.forEach(function (o) {
      var k = who(o), total = Number(o.total) || 0;
      revenue += total;
      if (!people[k]) people[k] = { name: o.name || "—", email: o.email || "", orders: 0, total: 0, last: o.created_at };
      var p = people[k];
      p.orders++; p.total += total;
      if (new Date(o.created_at) > new Date(p.last)) p.last = o.created_at;
      var c = city(o);
      if (c) cities[c] = (cities[c] || 0) + 1;
      var d = new Date(o.created_at);
      if (!isNaN(d)) days[(d.getDay() + 6) % 7] += total;
      (Array.isArray(o.items) ? o.items : []).forEach(function (i) {
        var n = String(i.name || i.title || "Product");
        products[n] = (products[n] || 0) + Math.max(1, Number(i.qty || i.quantity || 1));
      });
    });
    var list = Object.keys(people).map(function (k) { return people[k]; });
    var returning = list.filter(function (p) { return p.orders > 1; }).length;
    function top(obj, n) { return Object.keys(obj).map(function (k) { return [k, obj[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, n); }
    return {
      orders: valid.length, revenue: revenue, customers: list.length, returning: returning,
      avg: valid.length ? revenue / valid.length : 0,
      topCustomers: list.sort(function (a, b) { return b.total - a.total; }).slice(0, 8),
      cities: top(cities, 8), products: top(products, 8), days: days
    };
  }
  HT.analytics = { summarize: summarize, bars: function (rows, fmt) { return bars(rows, fmt); } };

  function bars(rows, fmt) {
    if (!rows.length) return '<p class="hint">' + esc(t("Nog geen gegevens.")) + "</p>";
    var max = Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat([1]));
    return '<div class="perf">' + rows.map(function (r) {
      return '<div class="perf-row"><span>' + esc(r[0]) + '</span><div class="perf-bar"><i style="width:' + (r[1] > 0 ? Math.max(4, Math.round((r[1] / max) * 100)) : 0) + '%"></i></div><b>' + esc(fmt(r[1])) + "</b></div>";
    }).join("") + "</div>";
  }

  HT.pages.analytics = {
    render: function (view) {
      var kpis = HT.el("div.kpis"), a = HT.el("div.card"), b = HT.el("div.card"), c = HT.el("div.card"), d = HT.el("div.card"), e = HT.el("div.card");
      view.append(
        HT.el("div.page-head", null, [HT.el("div", null, [HT.el("h1", { text: t("Klantanalyse") }), HT.el("p", { text: t("Gebaseerd op alle webshopbestellingen die niet geannuleerd of mislukt zijn.") })])]),
        kpis, HT.el("div.dash-grid.even", null, [a, b]), HT.el("div.dash-grid.even", null, [c, d]), e
      );
      function kpi(label, value, ico, tone, note) {
        return HT.el("div.card.kpi", null, [HT.el("span.ico." + tone, { html: HT.icon(ico, 24) }), HT.el("div", null, [HT.el("small", { text: t(label) }), HT.el("strong", { text: value }), note ? HT.el("small", { text: note }) : null])]);
      }
      function paint(orders) {
        var s = summarize(orders), pct = s.customers ? Math.round((s.returning / s.customers) * 100) : 0;
        kpis.textContent = "";
        kpis.append(kpi("Kopers", String(s.customers), "users", "blue"), kpi("Terugkerende klanten", pct + "%", "refresh", "teal", s.returning + " " + t("van") + " " + s.customers),
          kpi("Gemiddelde bestelling", HT.money(s.avg, 0), "tag", "sky"), kpi("Bestellingen", String(s.orders), "cart", "purple"));
        a.innerHTML = "<h3 style='margin-bottom:12px'>" + esc(t("Waar komen je klanten vandaan?")) + "</h3>" + bars(s.cities, function (n) { return n + " " + t(n === 1 ? "bestelling" : "bestellingen"); });
        var newPct = 100 - pct;
        b.innerHTML = "<h3 style='margin-bottom:12px'>" + esc(t("Nieuwe en terugkerende klanten")) + "</h3>" +
          '<div class="donut"><div class="ring" style="background:conic-gradient(#2563eb 0 ' + newPct + '%,#93c5fd ' + newPct + '% 100%)"><span><b>' + s.customers + "</b><small>" + esc(t("kopers")) + "</small></span></div>" +
          '<div class="legend"><div><i style="background:#2563eb"></i><span>' + esc(t("Eén bestelling")) + "</span><b>" + newPct + '%</b></div><div><i style="background:#93c5fd"></i><span>' + esc(t("Meer dan één bestelling")) + "</span><b>" + pct + "%</b></div></div></div>";
        c.innerHTML = "<h3 style='margin-bottom:12px'>" + esc(t("Meest verkochte producten")) + "</h3>" + bars(s.products, function (n) { return n + " " + t("st."); });
        d.innerHTML = "<h3 style='margin-bottom:12px'>" + esc(t("Omzet per weekdag")) + "</h3>" + bars(DAYS.map(function (day, i) { return [t(day), s.days[i]]; }), function (n) { return HT.money(n, 0); });
        e.innerHTML = "<h3 style='margin-bottom:12px'>" + esc(t("Beste klanten")) + "</h3>" + (s.topCustomers.length ?
          "<div style='overflow-x:auto'><table class='table'><thead><tr><th>" + [t("Klant"), t("Bestellingen"), t("Totaal"), t("Laatste bestelling")].join("</th><th>") + "</th></tr></thead><tbody>" +
          s.topCustomers.map(function (p) { return "<tr><td><b>" + esc(p.name) + "</b><br><small class='hint'>" + esc(p.email) + "</small></td><td>" + p.orders + "</td><td>" + HT.money(p.total) + "</td><td>" + esc(HT.date(p.last, false)) + "</td></tr>"; }).join("") +
          "</tbody></table></div>" : '<p class="hint">' + esc(t("Nog geen gegevens.")) + "</p>");
      }
      kpis.appendChild(HT.el("p.empty", { text: t("Laden…") }));
      HT.api("/api/admin/webshop-orders").then(function (r) { paint(r.orders || []); })
        .catch(function (err) { kpis.textContent = ""; kpis.appendChild(HT.el("p.empty", { text: err.message })); });
    }
  };
})();
