/* HOMS TECH admin v2: settings hub. Editors that are not rebuilt yet open inside the shell. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t;
  /* [group, title, description, icon, route, permission] */
  var HUB = [
    ["Bedrijf", "Bedrijfsgegevens", "KvK, btw, adres en controle voor de webshop", "invoice", "s-company", "site.save"],
    ["Bedrijf", "SEO & Google", "Titels, omschrijvingen en zoekwoorden voor Google", "search", "s-seo", "site.save"],
    ["Website", "Homepage", "Hero, banners en teksten", "home", "s-general", "general.view"],
    ["Website", "Reparatiepagina", "Tekst en opbouw van de reparatiepagina", "wrench", "s-repair", "site.save"],
    ["Website", "Prijzenpagina", "Teksten en foto van de pagina Prijzen", "tag", "s-prices-page", "site.save"],
    ["Website", "Over ons-pagina", "Teksten en tegels van de pagina Over ons", "users", "s-about-page", "site.save"],
    ["Website", "Waarom HOMS TECH", "Voordelen en vertrouwen", "shield", "s-why", "why.view"],
    ["Website", "Announcement bars", "Aankondigingen bovenaan de site", "megaphone", "s-bars", "site.save"],
    ["Website", "Voordelenbalk", "Korte voordelen onder de header", "list", "s-strip", "site.save"],
    ["Website", "Reviews & beoordelingen", "Klantbeoordelingen beheren", "star", "s-reviews", "orders.view"],
    ["Diensten & catalogus", "Diensten", "Reparatiediensten en prijzen", "tag", "s-services", "services.view"],
    ["Diensten & catalogus", "Apparaten & categorieën", "Merken, modellen en categorieën", "layers", "s-categories", "categories.view"],
    ["Diensten & catalogus", "Uw toestel verkopen", "Inkoopcatalogus en vragen", "download", "s-buyback", "site.save"],
    ["Winkel", "Orderinstellingen", "Betaling, verzending en kosten", "truck", "s-order-settings", "site.save"],
    ["Winkel", "Partners", "Partners en partnerbestellingen", "link", "s-partners", "site.save"],
    ["Winkel", "Toestelregister", "Geregistreerde toestellen", "phone", "s-device-register", "device_register.view"],
    ["Systeem", "Admins", "Beheerders en rechten", "users", "s-admins", "admins.manage"],
    /* Opened from the search button in the top bar, not listed on the hub. */
    ["", "Zoeken", "Zoek klanten en bestellingen", "search", "s-search", "search"]
  ];
  HT.settingsHub = HUB;

  HT.pages.settings = {
    render: function (view) {
      view.appendChild(HT.el("div.page-head", null, [HT.el("div", null, [HT.el("h1", { text: t("Instellingen") }), HT.el("p", { text: t("Beheer de algemene instellingen van je website en winkel.") })])]));
      ["Bedrijf", "Website", "Diensten & catalogus", "Winkel", "Systeem"].forEach(function (g) {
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
