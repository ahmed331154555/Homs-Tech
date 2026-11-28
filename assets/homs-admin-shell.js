/* HOMS TECH admin shell: dark sidebar, top widgets and the settings hub.
 * It builds the navigation on top of the existing admin engine: every item just
 * calls showPage() / showUnifiedOrderSection(), and permissions come from
 * hasPermission(). The old navigation stays in the DOM (hidden) so the engine
 * keeps working unchanged.
 */
(function () {
  "use strict";

  var ICONS = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    cart: '<path d="M3 4h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h7.6a1.5 1.5 0 0 0 1.5-1.1L19.5 8H6"/><circle cx="10" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
    wrench: '<path d="M14.5 6.5a4 4 0 0 0-5 5L3.5 17.5a1.8 1.8 0 0 0 2.5 2.5l6-6a4 4 0 0 0 5-5l-2.5 2.5-2-.5-.5-2z"/>',
    download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
    chat: '<path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 16H10l-4.5 4v-4H5A1.5 1.5 0 0 1 3.5 14.5v-8A1.5 1.5 0 0 1 5 5z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19c.5-3.2 3-5 6-5s5.5 1.8 6 5"/><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.3c1.7.6 2.8 2.1 3 4.7"/>',
    box: '<path d="M12 3 3.5 7.5v9L12 21l8.5-4.5v-9z"/><path d="m3.5 7.5 8.5 4.5 8.5-4.5M12 12v9"/>',
    tag: '<path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8a1.5 1.5 0 0 1 0 2.1l-6 6a1.5 1.5 0 0 1-2.1 0z"/><circle cx="8" cy="8" r="1.3"/>',
    stock: '<path d="M4 8.5 12 4l8 4.5v8L12 21l-8-4.5z"/><path d="M12 12.5V21M4 8.5l8 4 8-4"/>',
    invoice: '<path d="M6 3.5h9l3 3v14l-2.2-1.3L13.6 20.5l-2.2-1.3-2.2 1.3-2.2-1.3L5 20.5v-16a1 1 0 0 1 1-1z"/><path d="M9 9h6M9 13h6"/>',
    megaphone: '<path d="M4 10v4h3l7 4V6L7 10zM17.5 9a4 4 0 0 1 0 6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 14.5a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h0a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v0a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4"/>',
    out: '<path d="M14 4h4a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 18 20h-4M10 8l-4 4 4 4M6 12h9"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>'
  };
  function svg(name, size) {
    return '<svg viewBox="0 0 24 24" width="' + (size || 20) + '" height="' + (size || 20) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || "") + "</svg>";
  }
  window.HOMS_ICON = svg;

  // id, label, icon, target, permission (string or array = any), badge key
  var NAV = [
    { id: "dash", label: "Dashboard", icon: "grid", page: "overview", perm: "orders.view" },
    { id: "phoneOrders", label: "Telefoonbestellingen", icon: "phone", page: "all-orders", section: "phone-orders", perm: "webshop_orders.view", badge: "phone" },
    { id: "shopOrders", label: "Shop bestellingen", icon: "cart", page: "all-orders", section: "webshop-orders", perm: "webshop_orders.view", badge: "shop" },
    { id: "repairs", label: "Reparaties", icon: "wrench", page: "all-orders", section: "repair-requests", perm: "orders.view", badge: "repair" },
    { id: "buyback", label: "Inkoop", icon: "download", page: "all-orders", section: "buyback-orders", perm: "buyback_orders.view", badge: "buy" },
    { id: "chat", label: "Live Chat", icon: "chat", page: "live-chat", perm: "orders.view", badge: "chat" },
    { id: "mail", label: "E-mail", icon: "mail", page: "emails", perm: "site.save" },
    { id: "customers", label: "Klanten", icon: "users", page: "customers", perm: "customers.view" },
    { id: "products", label: "Producten", icon: "box", page: "shop", perm: "site.save" },
    { id: "prices", label: "Prijzen", icon: "tag", page: "phones", perm: "phones.view" },
    { id: "stock", label: "Voorraad", icon: "stock", page: "inventory", perm: "site.save" },
    { id: "invoices", label: "Facturen", icon: "invoice", page: "invoices", perm: "site.save" },
    { id: "marketing", label: "Marketing", icon: "megaphone", page: "discounts", perm: "site.save" },
    { id: "settings", label: "Instellingen", icon: "gear", page: "settings-hub", perm: null }
  ];

  // Settings hub cards: group, title, description, icon, page or href, permission
  var HUB = [
    ["Website", "Homepage", "Hero, banners en teksten", "grid", { page: "general" }, "general.view"],
    ["Website", "Diensten", "Reparatiediensten en prijzen", "wrench", { page: "services" }, "services.view"],
    ["Website", "Reparatiepagina", "Tekst en opbouw van de reparatiepagina", "tag", { page: "repair" }, "site.save"],
    ["Website", "Waarom HOMS TECH", "Voordelen en vertrouwen", "invoice", { page: "why" }, "why.view"],
    ["Website", "Uw toestel verkopen", "Inkoopcatalogus en vragen", "download", { page: "buyback" }, "site.save"],
    ["Website", "Announcement bars", "Aankondigingen bovenaan de site", "megaphone", { href: "/admin/announcement-bars.html" }, "site.save"],
    ["Website", "Voordelenbalk", "Korte voordelen onder de header", "stock", { href: "/admin/benefits-strip.html" }, "site.save"],
    ["Website", "Reviews & beoordelingen", "Klantbeoordelingen beheren", "users", { href: "/admin/reviews.html" }, "orders.view"],
    ["Winkel", "Orderinstellingen", "Betaling, verzending en kosten", "gear", { page: "order-settings" }, "site.save"],
    ["Winkel", "Aanvragen", "Easy Unlocker aanvragen", "mail", { page: "eu-requests" }, "site.save"],
    ["Winkel", "Easy Unlocker", "Diensten en prijzen", "box", { page: "easy-unlocker" }, "site.save"],
    ["Winkel", "Partners", "Partners en partnerbestellingen", "users", { page: "partners" }, "site.save"],
    ["Winkel", "Toestelregister", "Geregistreerde toestellen", "phone", { page: "device-register" }, "device_register.view"],
    ["Systeem", "Zoeken", "Zoek klanten en bestellingen", "search", { page: "search" }, "search"],
    ["Systeem", "Admins", "Beheerders en rechten", "users", { page: "admins" }, "admins.manage"]
  ];

  var badges = {};

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function can(p) {
    if (!p) return true;
    if (typeof hasPermission !== "function") return false;
    return [].concat(p).some(function (x) { return hasPermission(x); });
  }
  function go(target) {
    if (typeof closeAdminMenu === "function") closeAdminMenu();
    if (target.href) { location.href = target.href; return; }
    if (target.section) {
      showPage("all-orders");
      if (typeof showUnifiedOrderSection === "function") showUnifiedOrderSection(target.section, true);
    } else showPage(target.page);
    window.scrollTo({ top: 0 });
  }

  function activeId() {
    var page = typeof currentPage === "string" ? currentPage : "";
    if (page === "all-orders") {
      var key = typeof unifiedOrdersActiveKey === "string" ? unifiedOrdersActiveKey : "";
      var hit = NAV.filter(function (n) { return n.section === key; })[0];
      return hit ? hit.id : "dash";
    }
    var direct = NAV.filter(function (n) { return n.page === page && !n.section; })[0];
    return direct ? direct.id : "settings";
  }

  function render() {
    var inner = document.querySelector("#adminNav .admin-nav-inner");
    if (!inner || typeof hasPermission !== "function") return;
    var shell = inner.querySelector(".ht-shell");
    if (!shell) {
      shell = el("div", "ht-shell");
      inner.insertBefore(shell, inner.firstChild);
      var brand = el("div", "ht-brand",
        '<span class="ht-logo-tile">' + svg("phone", 22) + '</span>' +
        '<div><strong>HOMS TECH</strong><span>Phone Repair &amp; Refurbished</span></div>');
      var close = el("button", "ht-shell-close", "✕");
      close.type = "button"; close.setAttribute("aria-label", "Menu sluiten");
      close.addEventListener("click", function () { if (typeof closeAdminMenu === "function") closeAdminMenu(); });
      brand.appendChild(close);
      shell.appendChild(brand);
      shell.appendChild(el("nav", "ht-shell-list"));
      var user = el("div", "ht-shell-user");
      user.innerHTML = '<span class="ht-avatar"></span><div><strong></strong><small></small></div>';
      var out = el("button", "ht-shell-out", svg("out", 18));
      out.type = "button"; out.title = "Uitloggen"; out.setAttribute("aria-label", "Uitloggen");
      out.addEventListener("click", function () { if (typeof logout === "function") logout(); });
      user.appendChild(out);
      shell.appendChild(user);
    }
    var list = shell.querySelector(".ht-shell-list");
    list.textContent = "";
    var current = activeId();
    NAV.forEach(function (item) {
      if (!can(item.perm)) return;
      var b = el("button", "ht-nav-item" + (item.id === current ? " is-active" : ""), svg(item.icon, 20) + "<span></span>");
      b.type = "button";
      b.setAttribute("data-nav", item.id);
      b.lastChild.textContent = item.label;
      if (item.id === current) b.setAttribute("aria-current", "page");
      var n = item.badge && badges[item.badge];
      if (n) b.appendChild(el("em", "ht-badge", String(n > 99 ? "99+" : n)));
      b.addEventListener("click", function () { go(item); });
      list.appendChild(b);
    });
    var name = (typeof currentUser === "object" && currentUser.username) || "Admin";
    shell.querySelector(".ht-avatar").textContent = name.slice(0, 2).toUpperCase();
    shell.querySelector(".ht-shell-user strong").textContent = name;
    shell.querySelector(".ht-shell-user small").textContent = (typeof currentUser === "object" && currentUser.role === "superadmin") ? "eigenaar" : "beheerder";
    topWidgets(name);
  }

  function topWidgets(name) {
    var bar = document.querySelector(".topbar");
    if (!bar || bar.querySelector(".ht-top-actions")) {
      var av = bar && bar.querySelector(".ht-top-avatar");
      if (av) av.textContent = name.slice(0, 2).toUpperCase();
      return;
    }
    var box = el("div", "ht-top-actions");
    var s = el("button", "ht-top-btn", svg("search", 20));
    s.type = "button"; s.title = "Zoeken"; s.setAttribute("aria-label", "Zoeken");
    s.addEventListener("click", function () { if (can("search")) showPage("search"); });
    var bell = el("button", "ht-top-btn ht-bell", svg("bell", 20) + '<i class="ht-dot" hidden></i>');
    bell.type = "button"; bell.title = "Meldingen"; bell.setAttribute("aria-label", "Meldingen");
    bell.addEventListener("click", function () { showPage("overview"); });
    box.appendChild(s); box.appendChild(bell);
    bar.appendChild(box);
    var av2 = el("span", "ht-top-avatar", "");
    av2.textContent = name.slice(0, 2).toUpperCase();
    bar.appendChild(av2);
  }

  // The dashboard module reports counts here so the sidebar can show badges.
  window.HOMS_SHELL = {
    setBadges: function (b) {
      badges = b || {};
      render();
      var dot = document.querySelector(".ht-dot");
      if (dot) dot.hidden = !(badges.attention > 0);
    },
    refresh: render
  };

  function buildHub() {
    var container = document.querySelector("#dashboard .container");
    if (!container || document.getElementById("page-settings-hub")) return;
    var section = el("section", "section admin-page");
    section.id = "page-settings-hub";
    section.innerHTML = '<div class="ov-head"><div><h2>Instellingen</h2><p class="small">Beheer de algemene instellingen van je website en winkel.</p></div></div><div id="hubBody"></div>';
    container.insertBefore(section, container.firstChild);
  }
  function renderHub() {
    var body = document.getElementById("hubBody");
    if (!body) return;
    body.textContent = "";
    var groups = {};
    HUB.forEach(function (h) {
      var allowed = typeof hasPermission === "function" && hasPermission(h[5]);
      if (!allowed) return;
      (groups[h[0]] = groups[h[0]] || []).push(h);
    });
    Object.keys(groups).forEach(function (g) {
      var wrap = el("div", "hub-group");
      wrap.appendChild(el("h3", "", ""));
      wrap.firstChild.textContent = g;
      var grid = el("div", "hub-grid");
      groups[g].forEach(function (h) {
        var card = el("button", "hub-card", '<span class="hub-ico">' + svg(h[3], 22) + "</span><span class=\"hub-txt\"><b></b><small></small></span>");
        card.type = "button";
        card.querySelector("b").textContent = h[1];
        card.querySelector("small").textContent = h[2];
        card.addEventListener("click", function () { go(h[4]); });
        grid.appendChild(card);
      });
      wrap.appendChild(grid);
      body.appendChild(wrap);
    });
    if (!body.firstChild) body.appendChild(el("p", "small", "Geen instellingen beschikbaar voor dit account."));
  }

  function init() {
    buildHub();
    render();
    if (typeof window.showPage === "function") {
      var orig = window.showPage;
      window.showPage = function (page) {
        var res = orig.apply(this, arguments);
        render();
        if (page === "settings-hub") renderHub();
        return res;
      };
    }
    if (typeof window.showUnifiedOrderSection === "function") {
      var origSection = window.showUnifiedOrderSection;
      window.showUnifiedOrderSection = function () {
        var res = origSection.apply(this, arguments);
        render();
        return res;
      };
    }
    var hub = document.getElementById("page-settings-hub");
    if (hub && hub.classList.contains("active")) renderHub();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
