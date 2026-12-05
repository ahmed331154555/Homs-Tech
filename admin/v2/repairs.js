/* HOMS TECH admin v2: repair requests (service_orders, category reparatie) as a master/detail page with a customer timeline. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var STATUSES = ["Nieuw", "In behandeling", "Wacht op klant", "Wacht op leverancier", "Resultaat ontvangen", "Mislukt", "Voltooid", "Geannuleerd"];
  var KIND_LABEL = { note: "Interne notitie", message: "Bericht aan klant", status: "Statuswijziging", offer: "Offerte", created: "Aanvraag ontvangen" };

  /* ---- pure helpers (exposed for tests) ---- */
  function meta(o) {
    try { var m = JSON.parse((o && o.extra_fields) || "{}"); return m && typeof m === "object" && !Array.isArray(m) ? m : {}; } catch (e) { return {}; }
  }
  function device(o) { var m = meta(o); return [m.brand, m.model].filter(Boolean).join(" "); }
  function matches(o, q) {
    if (!q) return true;
    var hay = [o.id, HT.orderNo(o.id), o.name, o.email, o.phone, o.service_name, o.service_group, o.imei, device(o)].join(" ").toLowerCase();
    return hay.indexOf(String(q).toLowerCase()) > -1;
  }
  function counts(list) {
    var c = { "": list.length };
    STATUSES.forEach(function (s) { c[s] = 0; });
    list.forEach(function (o) { if (c[o.status] !== undefined) c[o.status]++; });
    return c;
  }
  HT.repairs = { meta: meta, device: device, matches: matches, counts: counts, STATUSES: STATUSES };

  function pillHtml(text, tone) { return HT.pill(text, tone); }
  function line(ic, label, value) { return '<div class="line"><span class="i">' + HT.icon(ic, 15) + "</span><div><small>" + esc(t(label)) + "</small><strong>" + value + "</strong></div></div>"; }
  function kv(label, value) { return '<div class="kv"><span>' + esc(t(label)) + "</span><strong>" + value + "</strong></div>"; }
  function card(title, inner) { var c = HT.el("section.card"); c.appendChild(HT.el("h3", { text: t(title), style: "margin-bottom:12px" })); [].concat(inner || []).forEach(function (n) { if (n) c.appendChild(n); }); return c; }
  function when(v) { return v ? HT.date(v) : ""; }

  function save(btn, fn, okMsg, ctx) {
    var label = btn.textContent;
    btn.disabled = true;
    return fn().then(function () { HT.toast(t(okMsg), "ok"); return ctx.reload(); })
      .catch(function (e) { HT.toast(e.message, "bad"); btn.disabled = false; btn.textContent = label; });
  }

  /* ---- detail ---- */
  function detail(o, ctx) {
    var wrap = HT.el("div.detail"), main = HT.el("div.stack"), side = HT.el("div.stack");
    var m = meta(o), canEdit = HT.can("orders.update"), canDelete = HT.can("orders.delete");
    var phoneDigits = String(o.phone || "").replace(/[^\d+]/g, "");
    var offer = m.offer && typeof m.offer === "object" ? m.offer : null;

    main.appendChild(HT.el("div.page-head", { style: "margin-bottom:0" }, [
      HT.el("div", null, [
        HT.el("h1", { html: esc(t("Reparatie")) + " " + esc(HT.orderNo(o.id)) + " " + pillHtml(o.status || "Nieuw", HT.statusTone(o.status)), style: "font-size:22px;display:flex;gap:10px;align-items:center;flex-wrap:wrap" }),
        HT.el("p", { text: t("Aangevraagd op:") + " " + when(o.created_at) })
      ]),
      canDelete ? HT.el("button.btn.btn-danger", { type: "button", text: t("Verwijderen"), onclick: function (e) {
        if (!window.confirm(t("Deze reparatie definitief verwijderen?"))) return;
        save(e.currentTarget, function () { return HT.api("/api/admin/orders/" + o.id, { method: "DELETE" }); }, "Reparatie verwijderd.", { reload: ctx.close });
      } }) : null
    ]));

    var c1 = HT.el("section.card"), c2 = HT.el("section.card");
    c1.innerHTML = "<h3 style='margin-bottom:12px'>" + esc(t("Klantgegevens")) + "</h3>" +
      line("user", "Naam", esc(o.name || "—")) +
      line("mail", "E-mail", o.email ? '<a href="mailto:' + esc(o.email) + '">' + esc(o.email) + "</a>" : "—") +
      line("phone", "Telefoon", o.phone ? '<a href="tel:' + esc(phoneDigits) + '">' + esc(o.phone) + "</a>" : "—") +
      (phoneDigits ? '<a class="btn btn-sm" target="_blank" rel="noopener noreferrer" href="https://wa.me/' + esc(phoneDigits.replace(/^\+/, "")) + '">WhatsApp</a>' : "");
    c2.innerHTML = "<h3 style='margin-bottom:6px'>" + esc(t("Reparatiegegevens")) + "</h3>" +
      kv("Toestel", esc(device(o) || "—")) + kv("Reparatie", esc(o.service_name || "—")) + (o.service_group ? kv("Groep", esc(o.service_group)) : "") +
      (o.appointment_date ? kv("Afspraak", esc(HT.day(o.appointment_date) + (o.appointment_time ? " · " + o.appointment_time : ""))) : "") +
      (o.imei ? kv("IMEI", esc(o.imei)) : "") + (o.price != null && o.price !== "" ? kv("Prijs", HT.money(o.price)) : "") + kv("Status", pillHtml(o.status || "Nieuw", HT.statusTone(o.status)));
    main.appendChild(HT.el("div.grid2", null, [c1, c2]));

    if (o.notes) { var pc = card("Omschrijving van de klant", []); pc.appendChild(HT.el("p", { text: o.notes, style: "margin:0;white-space:pre-wrap" })); main.appendChild(pc); }
    if (Array.isArray(m.photos) && m.photos.length) {
      var ph = HT.el("div.rp-photos");
      m.photos.forEach(function (p) { ph.appendChild(HT.el("a", { href: p.url, target: "_blank", rel: "noopener noreferrer", title: p.name || "" }, [HT.el("img", { src: p.url, alt: p.name || "foto", loading: "lazy" })])); });
      main.appendChild(card("Foto's van de klant", ph));
    }
    if (offer) {
      main.appendChild(card("Offerte", [HT.el("div", { html:
        (offer.price != null ? kv("Prijs", esc(typeof offer.price === "number" ? HT.money(offer.price) : offer.price)) : "") +
        (offer.duration ? kv("Duur", esc(offer.duration)) : "") + (offer.validity ? kv("Geldig tot", esc(offer.validity)) : "") +
        (offer.sentAt ? kv("Verstuurd op", esc(when(offer.sentAt))) : "") + (offer.message ? '<p style="margin:10px 0 0;white-space:pre-wrap">' + esc(offer.message) + "</p>" : "") })]));
    }

    /* side: status */
    var sel = HT.el("select.input", { id: "rpStatus", disabled: !canEdit }, STATUSES.map(function (s) { return HT.el("option", { value: s, text: t(HT.statusLabel(s)), selected: s === o.status }); }));
    side.appendChild(card("Status wijzigen", [
      HT.el("div.field", null, [HT.el("label", { text: t("Status") }), sel]),
      HT.el("button.btn.btn-primary", { type: "button", disabled: !canEdit, text: t("Status opslaan"), onclick: function (e) {
        save(e.currentTarget, function () { return HT.api("/api/admin/orders/" + o.id + "/status", { method: "PUT", body: { status: sel.value } }); }, "Status bijgewerkt.", ctx);
      } })
    ]));

    /* side: customer update by e-mail */
    side.appendChild(card("Klant informeren", [
      HT.el("p.hint", { text: t("Stuur de klant een e-mail met de huidige status en de volglink."), style: "margin:0 0 10px" }),
      HT.el("button.btn", { type: "button", disabled: !canEdit || !o.email, text: t("E-mail met status sturen"), onclick: function (e) {
        save(e.currentTarget, function () { return HT.api("/api/admin/orders/" + o.id + "/notify", { method: "POST", body: {} }); }, "E-mail verstuurd.", ctx);
      } })
    ]));

    /* side: note */
    var note = HT.el("textarea.input", { rows: "3", maxlength: "1000", placeholder: t("Schrijf een notitie…"), disabled: !canEdit });
    var vis = HT.el("input", { type: "checkbox", id: "rpVisible" });
    side.appendChild(card("Notitie toevoegen", [
      note,
      HT.el("label", { style: "display:flex;gap:8px;align-items:center;margin:8px 0;font-size:13px" }, [vis, HT.el("span", { text: t("Zichtbaar voor de klant (bericht)") })]),
      HT.el("button.btn", { type: "button", disabled: !canEdit, text: t("Notitie opslaan"), onclick: function (e) {
        if (!note.value.trim()) { HT.toast(t("Schrijf eerst een notitie."), "bad"); return; }
        save(e.currentTarget, function () { return HT.api("/api/admin/orders/" + o.id + "/notes", { method: "POST", body: { note: note.value.trim(), visible: vis.checked } }); }, "Notitie opgeslagen.", ctx);
      } })
    ]));

    /* side: timeline (loaded separately) */
    var tl = HT.el("ol.timeline"), tlCard = card("Tijdlijn", tl);
    side.appendChild(tlCard);
    tl.appendChild(timelineStep("done", "✓", t("Aanvraag ontvangen"), "", when(o.created_at)));
    HT.api("/api/admin/orders/" + o.id + "/events").then(function (r) {
      (r.events || []).slice().reverse().forEach(function (ev) {
        var label = t(KIND_LABEL[ev.kind] || ev.kind || "");
        var text = ev.kind === "status" ? t(HT.statusLabel(ev.status || "")) : (ev.note || "");
        if (ev.kind !== "status" && ev.visible) text += (text ? " · " : "") + t("zichtbaar voor klant");
        tl.appendChild(timelineStep(ev.kind === "status" ? "done" : "", ev.kind === "status" ? "✓" : "•", label, text, when(ev.at) + (ev.actor ? " · " + ev.actor : "")));
      });
    }).catch(function () { tl.appendChild(timelineStep("", "!", t("Tijdlijn laden mislukt."), "", "")); });

    wrap.appendChild(main); wrap.appendChild(side);
    return wrap;
  }
  function timelineStep(cls, dot, title, text, whenText) {
    return HT.el("li" + (cls ? "." + cls : ""), null, [HT.el("span.dot", { text: dot }), HT.el("div", null, [HT.el("strong", { text: title }), text ? HT.el("small", { text: text }) : null, whenText ? HT.el("small", { text: whenText }) : null])]);
  }

  /* ---- page ---- */
  HT.pages.repairs = {
    render: function (view) {
      var state = { all: [], status: "", q: "", sel: null, first: true };
      var wide = function () { return window.matchMedia("(min-width:1100px)").matches; };
      var tabs = HT.el("div.tabs.compact", { role: "tablist" });
      var search = HT.el("input.input", { type: "search", placeholder: t("Zoeken…"), "aria-label": t("Zoeken") });
      var rowsBox = HT.el("div.ow-rows"), pane = HT.el("div.ow-pane"), count = HT.el("span.ow-count");
      var left = HT.el("aside.card.ow-list", null, [
        HT.el("div.ow-head", null, [HT.el("h2", { html: HT.icon("wrench", 20) + "<span>" + esc(t("Reparaties")) + "</span>" }), count,
          HT.el("button.btn.btn-sm", { type: "button", title: t("Vernieuwen"), "aria-label": t("Vernieuwen"), html: HT.icon("refresh", 15), onclick: function () { load(); } })]),
        tabs, HT.el("div.ow-search", null, [search]), rowsBox
      ]);
      view.appendChild(HT.el("div.ow", null, [left, pane]));
      placeholder();
      search.addEventListener("input", function () { state.q = search.value.trim(); paint(); });

      function placeholder() { pane.textContent = ""; pane.appendChild(HT.el("div.card.ow-empty", null, [HT.el("p.empty", { text: t("Selecteer een reparatie om de details te zien.") })])); }
      function visible() { return state.all.filter(function (o) { return (!state.status || o.status === state.status) && matches(o, state.q); }); }
      function find(id) { return state.all.filter(function (o) { return String(o.id) === String(id); })[0]; }
      function paint() {
        var c = counts(state.all);
        tabs.textContent = "";
        [""].concat(STATUSES).forEach(function (s) {
          if (s && !c[s] && state.status !== s) return;
          tabs.appendChild(HT.el("button.tab" + (state.status === s ? ".on" : ""), { type: "button", role: "tab", "aria-selected": state.status === s ? "true" : "false", onclick: function () { state.status = s; paint(); },
            html: esc(t(s ? HT.statusLabel(s) : "Alle")) + " <b>" + c[s] + "</b>" }));
        });
        var rows = visible();
        count.textContent = String(state.all.length);
        rowsBox.textContent = "";
        if (!rows.length) { rowsBox.appendChild(HT.el("p.empty", { text: t("Geen reparaties gevonden.") })); return; }
        rows.forEach(function (o) {
          var r = HT.el("button.ow-row" + (String(state.sel) === String(o.id) ? ".on" : ""), { type: "button", "data-id": o.id, onclick: function () { select(o.id); } });
          r.innerHTML = '<span class="no">' + esc(HT.orderNo(o.id)) + "</span>" +
            '<span class="who"><strong>' + esc(o.name || "—") + "</strong><small>" + esc([device(o), o.service_name].filter(Boolean).join(" · ")) + " · " + esc(when(o.created_at)) + "</small></span>" +
            '<span class="amt">' + (o.price != null && o.price !== "" ? HT.money(o.price) : "") + "</span>" +
            '<span class="st">' + pillHtml(o.status || "Nieuw", HT.statusTone(o.status)) + "</span>";
          rowsBox.appendChild(r);
        });
      }
      function showPane(id) {
        var o = find(id);
        if (!o) { placeholder(); return; }
        pane.textContent = "";
        pane.appendChild(detail(o, { reload: function () { return load(); }, close: function () { state.sel = null; placeholder(); return load(); } }));
      }
      function select(id) {
        state.sel = id; paint();
        if (wide()) showPane(id); else openDrawer(id);
      }
      function openDrawer(id) {
        var o = find(id); if (!o) return;
        var dr = HT.drawer(t("Reparatie") + " " + HT.orderNo(id), function () { load(); });
        dr.body.appendChild(detail(o, { reload: function () { dr.close(); return load(); }, close: function () { dr.close(); } }));
      }
      function load() {
        if (HT.stats && HT.stats.refresh) HT.stats.refresh();
        rowsBox.textContent = ""; rowsBox.appendChild(HT.el("p.empty", { text: t("Laden…") }));
        return HT.api("/api/admin/orders").then(function (r) {
          state.all = r.orders || []; paint();
          var want = state.first && HT.hashParam("id");
          if (want && find(want)) { state.first = false; select(find(want).id); }
          else if (state.sel && find(state.sel) && wide()) showPane(state.sel);
          else if (state.first && wide()) { var v = visible(); if (v.length) { state.first = false; select(v[0].id); } }
        }).catch(function (e) { rowsBox.textContent = ""; rowsBox.appendChild(HT.el("p.empty", { text: e.message })); });
      }
      load();
    }
  };
})();
