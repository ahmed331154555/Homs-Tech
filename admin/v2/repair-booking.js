/* HOMS TECH admin v2: Reparatieprijzen (price list per model) and Agenda & werkgebied.
 * Both pages read and write /api/admin/site-data/repairbooking; the server
 * normalizes everything, the public wizard on repair.html uses the same data. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var API = "/api/admin/site-data/repairbooking";
  var TYPES = [["telefoon", "Telefoons"], ["tablet", "Tablets"]];
  var DAYS = [["mon", "Maandag"], ["tue", "Dinsdag"], ["wed", "Woensdag"], ["thu", "Donderdag"], ["fri", "Vrijdag"], ["sat", "Zaterdag"], ["sun", "Zondag"]];
  var ICONS = [["screen", "Scherm"], ["battery", "Batterij"], ["plug", "Laadpoort"], ["camera", "Camera"], ["back", "Achterkant"], ["buttons", "Knoppen"], ["audio", "Geluid"], ["face", "Face ID"], ["finger", "Vingerafdruk"], ["water", "Water"], ["software", "Software"], ["search", "Onderzoek"], ["spark", "Schoonmaak"], ["code", "Code"], ["wrench", "Overig"]];
  /* Where the repair shows in the booking wizard. */
  var GROUPS = [["top", "Hoofdlijst"], ["camera", "Camera"], ["body", "Behuizing en knoppen"], ["audio", "Geluid"], ["other", "Overige reparaties"], ["svc", "Onderzoek en service"]];

  /* ---- pure helpers (exposed for tests) ---- */
  function slug(v) {
    return String(v || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\+/g, "plus").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  }
  function num(v) {
    if (v === null || v === undefined || String(v).trim() === "") return null;
    var n = Number(String(v).replace(/\s|€/g, "").replace(",", "."));
    return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
  }
  function isPrice(k, v) { return k !== "minutes" && k !== "active" && typeof v === "number"; }
  /* How many active repairs of a model have at least one price. */
  function coverage(model, repairs) {
    var filled = 0;
    repairs.forEach(function (r) {
      var p = model.prices[r.id];
      if (p && p.active !== false && (r.options || []).some(function (o) { return typeof p[o.id] === "number"; })) filled++;
    });
    return { filled: filled, total: repairs.length };
  }
  /* +/- percentage on every price, rounded to whole euros ending on 9 when asked. */
  function bump(models, pct, roundTo9) {
    var f = 1 + pct / 100, changed = 0;
    models.forEach(function (m) {
      Object.keys(m.prices).forEach(function (rid) {
        var p = m.prices[rid];
        Object.keys(p).forEach(function (k) {
          if (!isPrice(k, p[k])) return;
          var n = p[k] * f;
          p[k] = roundTo9 ? Math.max(9, Math.round((n + 1) / 10) * 10 - 1) : Math.round(n * 100) / 100;
          changed++;
        });
      });
    });
    return changed;
  }
  /* One row per model, repair and option, so any number of options fits. */
  var CSV_HEAD = ["merk", "soort", "model", "reparatie", "optie", "prijs", "minuten", "actief"];
  function csvCell(v) { v = v == null ? "" : String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function toCsv(data) {
    var lines = [CSV_HEAD.join(";")];
    data.models.forEach(function (m) {
      data.repairs.forEach(function (r) {
        var p = m.prices[r.id] || {};
        r.options.forEach(function (o) {
          lines.push([m.brand, m.type, m.name, r.name, o.name, fmtNum(p[o.id]), p.minutes || "", p.active === false ? "nee" : "ja"].map(csvCell).join(";"));
        });
      });
    });
    return lines.join("\r\n");
  }
  function fmtNum(v) { return typeof v === "number" ? String(v).replace(".", ",") : ""; }
  function parseCsv(text) {
    var rows = [], row = [], cell = "", q = false, sep = null;
    text = String(text || "").replace(/^\uFEFF/, "");
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (sep === null && !q && (c === ";" || c === "," || c === "\t")) sep = c;
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === sep) { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cell); cell = "";
        if (row.some(function (x) { return x.trim(); })) rows.push(row);
        row = [];
      } else cell += c;
    }
    row.push(cell); if (row.some(function (x) { return x.trim(); })) rows.push(row);
    return rows;
  }
  /* Merge CSV rows into the price list. Unknown models are created; unknown
   * repairs or options are reported, not invented. Also reads the older
   * layout with one column per option (e.g. "origineel;premium"). */
  function applyCsv(data, text) {
    var rows = parseCsv(text), res = { prices: 0, models: 0, skipped: [] };
    if (!rows.length) return res;
    var head = rows[0].map(function (h) { return slug(h); });
    var col = function (k) { return head.indexOf(k); };
    if (col("model") < 0 || col("reparatie") < 0) { res.error = "Kolommen 'model' en 'reparatie' ontbreken."; return res; }
    var long = col("optie") >= 0 && col("prijs") >= 0;
    rows.slice(1).forEach(function (r, i) {
      var get = function (k) { return col(k) >= 0 ? String(r[col(k)] || "").trim() : ""; };
      var name = get("model"), rep = get("reparatie");
      if (!name || !rep) return;
      var repair = data.repairs.filter(function (x) { return slug(x.name) === slug(rep) || x.id === slug(rep); })[0];
      if (!repair) { res.skipped.push("rij " + (i + 2) + ": " + rep); return; }
      var findOpt = function (v) { return repair.options.filter(function (o) { return o.id === slug(v) || slug(o.name) === slug(v); })[0]; };
      var sets = [];
      if (long) {
        var opt = findOpt(get("optie"));
        if (!opt) { res.skipped.push("rij " + (i + 2) + ": " + rep + " / " + get("optie")); return; }
        sets.push([opt.id, get("prijs")]);
      } else {
        head.forEach(function (h, ci) {
          var o = ["merk", "soort", "model", "reparatie", "minuten", "actief"].indexOf(h) < 0 && findOpt(h);
          if (o) sets.push([o.id, String(r[ci] || "").trim()]);
        });
      }
      var model = data.models.filter(function (m) { return slug(m.name) === slug(name); })[0];
      if (!model) {
        model = { id: uniqueId(data, name), brand: get("merk") || "Overig", type: get("soort") === "tablet" ? "tablet" : "telefoon", name: name, aliases: [], prices: {} };
        data.models.push(model); res.models++;
      }
      var p = model.prices[repair.id] || (model.prices[repair.id] = { minutes: 60, active: true });
      sets.forEach(function (st) { p[st[0]] = num(st[1]); res.prices++; });
      if (Number(get("minuten")) > 0) p.minutes = Math.round(Number(get("minuten")));
      if (get("actief")) p.active = !/^(nee|no|0|false|uit)$/i.test(get("actief"));
    });
    return res;
  }
  /* New option id that never changes when the option is renamed. */
  function optionId(repair, name) {
    var base = slug(name).slice(0, 30) || "optie", id = base, n = 2;
    while (id === "minutes" || id === "active" || repair.options.some(function (o) { return o.id === id; })) id = base + "-" + n++;
    return id;
  }
  function uniqueId(data, name) {
    var base = slug(name) || "model", id = base, n = 2;
    while (data.models.some(function (m) { return m.id === id; })) id = base + "-" + n++;
    return id;
  }
  HT.repairBooking = { coverage: coverage, bump: bump, toCsv: toCsv, parseCsv: parseCsv, applyCsv: applyCsv, num: num, optionId: optionId };

  /* ---- shared save bar ---- */
  function saver(view, getBody, onSaved) {
    var dirty = false;
    var btn = HT.el("button.btn.btn-primary", { type: "button", disabled: true, html: HT.icon("check", 16) + "<span>" + esc(t("Opslaan")) + "</span>" });
    var state = HT.el("small.rb-state", { text: t("Alles opgeslagen") });
    btn.addEventListener("click", function () {
      btn.disabled = true; state.textContent = t("Opslaan…");
      HT.api(API, { method: "PUT", body: getBody() }).then(function () {
        dirty = false; state.textContent = t("Alles opgeslagen"); state.className = "rb-state";
        HT.toast(t("Opgeslagen. De reparatiepagina gebruikt de nieuwe gegevens direct."), "ok");
        if (onSaved) onSaved();
      }).catch(function (e) {
        btn.disabled = false; state.textContent = t("Niet opgeslagen"); state.className = "rb-state warn";
        HT.toast(e.message || t("Opslaan mislukt."), "bad");
      });
    });
    activeSaver = {
      el: HT.el("div.rb-save", null, [state, btn]),
      isDirty: function () { return dirty && view.isConnected; },
      mark: function () { dirty = true; btn.disabled = false; state.textContent = t("Niet opgeslagen wijzigingen"); state.className = "rb-state warn"; }
    };
    return activeSaver;
  }
  /* Warn before closing the tab with unsaved prices or agenda changes. */
  var activeSaver = null;
  if (window.addEventListener) window.addEventListener("beforeunload", function (e) {
    if (activeSaver && activeSaver.isDirty()) { e.preventDefault(); e.returnValue = ""; }
  });
  function head(view, title, sub, right) {
    view.appendChild(HT.el("div.page-head", null, [HT.el("div", null, [HT.el("h1", { text: t(title) }), HT.el("p", { text: t(sub) })]), HT.el("div.rb-head-actions", null, right)]));
  }
  function loadError(view, e) {
    view.appendChild(HT.el("section.card", null, [HT.el("p.empty", { text: (e && e.message) || t("Gegevens konden niet worden geladen.") })]));
  }

  /* ============ Reparatieprijzen ============ */
  /* Layout: tabs (Modellen · Reparatiesoorten · Prijsaanpassing). Modellen is a
   * photo grid; clicking a model opens a tidy editor with photo, details and
   * one card per repair. Photos are stored separately (repair-model-images). */
  var IMG_API = "/api/admin/repair-model-images";
  function shrinkPhoto(file) {
    return new Promise(function (resolve, reject) {
      if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) return reject(new Error(t("Gebruik een JPG-, PNG- of WEBP-afbeelding.")));
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var k = Math.min(1, 520 / Math.max(img.width, img.height));
        var c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        var out = c.toDataURL("image/webp", 0.86);
        if (out.indexOf("data:image/webp") !== 0) out = c.toDataURL("image/png");
        resolve(out);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error(t("De afbeelding kon niet worden gelezen."))); };
      img.src = url;
    });
  }

  HT.pages.repairPrices = {
    render: function (view) {
      var data = null, images = {}, saleImgs = {}, st = { tab: "models", type: "telefoon", brand: "", q: "", filter: "" };
      var save = saver(view, function () { return { repairPrices: data }; }, function () { paintGrid(); });
      var fileIn = HT.el("input", { type: "file", accept: ".csv,text/csv", hidden: true });
      var preview = HT.el("a.btn", { href: "/repair.html#reparatie-boeken", target: "_blank", rel: "noopener", html: HT.icon("ext", 16) + "<span>" + esc(t("Bekijk op de site")) + "</span>" });
      var csvBtn = HT.el("button.btn", { type: "button", html: HT.icon("invoice", 16) + "<span>CSV</span>", "aria-haspopup": "menu" });
      var csvPop = HT.el("div.menu-pop", { role: "menu", hidden: true }, [
        HT.el("button", { type: "button", role: "menuitem", html: HT.icon("download", 16) + "<span>" + esc(t("CSV importeren")) + "</span>", onclick: function () { csvPop.hidden = true; fileIn.click(); } }),
        HT.el("button", { type: "button", role: "menuitem", html: HT.icon("invoice", 16) + "<span>" + esc(t("CSV exporteren")) + "</span>", onclick: function () { csvPop.hidden = true; exportCsv(); } })
      ]);
      var csvMenu = HT.el("div.menu", null, [csvBtn, csvPop]);
      csvBtn.addEventListener("click", function (e) { e.stopPropagation(); csvPop.hidden = !csvPop.hidden; });
      document.addEventListener("click", function (e) { if (!csvMenu.contains(e.target)) csvPop.hidden = true; });
      head(view, "Reparatieprijzen", "Modellen, foto's en prijzen die klanten zien bij het boeken van een reparatie.", [preview, csvMenu, fileIn, save.el]);

      var tabs = HT.el("div.rp-tabs", { role: "tablist" });
      var body = HT.el("div.rp-body");
      view.append(tabs, body);
      var repairsCard = HT.el("section.card.rb-repairs");

      fileIn.addEventListener("change", function () {
        var f = fileIn.files && fileIn.files[0]; if (!f) return;
        f.text().then(function (txt) {
          var r = applyCsv(data, txt);
          fileIn.value = "";
          if (r.error) { HT.toast(t(r.error), "bad"); return; }
          save.mark(); paintTab();
          HT.toast(r.prices + " " + t("prijsregels ingelezen") + (r.models ? ", " + r.models + " " + t("nieuwe modellen") : "") + (r.skipped.length ? ". " + t("Overgeslagen") + ": " + r.skipped.slice(0, 3).join(", ") : "") + ". " + t("Vergeet niet op te slaan."), r.skipped.length ? "bad" : "ok");
        });
      });
      function exportCsv() {
        var blob = new Blob(["\ufeff" + toCsv(data)], { type: "text/csv;charset=utf-8" });
        var a = HT.el("a", { href: URL.createObjectURL(blob), download: "homs-reparatieprijzen.csv" });
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      }
      function field(label, input, hint) {
        return HT.el("label.field", null, [HT.el("span", { text: t(label) }), input, hint ? HT.el("small.hint", { text: t(hint) }) : null]);
      }
      function confirmInline(btn, msg) {
        if (btn.dataset.armed) return true;
        btn.dataset.armed = "1"; var old = btn.innerHTML; btn.textContent = msg;
        setTimeout(function () { delete btn.dataset.armed; btn.innerHTML = old; }, 3000);
        return false;
      }


      function paintTabs() {
        tabs.textContent = "";
        [["models", "Modellen", "phone"], ["repairs", "Reparatiesoorten", "wrench"], ["adjust", "Prijsaanpassing", "tag"]].forEach(function (x) {
          tabs.appendChild(HT.el("button.rp-tab" + (st.tab === x[0] ? ".on" : ""), { type: "button", role: "tab", "aria-selected": String(st.tab === x[0]), html: HT.icon(x[2], 16) + "<span>" + esc(t(x[1])) + "</span>", onclick: function () { st.tab = x[0]; paintTab(); } }));
        });
      }
      function paintTab() {
        paintTabs(); body.textContent = "";
        if (st.tab === "repairs") { body.appendChild(repairsCard); paintRepairs(); }
        else if (st.tab === "adjust") paintAdjust();
        else paintModels();
      }
      function paintAll() { paintTab(); }
      function paintMain() {}

      /* ---- Modellen ---- */
      function brandsOf(type) {
        var seen = {}, out = [];
        data.models.forEach(function (m) { if (m.type === type && !seen[m.brand]) { seen[m.brand] = 1; out.push(m.brand); } });
        return out;
      }
      function visibleModels() {
        var q = st.q.toLowerCase();
        return data.models.filter(function (m) {
          if (m.type !== st.type || (st.brand && m.brand !== st.brand)) return false;
          if (q && (m.name + " " + m.aliases.join(" ")).toLowerCase().indexOf(q) < 0) return false;
          if (st.filter === "nophoto" && photoOf(m)) return false;
          if (st.filter === "empty") { var c = coverage(m, data.repairs); if (c.filled >= c.total) return false; }
          return true;
        });
      }
      var grid = null, countsEl = null;
      function paintModels() {
        var ofType = data.models.filter(function (m) { return m.type === st.type; });
        var noPhoto = ofType.filter(function (m) { return !photoOf(m); }).length;
        var empty = ofType.filter(function (m) { var c = coverage(m, data.repairs); return c.filled < c.total; }).length;
        var seg = HT.el("div.seg.rp-seg");
        TYPES.forEach(function (ty) { seg.appendChild(HT.el("button" + (st.type === ty[0] ? ".on" : ""), { type: "button", text: t(ty[1]), onclick: function () { st.type = ty[0]; st.brand = ""; st.filter = ""; paintModels(); } })); });
        var search = HT.el("input.input.rp-search", { type: "search", placeholder: t("Zoek model"), "aria-label": t("Zoek model"), value: st.q });
        search.addEventListener("input", function () { st.q = search.value; paintGrid(); });
        var add = HT.el("button.btn.btn-primary", { type: "button", html: HT.icon("plus", 16) + "<span>" + esc(t("Model toevoegen")) + "</span>", onclick: addModel });
        var chips = HT.el("div.rp-chips");
        [""].concat(brandsOf(st.type)).forEach(function (b) {
          chips.appendChild(HT.el("button.rb-chip" + (st.brand === b ? ".on" : ""), { type: "button", text: b || t("Alle merken"), onclick: function () { st.brand = b; paintModels(); } }));
        });
        var filters = HT.el("div.rp-filters");
        [["", t("Alle") + " · " + ofType.length], ["nophoto", t("Zonder foto") + " · " + noPhoto], ["empty", t("Lege prijzen") + " · " + empty]].forEach(function (f) {
          filters.appendChild(HT.el("button.rp-filter" + (st.filter === f[0] ? ".on" : "") + (f[0] && f[1].slice(-4) !== " · 0" ? ".warn" : ""), { type: "button", text: f[1], onclick: function () { st.filter = st.filter === f[0] ? "" : f[0]; paintModels(); } }));
        });
        grid = HT.el("div.rp-grid");
        body.textContent = "";
        body.append(
          HT.el("section.card.rp-bar", null, [HT.el("div.rp-bar-top", null, [seg, search, add]), chips, filters]),
          grid
        );
        paintGrid();
      }
      function normName(v) { return String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, ""); }
      function photoOf(m) { return images[m.id] || saleImgs[normName(m.name)] || ""; }
      function photoBox(m, cls) {
        var src = photoOf(m);
        return HT.el("span." + cls + (src ? "" : ".empty"), { html: src ? '<img src="' + esc(src) + '" alt="" loading="lazy" decoding="async">' : HT.icon("phone", 26) });
      }
      function paintGrid() {
        if (!grid) return;
        grid.textContent = "";
        var ms = visibleModels();
        if (!ms.length) { grid.appendChild(HT.el("p.empty.rp-none", { text: t("Geen modellen gevonden.") })); return; }
        ms.forEach(function (m) {
          var c = coverage(m, data.repairs), tone = c.filled === 0 ? "bad" : c.filled < c.total ? "warn" : "ok";
          grid.appendChild(HT.el("button.rp-card", { type: "button", onclick: function () { openModel(m); } }, [
            photoBox(m, "rp-ph"),
            HT.el("span.rp-name", { text: m.name }),
            HT.el("span.rp-meta", null, [
              HT.el("span.rb-count." + tone, { text: c.filled === c.total ? "✓ " + t("Compleet") : c.filled + "/" + c.total }),
              photoOf(m) ? null : HT.el("span.rp-nophoto", { text: t("Geen foto") })
            ])
          ]));
        });
      }

      function addModel() {
        var d = HT.drawer(t("Model toevoegen"));
        d.body.parentNode.classList.add("rp-drawer-sm");
        var brand = HT.el("input.input", { value: st.brand || "", placeholder: "Apple" });
        var name = HT.el("input.input", { placeholder: "iPhone 17 Pro" });
        var type = HT.el("select.input", null, TYPES.map(function (ty) { return HT.el("option", { value: ty[0], text: t(ty[1].replace(/s$/, "")), selected: ty[0] === st.type }); }));
        var go = HT.el("button.btn.btn-primary", { type: "button", text: t("Toevoegen") });
        go.addEventListener("click", function () {
          var n = name.value.trim(); if (n.length < 2) { name.focus(); return; }
          if (data.models.some(function (m) { return m.name.toLowerCase() === n.toLowerCase(); })) { HT.toast(t("Dit model bestaat al."), "bad"); return; }
          var m = { id: uniqueId(data, n), brand: brand.value.trim() || "Overig", type: type.value, name: n, aliases: [], prices: {} };
          data.models.unshift(m); st.type = m.type; st.brand = m.brand; st.q = ""; st.filter = "";
          save.mark(); d.close(); paintModels(); openModel(m);
        });
        d.body.append(field("Merk", brand), field("Model", name), field("Soort", type), HT.el("div", { style: "margin-top:16px" }, [go]));
        setTimeout(function () { name.focus(); }, 50);
      }

      /* ---- Model editor ---- */
      function openModel(m) {
        var d = HT.drawer(m.name, function () { paintModels(); });
        d.body.parentNode.classList.add("rp-drawer");
        var dSave = HT.el("button.btn.btn-primary.btn-sm", { type: "button", html: HT.icon("check", 15) + "<span>" + esc(t("Opslaan")) + "</span>", onclick: function () { var b = view.querySelector(".rb-save .btn-primary"); if (b && !b.disabled) b.click(); } });
        d.top.insertBefore(dSave, d.top.lastChild);
        var wrap = HT.el("div.rp-edit");
        d.body.appendChild(wrap);
        function mark() { save.mark(); }

        /* Photo + details */
        var ph = HT.el("div.rp-photo");
        var pick = HT.el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", hidden: true });
        function paintPhoto() {
          ph.textContent = "";
          var own = images[m.id], src = photoOf(m);
          var box = HT.el("div.rp-photo-box" + (src ? "" : ".empty"), { html: src ? '<img src="' + esc(src) + '" alt="">' : HT.icon("phone", 40) + "<small>" + esc(t("Nog geen foto")) + "</small>" });
          box.addEventListener("click", function () { pick.click(); });
          var acts = HT.el("div.rp-photo-acts", null, [
            HT.el("button.btn.btn-sm", { type: "button", html: HT.icon("plus", 14) + "<span>" + esc(t(own ? "Foto vervangen" : "Foto kiezen")) + "</span>", onclick: function () { pick.click(); } }),
            own ? HT.el("button.btn.btn-sm.rp-ghost", { type: "button", html: HT.icon("trash", 14) + "<span>" + esc(t("Verwijderen")) + "</span>", onclick: function () {
              HT.api(IMG_API + "/" + encodeURIComponent(m.id), { method: "DELETE" }).then(function () { delete images[m.id]; paintPhoto(); HT.toast(t("Foto verwijderd."), "ok"); }).catch(function (e) { HT.toast(e.message, "bad"); });
            } }) : null
          ]);
          ph.append(box, acts, HT.el("small.hint", { text: t(!own && src ? "Deze foto komt uit Telefoons & prijzen. Kies een eigen foto om hem te vervangen." : "Liefst een foto met witte of lichte achtergrond. Wordt direct opgeslagen.") }), pick);
        }
        pick.addEventListener("change", function () {
          var f = pick.files && pick.files[0]; pick.value = ""; if (!f) return;
          ph.classList.add("busy");
          shrinkPhoto(f).then(function (url) { return HT.api(IMG_API + "/" + encodeURIComponent(m.id), { method: "PUT", body: { image: url } }); })
            .then(function (r) { images[m.id] = r.url; paintPhoto(); HT.toast(t("Foto opgeslagen."), "ok"); })
            .catch(function (e) { HT.toast(e.message || t("Upload mislukt."), "bad"); })
            .then(function () { ph.classList.remove("busy"); });
        });
        paintPhoto();

        var nameIn = HT.el("input.input", { value: m.name });
        nameIn.addEventListener("change", function () { var v = nameIn.value.trim(); if (v.length >= 2) { m.name = v; d.setTitle(v); mark(); } else nameIn.value = m.name; });
        var brandIn = HT.el("input.input", { value: m.brand });
        brandIn.addEventListener("change", function () { m.brand = brandIn.value.trim() || "Overig"; mark(); });
        var alias = HT.el("input.input", { value: m.aliases.join(", "), placeholder: t("Bijv. ip13, iphone13") });
        alias.addEventListener("change", function () { m.aliases = alias.value.split(",").map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 10); mark(); });
        var statusEl = HT.el("div.rp-status");
        function paintStatus() {
          var c = coverage(m, data.repairs);
          statusEl.innerHTML = HT.pill(c.filled === c.total ? "Compleet" : (c.total - c.filled) + " " + t("zonder prijs"), c.filled === c.total ? "ok" : "warn");
        }
        paintStatus();
        wrap.appendChild(HT.el("section.card.rp-top", null, [ph, HT.el("div.rp-fields", null, [
          HT.el("div.rp-two", null, [field("Modelnaam", nameIn), field("Merk", brandIn)]),
          field("Zoekwoorden", alias, "Andere namen waarmee klanten dit toestel zoeken."),
          statusEl
        ])]));

        /* One card per repair */
        var list = HT.el("div.rp-repairs");
        data.repairs.forEach(function (r) {
          var p = m.prices[r.id] || { minutes: 60, active: true };
          function ensure() { if (!m.prices[r.id]) m.prices[r.id] = p; }
          var cardEl = HT.el("section.rp-rcard" + (p.active === false ? ".off" : ""));
          var on = HT.el("input", { type: "checkbox", checked: p.active !== false, "aria-label": r.name + " " + t("online") });
          on.addEventListener("change", function () { ensure(); p.active = on.checked; cardEl.classList.toggle("off", !on.checked); mark(); paintStatus(); });
          var mins = HT.el("input.input.rb-min", { type: "number", min: "5", step: "5", value: p.minutes || 60, "aria-label": r.name + " " + t("minuten") });
          mins.addEventListener("change", function () { var v = Math.round(Number(mins.value)); if (v >= 5) { ensure(); p.minutes = v; mark(); } else mins.value = p.minutes; });
          var opts = HT.el("div.rp-opts");
          r.options.forEach(function (o) {
            var inp = HT.el("input.input.rb-money", { inputmode: "decimal", value: fmtNum(p[o.id]), placeholder: "—", "aria-label": r.name + " " + o.name });
            function tone() { inp.classList.toggle("is-empty", p.active !== false && typeof p[o.id] !== "number"); }
            inp.addEventListener("change", function () {
              var v = num(inp.value);
              if (inp.value.trim() && v === null) { inp.classList.add("bad"); return; }
              inp.classList.remove("bad"); ensure(); p[o.id] = v; inp.value = fmtNum(v); tone(); mark(); paintStatus();
            });
            tone();
            opts.appendChild(HT.el("label.rp-opt", null, [HT.el("span", { text: o.name, title: o.note || o.name }), HT.el("div.rb-euro", null, [HT.el("span", { text: "€" }), inp])]));
          });
          cardEl.append(
            HT.el("div.rp-rhead", null, [
              HT.el("span.rb-ico", { html: HT.icon("wrench", 16) }),
              HT.el("strong", { text: r.name }),
              HT.el("div.rb-dur", null, [mins, HT.el("small", { text: t("min") })]),
              HT.el("label.rb-switch", { title: t("Online") }, [on, HT.el("i")])
            ]),
            opts
          );
          list.appendChild(cardEl);
        });
        wrap.appendChild(HT.el("section.card.rp-prices", null, [
          HT.el("div.card-head", null, [HT.el("div", null, [HT.el("h3", { text: t("Prijzen") }), HT.el("p.hint", { text: t("Leeg = niet aangeboden. Alles leeg = ‘Prijs op aanvraag’. Schakelaar uit = niet tonen voor dit model.") })])]),
          list
        ]));

        /* Bulk change (folded) */
        var pct = HT.el("input.input", { type: "number", step: "1", value: "5", "aria-label": t("Percentage") });
        var scope = HT.el("select.input", { "aria-label": t("Toepassen op") }, [["model", "Dit model"], ["brand", "Alle " + m.brand + "-modellen"], ["all", "Alle modellen"]].map(function (o) { return HT.el("option", { value: o[0], text: t(o[1]) }); }));
        var round = HT.el("input", { type: "checkbox" });
        var apply = HT.el("button.btn.btn-sm", { type: "button", text: t("Toepassen"), onclick: function () {
          var pv = Number(pct.value); if (!isFinite(pv) || !pv || Math.abs(pv) > 90) { pct.focus(); return; }
          var set = scope.value === "model" ? [m] : scope.value === "brand" ? data.models.filter(function (x) { return x.brand === m.brand; }) : data.models;
          var n = bump(set, pv, round.checked); mark(); d.close(); openModel(m);
          HT.toast(n + " " + t("prijzen aangepast. Vergeet niet op te slaan."), "ok");
        } });
        wrap.appendChild(HT.el("details.card.rp-more", null, [
          HT.el("summary", { text: t("Prijzen in één keer aanpassen") }),
          HT.el("div.rb-bulk", null, [HT.el("div.rb-pct", null, [pct, HT.el("b", { text: "%" })]), scope, HT.el("label.rb-round", null, [round, HT.el("span", { text: t("afronden op hele euro’s eindigend op 9") })]), apply])
        ]));

        var del = HT.el("button.btn.btn-danger", { type: "button", html: HT.icon("trash", 15) + "<span>" + esc(t("Model verwijderen")) + "</span>", onclick: function () {
          if (!confirmInline(del, t("Zeker weten? Klik nog een keer"))) return;
          data.models = data.models.filter(function (x) { return x !== m; }); mark(); d.close();
          HT.toast(t("Model verwijderd. Vergeet niet op te slaan."), "ok");
        } });
        wrap.appendChild(HT.el("div.rp-foot", null, [del, HT.el("button.btn.btn-primary", { type: "button", text: t("Klaar"), onclick: function () { d.close(); } })]));
      }

      /* ---- Prijsaanpassing ---- */
      function paintAdjust() {
        var card = HT.el("section.card.rb-adjust");
        var pctIn = HT.el("input.input", { type: "number", step: "1", min: "-50", max: "100", value: String(data.adjustPercent || 0), "aria-label": t("Prijsaanpassing in procent") });
        var example = HT.el("small.rb-adjust-ex");
        function sync() {
          var v = Number(String(pctIn.value).replace(",", "."));
          v = isFinite(v) ? Math.max(-50, Math.min(100, Math.round(v * 10) / 10)) : 0;
          data.adjustPercent = v;
          example.textContent = v ? t("Voorbeeld") + ": € 100 → € " + Math.round(100 * (1 + v / 100)) + " " + t("voor de klant") : t("Klanten zien precies de ingevulde prijzen.");
        }
        pctIn.addEventListener("input", function () { sync(); save.mark(); });
        sync();
        card.append(
          HT.el("div.rb-adjust-text", null, [HT.el("h3", { text: t("Prijsaanpassing voor alle reparaties") }), HT.el("p.hint", { text: t("Verhoog of verlaag alle reparatieprijzen tegelijk. De prijzen hieronder blijven zoals ingevuld; klanten zien de aangepaste prijs (afgerond op hele euro’s).") })]),
          HT.el("div.rb-adjust-ctl", null, [HT.el("div.rb-pct", null, [pctIn, HT.el("b", { text: "%" })]), example])
        );
        body.appendChild(card);
      }

      function paintRepairs() {
        repairsCard.textContent = "";
        repairsCard.appendChild(HT.el("div.card-head", null, [HT.el("div", null, [HT.el("h3", { text: t("Reparatiesoorten en opties") }), HT.el("p.hint", { text: t("Geef elke reparatie 1 tot 4 opties, bijv. drie soorten schermen. Zoekwoorden bepalen wat de slimme zoekbalk herkent.") })]),
          HT.el("button.btn.btn-sm", { type: "button", html: HT.icon("plus", 15) + "<span>" + esc(t("Reparatie toevoegen")) + "</span>", onclick: function () {
            var n = t("Nieuwe reparatie"), id = slug(n), k = 2; while (data.repairs.some(function (r) { return r.id === id; })) id = slug(n) + "-" + k++;
            data.repairs.push({ id: id, name: n, icon: "wrench", keywords: [], options: [{ id: "standaard", name: "Standaard", note: "" }] }); save.mark(); paintAll();
            var blocks = repairsCard.querySelectorAll(".rb-rblock input.input"); if (blocks.length) { var last = repairsCard.querySelectorAll(".rb-rblock"); last[last.length - 1].querySelector("input").select(); }
          } })]));
        var rows = HT.el("div.rb-rlist");
        data.repairs.forEach(function (r, i) {
          var name = HT.el("input.input", { value: r.name, "aria-label": t("Naam") });
          name.addEventListener("change", function () { if (name.value.trim()) { r.name = name.value.trim(); save.mark(); paintMain(); } });
          var ico = HT.el("select.input", { "aria-label": t("Icoon") }, ICONS.map(function (o) { return HT.el("option", { value: o[0], text: t(o[1]), selected: r.icon === o[0] }); }));
          ico.addEventListener("change", function () { r.icon = ico.value; save.mark(); });
          var grp = HT.el("select.input", { "aria-label": t("Groep") }, GROUPS.map(function (o) { return HT.el("option", { value: o[0], text: t(o[1]), selected: (r.group || "top") === o[0] }); }));
          grp.addEventListener("change", function () { r.group = grp.value; save.mark(); });
          var desc = HT.el("input.input", { value: r.description || "", maxlength: 90, placeholder: t("Korte omschrijving, bijv. Barst, strepen of touch werkt niet"), "aria-label": t("Omschrijving") });
          desc.addEventListener("change", function () { r.description = desc.value.trim(); save.mark(); });
          var kw = HT.el("input.input", { value: r.keywords.join(", "), placeholder: t("zoekwoorden, gescheiden door komma’s"), "aria-label": t("Zoekwoorden") });
          kw.addEventListener("change", function () { r.keywords = kw.value.split(",").map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean).slice(0, 30); save.mark(); });
          var up = HT.el("button.icon-btn", { type: "button", title: t("Omhoog"), "aria-label": t("Omhoog"), html: "↑", disabled: i === 0, onclick: function () { data.repairs.splice(i - 1, 0, data.repairs.splice(i, 1)[0]); save.mark(); paintAll(); } });
          var del = HT.el("button.icon-btn", { type: "button", title: t("Verwijderen"), "aria-label": t("Verwijderen"), html: HT.icon("trash", 16), onclick: function () {
            if (!confirmInline(del, "?")) return;
            data.repairs.splice(i, 1); data.models.forEach(function (m) { delete m.prices[r.id]; }); save.mark(); paintAll();
          } });

          var optBox = HT.el("div.rb-optlist");
          r.options.forEach(function (o, oi) {
            var on = HT.el("input.input", { value: o.name, maxlength: 30, "aria-label": t("Naam optie") });
            on.addEventListener("change", function () { if (on.value.trim()) { o.name = on.value.trim(); save.mark(); paintMain(); } else on.value = o.name; });
            var note = HT.el("input.input", { value: o.note || "", maxlength: 120, placeholder: t("Korte uitleg (optioneel)"), "aria-label": t("Uitleg") });
            note.addEventListener("change", function () { o.note = note.value.trim(); save.mark(); });
            var badge = HT.el("input.input", { value: o.badge || "", maxlength: 24, placeholder: t("Label, bijv. Meest gekozen"), "aria-label": t("Label") });
            badge.addEventListener("change", function () { o.badge = badge.value.trim(); save.mark(); });
            var war = HT.el("input.input", { value: o.warranty || "", maxlength: 30, placeholder: t("Garantie, bijv. 12 mnd garantie"), "aria-label": t("Garantie") });
            war.addEventListener("change", function () { o.warranty = war.value.trim(); save.mark(); });
            var rec = HT.el("input", { type: "radio", name: "rec-" + r.id, "aria-label": t("Standaard gekozen") });
            rec.checked = !!o.recommended;
            rec.addEventListener("change", function () { r.options.forEach(function (x) { x.recommended = x === o; }); save.mark(); });
            var rm = HT.el("button.icon-btn", { type: "button", title: t("Optie verwijderen"), "aria-label": t("Optie verwijderen"), html: HT.icon("close", 15), disabled: r.options.length === 1, onclick: function () {
              if (!confirmInline(rm, "?")) return;
              r.options.splice(oi, 1); data.models.forEach(function (m) { if (m.prices[r.id]) delete m.prices[r.id][o.id]; }); save.mark(); paintAll();
            } });
            optBox.appendChild(HT.el("div.rb-optrow.rb-optrow-x", null, [HT.el("span.rb-optnum", { text: String(oi + 1) }), on, note, badge, war, HT.el("label.rb-rec", { title: t("Standaard gekozen") }, [rec, HT.el("span", { text: t("Standaard") })]), rm]));
          });
          if (r.options.length < 4) optBox.appendChild(HT.el("button.btn.btn-sm.rb-addopt", { type: "button", html: HT.icon("plus", 14) + "<span>" + esc(t("Optie toevoegen")) + "</span>", onclick: function () {
            var n = t("Nieuwe optie"); r.options.push({ id: optionId(r, n + "-" + (r.options.length + 1)), name: n, note: "" }); save.mark(); paintAll();
          } }));
          rows.appendChild(HT.el("div.rb-rblock", null, [HT.el("div.rb-rrow", null, [name, ico, grp, kw, HT.el("div.rb-racts", null, [up, del])]), desc, optBox]));
        });
        repairsCard.appendChild(rows);
      }


      HT.api(API).then(function (r) {
        data = r.repairPrices;
        var sale = fetch("/api/site?view=devices", { headers: { Accept: "application/json" } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
          ((d && d.phones) || []).forEach(function (p) {
            var g = p && p.colorGalleryImages, img = "";
            if (g && typeof g === "object") Object.keys(g).some(function (k) { var a = g[k]; if (Array.isArray(a) && typeof a[0] === "string" && a[0].indexOf("/api/") === 0) { img = a[0]; return true; } return false; });
            var key = normName(p && p.name);
            if (img && key && !saleImgs[key]) saleImgs[key] = img;
          });
        }).catch(function () {});
        return Promise.all([HT.api(IMG_API).then(function (x) { images = (x && x.images) || {}; }, function () { images = {}; }), sale]);
      }).then(function () { paintTab(); })
        .catch(function (e) { loadError(view, e); });
    }
  };

  /* ============ Agenda & werkgebied ============ */
  HT.pages.repairAgenda = {
    render: function (view) {
      var data = null;
      var save = saver(view, function () { return { repairAgenda: data.repairAgenda, repairCoverage: data.repairCoverage, repairShipping: data.repairShipping }; }, paintUpcoming);
      var preview = HT.el("a.btn", { href: "/repair.html#reparatie-boeken", target: "_blank", rel: "noopener", html: HT.icon("ext", 16) + "<span>" + esc(t("Bekijk op de site")) + "</span>" });
      head(view, "Agenda en werkgebied", "Bepaalt welke dagen en tijden klanten kunnen kiezen voor reparatie aan huis, en waar we komen.", [preview, save.el]);
      var grid = HT.el("div.rb-agenda"), colA = HT.el("div.rb-col"), colB = HT.el("div.rb-col");
      grid.append(colA, colB); view.appendChild(grid);
      var hours = HT.el("section.card"), slots = HT.el("section.card"), closed = HT.el("section.card"), area = HT.el("section.card"), upcoming = HT.el("section.card"), ship = HT.el("section.card");
      colA.append(hours, slots, upcoming); colB.append(ship, closed, area);

      /* Half-hour steps, shown in 24h format whatever the browser locale is. */
      function timeSelect(value, label, disabled) {
        var opts = [];
        for (var m = 5 * 60; m <= 23 * 60 + 30; m += 30) {
          var v = String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
          opts.push(v);
        }
        if (opts.indexOf(value) === -1) { opts.push(value); opts.sort(); }
        return HT.el("select.input.rb-time", { "aria-label": label, disabled: disabled }, opts.map(function (v) { return HT.el("option", { value: v, text: v, selected: v === value }); }));
      }
      function toMin(v) { var p = String(v).split(":"); return Number(p[0]) * 60 + Number(p[1]); }
      function count(day) { var a = data.repairAgenda; return day.open ? Math.max(0, Math.floor((toMin(day.to) - toMin(day.from)) / a.slotMinutes)) : 0; }

      function paintHours() {
        var a = data.repairAgenda;
        hours.textContent = "";
        hours.appendChild(HT.el("div.card-head", null, [HT.el("h3", { text: t("Werktijden") }), HT.el("small.hint", { text: t("Per dag aan of uit") })]));
        DAYS.forEach(function (d) {
          var day = a.days[d[0]];
          var on = HT.el("input", { type: "checkbox", checked: day.open, "aria-label": t(d[1]) + " " + t("open") });
          var from = timeSelect(day.from, t(d[1]) + " " + t("van"), !day.open);
          var to = timeSelect(day.to, t(d[1]) + " " + t("tot"), !day.open);
          var info = HT.el("small.rb-slotcount");
          function upd() { info.textContent = day.open ? count(day) + " " + t("tijden") : t("Gesloten"); }
          on.addEventListener("change", function () { day.open = on.checked; from.disabled = to.disabled = !day.open; upd(); save.mark(); });
          [from, to].forEach(function (inp) {
            inp.addEventListener("change", function () {
              if (!inp.value || toMin(to.value) <= toMin(from.value)) { inp.classList.add("bad"); HT.toast(t("De eindtijd moet na de begintijd liggen."), "bad"); return; }
              from.classList.remove("bad"); to.classList.remove("bad"); day.from = from.value; day.to = to.value; upd(); save.mark();
            });
          });
          upd();
          hours.appendChild(HT.el("div.rb-day" + (day.open ? "" : ".off"), null, [HT.el("label.rb-switch", null, [on, HT.el("i")]), HT.el("strong", { text: t(d[1]) }), HT.el("div.rb-range", null, [from, HT.el("span", { text: t("tot") }), to]), info]));
          on.addEventListener("change", function () { on.closest(".rb-day").classList.toggle("off", !day.open); });
        });
      }

      function paintSlots() {
        var a = data.repairAgenda;
        slots.textContent = "";
        slots.appendChild(HT.el("div.card-head", null, [HT.el("h3", { text: t("Afspraken") })]));
        var len = HT.el("select.input", null, [30, 45, 60, 90, 120].map(function (n) { return HT.el("option", { value: n, text: n + " " + t("minuten"), selected: a.slotMinutes === n }); }));
        len.addEventListener("change", function () { a.slotMinutes = Number(len.value); save.mark(); paintHours(); });
        var lead = HT.el("select.input", null, [0, 1, 2, 3, 4, 6, 12, 24, 48].map(function (n) { return HT.el("option", { value: n, text: n === 0 ? t("Direct") : n + " " + t(n === 1 ? "uur" : "uur"), selected: a.leadHours === n }); }));
        lead.addEventListener("change", function () { a.leadHours = Number(lead.value); save.mark(); });
        var hz = HT.el("select.input", null, [7, 14, 21, 30, 45, 60].map(function (n) { return HT.el("option", { value: n, text: n + " " + t("dagen"), selected: a.horizonDays === n }); }));
        hz.addEventListener("change", function () { a.horizonDays = Number(hz.value); save.mark(); });
        slots.appendChild(HT.el("div.rb-three", null, [
          HT.el("label.field", null, [HT.el("span", { text: t("Duur per afspraak") }), len]),
          HT.el("label.field", null, [HT.el("span", { text: t("Minimaal vooraf boeken") }), lead]),
          HT.el("label.field", null, [HT.el("span", { text: t("Vooruit boekbaar") }), hz])
        ]));
        slots.appendChild(HT.el("p.hint", { text: t("Per tijdslot kan één afspraak worden geboekt. Een geboekte tijd verdwijnt direct voor andere klanten.") }));
      }

      function paintClosed() {
        var a = data.repairAgenda;
        closed.textContent = "";
        closed.appendChild(HT.el("div.card-head", null, [HT.el("h3", { text: t("Gesloten dagen") }), HT.el("small.hint", { text: t("Vakantie en feestdagen") })]));
        var date = HT.el("input.input", { type: "date", "aria-label": t("Datum") });
        var label = HT.el("input.input", { placeholder: t("Omschrijving (bijv. Kerst)"), maxlength: 60, "aria-label": t("Omschrijving") });
        var add = HT.el("button.btn", { type: "button", html: HT.icon("plus", 15) + "<span>" + esc(t("Toevoegen")) + "</span>", onclick: function () {
          if (!date.value) { date.focus(); return; }
          if (a.closed.some(function (c) { return c.date === date.value; })) { HT.toast(t("Deze dag staat er al in."), "bad"); return; }
          a.closed.push({ date: date.value, label: label.value.trim() }); a.closed.sort(function (x, y) { return x.date < y.date ? -1 : 1; });
          save.mark(); paintClosed();
        } });
        closed.appendChild(HT.el("div.rb-addrow", null, [date, label, add]));
        var today = new Date().toISOString().slice(0, 10);
        var list = HT.el("div.rb-closed");
        var upcomingDays = a.closed.filter(function (c) { return c.date >= today; });
        if (!upcomingDays.length) list.appendChild(HT.el("p.empty", { text: t("Geen gesloten dagen gepland.") }));
        upcomingDays.forEach(function (c) {
          list.appendChild(HT.el("div.rb-closed-item", null, [
            HT.el("span", { html: HT.icon("calendar", 16) }),
            HT.el("strong", { text: HT.day(c.date) }), HT.el("span.rb-muted", { text: c.label || "" }),
            HT.el("button.icon-btn", { type: "button", title: t("Verwijderen"), "aria-label": t("Verwijderen"), html: HT.icon("trash", 15), onclick: function () { a.closed = a.closed.filter(function (x) { return x !== c; }); save.mark(); paintClosed(); } })
          ]));
        });
        closed.appendChild(list);
      }

      function paintArea() {
        var areas = data.repairCoverage;
        area.textContent = "";
        area.appendChild(HT.el("div.card-head", null, [HT.el("div", null, [HT.el("h3", { text: t("Werkgebied aan huis") }), HT.el("p.hint", { text: t("Plaatsnaam is genoeg: een adres in die plaats komt automatisch in aanmerking. Losse postcodes (1234AB) kun je extra toevoegen. Buiten het gebied biedt de site ‘Opsturen’ aan.") })]),
          HT.el("button.btn.btn-sm", { type: "button", html: HT.icon("plus", 15) + "<span>" + esc(t("Plaats toevoegen")) + "</span>", onclick: function () { areas.push({ id: "area-" + Date.now(), name: "", postcodes: [], active: true }); save.mark(); paintArea(); var ins = area.querySelectorAll(".rb-area input.input"); if (ins.length) ins[ins.length - 1].focus(); } })]));
        var list = HT.el("div.rb-areas");
        if (!areas.length) list.appendChild(HT.el("p.empty", { text: t("Nog geen werkgebied: reparatie aan huis is dan nergens beschikbaar.") }));
        areas.forEach(function (ar, i) {
          var name = HT.el("input.input", { value: ar.name, placeholder: t("Plaatsnaam, bijv. Rotterdam"), "aria-label": t("Plaats") });
          name.addEventListener("change", function () { ar.name = name.value.trim(); save.mark(); });
          var pcs = HT.el("input.input", { value: (ar.postcodes || []).join(", "), placeholder: t("Extra postcodes (optioneel)"), "aria-label": t("Postcodes") });
          pcs.addEventListener("change", function () {
            ar.postcodes = pcs.value.toUpperCase().split(/[,\s]+/).join(" ").match(/[1-9]\d{3}\s?[A-Z]{2}/g) || [];
            ar.postcodes = ar.postcodes.map(function (p) { return p.replace(/\s/g, ""); });
            pcs.value = ar.postcodes.join(", "); save.mark();
          });
          var on = HT.el("input", { type: "checkbox", checked: ar.active !== false, "aria-label": t("Actief") });
          on.addEventListener("change", function () { ar.active = on.checked; save.mark(); });
          list.appendChild(HT.el("div.rb-area", null, [HT.el("label.rb-switch", null, [on, HT.el("i")]), name, pcs,
            HT.el("button.icon-btn", { type: "button", title: t("Verwijderen"), "aria-label": t("Verwijderen"), html: HT.icon("trash", 15), onclick: function () { areas.splice(i, 1); save.mark(); paintArea(); } })]));
        });
        area.appendChild(list);
      }

      /* Address and steps a customer gets after choosing "Opsturen". */
      function paintShipping() {
        var sh = data.repairShipping;
        ship.textContent = "";
        var pill = HT.el("span");
        function paintPill() {
          var ok = ["name", "street", "postcode", "city"].every(function (k) { return String(sh[k] || "").trim(); });
          pill.innerHTML = HT.pill(ok ? "Ingesteld" : "Nog invullen", ok ? "ok" : "warn");
        }
        paintPill();
        ship.appendChild(HT.el("div.card-head", null, [HT.el("div", null, [HT.el("h3", { text: t("Opsturen: verzendadres") }),
          HT.el("p.hint", { text: t("De klant ziet dit direct na een aanmelding met ‘Opsturen’ en krijgt het in de bevestigingsmail. Het staat niet openbaar op de site.") })]),
          pill]));
        function inp(key, label, ph, max) {
          var i = HT.el("input.input", { value: sh[key] || "", placeholder: ph, maxlength: max });
          i.addEventListener("input", function () { sh[key] = i.value; save.mark(); paintPill(); });
          return HT.el("label.field", null, [HT.el("span", { text: t(label) }), i]);
        }
        var steps = HT.el("textarea.input.rb-steps", { rows: 6, placeholder: t("Eén stap per regel") });
        steps.value = (sh.steps || []).join("\n");
        steps.addEventListener("input", function () { sh.steps = steps.value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 8); save.mark(); });
        var note = HT.el("textarea.input.rb-steps", { rows: 2, maxlength: 300, placeholder: t("Bijv. openingstijden of ‘niet aangetekend versturen’ (optioneel)") });
        note.value = sh.note || "";
        note.addEventListener("input", function () { sh.note = note.value; save.mark(); });
        ship.append(
          HT.el("div.rb-ship", null, [inp("name", "Naam op het pakket", "HOMS TECH Reparaties", 80), inp("street", "Straat en huisnummer", "Voorbeeldstraat 1", 120),
            inp("postcode", "Postcode", "1234 AB", 10), inp("city", "Plaats", "Rotterdam", 80)]),
          HT.el("label.field", null, [HT.el("span", { text: t("Stappen voor de klant") }), steps]),
          HT.el("label.field", null, [HT.el("span", { text: t("Extra opmerking") }), note])
        );
      }

      function paintUpcoming() {
        upcoming.textContent = "";
        upcoming.appendChild(HT.el("div.card-head", null, [HT.el("h3", { text: t("Komende afspraken aan huis") }), HT.el("a.btn.btn-sm", { href: "#/repairs", text: t("Alle reparaties") })]));
        var box = HT.el("div.rb-appts", null, [HT.el("p.empty", { text: t("Laden…") })]);
        upcoming.appendChild(box);
        if (!HT.can("orders.view")) { box.textContent = ""; return; }
        HT.api("/api/admin/orders").then(function (r) {
          var today = new Date().toISOString().slice(0, 10);
          var list = (r.orders || r || []).filter(function (o) { return o.appointment_date && o.appointment_date >= today && o.status !== "Geannuleerd"; })
            .sort(function (a, b) { return (a.appointment_date + a.appointment_time) < (b.appointment_date + b.appointment_time) ? -1 : 1; }).slice(0, 12);
          box.textContent = "";
          if (!list.length) { box.appendChild(HT.el("p.empty", { text: t("Geen geplande afspraken.") })); return; }
          list.forEach(function (o) {
            box.appendChild(HT.el("a.rb-appt", { href: "#/repairs?id=" + o.id }, [
              HT.el("div.rb-when", null, [HT.el("strong", { text: HT.day(o.appointment_date) }), HT.el("small", { text: o.appointment_time || "" })]),
              HT.el("div", null, [HT.el("strong", { text: o.name || "—" }), HT.el("small", { text: o.service_name || "" })]),
              HT.el("span", { html: HT.pill(o.status || "Nieuw", HT.statusTone(o.status)) })
            ]));
          });
        }).catch(function () { box.textContent = ""; box.appendChild(HT.el("p.empty", { text: t("Afspraken konden niet worden geladen.") })); });
      }

      HT.api(API).then(function (r) {
        data = r;
        paintHours(); paintSlots(); paintClosed(); paintArea(); paintShipping(); paintUpcoming();
      }).catch(function (e) { loadError(view, e); });
    }
  };
})();
