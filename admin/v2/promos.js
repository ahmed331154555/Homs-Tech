/* HOMS TECH admin v2: Acties & banners — promotion banners on the public site.
 * Reads and writes /api/admin/site-data/promos; the server normalizes it. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var API = "/api/admin/site-data/promos";
  var THEMES = [["navy", "Donkerblauw", "#0b1d33,#123a63"], ["blue", "Blauw", "#0a5fd0,#1aa0ff"], ["red", "Rood", "#7a0f1d,#d1263a"], ["green", "Groen", "#0b4d36,#159a62"], ["dark", "Zwart", "#0b0f17,#232a36"]];
  var PAGES = [["home", "Homepage"], ["devices", "Telefoons"], ["repair", "Reparatie"], ["sell", "Verkopen"], ["shop", "Shop"]];
  var LINKS = [["devices.html", "Telefoons"], ["repair.html#reparatie-boeken", "Reparatie boeken"], ["uw-toestel-verkopen.html", "Toestel verkopen"], ["shop.html", "Shop"], ["prices.html", "Prijs aanvragen"], ["contact.html", "Contact"]];

  /* Resize an uploaded photo in the browser (max 1000px, WebP keeps transparency). */
  function compress(file) {
    return new Promise(function (resolve, reject) {
      if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) return reject(new Error(t("Gebruik een JPG-, PNG- of WEBP-afbeelding.")));
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var max = 1000, k = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        var out = c.toDataURL("image/webp", 0.85);
        if (out.indexOf("data:image/webp") !== 0) out = c.toDataURL("image/png");
        if (out.length > 1500000) out = c.toDataURL("image/webp", 0.7);
        resolve(out);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error(t("De afbeelding kon niet worden gelezen."))); };
      img.src = url;
    });
  }
  HT.compressImage = compress;
  function today() { return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date()); }
  function state(b) {
    var d = today();
    if (!b.active) return ["Uit", "mut"];
    if (/^nieuwe actie$/i.test(String(b.title || "").trim()) && !b.text && !b.highlight && !b.code) return ["Nog invullen", "warn"];
    if (b.startsAt && d < b.startsAt) return ["Gepland", "info"];
    if (b.endsAt && d > b.endsAt) return ["Verlopen", "bad"];
    return ["Live", "ok"];
  }
  function blank() {
    return { id: "actie-" + Date.now().toString(36), active: false, kicker: "Actie", title: "Nieuwe actie", highlight: "", text: "", code: "", note: "", buttonText: "Bekijk", buttonLink: "devices.html", image: "", theme: "navy", placements: ["home"], startsAt: today(), endsAt: "" };
  }

  HT.pages.promos = {
    render: function (view) {
      var list = [], dirty = false, open = {};
      var saveBtn = HT.el("button.btn.btn-primary", { type: "button", disabled: true, html: HT.icon("check", 16) + "<span>" + esc(t("Opslaan")) + "</span>" });
      var stateEl = HT.el("small.rb-state", { text: t("Alles opgeslagen") });
      function mark() { dirty = true; saveBtn.disabled = false; stateEl.textContent = t("Niet opgeslagen wijzigingen"); stateEl.className = "rb-state warn"; }
      saveBtn.addEventListener("click", function () {
        saveBtn.disabled = true; stateEl.textContent = t("Opslaan…");
        HT.api(API, { method: "PUT", body: { promoBanners: list } }).then(function (r) {
          if (r && Array.isArray(r.promoBanners)) list = r.promoBanners;
          dirty = false; stateEl.textContent = t("Alles opgeslagen"); stateEl.className = "rb-state"; paint();
          HT.toast(t("Opgeslagen. De acties staan op de website."), "ok");
        }).catch(function (e) { saveBtn.disabled = false; stateEl.textContent = t("Niet opgeslagen"); stateEl.className = "rb-state warn"; HT.toast(e.message || t("Opslaan mislukt."), "bad"); });
      });
      window.addEventListener("beforeunload", function (e) { if (dirty && view.isConnected) { e.preventDefault(); e.returnValue = ""; } });

      view.appendChild(HT.el("div.page-head", null, [
        HT.el("div", null, [HT.el("h1", { text: t("Acties & banners") }), HT.el("p", { text: t("Opvallende acties bovenaan de website, met begin- en einddatum. Ze verschijnen en verdwijnen automatisch.") })]),
        HT.el("div.rb-head-actions", null, [
          HT.el("button.btn", { type: "button", html: HT.icon("plus", 16) + "<span>" + esc(t("Nieuwe actie")) + "</span>", onclick: function () { var b = blank(); list.unshift(b); open[b.id] = true; mark(); paint(); } }),
          HT.el("div.rb-save", null, [stateEl, saveBtn])
        ])
      ]));
      var box = HT.el("div.pr-list");
      view.appendChild(box);

      function field(label, input, hint) {
        return HT.el("label.field", null, [HT.el("span", { text: t(label) }), input, hint ? HT.el("small.hint", { text: t(hint) }) : null]);
      }
      function textIn(b, key, max, ph, onChange) {
        var el = HT.el("input.input", { value: b[key] || "", maxlength: max, placeholder: ph ? t(ph) : "" });
        el.addEventListener("input", function () { b[key] = el.value; mark(); onChange && onChange(); });
        return el;
      }

      function paint() {
        box.textContent = "";
        if (!list.length) {
          box.appendChild(HT.el("section.card.pr-empty", null, [HT.el("h3", { text: t("Nog geen acties") }), HT.el("p.hint", { text: t("Maak een actie, bijvoorbeeld een feestdagenkorting of gratis hoesje bij een telefoon.") }),
            HT.el("button.btn.btn-primary", { type: "button", html: HT.icon("plus", 16) + "<span>" + esc(t("Nieuwe actie")) + "</span>", onclick: function () { var b = blank(); list.push(b); open[b.id] = true; mark(); paint(); } })]));
          return;
        }
        list.forEach(function (b, i) { box.appendChild(item(b, i)); });
      }

      function item(b, i) {
        var st = state(b);
        var preview = HT.el("div.pr-preview");
        function repaint() { preview.innerHTML = window.HomsPromos ? window.HomsPromos.card(b) : ""; head.querySelector(".pr-title").textContent = (b.title || t("Zonder titel")) + (b.highlight ? " " + b.highlight : ""); }
        var head = HT.el("button.pr-head", { type: "button", "aria-expanded": String(!!open[b.id]), onclick: function () { open[b.id] = !open[b.id]; paint(); } }, [
          HT.el("span.pr-title", { text: "" }),
          HT.el("span", { html: HT.pill(st[0], st[1]) }),
          HT.el("span.pr-meta", { text: b.placements.map(function (p) { var f = PAGES.filter(function (x) { return x[0] === p; })[0]; return f ? t(f[1]) : p; }).join(" · ") + (b.endsAt ? " · " + t("t/m") + " " + b.endsAt : "") }),
          HT.el("span.pr-chev", { html: HT.icon("chev", 18) })
        ]);
        var card = HT.el("section.card.pr-item" + (open[b.id] ? ".open" : ""), null, [head]);
        if (!open[b.id]) { repaint(); return card; }

        var body = HT.el("div.pr-body");
        var form = HT.el("div.pr-form");

        var act = HT.el("input", { type: "checkbox" }); act.checked = b.active !== false;
        act.addEventListener("change", function () { b.active = act.checked; mark(); });
        form.appendChild(HT.el("label.pr-switch", null, [act, HT.el("span", { text: t("Actie staat aan") })]));

        form.appendChild(HT.el("div.pr-grid", null, [
          field("Klein label", textIn(b, "kicker", 40, "Bijv. Feestdagen deals", repaint)),
          field("Code (optioneel)", (function () { var el = textIn(b, "code", 24, "Bijv. HOMS10", repaint); el.addEventListener("change", function () { b.code = el.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""); el.value = b.code; repaint(); }); return el; })(), "Maak dezelfde code aan bij Kortingen."),
          field("Titel", textIn(b, "title", 80, "Bijv. Je oude toestel is nu", repaint)),
          field("Gekleurde regel", textIn(b, "highlight", 60, "Bijv. meer waard!", repaint)),
        ]));
        form.appendChild(field("Tekst", textIn(b, "text", 160, "Bijv. €15 extra inruilwaarde met code HOMS15", repaint), "Staat de code in de tekst, dan wordt die een kopieerbare knop."));
        form.appendChild(field("Kleine regel", textIn(b, "note", 80, "Bijv. Geldig t/m 4 januari", repaint)));

        var linkSel = HT.el("select.input", null, LINKS.map(function (l) { return HT.el("option", { value: l[0], text: t(l[1]) }); }).concat([HT.el("option", { value: "__own", text: t("Eigen link…") })]));
        var own = HT.el("input.input", { value: b.buttonLink || "", placeholder: "https://… of pagina.html" });
        var isPreset = LINKS.some(function (l) { return l[0] === b.buttonLink; });
        linkSel.value = isPreset ? b.buttonLink : "__own"; own.hidden = isPreset;
        linkSel.addEventListener("change", function () { if (linkSel.value === "__own") { own.hidden = false; own.focus(); } else { own.hidden = true; b.buttonLink = linkSel.value; own.value = b.buttonLink; mark(); repaint(); } });
        own.addEventListener("input", function () { b.buttonLink = own.value.trim(); mark(); repaint(); });
        form.appendChild(HT.el("div.pr-grid", null, [field("Knoptekst", textIn(b, "buttonText", 40, "Bijv. Pak je korting", repaint)), field("Knop gaat naar", HT.el("div.pr-link", null, [linkSel, own]))]));

        var themes = HT.el("div.pr-themes");
        THEMES.forEach(function (th) {
          var c = th[2].split(",");
          themes.appendChild(HT.el("button.pr-theme" + (b.theme === th[0] ? ".on" : ""), { type: "button", title: t(th[1]), "aria-label": t(th[1]), style: "background:linear-gradient(135deg," + c[0] + "," + c[1] + ")", onclick: function () { b.theme = th[0]; mark(); paint(); } }));
        });
        var pages = HT.el("div.pr-pages");
        PAGES.forEach(function (pg) {
          var cb = HT.el("input", { type: "checkbox" }); cb.checked = b.placements.indexOf(pg[0]) > -1;
          cb.addEventListener("change", function () {
            b.placements = PAGES.map(function (x) { return x[0]; }).filter(function (k) { return k === pg[0] ? cb.checked : b.placements.indexOf(k) > -1; });
            if (!b.placements.length) { b.placements = [pg[0]]; cb.checked = true; }
            mark();
          });
          pages.appendChild(HT.el("label.pr-chip", null, [cb, HT.el("span", { text: t(pg[1]) })]));
        });
        var from = HT.el("input.input", { type: "date", value: b.startsAt || "" }), to = HT.el("input.input", { type: "date", value: b.endsAt || "" });
        from.addEventListener("change", function () { b.startsAt = from.value; mark(); });
        to.addEventListener("change", function () { b.endsAt = to.value; mark(); });
        form.appendChild(HT.el("div.pr-grid", null, [field("Kleur", themes), field("Tonen op", pages)]));
        form.appendChild(HT.el("div.pr-grid", null, [field("Vanaf", from, "Leeg = direct"), field("Tot en met", to, "Leeg = zonder einddatum")]));

        var file = HT.el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", hidden: true });
        file.addEventListener("change", function () {
          var f = file.files && file.files[0]; if (!f) return;
          compress(f).then(function (url) { b.image = url; mark(); paint(); }).catch(function (e) { HT.toast(e.message, "bad"); });
        });
        form.appendChild(field("Afbeelding", HT.el("div.pr-photo", null, [
          HT.el("button.btn.btn-sm", { type: "button", html: HT.icon("download", 15) + "<span>" + esc(t(b.image ? "Andere afbeelding" : "Afbeelding kiezen")) + "</span>", onclick: function () { file.click(); } }),
          b.image ? HT.el("button.btn.btn-sm", { type: "button", text: t("Verwijderen"), onclick: function () { b.image = ""; mark(); paint(); } }) : null,
          file
        ]), "Tip: een PNG zonder achtergrond (bijv. telefoons) ziet er het mooist uit."));

        var acts = HT.el("div.pr-acts", null, [
          HT.el("button.btn.btn-sm", { type: "button", text: "↑ " + t("Omhoog"), disabled: i === 0, onclick: function () { list.splice(i - 1, 0, list.splice(i, 1)[0]); mark(); paint(); } }),
          HT.el("button.btn.btn-sm", { type: "button", text: t("Dupliceren"), onclick: function () { var c = JSON.parse(JSON.stringify(b)); c.id = "actie-" + Date.now().toString(36); c.title = b.title + " (kopie)"; list.splice(i + 1, 0, c); open[c.id] = true; mark(); paint(); } }),
          HT.el("button.btn.btn-sm.pr-del", { type: "button", html: HT.icon("trash", 15) + "<span>" + esc(t("Verwijderen")) + "</span>", onclick: function () { list.splice(i, 1); mark(); paint(); } })
        ]);
        form.appendChild(acts);

        body.append(HT.el("div.pr-prevwrap", null, [HT.el("small.hint", { text: t("Voorbeeld") }), preview]), form);
        card.appendChild(body);
        repaint();
        return card;
      }

      HT.api(API).then(function (r) { list = Array.isArray(r.promoBanners) ? r.promoBanners : []; if (list[0]) open[list[0].id] = true; paint(); })
        .catch(function (e) { view.appendChild(HT.el("section.card", null, [HT.el("p.empty", { text: (e && e.message) || t("Gegevens konden niet worden geladen.") })])); });
    }
  };
})();
