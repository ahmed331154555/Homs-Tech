/* HOMS TECH admin v2: Instellingen › Prijzenpagina (texts and photo of prices.html).
 * Reads and writes /api/admin/site-data/pricespage; the server normalizes it. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var API = "/api/admin/site-data/pricespage";

  /* Resize an uploaded photo in the browser (max 1000px, WebP/JPEG). */
  function compress(file) {
    return new Promise(function (resolve, reject) {
      if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) return reject(new Error(t("Gebruik een JPG-, PNG- of WEBP-afbeelding.")));
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var max = 1000, w = img.width, h = img.height, k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement("canvas");
        c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        var out = c.toDataURL("image/webp", 0.85);
        if (out.indexOf("data:image/webp") !== 0) out = c.toDataURL("image/jpeg", 0.85);
        if (out.length > 1400000) out = c.toDataURL("image/jpeg", 0.7);
        resolve(out);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error(t("De afbeelding kon niet worden gelezen."))); };
      img.src = url;
    });
  }

  HT.pages.pricesPage = {
    render: function (view) {
      var data = null, dirty = false;
      var saveBtn = HT.el("button.btn.btn-primary", { type: "button", disabled: true, html: HT.icon("check", 16) + "<span>" + esc(t("Opslaan")) + "</span>" });
      var state = HT.el("small.rb-state", { text: t("Alles opgeslagen") });
      function mark() { dirty = true; saveBtn.disabled = false; state.textContent = t("Niet opgeslagen wijzigingen"); state.className = "rb-state warn"; }
      saveBtn.addEventListener("click", function () {
        saveBtn.disabled = true; state.textContent = t("Opslaan…");
        HT.api(API, { method: "PUT", body: { pricesPage: data } }).then(function () {
          dirty = false; state.textContent = t("Alles opgeslagen"); state.className = "rb-state";
          HT.toast(t("Opgeslagen. De prijzenpagina is bijgewerkt."), "ok");
        }).catch(function (e) { saveBtn.disabled = false; state.textContent = t("Niet opgeslagen"); state.className = "rb-state warn"; HT.toast(e.message || t("Opslaan mislukt."), "bad"); });
      });
      window.addEventListener("beforeunload", function (e) { if (dirty && view.isConnected) { e.preventDefault(); e.returnValue = ""; } });

      view.appendChild(HT.el("div.page-head", null, [
        HT.el("div", null, [HT.el("h1", { text: t("Prijzenpagina") }), HT.el("p", { text: t("Teksten en foto van de pagina Prijzen. De knoppen en het formulier blijven zoals ze zijn.") })]),
        HT.el("div.rb-head-actions", null, [
          HT.el("a.btn", { href: "/prices.html", target: "_blank", rel: "noopener", html: HT.icon("ext", 16) + "<span>" + esc(t("Bekijk op de site")) + "</span>" }),
          HT.el("div.rb-save", null, [state, saveBtn])
        ])
      ]));
      var grid = HT.el("div.pp-admin");
      view.appendChild(grid);

      function input(obj, key, label, max, ph) {
        var el = HT.el("input.input", { value: obj[key] || "", maxlength: max, placeholder: ph || "" });
        el.addEventListener("input", function () { obj[key] = el.value; mark(); });
        return HT.el("label.field", null, [HT.el("span", { text: t(label) }), el]);
      }
      function area(obj, key, label, max, rows) {
        var el = HT.el("textarea.input.rb-steps", { maxlength: max, rows: rows || 3 });
        el.value = obj[key] || "";
        el.addEventListener("input", function () { obj[key] = el.value; mark(); });
        return HT.el("label.field", null, [HT.el("span", { text: t(label) }), el]);
      }
      function section(title, hint, children) {
        return HT.el("section.card", null, [HT.el("div.card-head", null, [HT.el("div", null, [HT.el("h3", { text: t(title) }), hint ? HT.el("p.hint", { text: t(hint) }) : null])])].concat(children));
      }

      function paint() {
        grid.textContent = "";
        var h = data.hero;

        /* Photo */
        var preview = HT.el("div.pp-photo");
        var file = HT.el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", hidden: true });
        function paintPhoto() {
          preview.textContent = "";
          if (h.image) preview.appendChild(HT.el("img", { src: h.image, alt: "" }));
          else preview.appendChild(HT.el("span", { text: t("Geen foto: de bovenkant toont alleen tekst en knoppen.") }));
        }
        paintPhoto();
        file.addEventListener("change", function () {
          var f = file.files && file.files[0]; file.value = ""; if (!f) return;
          compress(f).then(function (url) { h.image = url; paintPhoto(); mark(); }).catch(function (e) { HT.toast(e.message, "bad"); });
        });
        var photoBtns = HT.el("div.pp-photo-btns", null, [
          HT.el("button.btn", { type: "button", html: HT.icon("download", 16) + "<span>" + esc(t("Foto kiezen")) + "</span>", onclick: function () { file.click(); } }),
          HT.el("button.btn", { type: "button", text: t("Standaardfoto"), onclick: function () { h.image = "assets/homs-iphone-showcase.webp"; paintPhoto(); mark(); } }),
          HT.el("button.btn.btn-danger", { type: "button", html: HT.icon("trash", 15) + "<span>" + esc(t("Geen foto")) + "</span>", onclick: function () { h.image = ""; paintPhoto(); mark(); } }),
          file
        ]);

        /* Trust items */
        var trustBox = HT.el("div.pp-trust");
        function paintTrust() {
          trustBox.textContent = "";
          h.trust.forEach(function (v, i) {
            var el = HT.el("input.input", { value: v, maxlength: 40 });
            el.addEventListener("input", function () { h.trust[i] = el.value; mark(); });
            trustBox.appendChild(HT.el("div.pp-row", null, [HT.el("span.pp-tick", { text: "✓" }), el,
              HT.el("button.icon-btn", { type: "button", title: t("Verwijderen"), "aria-label": t("Verwijderen"), html: HT.icon("trash", 15), onclick: function () { h.trust.splice(i, 1); mark(); paintTrust(); } })]));
          });
          if (h.trust.length < 4) trustBox.appendChild(HT.el("button.btn.btn-sm.rb-addopt", { type: "button", html: HT.icon("plus", 14) + "<span>" + esc(t("Punt toevoegen")) + "</span>", onclick: function () { h.trust.push(""); mark(); paintTrust(); } }));
        }
        paintTrust();

        grid.appendChild(section("Bovenkant", "Titel, tekst, vinkjes en foto bovenaan de pagina.", [
          HT.el("div.pp-two", null, [
            HT.el("div", null, [
              input(h, "kicker", "Label boven de titel", 40, "Reparatieprijzen"),
              HT.el("div.pp-two-inner", null, [input(h, "title", "Titel", 60, "Wat kost jouw"), input(h, "highlight", "Gekleurd deel", 40, "reparatie?")]),
              area(h, "subtitle", "Tekst onder de titel", 240, 3),
              HT.el("label.field", null, [HT.el("span", { text: t("Vinkjes") }), trustBox])
            ]),
            HT.el("div", null, [HT.el("label.field", null, [HT.el("span", { text: t("Foto") }), preview]), photoBtns,
              HT.el("p.hint", { text: t("Tip: een PNG of WEBP met transparante achtergrond staat het mooist op de donkere achtergrond.") })])
          ])
        ]));

        /* Steps */
        var steps = HT.el("div.pp-list");
        data.steps.forEach(function (st, i) {
          steps.appendChild(HT.el("div.pp-row", null, [HT.el("span.rb-optnum", { text: String(i + 1) }),
            (function () { var a = HT.el("input.input", { value: st.title, maxlength: 40, "aria-label": t("Titel") }); a.addEventListener("input", function () { st.title = a.value; mark(); }); return a; })(),
            (function () { var b = HT.el("input.input", { value: st.text, maxlength: 90, "aria-label": t("Tekst") }); b.addEventListener("input", function () { st.text = b.value; mark(); }); return b; })()
          ]));
        });
        grid.appendChild(section("Zo werkt het", "De drie stappen onder de bovenkant.", [input(data, "stepsTitle", "Titel", 60), steps, input(data, "formTitle", "Titel boven het formulier", 60)]));

        /* FAQ */
        var faq = HT.el("div.pp-list");
        data.faq.forEach(function (f, i) {
          var q = HT.el("input.input", { value: f.q, maxlength: 160, placeholder: t("Vraag") });
          q.addEventListener("input", function () { f.q = q.value; mark(); });
          var a = HT.el("textarea.input.rb-steps", { maxlength: 800, rows: 2, placeholder: t("Antwoord") });
          a.value = f.a;
          a.addEventListener("input", function () { f.a = a.value; mark(); });
          faq.appendChild(HT.el("div.pp-faq", null, [HT.el("div.pp-faq-main", null, [q, a]), HT.el("div.rb-racts", null, [
            HT.el("button.icon-btn", { type: "button", html: "↑", title: t("Omhoog"), "aria-label": t("Omhoog"), disabled: i === 0, onclick: function () { data.faq.splice(i - 1, 0, data.faq.splice(i, 1)[0]); mark(); paint(); } }),
            HT.el("button.icon-btn", { type: "button", html: HT.icon("trash", 15), title: t("Verwijderen"), "aria-label": t("Verwijderen"), onclick: function () { data.faq.splice(i, 1); mark(); paint(); } })
          ])]));
        });
        grid.appendChild(section("Veelgestelde vragen", "Link maken: [tekst](repair.html). Zonder vragen wordt dit blok verborgen.", [
          input(data, "faqTitle", "Titel", 60), faq,
          HT.el("button.btn.btn-sm.rb-addopt", { type: "button", html: HT.icon("plus", 14) + "<span>" + esc(t("Vraag toevoegen")) + "</span>", onclick: function () { data.faq.push({ q: "", a: "" }); mark(); paint(); } })
        ]));

        grid.appendChild(section("Contactblok", "Het donkere blok onderaan met WhatsApp en Bel ons.", [input(data.contact, "title", "Titel", 60), input(data.contact, "text", "Tekst", 160)]));
      }

      HT.api(API).then(function (r) { data = r.pricesPage; paint(); }).catch(function (e) {
        view.appendChild(HT.el("section.card", null, [HT.el("p.empty", { text: (e && e.message) || t("Gegevens konden niet worden geladen.") })]));
      });
    }
  };
})();
