/* HOMS TECH admin v2: Homepage-banner — the big banner at the top of the homepage.
 * Reads and writes /api/admin/site-data/homehero; the server normalizes it. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var API = "/api/admin/site-data/homehero";
  var DEFAULT_IMAGE = "assets/file_00000000010081f4a52ee2e0477a4af0.webp";
  var THEMES = [["navy", "Donkerblauw", "#0b1d33,#123a63"], ["blue", "Blauw", "#0a5fd0,#1aa0ff"], ["red", "Rood", "#7a0f1d,#d1263a"], ["green", "Groen", "#0b4d36,#159a62"], ["dark", "Zwart", "#0b0f17,#232a36"]];
  var LINKS = [["devices.html", "Telefoons"], ["repair.html", "Reparatie"], ["repair.html#reparatie-boeken", "Reparatie boeken"], ["uw-toestel-verkopen.html", "Toestel verkopen"], ["shop.html", "Shop"], ["prices.html", "Prijs aanvragen"], ["contact.html", "Contact"]];

  function previewHtml(h) {
    var src = h.image ? (/^(data:|https:)/.test(h.image) ? h.image : "/" + h.image.replace(/^\//, "")) : "";
    return '<div class="hh-card t-' + esc(h.theme) + (src ? "" : " no-img") + '"><div class="hh-copy">' +
      (h.kicker ? '<p class="hh-kicker">' + esc(h.kicker) + "</p>" : "") +
      '<h2 class="hh-title">' + esc(h.titleTop) + (h.titleBottom ? "<span>" + esc(h.titleBottom) + "</span>" : "") + "</h2>" +
      (h.text ? '<p class="hh-text">' + esc(h.text) + "</p>" : "") +
      '<div class="hh-btns">' + (h.button1Text ? '<span class="hh-b1">' + esc(h.button1Text) + "</span>" : "") + (h.button2Text ? '<span class="hh-b2">' + esc(h.button2Text) + "</span>" : "") + "</div></div>" +
      (src ? '<div class="hh-media"><img src="' + esc(src) + '" alt=""></div>' : "") + "</div>";
  }

  HT.pages.homeHero = {
    render: function (view) {
      var h = null, dirty = false;
      var saveBtn = HT.el("button.btn.btn-primary", { type: "button", disabled: true, html: HT.icon("check", 16) + "<span>" + esc(t("Opslaan")) + "</span>" });
      var stateEl = HT.el("small.rb-state", { text: t("Alles opgeslagen") });
      function mark() { dirty = true; saveBtn.disabled = false; stateEl.textContent = t("Niet opgeslagen wijzigingen"); stateEl.className = "rb-state warn"; }
      saveBtn.addEventListener("click", function () {
        saveBtn.disabled = true; stateEl.textContent = t("Opslaan…");
        HT.api(API, { method: "PUT", body: { homeHero: h } }).then(function (r) {
          if (r && r.homeHero) h = r.homeHero;
          dirty = false; stateEl.textContent = t("Alles opgeslagen"); stateEl.className = "rb-state"; paint();
          HT.toast(t("Opgeslagen. De homepage is bijgewerkt."), "ok");
        }).catch(function (e) { saveBtn.disabled = false; stateEl.textContent = t("Niet opgeslagen"); stateEl.className = "rb-state warn"; HT.toast(e.message || t("Opslaan mislukt."), "bad"); });
      });
      window.addEventListener("beforeunload", function (e) { if (dirty && view.isConnected) { e.preventDefault(); e.returnValue = ""; } });

      view.appendChild(HT.el("div.page-head", null, [
        HT.el("div", null, [HT.el("h1", { text: t("Homepage-banner") }), HT.el("p", { text: t("De grote banner bovenaan de homepage: tekst, knoppen, foto en kleur.") })]),
        HT.el("div.rb-head-actions", null, [
          HT.el("a.btn", { href: "/index.html", target: "_blank", rel: "noopener", html: HT.icon("home", 16) + "<span>" + esc(t("Bekijk op de site")) + "</span>" }),
          HT.el("div.rb-save", null, [stateEl, saveBtn])
        ])
      ]));
      var wrap = HT.el("section.card.pr-item.open");
      view.appendChild(wrap);

      function field(label, input, hint) { return HT.el("label.field", null, [HT.el("span", { text: t(label) }), input, hint ? HT.el("small.hint", { text: t(hint) }) : null]); }
      function paint() {
        wrap.textContent = "";
        var preview = HT.el("div.pr-preview");
        function repaint() { preview.innerHTML = previewHtml(h); }
        function textIn(key, max, ph, area) {
          var el = HT.el(area ? "textarea.input" : "input.input", area ? { maxlength: max, rows: 3, placeholder: ph ? t(ph) : "" } : { value: h[key] || "", maxlength: max, placeholder: ph ? t(ph) : "" });
          if (area) el.value = h[key] || "";
          el.addEventListener("input", function () { h[key] = el.value; mark(); repaint(); });
          return el;
        }
        function linkPick(key) {
          var sel = HT.el("select.input", null, LINKS.map(function (l) { return HT.el("option", { value: l[0], text: t(l[1]) }); }).concat([HT.el("option", { value: "__own", text: t("Eigen link…") })]));
          var own = HT.el("input.input", { value: h[key] || "", placeholder: "https://… of pagina.html" });
          var preset = LINKS.some(function (l) { return l[0] === h[key]; });
          sel.value = preset ? h[key] : "__own"; own.hidden = preset;
          sel.addEventListener("change", function () { if (sel.value === "__own") { own.hidden = false; own.focus(); } else { own.hidden = true; h[key] = sel.value; own.value = h[key]; mark(); } });
          own.addEventListener("input", function () { h[key] = own.value.trim(); mark(); });
          return HT.el("div.pr-link", null, [sel, own]);
        }
        var form = HT.el("div.pr-form", null, [
          field("Klein label (optioneel)", textIn("kicker", 40, "Bijv. Nieuw in Rotterdam")),
          HT.el("div.pr-grid", null, [field("Titel", textIn("titleTop", 60, "Bijv. Reparatie, refurbished")), field("Gekleurde regel", textIn("titleBottom", 60, "Bijv. en verkoop van telefoons"))]),
          field("Tekst", textIn("text", 220, "", true)),
          HT.el("div.pr-grid", null, [field("Knop 1 – tekst", textIn("button1Text", 40, "Bijv. Bekijk onze apparaten →")), field("Knop 1 – gaat naar", linkPick("button1Link"))]),
          HT.el("div.pr-grid", null, [field("Knop 2 – tekst", textIn("button2Text", 40, "Leeg = geen tweede knop")), field("Knop 2 – gaat naar", linkPick("button2Link"))])
        ]);
        var themes = HT.el("div.pr-themes");
        THEMES.forEach(function (th) {
          var c = th[2].split(",");
          themes.appendChild(HT.el("button.pr-theme" + (h.theme === th[0] ? ".on" : ""), { type: "button", title: t(th[1]), "aria-label": t(th[1]), style: "background:linear-gradient(135deg," + c[0] + "," + c[1] + ")", onclick: function () { h.theme = th[0]; mark(); paint(); } }));
        });
        var file = HT.el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", hidden: true });
        file.addEventListener("change", function () {
          var f = file.files && file.files[0]; if (!f) return;
          (HT.compressImage ? HT.compressImage(f) : Promise.reject(new Error("Upload niet beschikbaar"))).then(function (url) { h.image = url; mark(); paint(); }).catch(function (e) { HT.toast(e.message, "bad"); });
        });
        form.appendChild(HT.el("div.pr-grid", null, [
          field("Kleur", themes),
          field("Foto", HT.el("div.pr-photo", null, [
            HT.el("button.btn.btn-sm", { type: "button", html: HT.icon("download", 15) + "<span>" + esc(t("Andere afbeelding")) + "</span>", onclick: function () { file.click(); } }),
            h.image !== DEFAULT_IMAGE ? HT.el("button.btn.btn-sm", { type: "button", text: t("Standaardfoto"), onclick: function () { h.image = DEFAULT_IMAGE; mark(); paint(); } }) : null,
            h.image ? HT.el("button.btn.btn-sm", { type: "button", text: t("Zonder foto"), onclick: function () { h.image = ""; mark(); paint(); } }) : null,
            file
          ]), "Tip: PNG zonder achtergrond, liggend formaat.")
        ]));
        wrap.appendChild(HT.el("div.pr-body.hh-body", null, [HT.el("div.pr-prevwrap", null, [HT.el("small.hint", { text: t("Voorbeeld") }), preview]), form]));
        repaint();
      }
      HT.api(API).then(function (r) { h = r.homeHero; paint(); })
        .catch(function (e) { view.appendChild(HT.el("section.card", null, [HT.el("p.empty", { text: (e && e.message) || t("Gegevens konden niet worden geladen.") })])); });
    }
  };
})();
