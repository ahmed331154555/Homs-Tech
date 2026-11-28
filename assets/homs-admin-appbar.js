/* HOMS TECH admin: bottom tab bar for phones (app-like navigation).
 * Shows the pages used most (overview, orders, chat) plus the menu button.
 * Only visible on small screens once signed in; permission aware. */
(function () {
  "use strict";
  var ITEMS = [
    { page: "overview", perm: "orders.view", label: "Overzicht", icon: '<path d="M4 13h6V4H4zM14 20h6V11h-6zM14 4h6v4h-6zM4 20h6v-4H4z"/>' },
    { page: "all-orders", perm: "orders.view", alt: ["webshop_orders.view", "buyback_orders.view"], label: "Orders", icon: '<path d="M6 7h12l-1 12H7zM9 7a3 3 0 0 1 6 0"/>' },
    { page: "live-chat", perm: "orders.view", label: "Chat", icon: '<path d="M5 5h14v10H9l-4 4z"/>' },
    { menu: true, label: "Menu", icon: '<path d="M4 7h16M4 12h16M4 17h16"/>' }
  ];
  var bar;

  function allowed(item) {
    if (typeof hasPermission !== "function") return false;
    if (hasPermission(item.perm)) return true;
    return (item.alt || []).some(function (p) { return hasPermission(p); });
  }
  function make(item) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ht-appbar-btn";
    if (item.page) b.setAttribute("data-appbar-page", item.page);
    b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + item.icon + "</svg><span></span>";
    b.lastChild.textContent = item.label;
    b.addEventListener("click", function () {
      if (item.menu) { if (typeof toggleAdminMenu === "function") toggleAdminMenu(); return; }
      showPage(item.page);
      window.scrollTo({ top: 0 });
    });
    return b;
  }
  function refresh() {
    if (!bar) return;
    var current = typeof currentPage === "string" ? currentPage : "";
    bar.querySelectorAll("[data-appbar-page]").forEach(function (b) {
      var on = b.getAttribute("data-appbar-page") === current;
      b.classList.toggle("is-active", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
  }
  function build() {
    if (bar || typeof hasPermission !== "function") return;
    var items = ITEMS.filter(function (i) { return i.menu || allowed(i); });
    if (items.length < 2) return;
    bar = document.createElement("nav");
    bar.className = "ht-appbar";
    bar.setAttribute("aria-label", "Snelle navigatie");
    items.forEach(function (i) { bar.appendChild(make(i)); });
    document.body.appendChild(bar);
  }

  function init() {
    if (typeof window.showPage === "function") {
      var orig = window.showPage;
      window.showPage = function () {
        var res = orig.apply(this, arguments);
        build();
        refresh();
        return res;
      };
    }
    build();
    refresh();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
