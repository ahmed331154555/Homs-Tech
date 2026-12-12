/* HOMS TECH repair booking: smart search + 4-step wizard.
 * Data: /api/repair/catalog (prices), /api/repair/slots (agenda),
 *       /api/repair/coverage (werkgebied), PDOK (address from postcode).
 * Submits to /api/orders; the server recomputes the price. */
(function () {
  "use strict";

  var mount = document.getElementById("repairBooking");
  if (!mount) return;
  var Search = window.HomsRepairSearch;

  /* ---------- helpers ---------- */
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var euroFmt = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" });
  /* Compact like a price tag: "€129", or "€129,50" when there are cents. */
  function euro(n) { return Math.round(n * 100) % 100 ? euroFmt.format(n).replace(/\s/g, "") : "€" + Math.round(n); }
  var dayFmt = new Intl.DateTimeFormat("nl-NL", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  var longDayFmt = new Intl.DateTimeFormat("nl-NL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  function dayLabel(iso, long) { return (long ? longDayFmt : dayFmt).format(new Date(iso + "T12:00:00Z")); }
  function minutesLabel(m) { return m >= 60 ? (m % 60 ? Math.floor(m / 60) + " u " + (m % 60) + " min" : (m / 60) + " uur") : m + " min"; }

  var ICONS = {
    screen: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10 18.5h4"/><path d="m9 7 6 6"/>',
    battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10.5v3"/><path d="M7 10v4M10.5 10v4"/>',
    plug: '<path d="M9 2v5M15 2v5"/><path d="M6 7h12v4a6 6 0 0 1-12 0V7z"/><path d="M12 17v5"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
    back: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><rect x="8.5" y="5" width="4" height="4" rx="1"/>',
    code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
    wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.3-.6-.6-2.3z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    home: '<path d="m3 11 9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    box: '<path d="m3 7 9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    phone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    tablet: '<rect x="4" y="2.5" width="16" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6"/><path d="M12 17.5h.01"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
    chev: '<path d="m6 15 6-6 6 6"/>',
    audio: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    buttons: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M19.5 7v3M19.5 12v2"/>',
    face: '<path d="M4 8V6.2A2.2 2.2 0 0 1 6.2 4H8M16 4h1.8A2.2 2.2 0 0 1 20 6.2V8M20 16v1.8a2.2 2.2 0 0 1-2.2 2.2H16M8 20H6.2A2.2 2.2 0 0 1 4 17.8V16"/><path d="M9 9.5v1M15 9.5v1M9.5 15.5a4 4 0 0 0 5 0"/>',
    finger: '<path d="M7 11a5 5 0 0 1 10 0v2M12 11v4c0 2 .5 4 1.5 5.5M9.5 21C8.5 19 8 17 8 14.5V11M16.5 16c0 1.6-.2 3-.7 4.3M4.5 9a8 8 0 0 1 15 0"/>',
    water: '<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/>',
    software: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v4.5h-4.5"/>',
    spark: '<path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8z"/><path d="M18.5 16.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>'
  };
  function icon(name, size) {
    return '<svg class="rw-i" width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.wrench) + "</svg>";
  }

  /* ---------- state ---------- */
  var catalog = null, schedule = null, scheduleLoading = false;
  var S = {
    step: 1, type: "telefoon", brand: "Apple", modelId: "", customDevice: "", modelFilter: "",
    selection: {}, diagnose: false, pendingRepairs: [], groups: {},
    method: "home", postcode: "", houseNumber: "", street: "", city: "",
    address: "idle", covered: null, manualAddress: false,
    date: "", time: "",
    name: "", phone: "", email: "", notes: "", consent: false,
    sending: false, done: null, error: ""
  };

  function model() {
    if (S.modelId === "overig") return { id: "overig", brand: "", name: S.customDevice || "Ander toestel", prices: {} };
    return catalog && catalog.models.filter(function (m) { return m.id === S.modelId; })[0] || null;
  }
  function repairById(id) { return catalog.repairs.filter(function (r) { return r.id === id; })[0]; }
  function priceOf(m, rid, quality) {
    var p = m && m.prices[rid];
    return p && typeof p[quality] === "number" ? p[quality] : null;
  }
  /* Each repair has its own choices (e.g. three screen types); only the
   * ones with a price for this model are offered. */
  function optionsOf(rid) { var r = repairById(rid); return r ? r.options || [] : []; }
  function pricedOptions(m, rid) {
    return optionsOf(rid).filter(function (o) { return priceOf(m, rid, o.id) !== null; });
  }
  function defaultQuality(m, rid) {
    var priced = pricedOptions(m, rid), all = optionsOf(rid);
    var rec = priced.filter(function (o) { return o.recommended; })[0];
    return rec ? rec.id : priced.length ? priced[0].id : all.length ? all[0].id : "";
  }
  function badgeTone(o) {
    if (o.recommended) return "hot";
    return /laag|voordelig|goedkoop|budget/i.test(o.badge || "") ? "low" : "info";
  }
  function fromPrice(m, rid) {
    var list = pricedOptions(m, rid).map(function (o) { return priceOf(m, rid, o.id); });
    return list.length ? Math.min.apply(null, list) : null;
  }
  function optionName(rid, id) {
    var o = optionsOf(rid).filter(function (x) { return x.id === id; })[0];
    return o ? o.name : "";
  }
  /* "standaard" is a single fixed price: no quality name to show. */
  function qualityLabel(rid, id) { return id && id !== "standaard" ? optionName(rid, id) : ""; }
  function picked() { return Object.keys(S.selection); }
  function quote() {
    var m = model(), items = [], total = 0, complete = true, minutes = 0;
    if (S.diagnose) return { items: [{ name: "Diagnose", quality: "", price: null }], total: 0, complete: false, minutes: 0, diagnose: true };
    picked().forEach(function (rid) {
      var r = repairById(rid); if (!r) return;
      var q = S.selection[rid], price = priceOf(m, rid, q);
      if (price === null) complete = false; else total += price;
      minutes += (m && m.prices[rid] && m.prices[rid].minutes) || 0;
      items.push({ id: rid, name: r.name, quality: price === null ? "" : q, price: price });
    });
    return { items: items, total: total, complete: complete && items.length > 0, minutes: minutes };
  }
  function brands() {
    var seen = {}, list = [];
    catalog.models.forEach(function (m) { if (m.type === S.type && !seen[m.brand]) { seen[m.brand] = 1; list.push(m.brand); } });
    return list;
  }
  function stepReady(n) {
    if (n === 1) return !!S.modelId && (S.modelId !== "overig" || S.customDevice.trim().length >= 2);
    if (n === 2) return S.diagnose || picked().length > 0;
    if (n === 3) {
      var addressOk = /^\d{4}\s?[A-Za-z]{2}$/.test(S.postcode.trim()) && S.houseNumber.trim() && S.street.trim() && S.city.trim();
      if (S.method === "send") return !!addressOk;
      return !!addressOk && S.covered === true && !!S.date && !!S.time;
    }
    return true;
  }

  /* ---------- data ---------- */
  function loadCatalog() {
    return fetch("/api/repair/catalog", { headers: { Accept: "application/json" }, credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (data) { catalog = data; loadSaleImages(); });
  }
  /* Photos: an uploaded model photo wins; otherwise reuse the photo of the
   * same phone from the "Telefoons" catalogue; otherwise a neutral icon. */
  var saleImages = {};
  function normName(v) { return String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, ""); }
  function loadSaleImages() {
    if (!catalog || !catalog.models.some(function (m) { return !m.image; })) return;
    fetch("/api/site?view=devices", { headers: { Accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var found = false;
        ((d && d.phones) || []).forEach(function (p) {
          var g = p && p.colorGalleryImages, img = "";
          if (g && typeof g === "object") Object.keys(g).some(function (k) { var a = g[k]; if (Array.isArray(a) && typeof a[0] === "string" && /^\/api\//.test(a[0])) { img = a[0]; return true; } return false; });
          var key = normName(p && p.name);
          if (img && key && !saleImages[key]) { saleImages[key] = img; found = true; }
        });
        if (found && S.step === 1 && mount) render();
      })
      .catch(function () {});
  }
  function modelImage(m) { return (m && (m.image || saleImages[normName(m.name)])) || ""; }
  function modelThumb(m, size) {
    var src = modelImage(m);
    return src ? '<img src="' + esc(src) + '" alt="" loading="lazy" decoding="async" width="' + size + '" height="' + size + '">' : icon(m && m.type === "tablet" ? "tablet" : "phone", Math.round(size / 3));
  }
  function loadSchedule(force) {
    if ((schedule && !force) || scheduleLoading) return Promise.resolve(schedule);
    scheduleLoading = true;
    return fetch("/api/repair/slots?days=14", { headers: { Accept: "application/json" }, credentials: "same-origin", cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (data) { schedule = data; return data; })
      .catch(function () { schedule = { days: [], failed: true }; return schedule; })
      .then(function (d) { scheduleLoading = false; return d; });
  }
  function firstFree() {
    if (!schedule || !schedule.days) return null;
    for (var i = 0; i < schedule.days.length; i++) {
      var d = schedule.days[i];
      for (var j = 0; j < d.slots.length; j++) if (d.slots[j].free) return { date: d.date, time: d.slots[j].time };
    }
    return null;
  }

  /* Address from postcode + house number via PDOK (Kadaster), then werkgebied. */
  var addressSeq = 0;
  function lookupAddress() {
    var pc = S.postcode.replace(/\s+/g, "").toUpperCase(), nr = S.houseNumber.trim();
    var m = nr.match(/^(\d+)\s*-?\s*([A-Za-z0-9]*)$/);
    if (!/^[1-9]\d{3}[A-Z]{2}$/.test(pc) || !m) { S.address = "idle"; S.covered = null; paintAddress(); return; }
    var seq = ++addressSeq;
    S.address = "loading"; S.covered = null; paintAddress();
    var url = "https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?" + new URLSearchParams({
      q: "postcode:" + pc + " and huisnummer:" + m[1], fq: "type:adres", rows: "10",
      fl: "straatnaam,huisnummer,huisletter,huisnummertoevoeging,woonplaatsnaam"
    });
    fetch(url, { headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (data) {
        if (seq !== addressSeq) return;
        var docs = (data.response && data.response.docs) || [];
        var extra = (m[2] || "").toUpperCase();
        var hit = docs.filter(function (d) { return ((d.huisletter || "") + (d.huisnummertoevoeging || "")).toUpperCase() === extra; })[0] || docs[0];
        if (!hit) { S.address = "notfound"; S.manualAddress = true; paintAddress(); return; }
        S.street = hit.straatnaam || ""; S.city = hit.woonplaatsnaam || "";
        S.address = "found"; S.manualAddress = false;
        return checkCoverage(seq);
      })
      .catch(function () { if (seq !== addressSeq) return; S.address = "notfound"; S.manualAddress = true; paintAddress(); });
  }
  function checkCoverage(seq) {
    if (S.method !== "home") { paintAddress(); return Promise.resolve(); }
    var pc = S.postcode.replace(/\s+/g, "").toUpperCase();
    return fetch("/api/repair/coverage?postcode=" + encodeURIComponent(pc) + "&location=" + encodeURIComponent(S.city), { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) { if (seq !== undefined && seq !== addressSeq) return; S.covered = !!d.covered; paintAddress(); if (S.covered) loadSchedule().then(paintSlots); })
      .catch(function () { S.covered = null; paintAddress(); });
  }

  /* ---------- render ---------- */
  function stepHead(n, title, summary) {
    return '<div class="rw-step-head">' +
      '<span class="rw-num">' + (S.step > n ? icon("check", 16) : n) + "</span>" +
      '<div class="rw-step-title"><h3>' + title + "</h3>" + (S.step > n && summary ? '<p>' + summary + "</p>" : "") + "</div>" +
      (S.step > n ? '<button type="button" class="rw-link" data-goto="' + n + '">' + icon("edit", 15) + "Wijzig</button>" : "") +
      "</div>";
  }
  function card(n, title, summary, body) {
    var state = S.step === n ? "is-active" : S.step > n ? "is-done" : "is-locked";
    return '<section class="rw-step ' + state + '" data-step="' + n + '" aria-current="' + (S.step === n ? "step" : "false") + '">' +
      stepHead(n, title, summary) + (S.step === n ? '<div class="rw-step-body">' + body + "</div>" : "") + "</section>";
  }

  function step1() {
    var list = catalog.models.filter(function (m) { return m.type === S.type && (S.brand === "" || m.brand === S.brand); });
    var f = Search ? Search.norm(S.modelFilter) : S.modelFilter.toLowerCase();
    if (f) list = list.filter(function (m) { return Search.norm(m.name).indexOf(f) !== -1; });
    var html = '<div class="rw-tabs" role="tablist" aria-label="Soort toestel">' +
      [["telefoon", "Telefoon", "phone"], ["tablet", "Tablet", "tablet"]].map(function (t) {
        return '<button type="button" role="tab" aria-selected="' + (S.type === t[0]) + '" class="rw-tab' + (S.type === t[0] ? " on" : "") + '" data-type="' + t[0] + '">' + icon(t[2], 18) + t[1] + "</button>";
      }).join("") + "</div>";
    html += '<div class="rw-brands">' + brands().map(function (b) {
      return '<button type="button" class="rw-brand' + (S.brand === b && S.modelId !== "overig" ? " on" : "") + '" data-brand="' + esc(b) + '" aria-pressed="' + (S.brand === b) + '">' + esc(b) + "</button>";
    }).join("") + '<button type="button" class="rw-brand' + (S.modelId === "overig" ? " on" : "") + '" data-brand="__other">Ander merk</button></div>';
    if (S.modelId === "overig") {
      html += '<label class="rw-field"><span>Welk toestel heeft u?</span><input type="text" data-field="customDevice" maxlength="80" placeholder="Bijv. Xiaomi Redmi Note 12" value="' + esc(S.customDevice) + '" autocomplete="off"></label>' +
        '<p class="rw-hint">Voor dit toestel maken we na de diagnose een prijsvoorstel. U betaalt niets zonder akkoord.</p>';
    } else {
      html += '<div class="rw-filter">' + icon("search", 18) + '<input type="search" data-field="modelFilter" placeholder="Zoek uw model" aria-label="Zoek uw model" value="' + esc(S.modelFilter) + '"></div>';
      html += '<div class="rw-models">' + (list.length ? list.map(function (m) {
        return '<button type="button" class="rw-model rw-model-card' + (S.modelId === m.id ? " on" : "") + '" data-model="' + esc(m.id) + '" aria-pressed="' + (S.modelId === m.id) + '"><span class="rw-model-ph' + (modelImage(m) ? "" : " empty") + '">' + modelThumb(m, 120) + '</span><span class="rw-model-name">' + esc(m.name) + "</span></button>";
      }).join("") : '<p class="rw-empty">Geen model gevonden. Kies <b>Ander merk</b> en typ uw toestel.</p>') + "</div>";
    }
    html += actions(1);
    var m = model();
    return card(1, "Kies uw toestel", m ? esc(m.name) : "", html);
  }

  var GROUPS = [
    { id: "camera", title: "Camera", icon: "camera" },
    { id: "body", title: "Behuizing en knoppen", icon: "back" },
    { id: "audio", title: "Geluid", icon: "audio" },
    { id: "other", title: "Overige reparaties", icon: "wrench" },
    { id: "svc", title: "Onderzoek en service", icon: "search" }
  ];
  /* "Cameraglas vervangen" -> "cameraglas" for the folded group's subtitle. */
  function shortName(r, lower) {
    var n = r.name.replace(/ (vervangen|repareren|oplossen|behandelen)$/, "");
    return lower && !/^([A-Z]{2}|Face ID)/.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : n;
  }
  function repairRow(m, r, sub) {
    var on = !!S.selection[r.id], from = fromPrice(m, r.id);
    var choices = pricedOptions(m, r.id), both = choices.length > 1;
    var q = S.selection[r.id] || defaultQuality(m, r.id);
    var price = on ? priceOf(m, r.id, q) : from, label = qualityLabel(r.id, q);
    return '<div class="rw-repair' + (sub ? " rw-subrep" : "") + (on ? " on" : "") + '">' +
      '<button type="button" class="rw-repair-main" data-repair="' + r.id + '" aria-pressed="' + on + '">' +
      '<span class="rw-ico' + (sub ? " sm" : "") + '">' + icon(r.icon, sub ? 18 : 22) + "</span>" +
      '<span class="rw-repair-text"><b>' + esc(r.name) + "</b>" + (r.description ? '<small class="rw-desc">' + esc(r.description) + "</small>" : "") + "</span>" +
      '<span class="rw-price">' + (price === null ? "<small>Prijs op aanvraag</small>" : on && label ? "<small>" + esc(label) + "</small>" + euro(price) : (both ? "<small>vanaf</small>" : "") + euro(price)) + "</span>" +
      '<span class="rw-check">' + icon("check", 15) + "</span></button>" +
      (on && both ? '<div class="rw-quality rw-qcards" role="radiogroup" aria-label="Kies uw kwaliteit voor ' + esc(r.name) + '"><p class="rw-quality-label">Kies uw kwaliteit</p><div class="rw-qgrid">' + choices.map(function (ql) {
        return '<button type="button" role="radio" aria-checked="' + (q === ql.id) + '" class="rw-qcard' + (q === ql.id ? " on" : "") + '" data-quality="' + ql.id + '" data-for="' + r.id + '">' +
          '<span class="rw-qhead"><span class="rw-radio" aria-hidden="true"></span><b>' + esc(ql.name) + "</b></span>" +
          (ql.badge ? '<span class="rw-qbadge ' + badgeTone(ql) + '">' + esc(ql.badge) + "</span>" : "") +
          (ql.note ? '<span class="rw-qnote">' + esc(ql.note) + "</span>" : "") +
          '<span class="rw-qfoot">' + (ql.warranty ? '<span class="rw-qwar">' + icon("check", 13) + esc(ql.warranty) + "</span>" : "<span></span>") + '<span class="rw-q-price">' + euro(priceOf(m, r.id, ql.id)) + "</span></span></button>";
      }).join("") + "</div></div>" : "") +
      "</div>";
  }

  function step2() {
    var m = model(), html = "";
    if (S.modelId === "overig") html += '<p class="rw-hint">Prijzen voor ' + esc(m.name) + " volgen na de diagnose.</p>";
    // Offer the repairs this model has (priced or "op aanvraag"). A model
    // without any list (or "ander toestel") still shows the main repairs.
    var hasAny = m && catalog.repairs.some(function (r) { return m.prices[r.id]; });
    var offered = catalog.repairs.filter(function (r) { return hasAny ? !!m.prices[r.id] || S.selection[r.id] : (r.group || "top") === "top"; });
    var top = offered.filter(function (r) { return (r.group || "top") === "top"; });
    html += '<div class="rw-repairs">' + top.map(function (r) { return repairRow(m, r, false); }).join("") + "</div>";
    var groups = GROUPS.map(function (g) {
      var items = offered.filter(function (r) { return r.group === g.id; });
      return items.length ? { g: g, items: items } : null;
    }).filter(Boolean);
    if (groups.length) {
      html += '<p class="rw-other-h">Andere reparaties</p><div class="rw-groups">' + groups.map(function (x) {
        var open = x.g.id in S.groups ? S.groups[x.g.id] : x.items.some(function (r) { return S.selection[r.id]; });
        var prices = x.items.map(function (r) { return fromPrice(m, r.id); }).filter(function (v) { return v !== null; });
        var title = x.g.id === "camera" && x.items.some(function (r) { return r.id === "faceid"; }) ? "Camera en Face ID" : x.g.title;
        var n = x.items.filter(function (r) { return S.selection[r.id]; }).length;
        return '<div class="rw-grp' + (open ? " open" : "") + (n ? " has" : "") + '">' +
          '<button type="button" class="rw-grp-h" data-group="' + x.g.id + '" aria-expanded="' + open + '">' +
          '<span class="rw-ico">' + icon(x.g.icon, 22) + "</span>" +
          '<span class="rw-repair-text"><b>' + esc(title) + (n ? ' <em class="rw-grp-n">' + n + "</em>" : "") + '</b><small class="rw-desc">' + esc(x.items.map(function (r, i) { return shortName(r, i > 0); }).join(", ")) + "</small></span>" +
          '<span class="rw-price">' + (prices.length ? "<small>vanaf</small>" + euro(Math.min.apply(null, prices)) : "<small>Prijs op aanvraag</small>") + "</span>" +
          '<span class="rw-chev">' + icon("chev", 16) + "</span></button>" +
          (open ? '<div class="rw-grp-body">' + x.items.map(function (r) { return repairRow(m, r, true); }).join("") + "</div>" : "") +
          "</div>";
      }).join("") + "</div>";
    }
    var q = quote();
    if (!hasAny || !m.prices.onderzoek) {
      html += '<button type="button" class="rw-diagnose' + (S.diagnose ? " on" : "") + '" data-diagnose aria-pressed="' + S.diagnose + '">' +
        '<span class="rw-ico">' + icon("help", 22) + '</span><span class="rw-repair-text"><b>Weet u niet wat er kapot is?</b><small>Kies diagnose. We bekijken uw toestel en laten eerst weten wat de reparatie kost.</small></span><span class="rw-price"><small>Prijs na</small>diagnose</span><span class="rw-check">' + icon("check", 15) + "</span></button>";
    }
    html += '<div class="rw-eta">' + icon("clock", 18) + "<div><b>Verwachte duur</b><span>" +
      (q.minutes ? "Reken op ongeveer " + minutesLabel(q.minutes) + ". Wij laten u vooraf weten wanneer uw toestel klaar is." : "De meeste reparaties zijn binnen een uur klaar. Wij laten u vooraf weten wanneer uw toestel klaar is.") +
      "</span></div></div>";
    html += actions(2);
    return card(2, "Wat moet er gebeuren?", q.items.map(function (i) { return esc(i.name); }).join(", "), html);
  }

  function step3() {
    var html = '<div class="rw-methods">' +
      method("home", "home", "Aan huis", "Onze monteur komt bij u thuis of op uw werk.") +
      method("send", "box", "Opsturen", "Stuur uw toestel op. U krijgt per e-mail een verzendinstructie.") + "</div>";
    html += '<div class="rw-address">' +
      '<label class="rw-field"><span>Postcode</span><input type="text" data-field="postcode" inputmode="text" autocomplete="postal-code" maxlength="7" placeholder="1234 AB" value="' + esc(S.postcode) + '"></label>' +
      '<label class="rw-field"><span>Huisnummer</span><input type="text" data-field="houseNumber" autocomplete="address-line2" maxlength="10" placeholder="12 A" value="' + esc(S.houseNumber) + '"></label>' +
      "</div>" +
      '<div class="rw-manual" data-manual' + (S.manualAddress ? "" : " hidden") + ">" +
      '<label class="rw-field"><span>Straat</span><input type="text" data-field="street" autocomplete="address-line1" maxlength="120" value="' + esc(S.street) + '"></label>' +
      '<label class="rw-field"><span>Plaats</span><input type="text" data-field="city" autocomplete="address-level2" maxlength="80" value="' + esc(S.city) + '"></label></div>' +
      '<div class="rw-address-state" data-address-state aria-live="polite"></div>';
    if (S.method === "home") html += '<div class="rw-slots" data-slots></div>';
    else html += '<ol class="rw-send-steps"><li><b>Verzendadres</b> Na uw aanmelding ziet u direct waar u uw toestel naartoe stuurt. U krijgt het ook per e-mail.</li><li><b>Opsturen</b> U verstuurt het pakket zelf met track & trace. De verzendkosten zijn voor eigen rekening.</li><li><b>Reparatie</b> We laten weten wanneer uw toestel binnen is en wanneer het klaar is.</li><li><b>Terug naar u</b> We sturen uw toestel terug naar dit adres.</li></ol>';
    html += actions(3);
    var sum = S.method === "home" ? (S.date ? "Aan huis · " + dayLabel(S.date) + ", " + S.time.slice(0, 5) : "Aan huis") : "Opsturen";
    return card(3, "Waar en wanneer", esc(sum), html);
  }
  function method(id, ico, title, text) {
    return '<button type="button" class="rw-method' + (S.method === id ? " on" : "") + '" data-method="' + id + '" aria-pressed="' + (S.method === id) + '">' +
      '<span class="rw-ico">' + icon(ico, 22) + '</span><span class="rw-repair-text"><b>' + title + "</b><small>" + text + '</small></span><span class="rw-check">' + icon("check", 16) + "</span></button>";
  }

  function step4() {
    var html = '<div class="rw-form">' +
      field("name", "Naam", "text", "name", "Voor- en achternaam", 100) +
      field("phone", "Telefoon (WhatsApp)", "tel", "tel", "06 12345678", 30) +
      field("email", "E-mail", "email", "email", "naam@voorbeeld.nl", 120) +
      '<label class="rw-field rw-wide"><span>Opmerking <em>(optioneel)</em></span><textarea data-field="notes" rows="3" maxlength="1000" placeholder="Bijv. scherm gebarsten na een val, touch werkt nog">' + esc(S.notes) + "</textarea></label></div>" +
      '<label class="rw-consent"><input type="checkbox" data-field="consent"' + (S.consent ? " checked" : "") + '><span>Ik ga akkoord met de <a href="voorwaarden.html#reparaties" target="_blank" rel="noopener">voorwaarden</a> en het <a href="privacybeleid.html" target="_blank" rel="noopener">privacybeleid</a>.</span></label>' +
      '<div class="rw-error" data-error role="alert"' + (S.error ? "" : " hidden") + ">" + esc(S.error) + "</div>" +
      '<div class="rw-actions"><button type="button" class="rw-back" data-back>Terug</button>' +
      '<button type="button" class="rw-primary rw-confirm" data-submit' + (S.sending ? " disabled" : "") + ">" + icon("check", 18) + (S.sending ? "Bezig met versturen…" : S.method === "home" ? "Afspraak bevestigen" : "Reparatie aanmelden") + "</button></div>" +
      '<p class="rw-hint rw-center">U ontvangt direct een bevestiging per e-mail met uw ordernummer.</p>';
    return card(4, "Uw gegevens", "", html);
  }
  function field(name, label, type, auto, ph, max) {
    return '<label class="rw-field"><span>' + label + '</span><input type="' + type + '" data-field="' + name + '" autocomplete="' + auto + '" maxlength="' + max + '" placeholder="' + ph + '" value="' + esc(S[name]) + '"></label>';
  }

  function actions(n) {
    return '<div class="rw-actions">' + (n > 1 ? '<button type="button" class="rw-back" data-back>Terug</button>' : "<span></span>") +
      '<button type="button" class="rw-primary" data-next' + (stepReady(n) ? "" : " disabled") + ">Verder" + icon("arrow", 18) + "</button></div>";
  }

  function summary() {
    var m = model(), q = quote();
    var rows = (m && modelImage(m) ? '<div class="rw-sum-device"><span class="rw-sum-ph">' + modelThumb(m, 56) + "</span><div><small>Toestel</small><b>" + esc(m.name) + "</b></div></div>" : '<div class="rw-sum-row"><span>Toestel</span><b>' + (m ? esc(m.name) : "—") + "</b></div>");
    rows += q.items.length ? q.items.map(function (i) {
      return '<div class="rw-sum-row"><span>' + esc(i.name) + (qualityLabel(i.id, i.quality) ? " <em>" + esc(qualityLabel(i.id, i.quality)) + "</em>" : "") + "</span><b>" + (i.price === null ? (i.name === "Diagnose" ? "na diagnose" : "op aanvraag") : euro(i.price)) + "</b></div>";
    }).join("") : '<div class="rw-sum-row"><span>Reparatie</span><b>—</b></div>';
    if (S.step >= 3 || S.date) rows += '<div class="rw-sum-row"><span>' + (S.method === "home" ? "Afspraak" : "Methode") + "</span><b>" + (S.method === "home" ? (S.date ? esc(dayLabel(S.date) + ", " + S.time.slice(0, 5)) : "Aan huis") : "Opsturen") + "</b></div>";
    var total = q.diagnose ? "Na diagnose" : q.items.length ? (q.complete ? euro(q.total) : q.total ? "vanaf " + euro(q.total) : "Op aanvraag") : "—";
    return '<aside class="rw-summary" aria-label="Uw reparatie"><h3>Uw reparatie</h3>' + rows +
      '<div class="rw-total"><span>Totaal</span><b>' + total + "</b></div>" +
      (q.minutes ? '<p class="rw-hint">' + icon("clock", 14) + " Reparatietijd ca. " + minutesLabel(q.minutes) + "</p>" : "") +
      '<ul class="rw-usps"><li>' + icon("check", 15) + "Prijs vooraf duidelijk</li><li>" + icon("check", 15) + "Originele en hoogwaardige onderdelen</li><li>" + icon("check", 15) + "Status volgen met uw ordernummer</li></ul></aside>";
  }

  function mobileBar() {
    if (S.step > 3) return "";
    var q = quote();
    var total = q.diagnose ? "Na diagnose" : q.items.length ? (q.complete ? euro(q.total) : "Op aanvraag") : "";
    var titles = ["Kies uw toestel", "Wat moet er gebeuren?", "Waar en wanneer"];
    return '<div class="rw-bar"><div><small>Stap ' + S.step + " van 4" + (model() ? " · " + esc(model().name) : "") + "</small><b>" + (total || titles[S.step - 1]) + "</b></div>" +
      '<button type="button" class="rw-primary" data-next' + (stepReady(S.step) ? "" : " disabled") + ">Verder" + icon("arrow", 18) + "</button></div>";
  }

  function render() {
    if (!catalog) return;
    var box = mount.querySelector("[data-wizard]");
    if (S.done) { box.innerHTML = doneView(); return; }
    var progress = '<div class="rw-progress" aria-hidden="true"><i style="width:' + ((S.step - 1) / 3 * 100) + '%"></i></div>';
    box.innerHTML = '<div class="rw-layout' + (S.step === 4 ? " at-4" : "") + '"><div class="rw-steps">' + progress + step1() + step2() + step3() + step4() + "</div>" + summary() + "</div>" + mobileBar();
    if (S.step === 3) { paintAddress(); if (S.method === "home") paintSlots(); }
  }

  function paintAddress() {
    var st = mount.querySelector("[data-address-state]"); if (!st) return;
    var manual = mount.querySelector("[data-manual]"); if (manual) manual.hidden = !S.manualAddress;
    var line = S.street ? esc(S.street + " " + S.houseNumber + ", " + S.city) : "";
    var html = "";
    if (S.address === "loading") html = '<p class="rw-note">Adres zoeken…</p>';
    else if (S.address === "notfound") html = '<p class="rw-note warn">We vonden dit adres niet automatisch. Vul uw straat en plaats in.</p>';
    if (S.address === "found" || (S.manualAddress && S.street && S.city)) {
      if (S.method === "send") html = '<p class="rw-note ok">' + icon("pin", 16) + line + "</p>";
      else if (S.covered === true) html = '<p class="rw-note ok">' + icon("check", 16) + line + " · we komen naar u toe</p>";
      else if (S.covered === false) html = '<div class="rw-note warn">' + icon("pin", 16) + "<span>" + line + "<br>Dit adres valt buiten ons werkgebied voor reparatie aan huis.</span>" + '<button type="button" class="rw-link" data-method="send">Kies opsturen</button></div>';
      else html = '<p class="rw-note">Werkgebied controleren…</p>';
    }
    st.innerHTML = html;
    syncNext();
  }

  function paintSlots() {
    var box = mount.querySelector("[data-slots]"); if (!box) return;
    if (S.covered !== true) { box.innerHTML = '<p class="rw-hint">Vul uw postcode en huisnummer in om de vrije tijden te zien.</p>'; return; }
    if (!schedule) { box.innerHTML = '<p class="rw-note">Vrije tijden laden…</p>'; return; }
    if (schedule.failed) { box.innerHTML = '<p class="rw-note warn">De agenda kon niet worden geladen. <button type="button" class="rw-link" data-reload-slots>Opnieuw proberen</button></p>'; return; }
    var days = schedule.days.filter(function (d) { return d.open; });
    if (!days.length) { box.innerHTML = '<p class="rw-note warn">Er zijn op dit moment geen tijden beschikbaar. Kies opsturen of neem contact met ons op.</p>'; return; }
    if (!days.some(function (d) { return d.date === S.date && d.free; })) {
      var first = days.filter(function (d) { return d.free; })[0];
      S.date = first ? first.date : ""; S.time = "";
    }
    var html = '<h4 class="rw-sub">Kies een dag</h4><div class="rw-days" role="listbox" aria-label="Dag">' + days.map(function (d) {
      var parts = dayLabel(d.date).replace(".", "").split(" ");
      return '<button type="button" role="option" class="rw-day' + (S.date === d.date ? " on" : "") + '" data-date="' + d.date + '"' + (d.free ? "" : " disabled") + ' aria-selected="' + (S.date === d.date) + '">' +
        "<small>" + esc(parts[0]) + "</small><b>" + esc(parts[1] || "") + "</b><small>" + esc(parts[2] || "") + "</small><em>" + (d.free ? d.free + " vrij" : "vol") + "</em></button>";
    }).join("") + "</div>";
    var day = days.filter(function (d) { return d.date === S.date; })[0];
    if (day) {
      html += '<h4 class="rw-sub">Kies een tijd <span>' + esc(dayLabel(day.date, true)) + "</span></h4>" +
        '<div class="rw-times">' + day.slots.map(function (s) {
          return '<button type="button" class="rw-time' + (S.time === s.time ? " on" : "") + '" data-time="' + s.time + '"' + (s.free ? "" : ' disabled aria-label="' + s.time + ' bezet"') + ">" + s.time.replace(" - ", " – ") + "</button>";
        }).join("") + "</div>";
    }
    box.innerHTML = html;
    syncNext();
  }

  /* Enable/disable "Verder" without a full re-render (keeps focus in inputs). */
  function syncNext() {
    var ready = stepReady(S.step);
    mount.querySelectorAll("[data-next]").forEach(function (b) { b.disabled = !ready; });
  }
  function refreshSide() {
    var side = mount.querySelector(".rw-summary"); if (side) side.outerHTML = summary();
    var bar = mount.querySelector(".rw-bar"); if (bar) bar.outerHTML = mobileBar();
  }

  function doneView() {
    var d = S.done, q = d.quote, m = d.model;
    return '<div class="rw-done"><span class="rw-done-icon">' + icon("check", 34) + "</span>" +
      "<h3>" + (d.method === "home" ? "Uw afspraak staat gepland" : "Uw reparatie is aangemeld") + "</h3>" +
      '<p>Ordernummer <b class="rw-order">' + esc(d.orderNo) + "</b>. De bevestiging gaat naar " + esc(d.email) + ".</p>" +
      '<div class="rw-done-card"><div class="rw-sum-row"><span>Toestel</span><b>' + esc(m.name) + "</b></div>" +
      q.items.map(function (i) { return '<div class="rw-sum-row"><span>' + esc(i.name) + "</span><b>" + (i.price === null ? (i.name === "Diagnose" ? "na diagnose" : "op aanvraag") : euro(i.price)) + "</b></div>"; }).join("") +
      (d.method === "home" ? '<div class="rw-sum-row"><span>Afspraak</span><b>' + esc(dayLabel(d.date, true) + ", " + d.time.replace(" - ", " – ")) + "</b></div>" : '<div class="rw-sum-row"><span>Methode</span><b>Opsturen</b></div>') +
      "</div>" + (d.method === "send" ? shipView(d) : "") +
      '<div class="rw-done-actions"><a class="rw-primary" href="reparatie-volgen.html?no=' + encodeURIComponent(d.id) + '">Status volgen' + icon("arrow", 18) + "</a>" +
      '<button type="button" class="rw-back" data-restart>Nieuwe reparatie</button></div></div>';
  }

  /* Send-in instructions after an "Opsturen" booking. */
  function shipView(d) {
    var sh = d.shipping;
    if (!sh) return '<p class="rw-note">We sturen u zo snel mogelijk per e-mail het adres waar u uw toestel naartoe kunt sturen.</p>';
    var lines = [sh.name, sh.street, sh.postcode + " " + sh.city, "o.v.v. " + d.orderNo];
    return '<div class="rw-ship"><h4>Zo stuurt u uw toestel op</h4>' +
      '<div class="rw-ship-addr"><address>' + lines.map(esc).join("<br>") + "</address>" +
      '<button type="button" class="rw-back rw-copy" data-copy="' + esc(lines.join("\n")) + '">' + icon("box", 16) + "Kopieer adres</button></div>" +
      (sh.steps.length ? '<ol class="rw-ship-steps">' + sh.steps.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ol>" : "") +
      (sh.note ? '<p class="rw-hint">' + esc(sh.note) + "</p>" : "") +
      '<p class="rw-hint">Dit adres en deze stappen staan ook in uw bevestigingsmail.</p></div>';
  }

  /* ---------- actions ---------- */
  function go(n) {
    S.step = Math.max(1, Math.min(4, n)); S.error = "";
    if (S.step === 3 && S.method === "home" && S.covered === true) loadSchedule().then(paintSlots);
    render();
    var el = mount.querySelector('[data-step="' + S.step + '"]');
    if (el) {
      var top = el.getBoundingClientRect().top + window.pageYOffset - 90;
      if (Math.abs(window.pageYOffset - top) > 40) window.scrollTo({ top: top, behavior: "smooth" });
    }
  }
  function next() { if (stepReady(S.step)) go(S.step + 1); }

  function chooseModel(id) {
    S.modelId = id; S.groups = {};
    if (S.pendingRepairs.length && id !== "overig") {
      var m = model();
      S.pendingRepairs.forEach(function (rid) { if (repairById(rid)) S.selection[rid] = defaultQuality(m, rid); });
      S.pendingRepairs = []; S.diagnose = false;
    } else {
      var m2 = model();
      Object.keys(S.selection).forEach(function (rid) { S.selection[rid] = defaultQuality(m2, rid); });
    }
  }

  mount.addEventListener("click", function (e) {
    var t = e.target.closest("button, [data-goto]"); if (!t || t.disabled) return;
    var d = t.dataset;
    if (d.type) { S.type = d.type; var b = brands(); S.brand = b[0] || ""; if (S.modelId !== "overig") S.modelId = ""; render(); return; }
    if (d.brand) {
      if (d.brand === "__other") { S.modelId = "overig"; S.brand = ""; }
      else { S.brand = d.brand; if (S.modelId === "overig") S.modelId = ""; }
      render(); return;
    }
    if (d.model) { chooseModel(d.model); go(2); return; }
    if (d.repair) {
      if (S.selection[d.repair]) delete S.selection[d.repair];
      else { S.selection[d.repair] = defaultQuality(model(), d.repair); S.diagnose = false; }
      render(); return;
    }
    if (d.quality) { S.selection[d.for] = d.quality; render(); return; }
    if (d.group) { S.groups[d.group] = t.getAttribute("aria-expanded") !== "true"; render(); return; }
    if (t.hasAttribute("data-diagnose")) { S.diagnose = !S.diagnose; if (S.diagnose) S.selection = {}; render(); return; }
    if (d.method) {
      S.method = d.method; S.time = S.method === "home" ? S.time : "";
      if (S.step !== 3) go(3); else render();
      if (S.method === "home" && S.street && S.city && S.covered === null) checkCoverage();
      return;
    }
    if (d.date) { S.date = d.date; S.time = ""; paintSlots(); refreshSide(); return; }
    if (d.time) { S.time = d.time; paintSlots(); refreshSide(); return; }
    if (t.hasAttribute("data-reload-slots")) { loadSchedule(true).then(paintSlots); return; }
    if (d.goto) { go(Number(d.goto)); return; }
    if (t.hasAttribute("data-next")) { next(); return; }
    if (t.hasAttribute("data-back")) { go(S.step - 1); return; }
    if (t.hasAttribute("data-submit")) { submit(); return; }
    if (t.hasAttribute("data-restart")) { reset(); return; }
    if (d.copy) {
      var done = function () { t.lastChild.textContent = "Gekopieerd"; setTimeout(function () { t.lastChild.textContent = "Kopieer adres"; }, 1800); };
      if (navigator.clipboard) navigator.clipboard.writeText(d.copy).then(done, function () {}); return;
    }
  });

  var addressTimer = null;
  mount.addEventListener("input", function (e) {
    var f = e.target.dataset && e.target.dataset.field; if (!f || f === "q") return;
    if (f === "consent") return;
    S[f] = e.target.value;
    if (f === "modelFilter") {
      var pos = e.target.selectionStart; render();
      var inp = mount.querySelector('[data-field="modelFilter"]'); if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
      return;
    }
    if (f === "postcode" || f === "houseNumber") {
      S.street = S.manualAddress ? S.street : ""; S.city = S.manualAddress ? S.city : ""; S.covered = null;
      clearTimeout(addressTimer); addressTimer = setTimeout(lookupAddress, 350);
    }
    if ((f === "street" || f === "city") && S.manualAddress) {
      S.covered = null; S.address = "found";
      clearTimeout(addressTimer); addressTimer = setTimeout(function () { if (S.street && S.city) checkCoverage(); else paintAddress(); }, 500);
    }
    if (f === "customDevice") { syncNext(); refreshSide(); return; }
    syncNext();
  });
  mount.addEventListener("change", function (e) {
    if (e.target.dataset && e.target.dataset.field === "consent") S.consent = e.target.checked;
  });
  mount.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target.matches("[data-wizard] input") && S.step < 4) { e.preventDefault(); next(); }
  });

  function showError(msg) {
    S.error = msg;
    var box = mount.querySelector("[data-error]"); if (box) { box.textContent = msg; box.hidden = !msg; }
  }

  function submit() {
    var name = S.name.trim(), phone = S.phone.trim(), email = S.email.trim();
    if (name.length < 2) return showError("Vul uw naam in.");
    if (!/^[+0-9][0-9\s-]{7,}$/.test(phone)) return showError("Vul een geldig telefoonnummer in.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showError("Vul een geldig e-mailadres in.");
    if (!S.consent) return showError("Ga akkoord met de voorwaarden om verder te gaan.");
    var m = model(), q = quote();
    var address = S.street + " " + S.houseNumber + ", " + S.postcode.toUpperCase() + " " + S.city;
    var notes = [
      "Methode: " + (S.method === "home" ? "Reparatie aan huis" : "Toestel opsturen"),
      "Toestel: " + m.name,
      "Reparatie: " + q.items.map(function (i) { return i.name + (qualityLabel(i.id, i.quality) ? " (" + qualityLabel(i.id, i.quality) + ")" : ""); }).join(", "),
      "Adres: " + address,
      S.notes.trim() ? "Opmerking: " + S.notes.trim() : ""
    ].filter(Boolean).join("\n");
    S.sending = true; showError(""); render();
    fetch("/api/orders", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        serviceCategory: "Reparatie",
        serviceName: m.name,
        serviceGroup: S.method === "home" ? "Aan huis" : "Opsturen",
        price: "", name: name, email: email, phone: phone, notes: notes,
        appointmentDate: S.method === "home" ? S.date : "",
        appointmentTime: S.method === "home" ? S.time : "",
        extraFields: {
          wizard: true, modelId: S.modelId, customDevice: S.customDevice.trim(),
          selection: S.diagnose ? [{ repair: "diagnose" }] : picked().map(function (rid) { return { repair: rid, quality: S.selection[rid] }; }),
          postcode: S.postcode.replace(/\s+/g, "").toUpperCase(), houseNumber: S.houseNumber.trim(),
          street: S.street.trim(), location: S.city.trim()
        }
      })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok || !data.success) {
          var err = new Error(data.error || "Er ging iets mis. Probeer het opnieuw."); err.status = r.status; throw err;
        }
        return data;
      });
    }).then(function (data) {
      var id = data.order && data.order.id;
      S.done = { id: id, orderNo: "HT-" + String(id).padStart(5, "0"), email: email, method: S.method, date: S.date, time: S.time, model: m, quote: q, shipping: data.shipping || null };
      S.sending = false; render();
      var done = mount.querySelector("[data-wizard]");
      window.scrollTo({ top: done.getBoundingClientRect().top + window.pageYOffset - 90, behavior: "smooth" });
    }).catch(function (err) {
      S.sending = false;
      if (err.status === 409 || (err.status === 400 && /tijdstip/i.test(err.message))) {
        S.time = ""; schedule = null; S.step = 3; render(); loadSchedule(true).then(paintSlots);
        var st = mount.querySelector("[data-address-state]");
        if (st) st.insertAdjacentHTML("beforeend", '<p class="rw-note warn">' + esc(err.message) + "</p>");
        return;
      }
      render(); showError(err.message);
    });
  }

  function reset() {
    var keep = { name: S.name, phone: S.phone, email: S.email, postcode: S.postcode, houseNumber: S.houseNumber, street: S.street, city: S.city, covered: S.covered, address: S.address, method: S.method };
    S.step = 1; S.modelId = ""; S.selection = {}; S.diagnose = false; S.date = ""; S.time = ""; S.notes = ""; S.consent = false; S.done = null; S.error = "";
    Object.keys(keep).forEach(function (k) { S[k] = keep[k]; });
    schedule = null; render();
  }

  /* ---------- smart search ---------- */
  var searchForm = mount.querySelector("[data-search]");
  var searchInput = mount.querySelector('[data-field="q"]');
  var suggestBox = mount.querySelector("[data-suggest]");
  var resultBox = mount.querySelector("[data-result]");
  var activeSuggest = -1;

  function paintSuggest() {
    if (!catalog || !Search) return;
    var list = Search.suggest(searchInput.value, catalog, 6);
    activeSuggest = -1;
    if (!list.length || Search.parse(searchInput.value, catalog).model && list.length === 1) { suggestBox.hidden = true; suggestBox.innerHTML = ""; return; }
    suggestBox.innerHTML = list.map(function (m, i) {
      return '<li role="option" id="rw-sg-' + i + '" data-suggest-model="' + esc(m.id) + '">' + icon(m.type === "tablet" ? "tablet" : "phone", 16) + "<span>" + esc(m.name) + "</span><small>" + esc(m.brand) + "</small></li>";
    }).join("");
    suggestBox.hidden = false;
  }
  function closeSuggest() { suggestBox.hidden = true; searchInput.setAttribute("aria-expanded", "false"); }

  function runSearch(forcedModelId) {
    if (!catalog) return;
    closeSuggest();
    var r = Search.parse(searchInput.value, catalog);
    if (forcedModelId) r.model = catalog.models.filter(function (m) { return m.id === forcedModelId; })[0] || r.model;
    var html;
    if (!r.model) {
      var sug = Search.suggest(searchInput.value, catalog, 4);
      html = '<div class="rw-result-head">' + icon("search", 20) + "<div><b>" + (r.repairs.length ? "Welk toestel heeft u?" : "We herkennen uw toestel nog niet") + "</b><small>" + (r.repairs.length ? "Kies uw model, dan ziet u direct de prijs." : "Typ bijvoorbeeld “iPhone 13 scherm” of kies hieronder stap voor stap.") + "</small></div></div>" +
        (sug.length ? '<div class="rw-result-models">' + sug.map(function (m) { return '<button type="button" class="rw-model" data-result-model="' + esc(m.id) + '">' + esc(m.name) + "</button>"; }).join("") + "</div>" : "") +
        '<div class="rw-result-actions"><button type="button" class="rw-back" data-result-steps>Kies stap voor stap</button></div>';
      S.pendingRepairs = r.repairs;
      if (r.brand) { S.brand = r.brand; }
    } else {
      var m = r.model, rows = (r.repairs.length ? r.repairs : catalog.repairs.map(function (x) { return x.id; }).filter(function (rid) { return pricedOptions(m, rid).length; })).map(function (rid) {
        var rep = repairById(rid), from = fromPrice(m, rid), p = m.prices[rid];
        return '<li><span class="rw-ico sm">' + icon(rep.icon, 18) + "</span><span><b>" + esc(rep.name) + "</b>" + (p && p.minutes ? "<small>ca. " + minutesLabel(p.minutes) + "</small>" : "") + "</span><b class=\"rw-price\">" + (from === null ? "<small>Prijs op aanvraag</small>" : (pricedOptions(m, rid).length > 1 ? "<small>vanaf</small>" : "") + euro(from)) + "</b></li>";
      }).join("");
      html = '<div class="rw-result-head">' + icon(m.type === "tablet" ? "tablet" : "phone", 22) + "<div><b>" + esc(m.name) + "</b><small>" + (r.repairs.length ? "Gevonden voor uw zoekopdracht" : "Alle reparaties voor dit toestel") + "</small></div></div>" +
        '<ul class="rw-result-list">' + rows + "</ul>" +
        '<p class="rw-first" data-first>' + icon("clock", 16) + "Eerste vrije tijd aan huis laden…</p>" +
        '<div class="rw-result-actions">' +
        (r.repairs.length ? '<button type="button" class="rw-primary" data-result-book="' + esc(m.id) + '" data-repairs="' + r.repairs.join(",") + '">Kies een tijd' + icon("arrow", 18) + "</button>" : "") +
        '<button type="button" class="' + (r.repairs.length ? "rw-back" : "rw-primary") + '" data-result-model="' + esc(m.id) + '" data-repairs="' + r.repairs.join(",") + '">' + (r.repairs.length ? "Andere reparatie kiezen" : "Kies uw reparatie") + "</button></div>";
      loadSchedule().then(function () {
        var el = resultBox.querySelector("[data-first]"); if (!el) return;
        var f = firstFree();
        el.innerHTML = icon("clock", 16) + "<span>" + (f ? "Eerste vrije tijd aan huis: <b>" + esc(dayLabel(f.date, true) + ", " + f.time.slice(0, 5)) + "</b>" : "Opsturen kan altijd. Aan huis: bekijk de agenda in stap 3.") + "</span>";
      });
    }
    resultBox.innerHTML = html;
    resultBox.hidden = false;
    var box = resultBox.getBoundingClientRect();
    if (box.bottom > window.innerHeight || box.top < 0) {
      window.scrollTo({ top: box.top + window.pageYOffset - 90, behavior: "smooth" });
    }
  }

  function applyResult(modelId, repairs, toStep) {
    var m = catalog.models.filter(function (x) { return x.id === modelId; })[0]; if (!m) return;
    S.type = m.type; S.brand = m.brand; S.modelId = m.id; S.diagnose = false; S.selection = {};
    (repairs || []).forEach(function (rid) { if (repairById(rid)) S.selection[rid] = defaultQuality(m, rid); });
    resultBox.hidden = true;
    S.step = 1; go(toStep);
  }

  if (searchForm) {
    searchForm.addEventListener("submit", function (e) {
      e.preventDefault();
      if (activeSuggest >= 0 && !suggestBox.hidden) {
        var li = suggestBox.children[activeSuggest];
        if (li) { pickSuggestion(li.dataset.suggestModel); return; }
      }
      runSearch();
    });
    searchInput.addEventListener("input", function () { paintSuggest(); searchInput.setAttribute("aria-expanded", String(!suggestBox.hidden)); });
    searchInput.addEventListener("keydown", function (e) {
      if (suggestBox.hidden) return;
      var n = suggestBox.children.length;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        activeSuggest = (activeSuggest + (e.key === "ArrowDown" ? 1 : -1) + n) % n;
        Array.prototype.forEach.call(suggestBox.children, function (li, i) { li.classList.toggle("on", i === activeSuggest); });
        searchInput.setAttribute("aria-activedescendant", "rw-sg-" + activeSuggest);
      } else if (e.key === "Escape") closeSuggest();
    });
    searchInput.addEventListener("blur", function () { setTimeout(closeSuggest, 150); });
    suggestBox.addEventListener("mousedown", function (e) {
      var li = e.target.closest("[data-suggest-model]"); if (!li) return;
      e.preventDefault(); pickSuggestion(li.dataset.suggestModel);
    });
  }
  /* Keep the typed problem words, replace the device with the chosen model. */
  function pickSuggestion(id) {
    var m = catalog.models.filter(function (x) { return x.id === id; })[0]; if (!m) return;
    var problems = Search.parse(searchInput.value, catalog).repairs.map(function (rid) { return repairById(rid).name.split(" ")[0].toLowerCase(); });
    searchInput.value = m.name + (problems.length ? " " + problems.join(" ") : "");
    runSearch(id);
  }
  mount.querySelectorAll("[data-chip]").forEach(function (chip) {
    chip.addEventListener("click", function () {
      if (chip.dataset.chip === "diagnose") { S.diagnose = true; S.selection = {}; S.pendingRepairs = []; resultBox.hidden = true; go(S.modelId ? 2 : 1); return; }
      searchInput.value = chip.dataset.chip; runSearch(); searchInput.focus();
    });
  });
  if (resultBox) resultBox.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    var reps = (b.dataset.repairs || "").split(",").filter(Boolean);
    if (b.dataset.resultBook) { applyResult(b.dataset.resultBook, reps, 3); return; }
    if (b.dataset.resultModel) {
      var pending = reps.length ? reps : S.pendingRepairs;
      applyResult(b.dataset.resultModel, pending, 2); return;
    }
    if (b.hasAttribute("data-result-steps")) { resultBox.hidden = true; go(1); }
  });

  /* ---------- public hooks used by the rest of repair.html ---------- */
  window.RepairWizard = {
    /* Called by the hero buttons and service cards. */
    /* Booking card toggle: remember the method without scrolling. */
    setMethod: function (m) {
      if (m !== "send" && m !== "home") return;
      S.method = m;
      if (catalog) render();
    },
    open: function (opts) {
      opts = opts || {};
      if (opts.method === "send" || opts.method === "home") S.method = opts.method;
      if (opts.serviceName && catalog && Search) {
        var reps = Search.parse(opts.serviceName, catalog).repairs;
        if (reps.length) {
          if (S.modelId) { reps.forEach(function (rid) { S.selection[rid] = defaultQuality(model(), rid); }); S.diagnose = false; }
          else S.pendingRepairs = reps;
        }
      }
      if (catalog) render();
      var top = mount.getBoundingClientRect().top + window.pageYOffset - 70;
      window.scrollTo({ top: top, behavior: "smooth" });
      if (searchInput && !S.modelId) setTimeout(function () { try { searchInput.focus({ preventScroll: true }); } catch (e) {} }, 450);
    }
  };

  var box = mount.querySelector("[data-wizard]");
  box.innerHTML = '<div class="rw-loading">Reparaties laden…</div>';
  loadCatalog().then(function () {
    var b = brands(); if (b.indexOf(S.brand) === -1) S.brand = b[0] || "";
    /* Deep link from the price page: ?model=…&repair=…&option=… */
    var params = new URLSearchParams(location.search);
    var linked = catalog.models.filter(function (x) { return x.id === params.get("model"); })[0];
    if (linked) {
      S.type = linked.type; S.brand = linked.brand; S.modelId = linked.id;
      var rid = params.get("repair");
      if (rid && repairById(rid)) {
        var opt = params.get("option");
        S.selection[rid] = optionsOf(rid).some(function (o) { return o.id === opt && priceOf(linked, rid, o.id) !== null; }) ? opt : defaultQuality(linked, rid);
      }
      S.step = 2;
      render();
      setTimeout(function () {
        var top = mount.querySelector("[data-wizard]").getBoundingClientRect().top + window.pageYOffset - 90;
        window.scrollTo({ top: top, behavior: "smooth" });
      }, 300);
      return;
    }
    render();
    if (location.hash === "#reparatie-boeken" && searchInput) searchInput.focus({ preventScroll: true });
  }).catch(function () {
    box.innerHTML = '<div class="rw-note warn">De reparatieprijzen konden niet worden geladen. Ververs de pagina of neem <a href="contact.html">contact</a> met ons op.</div>';
  });
})();
