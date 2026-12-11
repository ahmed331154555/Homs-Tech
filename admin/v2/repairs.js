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


  /* ---- work order: technician, due date, intake, parts, photos, printing ---- */
  var DONE = ["Verzonden", "Voltooid", "Mislukt", "Geannuleerd"];
  var staffCache = null;
  function loadStaff() { if (!staffCache) staffCache = HT.api("/api/admin/repairs/staff").then(function (r) { return r.staff || []; }, function () { return []; }); return staffCache; }
  function wo(o) { var w = o && o.workorder; if (typeof w === "string") { try { w = JSON.parse(w); } catch (e) { w = {}; } } return w && typeof w === "object" ? w : {}; }
  function priceNum(o) { var n = Number(String(o.price == null ? "" : o.price).replace(",", ".")); return isFinite(n) ? n : 0; }
  function partsTotal(w) { return (w.parts || []).reduce(function (s, p) { return s + (Number(p.cost) || 0); }, 0); }
  function overdue(o) { return !!o.due_at && DONE.indexOf(o.status) < 0 && new Date(o.due_at).getTime() < Date.now(); }
  function pad(n) { return String(n).padStart(2, "0"); }
  function toLocalInput(v) { if (!v) return ""; var d = new Date(v); if (isNaN(d)) return ""; return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function dueLabel(o) {
    if (!o.due_at) return "";
    var d = new Date(o.due_at), today = new Date(); today.setHours(0, 0, 0, 0);
    var diff = Math.round((new Date(d).setHours(0, 0, 0, 0) - today) / 86400000);
    var time = pad(d.getHours()) + ":" + pad(d.getMinutes());
    return (diff === 0 ? t("Vandaag") : diff === 1 ? t("Morgen") : diff === -1 ? t("Gisteren") : HT.day(d.toISOString().slice(0, 10))) + " " + time;
  }

  function workorderCard(o, canEdit, ctx) {
    var w = wo(o), parts = (w.parts || []).map(function (p) { return { name: p.name, cost: p.cost, supplier: p.supplier || "" }; });
    var techIn = HT.el("input.input", { value: o.technician || "", list: "rpStaff" + o.id, placeholder: t("Kies of typ een naam"), disabled: !canEdit });
    var staffList = HT.el("datalist", { id: "rpStaff" + o.id });
    loadStaff().then(function (list) { list.forEach(function (n) { staffList.appendChild(HT.el("option", { value: n })); }); });
    var dueIn = HT.el("input.input", { type: "datetime-local", value: toLocalInput(o.due_at), disabled: !canEdit });
    var imeiIn = HT.el("input.input", { value: o.imei || "", placeholder: "IMEI / serienummer", maxlength: 40, disabled: !canEdit, autocomplete: "off" });
    var priceIn = HT.el("input.input", { value: o.price != null && o.price !== "" ? String(o.price).replace(".", ",") : "", inputmode: "decimal", placeholder: "0,00", disabled: !canEdit });
    var condIn = HT.el("textarea.input", { rows: 2, maxlength: 500, placeholder: t("Bijv. barst rechtsboven, kras op achterkant"), disabled: !canEdit }); condIn.value = w.condition || "";
    var accIn = HT.el("input.input", { value: w.accessories || "", maxlength: 300, placeholder: t("Bijv. hoesje, oplader, simkaart"), disabled: !canEdit });
    var codeIn = HT.el("input.input", { value: w.lockCode || "", maxlength: 40, placeholder: t("Alleen als de klant dat wil"), disabled: !canEdit, autocomplete: "off" });
    var noteIn = HT.el("textarea.input", { rows: 2, maxlength: 1500, placeholder: t("Interne notities voor de monteur"), disabled: !canEdit }); noteIn.value = w.intakeNotes || "";
    var partsBox = HT.el("div.wo-parts"), sum = HT.el("div.wo-sum");
    function money(v) { var n = Number(String(v == null ? "" : v).replace(",", ".")); return isFinite(n) ? n : 0; }
    function paintSum() {
      var cost = parts.reduce(function (s, p) { return s + money(p.cost); }, 0), price = money(priceIn.value), profit = price - cost;
      sum.innerHTML = '<div><span>' + esc(t("Prijs klant")) + "</span><b>" + HT.money(price) + "</b></div>" +
        '<div><span>' + esc(t("Onderdelen")) + "</span><b>− " + HT.money(cost) + "</b></div>" +
        '<div class="' + (profit < 0 ? "neg" : "pos") + '"><span>' + esc(t("Winst")) + "</span><b>" + HT.money(profit) + "</b></div>";
    }
    function paintParts() {
      partsBox.textContent = "";
      parts.forEach(function (p, i) {
        var n = HT.el("input.input", { value: p.name, placeholder: t("Onderdeel, bijv. scherm iPhone 13"), maxlength: 120, disabled: !canEdit });
        var c = HT.el("input.input.wo-cost", { value: p.cost ? String(p.cost).replace(".", ",") : "", inputmode: "decimal", placeholder: "€ 0,00", disabled: !canEdit });
        n.addEventListener("input", function () { p.name = n.value; });
        c.addEventListener("input", function () { p.cost = c.value; paintSum(); });
        partsBox.appendChild(HT.el("div.wo-part", null, [n, c, canEdit ? HT.el("button.btn.btn-sm.wo-x", { type: "button", "aria-label": t("Verwijderen"), text: "×", onclick: function () { parts.splice(i, 1); paintParts(); paintSum(); } }) : null]));
      });
      if (canEdit) partsBox.appendChild(HT.el("button.btn.btn-sm", { type: "button", html: HT.icon("plus", 14) + "<span>" + esc(t("Onderdeel toevoegen")) + "</span>", onclick: function () { parts.push({ name: "", cost: "" }); paintParts(); var ins = partsBox.querySelectorAll("input"); if (ins.length) ins[ins.length - 2].focus(); } }));
    }
    priceIn.addEventListener("input", paintSum);
    paintParts(); paintSum();
    var saveBtn = HT.el("button.btn.btn-primary", { type: "button", disabled: !canEdit, text: t("Werkbon opslaan"), onclick: function (e) {
      var dueVal = dueIn.value ? new Date(dueIn.value).toISOString() : null;
      save(e.currentTarget, function () {
        return HT.api("/api/admin/repairs/" + o.id + "/workorder", { method: "PUT", body: {
          technician: techIn.value.trim(), dueAt: dueVal, imei: imeiIn.value.trim(), price: priceIn.value.trim(),
          workorder: { condition: condIn.value, accessories: accIn.value, lockCode: codeIn.value, intakeNotes: noteIn.value, parts: parts.map(function (p) { return { name: String(p.name || "").trim(), cost: money(p.cost), supplier: p.supplier || "" }; }) }
        } });
      }, "Werkbon opgeslagen.", ctx);
    } });
    var head = HT.el("div.wo-head", null, [
      HT.el("h3", { text: t("Werkbon") }),
      overdue(o) ? HT.el("span", { html: HT.pill(t("Te laat"), "bad") }) : o.due_at ? HT.el("span", { html: HT.pill(t("Klaar") + ": " + dueLabel(o), "info") }) : null
    ]);
    var c = HT.el("section.card.wo", null, [head,
      HT.el("div.wo-grid", null, [
        HT.el("label.field", null, [HT.el("span", { text: t("Monteur") }), techIn, staffList]),
        HT.el("label.field", null, [HT.el("span", { text: t("Klaar op") }), dueIn]),
        HT.el("label.field", null, [HT.el("span", { text: t("IMEI / serienummer") }), imeiIn]),
        HT.el("label.field", null, [HT.el("span", { text: t("Prijs klant (€)") }), priceIn])
      ]),
      HT.el("div.wo-grid", null, [
        HT.el("label.field.wo-wide", null, [HT.el("span", { text: t("Staat bij ontvangst") }), condIn]),
        HT.el("label.field", null, [HT.el("span", { text: t("Meegeleverd") }), accIn]),
        HT.el("label.field", null, [HT.el("span", { text: t("Toegangscode") }), codeIn])
      ]),
      HT.el("label.field", null, [HT.el("span", { text: t("Notities monteur") }), noteIn]),
      HT.el("div.wo-sub", { text: t("Onderdelen en kosten") }), partsBox, sum,
      HT.el("div.wo-actions", null, [saveBtn])
    ]);
    return c;
  }

  function photosCard(o, canEdit) {
    var grid = HT.el("div.wo-photos"), pick = HT.el("input", { type: "file", accept: "image/*", multiple: true, hidden: true });
    var add = HT.el("button.btn.btn-sm", { type: "button", disabled: !canEdit, html: HT.icon("plus", 14) + "<span>" + esc(t("Foto maken / kiezen")) + "</span>", onclick: function () { pick.click(); } });
    function load() {
      HT.api("/api/admin/repairs/" + o.id + "/photos").then(function (r) {
        grid.textContent = "";
        if (!(r.photos || []).length) { grid.appendChild(HT.el("p.hint", { text: t("Leg de staat van het toestel vast bij ontvangst en na de reparatie.") })); return; }
        r.photos.forEach(function (p) {
          grid.appendChild(HT.el("figure.wo-photo", null, [
            HT.el("a", { href: p.url, target: "_blank", rel: "noopener" }, [HT.el("img", { src: p.url, alt: t("Foto"), loading: "lazy" })]),
            canEdit ? HT.el("button", { type: "button", "aria-label": t("Verwijderen"), text: "×", onclick: function () { HT.api("/api/admin/repairs/" + o.id + "/photos/" + p.id, { method: "DELETE" }).then(load).catch(function (e) { HT.toast(e.message, "bad"); }); } }) : null
          ]));
        });
      }).catch(function (e) { grid.textContent = ""; grid.appendChild(HT.el("p.hint", { text: e.message })); });
    }
    pick.addEventListener("change", function () {
      var files = [].slice.call(pick.files || []); pick.value = "";
      if (!files.length) return;
      add.disabled = true;
      files.reduce(function (pr, f) { return pr.then(function () { return HT.compressImage(f).then(function (url) { return HT.api("/api/admin/repairs/" + o.id + "/photos", { method: "POST", body: { image: url } }); }); }); }, Promise.resolve())
        .then(function () { HT.toast(t("Foto's opgeslagen."), "ok"); }).catch(function (e) { HT.toast(e.message, "bad"); })
        .then(function () { add.disabled = false; load(); });
    });
    load();
    return HT.el("section.card", null, [HT.el("div.wo-head", null, [HT.el("h3", { text: t("Foto's van het toestel") }), add]), grid, pick]);
  }

  /* Intake receipt (A4/A5) and a small label for the device bag. */
  var companyCache = null;
  function company() { if (!companyCache) companyCache = fetch("/api/company").then(function (r) { return r.json(); }).then(function (d) { return d.company || {}; }).catch(function () { return {}; }); return companyCache; }
  function printDoc(title, bodyHtml, css) {
    var w = window.open("", "_blank", "width=720,height=900");
    if (!w) { HT.toast(t("Sta pop-ups toe om af te drukken."), "bad"); return; }
    w.document.write('<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>' + esc(title) + "</title><style>" + css + "</style></head><body>" + bodyHtml + "<script>window.onload=function(){setTimeout(function(){window.print()},150)}<\/script></body></html>");
    w.document.close();
  }
  function printReceipt(o) {
    company().then(function (c) {
      var w = wo(o), dev = device(o) || "—", no = HT.orderNo(o.id);
      var addr = [c.address, [c.postalCode, c.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
      var row = function (k, v) { return v ? "<tr><th>" + esc(k) + "</th><td>" + esc(v) + "</td></tr>" : ""; };
      var html = '<header><div><h1>' + esc(c.tradeName || "HOMS TECH") + "</h1><p>" + esc([addr, c.phone, c.email && !/@inbound\./i.test(c.email) ? c.email : ""].filter(Boolean).join(" · ")) + "</p>" +
        (c.kvkNumber ? "<p>KvK " + esc(c.kvkNumber) + (c.vatId ? " · Btw " + esc(c.vatId) : "") + "</p>" : "") + '</div><div class="no"><small>Ontvangstbewijs</small><b>' + esc(no) + "</b><small>" + esc(new Date().toLocaleDateString("nl-NL")) + "</small></div></header>" +
        "<h2>Klant</h2><table>" + row("Naam", o.name) + row("Telefoon", o.phone) + row("E-mail", o.email) + "</table>" +
        "<h2>Toestel</h2><table>" + row("Toestel", dev) + row("IMEI / serienummer", o.imei) + row("Reparatie", o.service_name) + row("Staat bij ontvangst", w.condition) + row("Meegeleverd", w.accessories) +
        row("Prijs (incl. btw)", o.price !== "" && o.price != null ? HT.money(o.price) : "Volgt na diagnose") + row("Klaar (verwacht)", o.due_at ? new Date(o.due_at).toLocaleString("nl-NL", { dateStyle: "medium", timeStyle: "short" }) : "") + "</table>" +
        '<p class="small">Volg uw reparatie op homs-tech.nl/reparatie-volgen.html met nummer <b>' + esc(no) + "</b>. Maak vooraf een back-up van uw gegevens; wij zijn niet aansprakelijk voor verlies van gegevens. Op de reparatie geldt 12 maanden garantie volgens onze algemene voorwaarden (homs-tech.nl/voorwaarden.html). Niet opgehaalde toestellen bewaren wij 3 maanden na onze laatste herinnering.</p>" +
        '<div class="sign"><div>Handtekening klant</div><div>Voor HOMS TECH</div></div>';
      printDoc("Ontvangstbewijs " + no, html, "body{font:13px/1.5 Arial,sans-serif;color:#111;margin:28px}header{display:flex;justify-content:space-between;gap:20px;border-bottom:2px solid #111;padding-bottom:12px;margin-bottom:16px}h1{margin:0;font-size:22px}header p{margin:2px 0;color:#444;font-size:12px}.no{text-align:right}.no b{display:block;font-size:24px}.no small{display:block;color:#555}h2{font-size:14px;margin:16px 0 6px;text-transform:uppercase;letter-spacing:.05em}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #ddd;vertical-align:top}th{width:38%;color:#444;font-weight:600}.small{font-size:11px;color:#444;margin-top:18px}.sign{display:flex;gap:40px;margin-top:46px}.sign div{flex:1;border-top:1px solid #111;padding-top:6px;font-size:12px}@page{margin:12mm}");
    });
  }
  function printLabel(o) {
    var no = HT.orderNo(o.id);
    var html = '<div class="lb"><b>' + esc(no) + "</b><span>" + esc(o.name || "") + "</span><span>" + esc(device(o) || "") + "</span><span>" + esc(o.service_name || "") + "</span><small>" + esc([o.phone, o.due_at ? "Klaar " + new Date(o.due_at).toLocaleDateString("nl-NL") : ""].filter(Boolean).join(" · ")) + "</small></div>";
    printDoc("Label " + no, html, "@page{size:62mm 40mm;margin:0}body{margin:0;font-family:Arial,sans-serif}.lb{box-sizing:border-box;width:62mm;height:40mm;padding:3mm 4mm;display:flex;flex-direction:column;justify-content:center;gap:1mm;overflow:hidden}.lb b{font-size:20pt;line-height:1}.lb span{font-size:9pt;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lb small{font-size:7.5pt;color:#333}");
  }

  /* New ticket for a walk-in / phone customer. */
  var catalogCache = null;
  function repairCatalog() { if (!catalogCache) catalogCache = fetch("/api/repair/catalog").then(function (r) { return r.json(); }).catch(function () { return { models: [], repairs: [] }; }); return catalogCache; }
  function newTicket(onDone) {
    var d = HT.drawer(t("Nieuwe reparatie"));
    var f = {};
    function inp(key, label, opts) { opts = opts || {}; var el = HT.el(opts.tag || "input.input", { type: opts.type || "text", placeholder: opts.ph || "", list: opts.list || null, inputmode: opts.mode || null, maxlength: opts.max || 200, autocomplete: "off" }); f[key] = el; return HT.el("label.field" + (opts.wide ? ".wo-wide" : ""), null, [HT.el("span", { text: t(label) }), el]); }
    var models = HT.el("datalist", { id: "rpNewModels" }), repairs = HT.el("datalist", { id: "rpNewRepairs" }), staff = HT.el("datalist", { id: "rpNewStaff" });
    repairCatalog().then(function (c) {
      (c.models || []).forEach(function (m) { models.appendChild(HT.el("option", { value: m.name })); });
      (c.repairs || []).forEach(function (r) { repairs.appendChild(HT.el("option", { value: r.name })); });
    });
    loadStaff().then(function (l) { l.forEach(function (n) { staff.appendChild(HT.el("option", { value: n })); }); });
    var tomorrow = new Date(Date.now() + 86400000); tomorrow.setHours(17, 0, 0, 0);
    var go = HT.el("button.btn.btn-primary", { type: "button", text: t("Reparatie aanmaken") });
    var printAfter = HT.el("input", { type: "checkbox", checked: true });
    d.body.append(
      HT.el("div.wo-sub", { text: t("Klant") }),
      HT.el("div.wo-grid", null, [inp("name", "Naam"), inp("phone", "Telefoon", { type: "tel", mode: "tel" }), inp("email", "E-mail (optioneel)", { type: "email", mode: "email" })]),
      HT.el("div.wo-sub", { text: t("Toestel en reparatie") }),
      HT.el("div.wo-grid", null, [inp("model", "Toestel", { list: "rpNewModels", ph: "iPhone 13" }), inp("issue", "Reparatie", { list: "rpNewRepairs", ph: t("Scherm vervangen") }), inp("price", "Prijs (€)", { mode: "decimal", ph: "0,00" }), inp("imei", "IMEI / serienummer", { max: 40 })]),
      HT.el("div.wo-grid", null, [inp("condition", "Staat bij ontvangst", { tag: "textarea.input", wide: true, max: 500 }), inp("accessories", "Meegeleverd"), inp("lockCode", "Toegangscode")]),
      HT.el("div.wo-grid", null, [inp("technician", "Monteur", { list: "rpNewStaff" }), inp("due", "Klaar op", { type: "datetime-local" })]),
      models, repairs, staff,
      HT.el("label", { style: "display:flex;gap:8px;align-items:center;margin:12px 0" }, [printAfter, HT.el("span", { text: t("Ontvangstbewijs direct afdrukken") })]),
      go
    );
    f.due.value = toLocalInput(tomorrow);
    setTimeout(function () { f.name.focus(); }, 60);
    go.addEventListener("click", function () {
      var model = f.model.value.trim(), brand = /iphone|ipad|apple/i.test(model) ? "Apple" : /galaxy|samsung/i.test(model) ? "Samsung" : /pixel/i.test(model) ? "Google" : "";
      var body = { name: f.name.value, phone: f.phone.value, email: f.email.value, model: model, brand: brand, issue: f.issue.value, price: f.price.value, imei: f.imei.value, technician: f.technician.value,
        dueAt: f.due.value ? new Date(f.due.value).toISOString() : null, workorder: { condition: f.condition.value, accessories: f.accessories.value, lockCode: f.lockCode.value } };
      go.disabled = true;
      HT.api("/api/admin/repairs", { method: "POST", body: body }).then(function (r) {
        HT.toast(t("Reparatie aangemaakt."), "ok"); d.close();
        if (printAfter.checked) printReceipt({ id: r.id, name: body.name, phone: body.phone, email: body.email, imei: body.imei, service_name: body.issue, price: body.price.replace(",", "."), due_at: body.dueAt, extra_fields: JSON.stringify({ brand: brand, model: model }), workorder: body.workorder });
        onDone(r.id);
      }).catch(function (e) { go.disabled = false; HT.toast(e.message, "bad"); });
    });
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
      HT.el("div.wo-print", null, [
        HT.el("button.btn.btn-sm", { type: "button", html: HT.icon("invoice", 15) + "<span>" + esc(t("Ontvangstbewijs")) + "</span>", onclick: function () { printReceipt(o); } }),
        HT.el("button.btn.btn-sm", { type: "button", html: HT.icon("tag", 15) + "<span>" + esc(t("Label")) + "</span>", onclick: function () { printLabel(o); } })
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
    main.appendChild(workorderCard(o, canEdit, ctx));
    main.appendChild(photosCard(o, canEdit));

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
      var mode = "list"; try { mode = localStorage.getItem("homsRepairView") || "list"; } catch (e) {}
      var techFilter = "";
      var techSel = HT.el("select.input.rp-techf", { "aria-label": t("Monteur") }, [HT.el("option", { value: "", text: t("Alle monteurs") })]);
      techSel.addEventListener("change", function () { techFilter = techSel.value; paint(); });
      var modeBtns = HT.el("div.seg.rp-mode");
      function paintMode() {
        modeBtns.textContent = "";
        [["list", "Lijst"], ["board", "Kanban"]].forEach(function (x) {
          modeBtns.appendChild(HT.el("button" + (mode === x[0] ? ".on" : ""), { type: "button", text: t(x[1]), onclick: function () { mode = x[0]; try { localStorage.setItem("homsRepairView", mode); } catch (e) {} paintMode(); layout(); paint(); } }));
        });
      }
      var newBtn = HT.el("button.btn.btn-primary", { type: "button", disabled: !HT.can("orders.update"), html: HT.icon("plus", 16) + "<span>" + esc(t("Nieuwe reparatie")) + "</span>", onclick: function () { newTicket(function (id) { load().then(function () { if (!find(id)) return; if (mode === "board") openDrawer(id); else select(id); }); }); } });
      var overdueEl = HT.el("span.rp-overdue");
      view.appendChild(HT.el("div.rp-bar2", null, [modeBtns, techSel, overdueEl, HT.el("span", { style: "flex:1" }), newBtn]));
      var board = HT.el("div.kb");
      var left = HT.el("aside.card.ow-list", null, [
        HT.el("div.ow-head", null, [HT.el("h2", { html: HT.icon("wrench", 20) + "<span>" + esc(t("Reparaties")) + "</span>" }), count,
          HT.el("button.btn.btn-sm", { type: "button", title: t("Vernieuwen"), "aria-label": t("Vernieuwen"), html: HT.icon("refresh", 15), onclick: function () { load(); } })]),
        tabs, HT.el("div.ow-search", null, [search]), rowsBox
      ]);
      var owWrap = HT.el("div.ow", null, [left, pane]);
      view.appendChild(owWrap); view.appendChild(board);
      function layout() { owWrap.hidden = mode === "board"; board.hidden = mode !== "board"; }
      paintMode(); layout();
      placeholder();
      search.addEventListener("input", function () { state.q = search.value.trim(); paint(); });

      function placeholder() { pane.textContent = ""; pane.appendChild(HT.el("div.card.ow-empty", null, [HT.el("p.empty", { text: t("Selecteer een reparatie om de details te zien.") })])); }
      function visible() { return state.all.filter(function (o) { return (!state.status || o.status === state.status) && (!techFilter || (o.technician || "") === techFilter) && matches(o, state.q); }); }
      var COLS = [["Nieuw", ["Nieuw"]], ["Wacht op toestel", ["Wacht op toestel"]], ["Binnen", ["Toestel ontvangen"]], ["In reparatie", ["In reparatie"]], ["Wacht", ["Wacht op leverancier", "Wacht op klant"]], ["Klaar", ["Gerepareerd"]], ["Afgerond", ["Verzonden", "Voltooid"]]];
      function paintBoard() {
        board.textContent = "";
        var weekAgo = Date.now() - 14 * 86400000;
        var list = state.all.filter(function (o) { return (!techFilter || (o.technician || "") === techFilter) && matches(o, state.q); });
        COLS.forEach(function (col) {
          var items = list.filter(function (o) { return col[1].indexOf(o.status || "Nieuw") > -1; });
          if (col[0] === "Afgerond") items = items.filter(function (o) { return new Date(o.created_at).getTime() > weekAgo; });
          items.sort(function (a, b) { var ad = a.due_at ? new Date(a.due_at).getTime() : Infinity, bd = b.due_at ? new Date(b.due_at).getTime() : Infinity; return ad - bd; });
          var body = HT.el("div.kb-body");
          var colEl = HT.el("section.kb-col", { "data-status": col[1][0] }, [HT.el("header", null, [HT.el("strong", { text: t(col[0]) }), HT.el("b", { text: String(items.length) })]), body]);
          items.forEach(function (o) {
            var c = HT.el("button.kb-card" + (overdue(o) ? ".late" : ""), { type: "button", draggable: HT.can("orders.update") ? "true" : "false", onclick: function () { openDrawer(o.id); } });
            c.innerHTML = '<span class="kb-top"><b>' + esc(HT.orderNo(o.id)) + "</b>" + (overdue(o) ? HT.pill(t("Te laat"), "bad") : o.due_at ? '<small class="kb-due">' + HT.icon("calendar", 12) + esc(dueLabel(o)) + "</small>" : "") + "</span>" +
              '<strong class="kb-name">' + esc(o.name || "—") + "</strong>" +
              '<span class="kb-dev">' + esc([device(o), o.service_name].filter(Boolean).join(" · ")) + "</span>" +
              '<span class="kb-foot">' + (o.technician ? '<span class="kb-tech">' + esc(o.technician) + "</span>" : '<span class="kb-tech none">' + esc(t("Geen monteur")) + "</span>") + (o.price !== "" && o.price != null ? "<b>" + HT.money(o.price) + "</b>" : "") + "</span>";
            c.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", String(o.id)); e.dataTransfer.effectAllowed = "move"; c.classList.add("drag"); });
            c.addEventListener("dragend", function () { c.classList.remove("drag"); });
            body.appendChild(c);
          });
          if (!items.length) body.appendChild(HT.el("p.kb-empty", { text: t("Leeg") }));
          colEl.addEventListener("dragover", function (e) { e.preventDefault(); colEl.classList.add("over"); });
          colEl.addEventListener("dragleave", function () { colEl.classList.remove("over"); });
          colEl.addEventListener("drop", function (e) {
            e.preventDefault(); colEl.classList.remove("over");
            var id = e.dataTransfer.getData("text/plain"), o = find(id), status = colEl.getAttribute("data-status");
            if (!o || col[1].indexOf(o.status) > -1) return;
            var prev = o.status; o.status = status; paintBoard();
            HT.api("/api/admin/orders/" + o.id + "/status", { method: "PUT", body: { status: status } })
              .then(function () { HT.toast(t("Status") + ": " + t(HT.statusLabel(status)), "ok"); if (HT.stats && HT.stats.refresh) HT.stats.refresh(); })
              .catch(function (err) { o.status = prev; paintBoard(); HT.toast(err.message, "bad"); });
          });
          board.appendChild(colEl);
        });
      }
      function find(id) { return state.all.filter(function (o) { return String(o.id) === String(id); })[0]; }
      function paint() {
        var late = state.all.filter(overdue).length;
        overdueEl.innerHTML = late ? HT.pill(late + " " + t("te laat"), "bad") : "";
        var techs = {}; state.all.forEach(function (o) { if (o.technician) techs[o.technician] = 1; });
        var known = [].slice.call(techSel.options).map(function (x) { return x.value; });
        Object.keys(techs).sort().forEach(function (n) { if (known.indexOf(n) < 0) techSel.appendChild(HT.el("option", { value: n, text: n })); });
        if (mode === "board") { paintBoard(); return; }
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
            '<span class="who"><strong>' + esc(o.name || "—") + (overdue(o) ? " " + HT.pill(t("Te laat"), "bad") : "") + "</strong><small>" + esc([device(o), o.service_name, o.technician].filter(Boolean).join(" · ")) + " · " + esc(when(o.created_at)) + "</small></span>" +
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
