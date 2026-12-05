/* HOMS TECH prijzen: live price list from /api/repair/catalog (the same data
 * as Admin › Reparatieprijzen and the booking wizard). Every "Boek" link opens
 * the wizard on repair.html with the model, repair and option preselected. */
(function () {
  "use strict";

  var root = document.getElementById("priceList");
  if (!root) return;
  var Search = window.HomsRepairSearch;

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var euroFmt = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" });
  function euro(n) { return euroFmt.format(n).replace(",00", ",-"); }
  function minutesLabel(m) { return m >= 60 ? (m % 60 ? Math.floor(m / 60) + " u " + (m % 60) + " min" : m / 60 + " uur") : m + " min"; }

  var ICONS = {
    screen: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10 18.5h4"/><path d="m9 7 6 6"/>',
    battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10.5v3"/><path d="M7 10v4M10.5 10v4"/>',
    plug: '<path d="M9 2v5M15 2v5"/><path d="M6 7h12v4a6 6 0 0 1-12 0V7z"/><path d="M12 17v5"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
    back: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><rect x="8.5" y="5" width="4" height="4" rx="1"/>',
    code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
    wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.3-.6-.6-2.3z"/>',
    phone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    tablet: '<rect x="4" y="2.5" width="16" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'
  };
  function icon(name, size) {
    return '<svg class="pl-i" width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.wrench) + "</svg>";
  }

  var catalog = null;
  var S = { type: "telefoon", brand: "", q: "", modelId: "" };

  function priced(m) { return Object.keys(m.prices).length > 0; }
  function pricesOf(m, r) {
    var p = m.prices[r.id] || {};
    return r.options.filter(function (o) { return typeof p[o.id] === "number"; }).map(function (o) { return { o: o, price: p[o.id] }; });
  }
  function fromPrice(m) {
    var min = null;
    catalog.repairs.forEach(function (r) { pricesOf(m, r).forEach(function (x) { if (min === null || x.price < min) min = x.price; }); });
    return min;
  }
  function brands() {
    var seen = {}, list = [];
    catalog.models.forEach(function (m) { if (m.type === S.type && !seen[m.brand]) { seen[m.brand] = 1; list.push(m.brand); } });
    return list;
  }
  function bookUrl(m, rid, oid) {
    var q = new URLSearchParams({ model: m.id });
    if (rid) q.set("repair", rid);
    if (oid) q.set("option", oid);
    return "repair.html?" + q.toString() + "#reparatie-boeken";
  }

  function visibleModels() {
    var list = catalog.models.filter(function (m) { return m.type === S.type && (!S.brand || m.brand === S.brand); });
    if (S.q && Search) {
      var hits = Search.suggest(S.q, catalog, 60).map(function (m) { return m.id; });
      list = list.filter(function (m) { return hits.indexOf(m.id) !== -1; });
    }
    return list;
  }

  function render() {
    var models = visibleModels();
    var m = catalog.models.filter(function (x) { return x.id === S.modelId; })[0];
    var html = '<div class="pl-shell">';

    /* left: device picker */
    html += '<aside class="pl-picker" aria-label="Kies je toestel">' +
      '<div class="pl-tabs" role="tablist">' + [["telefoon", "Telefoon", "phone"], ["tablet", "Tablet", "tablet"]].map(function (t) {
        return '<button type="button" role="tab" aria-selected="' + (S.type === t[0]) + '" class="' + (S.type === t[0] ? "on" : "") + '" data-type="' + t[0] + '">' + icon(t[2], 17) + t[1] + "</button>";
      }).join("") + "</div>" +
      '<div class="pl-brands">' + [""].concat(brands()).map(function (b) {
        return '<button type="button" class="' + (S.brand === b ? "on" : "") + '" data-brand="' + esc(b) + '">' + (b ? esc(b) : "Alle merken") + "</button>";
      }).join("") + "</div>" +
      '<div class="pl-models" role="listbox" aria-label="Modellen">' + (models.length ? models.map(function (x) {
        var f = fromPrice(x);
        return '<button type="button" role="option" aria-selected="' + (x.id === S.modelId) + '" class="pl-model' + (x.id === S.modelId ? " on" : "") + '" data-model="' + esc(x.id) + '"><span>' + esc(x.name) + "</span><small>" + (f === null ? "op aanvraag" : "vanaf " + euro(f)) + "</small></button>";
      }).join("") : '<p class="pl-empty">Geen model gevonden. Vraag hieronder een prijs aan.</p>') + "</div></aside>";

    /* right: price card */
    html += '<section class="pl-card" aria-live="polite">';
    if (!m) {
      html += '<div class="pl-placeholder">' + icon("phone", 40) + "<h3>Kies je toestel</h3><p>Selecteer links je merk en model. Je ziet direct alle reparaties en prijzen.</p></div>";
    } else {
      var f = fromPrice(m);
      html += '<header class="pl-head"><span class="pl-device">' + icon(m.type === "tablet" ? "tablet" : "phone", 26) + "</span><div><small>" + esc(m.brand) + "</small><h2>" + esc(m.name) + " reparatie</h2></div>" +
        (f !== null ? '<span class="pl-from"><small>vanaf</small>' + euro(f) + "</span>" : "") + "</header>";
      html += '<ul class="pl-rows">' + catalog.repairs.map(function (r) {
        var list = pricesOf(m, r), p = m.prices[r.id];
        var opts = list.length ? '<div class="pl-opts">' + list.map(function (x) {
          return '<a class="pl-opt" href="' + bookUrl(m, r.id, x.o.id) + '"' + (x.o.note ? ' title="' + esc(x.o.note) + '"' : "") + "><span>" + esc(x.o.name) + "</span><b>" + euro(x.price) + "</b></a>";
        }).join("") + "</div>" : '<div class="pl-opts"><span class="pl-ask">Prijs op aanvraag</span></div>';
        return '<li class="pl-row"><span class="pl-ico">' + icon(r.icon, 22) + "</span>" +
          '<div class="pl-row-main"><b>' + esc(r.name) + "</b>" + (p && p.minutes && list.length ? "<small>" + icon("clock", 13) + " ca. " + minutesLabel(p.minutes) + "</small>" : "") + "</div>" + opts +
          '<a class="pl-book" href="' + bookUrl(m, r.id, list.length ? list[0].o.id : "") + '" aria-label="' + esc(r.name) + ' boeken">Boek' + icon("arrow", 16) + "</a></li>";
      }).join("") + "</ul>";
      html += '<footer class="pl-foot"><p>Klik op een optie om direct een afspraak te plannen. Twijfel je wat er kapot is? Kies dan diagnose bij het plannen.</p>' +
        '<a class="pl-cta" href="' + bookUrl(m) + '">Reparatie plannen' + icon("arrow", 18) + "</a></footer>";
    }
    html += "</section></div>";
    root.innerHTML = html;
  }

  function pickFirst() {
    var list = visibleModels();
    var withPrice = list.filter(priced)[0];
    S.modelId = (withPrice || list[0] || {}).id || "";
  }

  root.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.type) { S.type = b.dataset.type; S.brand = ""; pickFirst(); render(); return; }
    if (b.dataset.brand !== undefined) { S.brand = b.dataset.brand; pickFirst(); render(); return; }
    if (b.dataset.model) {
      S.modelId = b.dataset.model; render();
      if (window.innerWidth < 900) {
        var card = root.querySelector(".pl-card");
        window.scrollTo({ top: card.getBoundingClientRect().top + window.pageYOffset - 80, behavior: "smooth" });
      }
    }
  });

  /* hero search */
  var input = document.getElementById("priceSearch");
  var form = document.getElementById("priceSearchForm");
  function applySearch(jump) {
    S.q = input.value.trim();
    var hit = S.q && Search ? Search.parse(S.q, catalog).model : null;
    if (hit) { S.type = hit.type; S.brand = ""; S.modelId = hit.id; S.q = ""; }
    else if (S.q) { S.brand = ""; var first = visibleModels()[0]; S.modelId = first ? first.id : ""; }
    render();
    if (jump) {
      var target = hit ? root.querySelector(".pl-card") : root;
      window.scrollTo({ top: target.getBoundingClientRect().top + window.pageYOffset - 80, behavior: "smooth" });
    }
  }
  if (form) form.addEventListener("submit", function (e) { e.preventDefault(); applySearch(true); });
  if (input) input.addEventListener("input", function () { if (!input.value.trim()) { S.q = ""; render(); } });

  root.innerHTML = '<p class="pl-loading">Prijzen laden…</p>';
  fetch("/api/repair/catalog", { headers: { Accept: "application/json" } })
    .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
    .then(function (data) {
      catalog = data;
      var any = catalog.models.filter(priced)[0];
      if (any) { S.type = any.type; S.modelId = any.id; } else pickFirst();
      render();
    })
    .catch(function () {
      root.innerHTML = '<p class="pl-loading">De prijzen konden niet worden geladen. Ververs de pagina of vraag hieronder een prijs aan.</p>';
    });
})();
