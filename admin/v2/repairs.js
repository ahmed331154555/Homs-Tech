/* HOMS TECH admin v2: repair requests (service_orders, category reparatie) as a master/detail page with a customer timeline. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  /* Repair flow: request → (customer sends device) → received → repairing → repaired → shipped back / handed over. */
  var STATUSES = ["Nieuw", "Wacht op toestel", "Toestel ontvangen", "In reparatie", "Wacht op leverancier", "Wacht op klant", "Gerepareerd", "Verzonden", "Voltooid", "Mislukt", "Geannuleerd"];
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

  /* Ready-made messages; {placeholders} are filled in before sending. */
  var MESSAGE_TEMPLATES = [
    ["Opsturen of aan huis", "Wij kunnen uw {toestel} op twee manieren repareren:\n\n• Aan huis: onze monteur komt bij u langs. Kies een moment via {afspraaklink}\n• Opsturen: u stuurt uw toestel naar ons op. Kies bij het aanmelden voor ‘Opsturen’ via {afspraaklink}\n\nLaat ons gerust weten wat u het liefst heeft."],
    ["Prijsvoorstel", "De reparatie van uw {toestel} kost € … (inclusief onderdeel).\n\nWilt u dat wij de reparatie uitvoeren? Reageer op deze e-mail of stuur ons een WhatsApp-bericht."],
    ["Meer info nodig", "Om uw reparatie goed te kunnen beoordelen hebben we wat meer informatie nodig: …\n\nKunt u ook een foto van de schade sturen? Dat kan als antwoord op deze e-mail of via WhatsApp."],
    ["Toestel ontvangen", "We hebben uw {toestel} in goede orde ontvangen. We gaan ermee aan de slag en houden u op de hoogte."],
    ["Klaar", "Goed nieuws: uw {toestel} is gerepareerd en klaar. We nemen contact met u op om het terugbezorgen of ophalen af te spreken."]
  ];
  function fillMessage(text, o) {
    var origin = location.origin || "https://homs-tech.nl";
    var map = {
      naam: o.name || "",
      toestel: device(o) || o.service_name || "toestel",
      ordernummer: HT.orderNo(o.id),
      volglink: origin + "/reparatie-volgen.html?no=" + o.id,
      afspraaklink: origin + "/repair.html#reparatie-boeken"
    };
    return String(text || "").replace(/\{(\w+)\}/g, function (all, k) { return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : all; });
  }
  function notifyCard(o, canEdit, phoneDigits, ctx) {
    var msg = HT.el("textarea.input.rp-msg", { rows: "6", maxlength: "2000", disabled: !canEdit, placeholder: t("Persoonlijk bericht (optioneel). Leeg = alleen de status.") });
    var withStatus = HT.el("input", { type: "checkbox", checked: true });
    var chips = HT.el("div.rp-tpls");
    MESSAGE_TEMPLATES.forEach(function (tp) {
      chips.appendChild(HT.el("button.rp-tpl", { type: "button", disabled: !canEdit, text: t(tp[0]), onclick: function () {
        msg.value = fillMessage(tp[1], o); msg.focus();
        var dots = msg.value.indexOf("…"); if (dots > -1) msg.setSelectionRange(dots, dots + 1);
      } }));
    });
    function finalText() { return fillMessage(msg.value.trim(), o); }
    var sendMail = HT.el("button.btn.btn-primary", { type: "button", disabled: !canEdit || !o.email, html: HT.icon("mail", 16) + "<span>" + esc(t("Per e-mail versturen")) + "</span>", onclick: function (e) {
      var text = finalText();
      if (text.indexOf("…") > -1) { HT.toast(t("Vul eerst de puntjes (…) in."), "bad"); msg.focus(); return; }
      save(e.currentTarget, function () { return HT.api("/api/admin/orders/" + o.id + "/notify", { method: "POST", body: { message: text, includeStatus: withStatus.checked } }); }, text ? "Bericht verstuurd en zichtbaar op de volgpagina." : "E-mail verstuurd.", ctx);
    } });
    var wa = HT.el("button.btn", { type: "button", disabled: !phoneDigits, html: HT.icon("chat", 16) + "<span>WhatsApp</span>", onclick: function () {
      var text = finalText() || ("Update over uw reparatie " + (HT.orderNo(o.id)) + ".");
      if (text.indexOf("…") > -1) { HT.toast(t("Vul eerst de puntjes (…) in."), "bad"); msg.focus(); return; }
      var greet = o.name ? "Hallo " + String(o.name).split(" ")[0] + ",\n\n" : "";
      var link = "\n\n" + "Volg uw reparatie: " + fillMessage("{volglink}", o);
      var digits = phoneDigits.replace(/^\+/, "").replace(/^0(?=6)/, "31");
      window.open("https://wa.me/" + digits + "?text=" + encodeURIComponent(greet + text + link), "_blank", "noopener");
    } });
    return card("Klant informeren", [
      HT.el("p.hint", { text: t("Kies een standaardbericht of schrijf zelf iets. De volglink gaat altijd mee."), style: "margin:0 0 10px" }),
      chips, msg,
      HT.el("label.rp-check", null, [withStatus, HT.el("span", { text: t("Huidige status meesturen") })]),
      HT.el("p.hint.rp-ph", { text: t("Tip: {toestel}, {naam}, {volglink} en {afspraaklink} worden automatisch ingevuld.") }),
      HT.el("div.rp-send", null, [sendMail, wa]),
      !o.email ? HT.el("p.hint", { text: t("Geen e-mailadres bekend: gebruik WhatsApp."), style: "margin:8px 0 0" }) : null
    ]);
  }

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
    var choices = STATUSES.indexOf(o.status) < 0 && o.status ? [o.status].concat(STATUSES) : STATUSES;
    var sel = HT.el("select.input", { id: "rpStatus", disabled: !canEdit }, choices.map(function (s) { return HT.el("option", { value: s, text: t(HT.statusLabel(s)), selected: s === o.status }); }));
    var mail = HT.el("input", { type: "checkbox", id: "rpStatusMail" });
    mail.checked = !!o.email;
    side.appendChild(card("Status wijzigen", [
      HT.el("div.field", null, [HT.el("label", { text: t("Status") }), sel]),
      HT.el("label", { style: "display:flex;gap:8px;align-items:center;margin:4px 0 10px;font-size:13px" }, [mail, HT.el("span", { text: t("Klant automatisch per e-mail informeren") })]),
      HT.el("button.btn.btn-primary", { type: "button", disabled: !canEdit, text: t("Status opslaan"), onclick: function (e) {
        var status = sel.value, notify = mail.checked && status !== o.status;
        save(e.currentTarget, function () {
          return HT.api("/api/admin/orders/" + o.id + "/status", { method: "PUT", body: { status: status } }).then(function (r) {
            if (!notify) return r;
            return HT.api("/api/admin/orders/" + o.id + "/notify", { method: "POST", body: { includeStatus: true } })
              .then(function () { HT.toast(t("Klant is per e-mail geïnformeerd."), "ok"); return r; })
              .catch(function (err) { HT.toast(t("Status opgeslagen, maar de e-mail kon niet worden verzonden.") + " " + (err.message || ""), "bad"); return r; });
          });
        }, "Status bijgewerkt.", ctx);
      } })
    ]));

    /* side: customer update — personal message by e-mail or WhatsApp */
    side.appendChild(notifyCard(o, canEdit, phoneDigits, ctx));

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
