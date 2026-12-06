/* HOMS TECH admin v2: Instellingen › Over ons-pagina (tiles of about.html).
 * Reads and writes /api/admin/site-data/aboutpage; the server normalizes it. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var API = "/api/admin/site-data/aboutpage";
  var ICONS = [["repair", "Gereedschap"], ["phone", "Telefoon"], ["clock", "Klok"], ["euro", "Euro"], ["home", "Huis"], ["shield", "Schild"], ["bolt", "Bliksem"], ["truck", "Bus"], ["star", "Ster"], ["recycle", "Hergebruik"]];

  HT.pages.aboutPage = {
    render: function (view) {
      var data = null, dirty = false;
      var saveBtn = HT.el("button.btn.btn-primary", { type: "button", disabled: true, html: HT.icon("check", 16) + "<span>" + esc(t("Opslaan")) + "</span>" });
      var state = HT.el("small.rb-state", { text: t("Alles opgeslagen") });
      function mark() { dirty = true; saveBtn.disabled = false; state.textContent = t("Niet opgeslagen wijzigingen"); state.className = "rb-state warn"; }
      saveBtn.addEventListener("click", function () {
        saveBtn.disabled = true; state.textContent = t("Opslaan…");
        HT.api(API, { method: "PUT", body: { aboutPage: data } }).then(function (r) {
          if (r && r.aboutPage) { data = r.aboutPage; paint(); }
          dirty = false; state.textContent = t("Alles opgeslagen"); state.className = "rb-state";
          HT.toast(t("Opgeslagen. De pagina Over ons is bijgewerkt."), "ok");
        }).catch(function (e) { saveBtn.disabled = false; state.textContent = t("Niet opgeslagen"); state.className = "rb-state warn"; HT.toast(e.message || t("Opslaan mislukt."), "bad"); });
      });
      window.addEventListener("beforeunload", function (e) { if (dirty && view.isConnected) { e.preventDefault(); e.returnValue = ""; } });

      view.appendChild(HT.el("div.page-head", null, [
        HT.el("div", null, [HT.el("h1", { text: t("Over ons-pagina") }), HT.el("p", { text: t("Teksten en tegels van de pagina Over ons. Beoordeling, review en kaart komen automatisch van de site.") })]),
        HT.el("div.rb-head-actions", null, [
          HT.el("a.btn", { href: "/about.html", target: "_blank", rel: "noopener", html: HT.icon("ext", 16) + "<span>" + esc(t("Bekijk op de site")) + "</span>" }),
          HT.el("div.rb-save", null, [state, saveBtn])
        ])
      ]));
      var grid = HT.el("div.pp-admin");
      view.appendChild(grid);

      function input(obj, key, label, max, ph) {
        var el = HT.el("input.input", { value: obj[key] || "", maxlength: max, placeholder: ph || "" });
        el.addEventListener("input", function () { obj[key] = el.value; mark(); });
        return label ? HT.el("label.field", null, [HT.el("span", { text: t(label) }), el]) : el;
      }
      function check(obj, key, label) {
        var el = HT.el("input", { type: "checkbox" });
        el.checked = obj[key] !== false;
        el.addEventListener("change", function () { obj[key] = el.checked; mark(); });
        return HT.el("label.ab-check", null, [el, HT.el("span", { text: t(label) })]);
      }
      function section(title, hint, children) {
        return HT.el("section.card", null, [HT.el("div.card-head", null, [HT.el("div", null, [HT.el("h3", { text: t(title) }), hint ? HT.el("p.hint", { text: t(hint) }) : null])])].concat(children));
      }
      function rowActions(list, i) {
        return HT.el("div.rb-racts", null, [
          HT.el("button.icon-btn", { type: "button", html: "↑", title: t("Omhoog"), "aria-label": t("Omhoog"), disabled: i === 0, onclick: function () { list.splice(i - 1, 0, list.splice(i, 1)[0]); mark(); paint(); } }),
          HT.el("button.icon-btn", { type: "button", html: HT.icon("trash", 15), title: t("Verwijderen"), "aria-label": t("Verwijderen"), onclick: function () { list.splice(i, 1); mark(); paint(); } })
        ]);
      }

      function paint() {
        grid.textContent = "";
        grid.appendChild(section("Bovenkant", "Titel en tekst bovenaan de pagina.", [
          HT.el("div.pp-two-inner", null, [input(data, "title", "Titel", 40, "Over"), input(data, "highlight", "Gekleurd deel", 40, "HOMS TECH")]),
          (function () { var a = HT.el("textarea.input.rb-steps", { maxlength: 260, rows: 3 }); a.value = data.subtitle || ""; a.addEventListener("input", function () { data.subtitle = a.value; mark(); }); return HT.el("label.field", null, [HT.el("span", { text: t("Tekst onder de titel") }), a]); })()
        ]));

        var stats = HT.el("div.pp-list");
        data.stats.forEach(function (s, i) {
          stats.appendChild(HT.el("div.ab-row", null, [HT.el("span.rb-optnum", { text: String(i + 1) }), input(s, "value", "", 16, "1 jaar"), input(s, "label", "", 30, "garantie"), rowActions(data.stats, i)]));
        });
        grid.appendChild(section("Grote cijfers", "Maximaal 2 grote tegels, bijvoorbeeld '1 jaar · garantie'.", [
          check(data, "showRating", "Gemiddelde beoordeling tonen (donkere tegel)"), stats,
          data.stats.length < 2 ? HT.el("button.btn.btn-sm.rb-addopt", { type: "button", html: HT.icon("plus", 14) + "<span>" + esc(t("Cijfer toevoegen")) + "</span>", onclick: function () { data.stats.push({ value: "", label: "" }); mark(); paint(); } }) : null
        ]));

        var tiles = HT.el("div.pp-list");
        data.tiles.forEach(function (s, i) {
          var sel = HT.el("select.input.ab-icon-sel", { "aria-label": t("Icoon") });
          ICONS.forEach(function (ic) { var o = HT.el("option", { value: ic[0], text: t(ic[1]) }); if (ic[0] === s.icon) o.selected = true; sel.appendChild(o); });
          sel.addEventListener("change", function () { s.icon = sel.value; mark(); });
          tiles.appendChild(HT.el("div.ab-row.ab-row-ic", null, [sel, input(s, "title", "", 30, t("Titel")), input(s, "text", "", 60, t("Tekst")), rowActions(data.tiles, i)]));
        });
        grid.appendChild(section("Tegels", "Kleine tegels met icoon. Maximaal 8.", [tiles,
          data.tiles.length < 8 ? HT.el("button.btn.btn-sm.rb-addopt", { type: "button", html: HT.icon("plus", 14) + "<span>" + esc(t("Tegel toevoegen")) + "</span>", onclick: function () { data.tiles.push({ icon: "star", title: "", text: "" }); mark(); paint(); } }) : null
        ]));

        grid.appendChild(section("Werkgebied & review", "De kaart opent uw Google Maps-link of Place ID (Homepage › Footer).", [
          HT.el("div.pp-two-inner", null, [input(data.area, "title", "Titel kaart", 40, "Werkgebied"), input(data.area, "text", "Tekst kaart", 80, t("Leeg = werkgebied uit de instellingen"))]),
          check(data, "showReview", "Laatste klantreview tonen")
        ]));

        grid.appendChild(section("Afsluiter", "Het blauwe blok onderaan met Reparatie plannen en WhatsApp.", [input(data.cta, "title", "Titel", 60), input(data.cta, "text", "Tekst", 140)]));
      }

      HT.api(API).then(function (r) { data = r.aboutPage; paint(); }).catch(function (e) {
        view.appendChild(HT.el("section.card", null, [HT.el("p.empty", { text: (e && e.message) || t("Gegevens konden niet worden geladen.") })]));
      });
    }
  };
})();
