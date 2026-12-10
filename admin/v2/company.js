/* HOMS TECH admin v2: Instellingen › Bedrijfsgegevens.
 * One source for KvK, btw, address and contact details. Used on invoices and
 * shown on the website (footer, contact page, algemene voorwaarden).
 * Reads/writes /api/admin/invoice-settings; IBAN stays private. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var API = "/api/admin/invoice-settings";
  var FIELDS = ["legalName", "tradeName", "address", "postalCode", "city", "country", "kvkNumber", "vatId", "iban", "email", "phone", "website"];

  function checks(d) {
    var kvk = String(d.kvkNumber || "").replace(/\s/g, ""), vat = String(d.vatId || "").replace(/[\s.]/g, "");
    return [
      { ok: !!d.legalName && !/^kvk$/i.test(d.legalName), label: "Juridische naam", hint: "Zoals in het KvK-uittreksel, bijv. 'HOMS TECH' of je eigen naam bij een eenmanszaak." },
      { ok: !!(d.address && d.postalCode && d.city), label: "Vestigingsadres", hint: "Straat, postcode en plaats zoals ingeschreven bij de KvK." },
      { ok: /^\d{8}$/.test(kvk), label: "KvK-nummer", hint: "8 cijfers. Verplicht op je website, facturen en e-mails." },
      { ok: /^NL\d{9}B\d{2}$/i.test(vat), label: "Btw-identificatienummer", hint: "Bijv. NL001234567B01. Je krijgt het na inschrijving van de Belastingdienst." },
      { ok: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email || "") && !/@inbound\./i.test(d.email || ""), label: "Zakelijk e-mailadres", hint: "Een adres waar klanten op kunnen antwoorden, bijv. info@homs-tech.nl." },
      { ok: String(d.phone || "").replace(/\D/g, "").length >= 9, label: "Telefoonnummer", hint: "Het nummer waarop klanten je kunnen bereiken." },
      { ok: /^NL\d{2}[A-Z]{4}\d{10}$/.test(String(d.iban || "").replace(/\s/g, "").toUpperCase()), label: "Zakelijke IBAN (alleen factuur)", hint: "Wordt niet op de website getoond." }
    ];
  }

  HT.pages.company = {
    render: function (view) {
      var data = {}, dirty = false;
      var saveBtn = HT.el("button.btn.btn-primary", { type: "button", disabled: true, html: HT.icon("check", 16) + "<span>" + esc(t("Opslaan")) + "</span>" });
      var state = HT.el("small.rb-state", { text: t("Laden…") });
      function mark() { dirty = true; saveBtn.disabled = false; state.textContent = t("Niet opgeslagen wijzigingen"); state.className = "rb-state warn"; paintChecks(); }
      saveBtn.addEventListener("click", function () {
        saveBtn.disabled = true; state.textContent = t("Opslaan…");
        var body = {};
        FIELDS.forEach(function (k) { body[k] = String(data[k] || "").trim(); });
        HT.api(API, { method: "PUT", body: body }).then(function (r) {
          data = (r && r.settings) || body; dirty = false;
          state.textContent = t("Alles opgeslagen"); state.className = "rb-state";
          paintChecks();
          HT.toast(t("Opgeslagen. Facturen en website gebruiken de nieuwe gegevens."), "ok");
        }).catch(function (e) { saveBtn.disabled = false; state.textContent = t("Niet opgeslagen"); state.className = "rb-state warn"; HT.toast(e.message || t("Opslaan mislukt."), "bad"); });
      });
      window.addEventListener("beforeunload", function (e) { if (dirty && view.isConnected) { e.preventDefault(); e.returnValue = ""; } });

      view.appendChild(HT.el("div.page-head", null, [
        HT.el("div", null, [HT.el("h1", { text: t("Bedrijfsgegevens") }), HT.el("p", { text: t("Eén plek voor KvK, btw en adres. Ze komen automatisch op facturen, in de footer, op de contactpagina en in de algemene voorwaarden.") })]),
        HT.el("div.rb-head-actions", null, [
          HT.el("a.btn", { href: "/voorwaarden.html", target: "_blank", rel: "noopener", html: HT.icon("ext", 16) + "<span>" + esc(t("Voorwaarden bekijken")) + "</span>" }),
          HT.el("div.rb-save", null, [state, saveBtn])
        ])
      ]));

      var wrap = HT.el("div.co-grid");
      var form = HT.el("div.pp-admin");
      var side = HT.el("div.pp-admin");
      wrap.appendChild(form); wrap.appendChild(side);
      view.appendChild(wrap);

      function input(key, label, opts) {
        opts = opts || {};
        var el = HT.el("input.input", { value: data[key] || "", maxlength: key === "address" ? 300 : 180, placeholder: opts.ph || "", inputmode: opts.mode || null, autocomplete: "off" });
        el.addEventListener("input", function () { data[key] = el.value; mark(); });
        return HT.el("label.field", null, [HT.el("span", { text: t(label) }), el, opts.help ? HT.el("small.hint", { text: t(opts.help) }) : null]);
      }
      function section(title, hint, children) {
        return HT.el("section.card", null, [HT.el("div.card-head", null, [HT.el("div", null, [HT.el("h3", { text: t(title) }), hint ? HT.el("p.hint", { text: t(hint) }) : null])])].concat(children));
      }

      var checkBox = HT.el("div.co-checks");
      function paintChecks() {
        var list = checks(data), done = list.filter(function (c) { return c.ok; }).length;
        checkBox.textContent = "";
        checkBox.appendChild(HT.el("div.co-progress", null, [
          HT.el("strong", { text: done + " / " + list.length }),
          HT.el("span", { text: t(done === list.length ? "Alles ingevuld" : "Nog niet compleet") }),
          HT.el("i", null, [HT.el("b", { style: "width:" + Math.round(done / list.length * 100) + "%" })])
        ]));
        list.forEach(function (c) {
          checkBox.appendChild(HT.el("div.co-check" + (c.ok ? ".ok" : ""), null, [
            HT.el("span.co-dot", { html: c.ok ? HT.icon("check", 13) : "" }),
            HT.el("div", null, [HT.el("b", { text: t(c.label) }), c.ok ? null : HT.el("small", { text: t(c.hint) })])
          ]));
        });
      }

      var mollieBox = HT.el("div.co-mollie", null, [HT.el("p.hint", { text: t("Test of iDEAL / Wero via Mollie echt werkt. Mollie activeert je account pas na controle van je KvK-inschrijving.") })]);
      var mollieBtn = HT.el("button.btn", { type: "button", html: HT.icon("refresh", 15) + "<span>" + esc(t("Verbinding testen")) + "</span>" });
      var mollieOut = HT.el("div.co-mollie-out");
      mollieBtn.addEventListener("click", function () {
        mollieBtn.disabled = true; mollieOut.className = "co-mollie-out"; mollieOut.textContent = t("Bezig met testen…");
        HT.api("/api/admin/payments/mollie-test").then(function (r) {
          mollieOut.className = "co-mollie-out " + (r.ok ? "ok" : "bad");
          mollieOut.textContent = r.ok
            ? t("Mollie werkt") + " (" + (r.mode === "test" ? t("testmodus") : t("live")) + "): " + (r.methods || []).join(", ")
            : t("Mollie werkt niet") + (r.status ? " (" + r.status + ")" : "") + ": " + (r.message || "");
        }).catch(function (e) { mollieOut.className = "co-mollie-out bad"; mollieOut.textContent = e.message || t("Test mislukt."); })
          .then(function () { mollieBtn.disabled = false; });
      });
      mollieBox.appendChild(mollieBtn); mollieBox.appendChild(mollieOut);

      function paint() {
        form.textContent = ""; side.textContent = "";
        form.appendChild(section("Bedrijf", "Zoals ingeschreven bij de Kamer van Koophandel.", [
          HT.el("div.pp-two-inner", null, [input("tradeName", "Handelsnaam", { ph: "HOMS TECH" }), input("legalName", "Juridische naam", { ph: "Naam uit het KvK-uittreksel" })]),
          HT.el("div.pp-two-inner", null, [input("kvkNumber", "KvK-nummer", { ph: "12345678", mode: "numeric" }), input("vatId", "Btw-identificatienummer", { ph: "NL001234567B01" })])
        ]));
        form.appendChild(section("Vestigingsadres", "Wordt getoond op de website en facturen.", [
          input("address", "Straat en huisnummer", { ph: "Castor 71A" }),
          HT.el("div.pp-two-inner", null, [input("postalCode", "Postcode", { ph: "2651 GX" }), input("city", "Plaats", { ph: "Berkel en Rodenrijs" })]),
          input("country", "Land", { ph: "Nederland" })
        ]));
        form.appendChild(section("Contact", null, [
          HT.el("div.pp-two-inner", null, [input("email", "E-mailadres", { ph: "info@homs-tech.nl", mode: "email" }), input("phone", "Telefoon", { ph: "+31 6 12345678", mode: "tel" })]),
          input("website", "Website", { ph: "https://homs-tech.nl" })
        ]));
        form.appendChild(section("Bank", "Alleen op facturen. Niet zichtbaar op de website.", [input("iban", "IBAN", { ph: "NL00 BANK 0123 4567 89" })]));
        side.appendChild(section("Klaar om te verkopen?", "Wat een Nederlandse webshop wettelijk moet tonen.", [checkBox]));
        side.appendChild(section("Betalen via Mollie", null, [mollieBox]));
        paintChecks();
      }

      HT.api(API).then(function (r) {
        data = (r && r.settings) || {};
        if (/^kvk$/i.test(data.legalName || "")) data.legalName = "";
        state.textContent = t("Alles opgeslagen");
        paint();
      }).catch(function (e) { state.textContent = t("Laden mislukt"); HT.toast(e.message || t("Laden mislukt."), "bad"); });
    }
  };
})();
