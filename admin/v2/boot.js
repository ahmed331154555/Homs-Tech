/* HOMS TECH admin v2: sign-in, navigation, routing. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, $ = function (id) { return document.getElementById(id); };

  /* Pages that still live in the previous admin run inside an iframe. */
  function legacy(page, section) {
    return {
      flush: true,
      render: function (view) {
        var src = "legacy.html?embed=1&page=" + encodeURIComponent(page) + (section ? "&section=" + encodeURIComponent(section) : "");
        view.appendChild(HT.el("iframe.legacy-frame", { src: src, title: page }));
      }
    };
  }

  /* Sidebar: grouped by daily task. "head" entries are section labels. */
  var NAV = [
    { route: "dashboard", label: "Dashboard", icon: "dash", perm: "orders.view", page: HT.pages.dashboard },
    { head: "Verkoop & service" },
    { route: "orders", label: "Bestellingen", icon: "cart", perm: "webshop_orders.view", badge: "orders", page: HT.pages.orders },
    { route: "phone-orders", label: "Telefoonbestellingen", icon: "phone", perm: "webshop_orders.view", hidden: true, page: HT.pages.phoneOrders },
    { route: "shop-orders", label: "Shop bestellingen", icon: "cart", perm: "webshop_orders.view", hidden: true, page: HT.pages.shopOrders },
    { route: "repairs", label: "Reparaties", icon: "wrench", perm: "orders.view", badge: "repair", page: HT.pages.repairs },
    { route: "repair-prices", label: "Reparatieprijzen", icon: "tag", perm: "site.save", page: HT.pages.repairPrices },
    { route: "repair-agenda", label: "Agenda", icon: "calendar", perm: "orders.view", page: HT.pages.agenda },
    { route: "buyback", label: "Inkoop", icon: "download", perm: "buyback_orders.view", badge: "buy", page: HT.pages.buyback },
    { head: "Klanten & contact" },
    { route: "customers", label: "Klanten", icon: "users", perm: "customers.view", page: HT.pages.clients },
    { route: "analytics", label: "Klantanalyse", icon: "chart", perm: "webshop_orders.view", page: HT.pages.analytics },
    { route: "chat", label: "Live Chat", icon: "chat", perm: "orders.view", badge: "chat", page: HT.pages.liveChat },
    { route: "emails", label: "E-mail", icon: "mail", perm: "site.save", page: HT.pages.email },
    { head: "Catalogus" },
    { route: "prices", label: "Telefoons & prijzen", icon: "phone", perm: "phones.view", page: HT.pages.phones },
    { route: "s-phones-legacy", label: "Telefoons & prijzen", icon: "phone", perm: "phones.view", hidden: true, parent: "prices", page: legacy("phones") },
    { route: "products", label: "Shopproducten", icon: "box", perm: "site.save", page: HT.pages.products },
    { route: "stock", label: "Voorraad", icon: "layers", perm: "site.save", page: HT.pages.stock },
    { route: "devices", label: "Toestellen", icon: "phone", perm: "device_register.view", page: HT.pages.devices },
    { head: "Administratie" },
    { route: "invoices", label: "Facturen", icon: "invoice", perm: "site.save", page: HT.pages.invoices },
    { route: "home-hero", label: "Homepage-banner", icon: "home", perm: "site.save", page: HT.pages.homeHero },
    { route: "promos", label: "Acties & banners", icon: "megaphone", perm: "site.save", page: HT.pages.promos },
    { route: "marketing", label: "Kortingen", icon: "tag", perm: "site.save", page: HT.pages.discounts },
    { route: "api-partners", label: "API & partners", icon: "link", perm: "site.save", page: legacy("partners") },
    { sep: true },
    { route: "settings", label: "Instellingen", icon: "gear", perm: null, page: HT.pages.settings }
  ];
  /* Settings sub-pages: reachable from the hub, highlighted under "Instellingen". */
  (HT.settingsHub || []).forEach(function (h) {
    var route = h[4], isFile = { "s-bars": "announcement-bars.html", "s-strip": "benefits-strip.html", "s-reviews": "reviews.html" }[route];
    var native = { "s-prices-page": HT.pages.pricesPage, "s-about-page": HT.pages.aboutPage, "s-repair": HT.pages.repairPage, "s-company": HT.pages.company, "s-seo": HT.pages.seo }[route];
    var page = native || (isFile ? { flush: true, render: function (view) { view.appendChild(HT.el("iframe.legacy-frame", { src: isFile, title: h[1] })); } } : legacy(route.slice(2)));
    NAV.push({ route: route, label: h[1], hidden: true, perm: h[5], page: page, parent: "settings" });
  });
  HT.nav = NAV;
  var badges = {};
  HT.setBadges = function (b) { badges = b || {}; renderNav(); };

  function currentRoute() {
    var r = (location.hash || "").replace(/^#\/?/, "").split("?")[0];
    return NAV.some(function (n) { return n.route === r; }) ? r : "dashboard";
  }
  function allowed(n) { return !n.perm || HT.can(n.perm); }

  function renderNav() {
    var nav = $("nav"), cur = currentRoute();
    nav.textContent = "";
    NAV.forEach(function (n, i) {
      if (n.sep) { nav.appendChild(HT.el("div.sep")); return; }
      if (n.head) {
        /* Show a section label only when the admin can open something in it. */
        for (var j = i + 1; j < NAV.length && !NAV[j].head && !NAV[j].sep; j++) {
          if (!NAV[j].hidden && allowed(NAV[j])) { nav.appendChild(HT.el("div.nav-head", { text: t(n.head) })); break; }
        }
        return;
      }
      if (n.hidden || !allowed(n)) return;
      var on = n.route === cur || (n.route === "settings" && /^s-/.test(cur));
      var a = HT.el("a" + (on ? ".on" : ""), { href: "#/" + n.route, "aria-current": on ? "page" : null }, [
        HT.el("span", { html: HT.icon(n.icon, 20) }), HT.el("span", { text: t(n.label) })
      ]);
      var c = n.badge ? badges[n.badge] : 0;
      if (c) a.appendChild(HT.el("span.count", { text: String(c) }));
      nav.appendChild(a);
    });
  }

  var scrim = $("scrim"), side = $("side");
  function closeMenu() { side.classList.remove("open"); scrim.classList.remove("on"); }
  function openMenu() { side.classList.add("open"); scrim.classList.add("on"); }

  function route() {
    closeMenu();
    var r = currentRoute();
    var item = NAV.filter(function (n) { return n.route === r; })[0];
    if (!item || !allowed(item)) {
      item = NAV.filter(function (n) { return n.route && allowed(n); })[0];
      if (!item) { $("view").textContent = t("Je hebt geen toegang tot dit paneel."); return; }
      if (location.hash !== "#/" + item.route) { location.hash = "#/" + item.route; return; }
    }
    var view = $("view");
    view.textContent = "";
    if (HT.stats) HT.stats.onChange = null;
    view.classList.toggle("flush", !!(item.page && item.page.flush));
    /* The dashboard has its own dark look; every other page stays light. */
    document.body.classList.toggle("dark-dash", item.route === "dashboard");
    $("pageTitle").textContent = t(item.label);
    $("topExtra").textContent = "";
    document.title = t(item.label) + " · HOMS TECH";
    renderNav();
    if (item.page && item.page.render) item.page.render(view, item);
    window.scrollTo(0, 0);
  }

  function start() {
    $("login").hidden = true;
    $("app").hidden = false;
    var u = HT.user;
    $("userName").textContent = u.username || "admin";
    $("userRole").textContent = u.role === "superadmin" ? t("eigenaar") : (u.role || "");
    $("avatar").textContent = String(u.username || "AD").slice(0, 2).toUpperCase();
    $("logoutBtn").innerHTML = HT.icon("out", 18);
    $("burger").innerHTML = HT.icon("menu", 22);
    $("siteBtn").innerHTML = HT.icon("ext", 15) + '<span class="hide-s">' + HT.esc(t("Website bekijken")) + "</span>";
    $("siteBtn").title = t("Website bekijken");
    if (HT.can("search")) {
      $("searchBtn").hidden = false;
      $("searchBtn").innerHTML = HT.icon("search", 16) + '<span class="hide-s">' + HT.esc(t("Zoeken")) + "</span>";
      $("searchBtn").title = t("Zoek klanten en bestellingen");
    }
    $("sideLogo").innerHTML = HT.icon("phone", 24);
    $("langBtn").textContent = HT.lang === "ar" ? "Nederlands" : "عربي";
    $("langBtn").addEventListener("click", function () { HT.setLang(HT.lang === "ar" ? "nl" : "ar"); });
    $("burger").addEventListener("click", openMenu);
    scrim.addEventListener("click", closeMenu);
    $("logoutBtn").addEventListener("click", function () {
      HT.api("/api/logout", { method: "POST", noAuthRedirect: true }).catch(function () {}).then(function () { location.reload(); });
    });
    window.addEventListener("hashchange", route);
    if (HT.stats) { HT.stats.refresh(); setInterval(function () { if (!document.hidden) HT.stats.refresh(); }, 180000); }
    route();
  }

  function showLogin() {
    $("app").hidden = true;
    $("login").hidden = false;
    $("loginLogo").innerHTML = HT.icon("phone", 26);
    document.querySelectorAll("[data-t]").forEach(function (n) { n.textContent = t(n.textContent); });
    $("username").focus();
  }
  HT.onUnauthorized = function () { if (!$("login").hidden) return; location.reload(); };

  $("loginForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var msg = $("loginMsg"), btn = $("loginBtn");
    msg.hidden = true; btn.disabled = true;
    HT.api("/api/login", { method: "POST", noAuthRedirect: true, body: { username: $("username").value.trim(), password: $("password").value, code: $("code").value.trim() } })
      .then(function () { location.reload(); })
      .catch(function (err) {
        if (err.data && err.data.needs_code) { $("codeField").hidden = false; $("code").focus(); }
        msg.textContent = err.message; msg.hidden = false; btn.disabled = false;
      });
  });

  HT.api("/api/me", { noAuthRedirect: true })
    .then(function (me) {
      if (!me || !me.authenticated) throw new Error("no session");
      HT.user = { username: me.username, role: me.role, permissions: me.permissions || [] };
      start();
    })
    .catch(showLogin);
})();
