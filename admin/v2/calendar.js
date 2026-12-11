/* HOMS TECH admin v2: Agenda › Planning.
 * Day/week calendar of home-repair appointments (and repairs due that day),
 * with move, cancel and reminder actions. Settings stay in the second tab. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var DAYS = ["zo", "ma", "di", "wo", "do", "vr", "za"];
  var MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

  function addDays(iso, n) { var d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function dow(iso) { return new Date(iso + "T12:00:00Z").getUTCDay(); }
  function mondayOf(iso) { var w = dow(iso); return addDays(iso, w === 0 ? -6 : 1 - w); }
  function dayNum(iso) { return Number(iso.slice(8, 10)); }
  function monthName(iso) { return MONTHS[Number(iso.slice(5, 7)) - 1]; }
  function longDay(iso) { return t(["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"][dow(iso)]) + " " + dayNum(iso) + " " + monthName(iso); }
  function tone(status) { return HT.statusTone ? HT.statusTone(status) : "info"; }

  function planning(view) {
    var wide = window.matchMedia("(min-width:900px)").matches;
    var st = { mode: wide ? "week" : "day", date: null, today: null, data: null };
    var label = HT.el("strong.cal-label");
    var modeSeg = HT.el("div.seg.cal-mode");
    var body = HT.el("div.cal-body");
    function nav(step) { st.date = addDays(st.date, step * (st.mode === "week" ? 7 : 1)); load(); }
    var bar = HT.el("div.cal-bar", null, [
      HT.el("div.cal-nav", null, [
        HT.el("button.btn.btn-sm", { type: "button", "aria-label": t("Vorige"), text: "‹", onclick: function () { nav(-1); } }),
        HT.el("button.btn.btn-sm", { type: "button", text: t("Vandaag"), onclick: function () { st.date = st.today; load(); } }),
        HT.el("button.btn.btn-sm", { type: "button", "aria-label": t("Volgende"), text: "›", onclick: function () { nav(1); } })
      ]),
      label, HT.el("span", { style: "flex:1" }), modeSeg
    ]);
    view.append(bar, body);
    function paintMode() {
      modeSeg.textContent = "";
      [["day", "Dag"], ["week", "Week"]].forEach(function (x) {
        modeSeg.appendChild(HT.el("button" + (st.mode === x[0] ? ".on" : ""), { type: "button", text: t(x[1]), onclick: function () { st.mode = x[0]; paintMode(); load(); } }));
      });
    }
    paintMode();

    function load() {
      var from = st.date ? (st.mode === "week" ? mondayOf(st.date) : st.date) : "";
      body.textContent = ""; body.appendChild(HT.el("p.empty", { text: t("Laden…") }));
      var days = st.mode === "week" ? 7 : 1;
      if (!from) { from = ""; }
      HT.api("/api/admin/calendar?days=" + days + (from ? "&from=" + from : "")).then(function (d) {
        st.today = d.today; if (!st.date) { st.date = d.today; if (st.mode === "week" && mondayOf(d.today) !== d.days[0].date) return load(); }
        st.data = d; paint();
      }).catch(function (e) { body.textContent = ""; body.appendChild(HT.el("p.empty", { text: e.message })); });
    }

    function apptCard(a, compact) {
      var c = HT.el("button.cal-appt" + (a.status === "Geannuleerd" ? ".cancel" : ""), { type: "button", onclick: function () { openAppt(a); } });
      c.innerHTML = '<span class="cal-t">' + esc(a.time.replace(" - ", "–")) + (a.reminded ? ' <i title="' + esc(t("Herinnering verstuurd")) + '">✓</i>' : "") + "</span>" +
        "<strong>" + esc(a.name || "—") + "</strong>" +
        (compact ? "" : '<small>' + esc([a.device, a.service].filter(Boolean).join(" · ")) + "</small>") +
        (a.address && !compact ? '<small class="cal-addr">' + esc(a.address) + "</small>" : "") +
        '<span class="cal-st">' + HT.pill(t(HT.statusLabel(a.status || "Nieuw")), tone(a.status)) + (a.technician ? ' <span class="kb-tech">' + esc(a.technician) + "</span>" : "") + "</span>";
      return c;
    }
    function dueChip(r) {
      return HT.el("a.cal-due", { href: "#/repairs?id=" + r.id, title: r.service }, [HT.el("b", { text: HT.orderNo(r.id) }), HT.el("span", { text: r.name + (r.device ? " · " + r.device : "") })]);
    }

    function paint() {
      var d = st.data; body.textContent = "";
      var first = d.days[0].date, last = d.days[d.days.length - 1].date;
      label.textContent = st.mode === "week" ? dayNum(first) + " " + monthName(first) + " – " + dayNum(last) + " " + monthName(last) + " " + last.slice(0, 4) : longDay(first) + " " + first.slice(0, 4);
      var byDay = {}; d.appointments.forEach(function (a) { (byDay[a.date] = byDay[a.date] || []).push(a); });
      var dueBy = {}; d.due.forEach(function (r) { (dueBy[r.date] = dueBy[r.date] || []).push(r); });
      var total = d.appointments.filter(function (a) { return a.status !== "Geannuleerd"; }).length;
      body.appendChild(HT.el("div.cal-sum", null, [
        HT.el("span", { html: "<b>" + total + "</b> " + esc(t(total === 1 ? "afspraak" : "afspraken")) }),
        HT.el("span", { html: "<b>" + d.due.length + "</b> " + esc(t("reparaties klaar te maken")) })
      ]));

      if (st.mode === "day") {
        var day = d.days[0], list = (byDay[day.date] || []), wrap = HT.el("div.cal-day");
        if (dueBy[day.date]) wrap.appendChild(HT.el("div.cal-duebox", null, [HT.el("small", { text: t("Klaar vandaag") })].concat(dueBy[day.date].map(dueChip))));
        if (day.closedLabel) wrap.appendChild(HT.el("p.cal-closed", { text: day.closedLabel }));
        var times = day.slots.slice();
        list.forEach(function (a) { if (times.indexOf(a.time) < 0) times.push(a.time); });
        times.sort();
        if (!times.length) wrap.appendChild(HT.el("p.empty", { text: t("Geen tijden op deze dag.") }));
        times.forEach(function (tm) {
          var here = list.filter(function (a) { return a.time === tm; });
          var row = HT.el("div.cal-row", null, [HT.el("span.cal-time", { text: tm.slice(0, 5) })]);
          var cell = HT.el("div.cal-cell");
          if (here.length) here.forEach(function (a) { cell.appendChild(apptCard(a)); });
          else cell.appendChild(HT.el("span.cal-free", { text: t("Vrij") }));
          row.appendChild(cell); wrap.appendChild(row);
        });
        body.appendChild(wrap);
        return;
      }

      /* week grid */
      var times = {};
      d.days.forEach(function (day) { day.slots.forEach(function (s) { times[s] = 1; }); });
      d.appointments.forEach(function (a) { times[a.time] = 1; });
      var rows = Object.keys(times).sort();
      var grid = HT.el("div.cal-week", { style: "grid-template-columns:64px repeat(" + d.days.length + ",minmax(120px,1fr))" });
      grid.appendChild(HT.el("div.cal-corner"));
      d.days.forEach(function (day) {
        var n = (byDay[day.date] || []).filter(function (a) { return a.status !== "Geannuleerd"; }).length;
        grid.appendChild(HT.el("button.cal-dh" + (day.date === d.today ? ".today" : ""), { type: "button", onclick: function () { st.mode = "day"; st.date = day.date; paintMode(); load(); } }, [
          HT.el("small", { text: t(DAYS[dow(day.date)]) }), HT.el("b", { text: String(dayNum(day.date)) }), n ? HT.el("i", { text: String(n) }) : null
        ]));
      });
      if (d.due.length) {
        grid.appendChild(HT.el("div.cal-time.cal-duet", { text: t("Klaar") }));
        d.days.forEach(function (day) { grid.appendChild(HT.el("div.cal-wduecell", null, (dueBy[day.date] || []).map(dueChip))); });
      }
      rows.forEach(function (tm) {
        grid.appendChild(HT.el("div.cal-time", { text: tm.slice(0, 5) }));
        d.days.forEach(function (day) {
          var here = (byDay[day.date] || []).filter(function (a) { return a.time === tm; });
          var open = day.slots.indexOf(tm) > -1;
          var cell = HT.el("div.cal-wcell" + (open ? "" : ".off") + (day.date === d.today ? ".today" : ""));
          here.forEach(function (a) { cell.appendChild(apptCard(a, true)); });
          grid.appendChild(cell);
        });
      });
      if (!rows.length) body.appendChild(HT.el("p.empty", { text: t("Geen openingstijden ingesteld. Stel ze in bij Beschikbaarheid.") }));
      else body.appendChild(HT.el("div.cal-scroll", null, [grid]));
    }

    function openAppt(a) {
      var d = HT.drawer(a.name + " · " + a.time.replace(" - ", "–"));
      var phone = String(a.phone || "").replace(/[^\d+]/g, ""), wa = phone.replace(/^\+/, "").replace(/^0(?=6)/, "31");
      var maps = a.address ? "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(a.address) : "";
      var info = HT.el("section.card.cal-info");
      info.innerHTML = '<div class="cal-when">' + esc(longDay(a.date)) + " · " + esc(a.time.replace(" - ", "–")) + "</div>" +
        '<div class="kv"><span>' + esc(t("Toestel")) + "</span><strong>" + esc(a.device || "—") + "</strong></div>" +
        '<div class="kv"><span>' + esc(t("Reparatie")) + "</span><strong>" + esc(a.service || "—") + "</strong></div>" +
        '<div class="kv"><span>' + esc(t("Adres")) + "</span><strong>" + esc(a.address || "—") + "</strong></div>" +
        '<div class="kv"><span>' + esc(t("Status")) + "</span><strong>" + HT.pill(t(HT.statusLabel(a.status || "Nieuw")), tone(a.status)) + "</strong></div>" +
        (a.technician ? '<div class="kv"><span>' + esc(t("Monteur")) + "</span><strong>" + esc(a.technician) + "</strong></div>" : "") +
        '<div class="kv"><span>' + esc(t("Herinnering")) + "</span><strong>" + esc(a.reminded ? t("Verstuurd") : a.email ? t("Wordt de dag ervoor verstuurd") : t("Geen e-mailadres")) + "</strong></div>";
      var quick = HT.el("div.cal-quick", null, [
        phone ? HT.el("a.btn", { href: "tel:" + phone, html: HT.icon("phone", 15) + "<span>" + esc(t("Bellen")) + "</span>" }) : null,
        wa ? HT.el("a.btn", { href: "https://wa.me/" + wa, target: "_blank", rel: "noopener", html: HT.icon("chat", 15) + "<span>WhatsApp</span>" }) : null,
        maps ? HT.el("a.btn", { href: maps, target: "_blank", rel: "noopener", html: HT.icon("ext", 15) + "<span>" + esc(t("Route")) + "</span>" }) : null,
        HT.el("a.btn", { href: "#/repairs?id=" + a.id, html: HT.icon("wrench", 15) + "<span>" + esc(t("Open reparatie")) + "</span>", onclick: function () { d.close(); } })
      ]);
      var canEdit = HT.can("orders.update");
      /* Move */
      var dateSel = HT.el("select.input", { "aria-label": t("Dag") });
      for (var i = 0; i < 21; i++) { var iso = addDays(st.today, i); dateSel.appendChild(HT.el("option", { value: iso, text: longDay(iso), selected: iso === a.date })); }
      var slotSel = HT.el("select.input", { "aria-label": t("Tijd") });
      var notify = HT.el("input", { type: "checkbox", checked: !!a.email, disabled: !a.email });
      function loadSlots() {
        slotSel.textContent = ""; slotSel.appendChild(HT.el("option", { text: t("Laden…") }));
        HT.api("/api/admin/calendar?days=1&from=" + dateSel.value).then(function (r) {
          var taken = r.appointments.filter(function (x) { return x.id !== a.id && x.status !== "Geannuleerd"; }).map(function (x) { return x.time; });
          slotSel.textContent = "";
          var day = r.days[0];
          if (!day.slots.length) { slotSel.appendChild(HT.el("option", { value: "", text: day.closedLabel || t("Gesloten") })); return; }
          day.slots.forEach(function (s) { var busy = taken.indexOf(s) > -1; slotSel.appendChild(HT.el("option", { value: busy ? "" : s, disabled: busy, text: s + (busy ? " · " + t("bezet") : ""), selected: s === a.time && dateSel.value === a.date })); });
        });
      }
      dateSel.addEventListener("change", loadSlots); loadSlots();
      var moveBtn = HT.el("button.btn.btn-primary", { type: "button", disabled: !canEdit, text: t("Afspraak verzetten"), onclick: function () {
        if (!slotSel.value) { HT.toast(t("Kies een vrije tijd."), "bad"); return; }
        moveBtn.disabled = true;
        HT.api("/api/admin/repairs/" + a.id + "/appointment", { method: "PUT", body: { date: dateSel.value, time: slotSel.value, notify: notify.checked } }).then(function (r) {
          HT.toast(t("Afspraak verzet.") + (r.mail ? (r.mail.ok ? " " + t("Klant is gemaild.") : " " + (r.mail.error || "")) : ""), r.mail && !r.mail.ok ? "bad" : "ok");
          d.close(); load();
        }).catch(function (e) { moveBtn.disabled = false; HT.toast(e.message, "bad"); });
      } });
      var remindBtn = HT.el("button.btn", { type: "button", disabled: !canEdit || !a.email, html: HT.icon("mail", 15) + "<span>" + esc(t("Herinnering nu sturen")) + "</span>", onclick: function () {
        remindBtn.disabled = true;
        HT.api("/api/admin/repairs/" + a.id + "/reminder", { method: "POST" }).then(function () { HT.toast(t("Herinnering verstuurd."), "ok"); d.close(); load(); })
          .catch(function (e) { remindBtn.disabled = false; HT.toast(e.message, "bad"); });
      } });
      var cancelBtn = HT.el("button.btn.btn-danger", { type: "button", disabled: !canEdit || a.status === "Geannuleerd", text: t("Afspraak annuleren"), onclick: function () {
        if (!window.confirm(t("Deze afspraak annuleren? Het tijdslot komt weer vrij."))) return;
        cancelBtn.disabled = true;
        HT.api("/api/admin/orders/" + a.id + "/status", { method: "PUT", body: { status: "Geannuleerd" } }).then(function () { HT.toast(t("Afspraak geannuleerd."), "ok"); d.close(); load(); })
          .catch(function (e) { cancelBtn.disabled = false; HT.toast(e.message, "bad"); });
      } });
      d.body.append(info, quick,
        HT.el("section.card", null, [HT.el("h3", { text: t("Verzetten"), style: "margin:0 0 10px" }),
          HT.el("div.wo-grid", null, [HT.el("label.field", null, [HT.el("span", { text: t("Dag") }), dateSel]), HT.el("label.field", null, [HT.el("span", { text: t("Tijd") }), slotSel])]),
          HT.el("label", { style: "display:flex;gap:8px;align-items:center;margin:4px 0 12px;font-size:13px" }, [notify, HT.el("span", { text: t("Klant per e-mail laten weten") })]),
          moveBtn]),
        HT.el("div.cal-actions", null, [remindBtn, cancelBtn])
      );
    }
    load();
  }

  /* Agenda page: Planning (calendar) + Beschikbaarheid (existing settings). */
  HT.pages.agenda = {
    render: function (view) {
      var tab = HT.hashParam("tab") === "instellingen" && HT.can("site.save") ? "settings" : "plan";
      var tabs = HT.el("div.rp-tabs", { role: "tablist" });
      var host = HT.el("div");
      view.append(HT.el("div.page-head", null, [HT.el("div", null, [HT.el("h1", { text: t("Agenda") }), HT.el("p", { text: t("Afspraken aan huis en reparaties die klaar moeten zijn.") })])]), tabs, host);
      function paint() {
        tabs.textContent = ""; host.textContent = "";
        [["plan", "Planning", "calendar"], ["settings", "Beschikbaarheid & werkgebied", "gear"]].forEach(function (x) {
          if (x[0] === "settings" && !HT.can("site.save")) return;
          tabs.appendChild(HT.el("button.rp-tab" + (tab === x[0] ? ".on" : ""), { type: "button", role: "tab", "aria-selected": String(tab === x[0]), html: HT.icon(x[2], 16) + "<span>" + esc(t(x[1])) + "</span>", onclick: function () { tab = x[0]; paint(); } }));
        });
        if (tab === "settings") HT.pages.repairAgenda.render(host); else planning(host);
      }
      paint();
    }
  };
})();
