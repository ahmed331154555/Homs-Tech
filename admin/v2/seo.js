/* HOMS TECH admin v2: Instellingen › SEO & Google.
 * Per page: Google title, description and zoekwoorden (tags), with a live
 * Google preview and tips. Plus werkgebied (cities) for local search.
 * Saves to /api/admin/site-data/seo; the server writes it into the pages. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var API = "/api/admin/site-data/seo";

  function counter(len, min, max) {
    var tone = !len ? "" : len < min ? "warn" : len > max ? "bad" : "ok";
    return { tone: tone, text: len + " / " + max };
  }

  /* Chips input: type and press Enter or comma. */
  function tagInput(list, placeholder, onChange) {
    var box = HT.el("div.seo-tags");
    var input = HT.el("input", { type: "text", placeholder: t(placeholder), "aria-label": t(placeholder), maxlength: 40 });
    function paint() {
      box.textContent = "";
      list.forEach(function (tag, i) {
        box.appendChild(HT.el("span.seo-tag", null, [
          HT.el("span", { text: tag }),
          HT.el("button", { type: "button", "aria-label": t("Verwijderen") + " " + tag, text: "×", onclick: function () { list.splice(i, 1); paint(); onChange(); } })
        ]));
      });
      box.appendChild(input);
    }
    function add() {
      input.value.split(",").forEach(function (raw) {
        var v = raw.trim().toLowerCase();
        if (v.length >= 2 && list.indexOf(v) < 0 && list.length < 30) list.push(v);
      });
      input.value = ""; paint(); onChange(); input.focus();
    }
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); }
      else if (e.key === "Backspace" && !input.value && list.length) { list.pop(); paint(); onChange(); }
    });
    input.addEventListener("blur", function () { if (input.value.trim()) add(); });
    box.addEventListener("click", function (e) { if (e.target === box) input.focus(); });
    paint();
    return box;
  }

  HT.pages.seo = {
    render: function (view) {
      var data = null, pages = [], dirty = false, openKey = "home";
      var saveBtn = HT.el("button.btn.btn-primary", { type: "button", disabled: true, html: HT.icon("check", 16) + "<span>" + esc(t("Opslaan")) + "</span>" });
      var state = HT.el("small.rb-state", { text: t("Laden…") });
      function mark() { dirty = true; saveBtn.disabled = false; state.textContent = t("Niet opgeslagen wijzigingen"); state.className = "rb-state warn"; }
      saveBtn.addEventListener("click", function () {
        saveBtn.disabled = true; state.textContent = t("Opslaan…");
        HT.api(API, { method: "PUT", body: { seo: data } }).then(function (r) {
          if (r && r.seo) data = r.seo;
          dirty = false; state.textContent = t("Alles opgeslagen"); state.className = "rb-state";
          HT.toast(t("Opgeslagen. Google ziet de nieuwe teksten bij het volgende bezoek."), "ok");
        }).catch(function (e) { saveBtn.disabled = false; state.textContent = t("Niet opgeslagen"); state.className = "rb-state warn"; HT.toast(e.message || t("Opslaan mislukt."), "bad"); });
      });
      window.addEventListener("beforeunload", function (e) { if (dirty && view.isConnected) { e.preventDefault(); e.returnValue = ""; } });

      view.appendChild(HT.el("div.page-head", null, [
        HT.el("div", null, [HT.el("h1", { text: t("SEO & Google") }), HT.el("p", { text: t("Bepaal hoe je pagina's in Google verschijnen en op welke woorden klanten je moeten vinden.") })]),
        HT.el("div.rb-head-actions", null, [HT.el("div.rb-save", null, [state, saveBtn])])
      ]));
      var main = HT.el("div.seo-grid");
      var left = HT.el("div.seo-main"), right = HT.el("div.seo-side");
      main.append(left, right);
      view.appendChild(main);

      function paintSide() {
        right.textContent = "";
        right.appendChild(HT.el("section.card.seo-howto", null, [
          HT.el("h3", { text: t("Zo word je gevonden") }),
          HT.el("ol", null, [
            HT.el("li", null, [HT.el("b", { text: t("Google Bedrijfsprofiel") }), HT.el("span", { text: t("Het belangrijkste voor ‘telefoon reparatie bij mij in de buurt’. Gratis, met adres, openingstijden en reviews.") }), HT.el("a", { href: "https://business.google.com/", target: "_blank", rel: "noopener", text: t("Openen") + " →" })]),
            HT.el("li", null, [HT.el("b", { text: t("Google Search Console") }), HT.el("span", { text: t("Meld je site en sitemap aan, dan zie je op welke woorden mensen je vinden.") }), HT.el("a", { href: "https://search.google.com/search-console", target: "_blank", rel: "noopener", text: t("Openen") + " →" })]),
            HT.el("li", null, [HT.el("b", { text: t("Reviews") }), HT.el("span", { text: t("Vraag elke tevreden klant om een Google-review. Veel en recente reviews tellen zwaar.") })]),
            HT.el("li", null, [HT.el("b", { text: t("Titel en omschrijving") }), HT.el("span", { text: t("Zet je belangrijkste woord vooraan in de titel. De zoekwoorden hieronder helpen je kiezen; Google kijkt vooral naar titel, omschrijving en tekst op de pagina.") })])
          ]),
          HT.el("p.hint", null, [HT.el("span", { text: t("Sitemap voor Search Console") + ": " }), HT.el("code", { text: "https://homs-tech.nl/sitemap.xml" })])
        ]));
        var areas = data.business.areas;
        right.appendChild(HT.el("section.card", null, [
          HT.el("h3", { text: t("Werkgebied") }),
          HT.el("p.hint", { text: t("Plaatsen waar je komt of naartoe verzendt. Google gebruikt dit voor lokale zoekopdrachten.") }),
          tagInput(areas, "Typ een plaats en druk op Enter", mark)
        ]));
      }

      function paintPages() {
        left.textContent = "";
        pages.forEach(function (pg) {
          var cfg = data.pages[pg.key] || (data.pages[pg.key] = { title: "", description: "", keywords: [] });
          var open = openKey === pg.key;
          var card = HT.el("section.card.seo-page" + (open ? ".open" : ""));
          var titleNow = cfg.title || pg.defaults.title;
          var badge = HT.el("span.rb-count");
          function paintBadge() { badge.className = "rb-count " + (cfg.keywords.length ? "ok" : "warn"); badge.textContent = cfg.keywords.length ? cfg.keywords.length + " " + t("zoekwoorden") : t("Geen zoekwoorden"); }
          paintBadge();
          var headBtn = HT.el("button.seo-head", { type: "button", "aria-expanded": String(open), onclick: function () { openKey = open ? "" : pg.key; paintPages(); } }, [
            HT.el("div", null, [HT.el("strong", { text: t(pg.label) }), HT.el("small", { text: titleNow })]),
            HT.el("span.seo-badges", null, [badge, HT.el("span.seo-chev", { html: HT.icon("chev", 16) })])
          ]);
          card.appendChild(headBtn);
          if (open) {
            var preview = HT.el("div.seo-preview");
            var tips = HT.el("ul.seo-tips");
            var titleIn = HT.el("input.input", { value: cfg.title, placeholder: pg.defaults.title, maxlength: 80 });
            var descIn = HT.el("textarea.input", { rows: 3, placeholder: pg.defaults.description, maxlength: 200 });
            descIn.value = cfg.description;
            var tc = HT.el("small.seo-count"), dc = HT.el("small.seo-count");
            function refresh() {
              var ti = cfg.title || pg.defaults.title, de = cfg.description || pg.defaults.description;
              preview.innerHTML = '<div class="seo-gurl"><span class="seo-fav">H</span><div><b>HOMS TECH</b><small>homs-tech.nl' + esc(pg.path === "/" ? "" : " › " + pg.path.replace(/^\//, "").replace(/\.html$/, "")) + "</small></div></div>" +
                '<div class="seo-gtitle">' + esc(ti.length > 62 ? ti.slice(0, 60) + "…" : ti) + "</div>" +
                '<div class="seo-gdesc">' + esc(de.length > 158 ? de.slice(0, 156) + "…" : de) + "</div>";
              var a = counter(ti.length, 30, 60), b = counter(de.length, 70, 160);
              tc.textContent = a.text; tc.className = "seo-count " + a.tone;
              dc.textContent = b.text; dc.className = "seo-count " + b.tone;
              tips.textContent = "";
              var low = (ti + " " + de).toLowerCase(), missing = cfg.keywords.filter(function (k) { return low.indexOf(k) < 0; });
              var list = [];
              if (!cfg.keywords.length) list.push(["warn", t("Voeg 3 tot 8 zoekwoorden toe waarop klanten deze pagina moeten vinden.")]);
              else if (missing.length) list.push(["warn", t("Niet in titel of omschrijving") + ": " + missing.slice(0, 4).join(", ")]);
              else list.push(["ok", t("Alle zoekwoorden staan in de titel of omschrijving.")]);
              if (ti.length > 60) list.push(["warn", t("Titel is lang; Google kort hem af.")]);
              if (de.length && de.length < 70) list.push(["warn", t("Omschrijving is kort; 120–160 tekens werkt het best.")]);
              if (data.business.areas.length && !data.business.areas.some(function (c) { return low.indexOf(c.toLowerCase()) >= 0; }) && (pg.key === "home" || pg.key === "repair"))
                list.push(["warn", t("Tip: noem een plaats uit je werkgebied, bijv.") + " " + data.business.areas[0]]);
              list.forEach(function (x) { tips.appendChild(HT.el("li." + x[0], { text: x[1] })); });
              headBtn.querySelector("small").textContent = ti;
              paintBadge();
            }
            titleIn.addEventListener("input", function () { cfg.title = titleIn.value; mark(); refresh(); });
            descIn.addEventListener("input", function () { cfg.description = descIn.value; mark(); refresh(); });
            var kw = tagInput(cfg.keywords, "Bijv. iphone scherm reparatie", function () { mark(); refresh(); });
            card.appendChild(HT.el("div.seo-body", null, [
              HT.el("div.seo-fields", null, [
                HT.el("label.field", null, [HT.el("span.seo-lab", null, [HT.el("span", { text: t("Titel in Google") }), tc]), titleIn, HT.el("small.hint", { text: t("Leeg laten = huidige titel.") })]),
                HT.el("label.field", null, [HT.el("span.seo-lab", null, [HT.el("span", { text: t("Omschrijving in Google") }), dc]), descIn]),
                HT.el("div.field", null, [HT.el("span", { text: t("Zoekwoorden (tags)") }), kw, HT.el("small.hint", { text: t("Woorden die mensen in Google typen. Druk op Enter na elk woord.") })])
              ]),
              HT.el("div.seo-right", null, [HT.el("small.seo-cap", { text: t("Zo ziet het eruit in Google") }), preview, tips])
            ]));
            refresh();
          }
          left.appendChild(card);
        });
      }

      Promise.all([HT.api(API), HT.api("/api/admin/seo-pages")]).then(function (r) {
        data = (r[0] && r[0].seo) || { pages: {}, business: { areas: [] } };
        data.pages = data.pages || {};
        data.business = data.business || { areas: [] };
        data.business.areas = data.business.areas || [];
        pages = (r[1] && r[1].pages) || [];
        state.textContent = t("Alles opgeslagen");
        paintPages(); paintSide();
      }).catch(function (e) { state.textContent = t("Laden mislukt"); HT.toast(e.message || t("Laden mislukt."), "bad"); });
    }
  };
})();
