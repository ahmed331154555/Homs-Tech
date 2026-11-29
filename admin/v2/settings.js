/* HOMS TECH admin v2: settings hub. Editors that are not rebuilt yet open inside the shell. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t;
  /* [group, title, description, icon, route, permission] */
  var HUB = [
    ["Website", "Homepage", "Hero, banners en teksten", "dash", "s-general", "general.view"],
    ["Website", "Diensten", "Reparatiediensten en prijzen", "wrench", "s-services", "services.view"],
    ["Website", "Reparatiepagina", "Tekst en opbouw van de reparatiepagina", "tag", "s-repair", "site.save"],
    ["Website", "Waarom HOMS TECH", "Voordelen en vertrouwen", "invoice", "s-why", "why.view"],
    ["Website", "Apparaten & categorieën", "Merken, modellen en categorieën", "phone", "s-categories", "categories.view"],
    ["Website", "Uw toestel verkopen", "Inkoopcatalogus en vragen", "download", "s-buyback", "site.save"],
    ["Website", "Announcement bars", "Aankondigingen bovenaan de site", "megaphone", "s-bars", "site.save"],
    ["Website", "Voordelenbalk", "Korte voordelen onder de header", "stock", "s-strip", "site.save"],
    ["Website", "Reviews & beoordelingen", "Klantbeoordelingen beheren", "users", "s-reviews", "orders.view"],
    ["Winkel", "Orderinstellingen", "Betaling, verzending en kosten", "gear", "s-order-settings", "site.save"],
    ["Winkel", "Partners", "Partners en partnerbestellingen", "users", "s-partners", "site.save"],
    ["Winkel", "Toestelregister", "Geregistreerde toestellen", "phone", "s-device-register", "device_register.view"],
    ["Systeem", "Zoeken", "Zoek klanten en bestellingen", "search", "s-search", "search"],
    ["Systeem", "Admins", "Beheerders en rechten", "users", "s-admins", "admins.manage"]
  ];
  HT.settingsHub = HUB;

  HT.pages.settings = {
    render: function (view) {
      view.appendChild(HT.el("div.page-head", null, [HT.el("div", null, [HT.el("h1", { text: t("Instellingen") }), HT.el("p", { text: t("Beheer de algemene instellingen van je website en winkel.") })])]));
      ["Website", "Winkel", "Systeem"].forEach(function (g) {
        var items = HUB.filter(function (h) { return h[0] === g && HT.can(h[5]); });
        if (!items.length) return;
        view.appendChild(HT.el("h3", { text: t(g), style: "margin:18px 0 10px" }));
        view.appendChild(HT.el("div", { style: "display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px" }, items.map(function (h) {
          return HT.el("a.card", { href: "#/" + h[4], style: "display:flex;gap:14px;align-items:center;color:inherit;text-decoration:none" }, [
            HT.el("span", { html: HT.icon(h[3], 22), style: "width:46px;height:46px;border-radius:12px;background:#e8f0ff;color:#2563eb;display:grid;place-items:center;flex:0 0 auto" }),
            HT.el("div", null, [HT.el("strong", { text: t(h[1]), style: "display:block" }), HT.el("small", { text: t(h[2]), style: "color:#64748b" })])
          ]);
        })));
      });
    }
  };
})();
