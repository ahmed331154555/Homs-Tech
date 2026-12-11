/* HOMS TECH admin v2: Klanten › Alle klanten (CRM).
 * One profile per person across accounts, shop orders, repairs, buybacks and
 * chats: totals, labels, notes, timeline, merging duplicates and CSV export. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var SRC = {
    account: ["user", "Account", null],
    order: ["cart", "Bestelling", function (i) { return "#/orders?id=" + i.id; }],
    repair: ["wrench", "Reparatie", function (i) { return "#/repairs?id=" + i.id; }],
    buyback: ["download", "Inkoop", function (i) { return "#/buyback?id=" + i.id; }],
    chat: ["chat", "Chat", function (i) { return "#/chat?id=" + i.id; }]
  };
  function initials(n) { var p = String(n || "?").trim().split(/\s+/); return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase(); }
  function ago(iso) {
    if (!iso) return "";
    var d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
    return d <= 0 ? t("vandaag") : d === 1 ? t("gisteren") : d < 31 ? d + " " + t("dagen geleden") : HT.date(iso);
  }
  function waLink(phone) { var d = String(phone || "").replace(/\D/g, ""); if (/^06\d{8}$/.test(d)) d = "31" + d.slice(1); return d.length >= 9 ? "https://wa.me/" + d : ""; }
  function interactions(p) { return p.counts.orders + p.counts.repairs + p.counts.buybacks; }

  function crm(view) {
    var st = { people: [], dups: [], q: "", filter: "", sel: null };
    var wide = function () { return window.matchMedia("(min-width:1100px)").matches; };
    var search = HT.el("input.input", { type: "search", placeholder: t("Zoek op naam, e-mail of telefoon"), "aria-label": t("Zoeken") });
    var filters = HT.el("div.crm-filters");
    var kpis = HT.el("div.crm-kpis");
    var rowsBox = HT.el("div.ow-rows"), pane = HT.el("div.ow-pane");
    var exportBtn = HT.el("a.btn.btn-sm", { href: "/api/admin/crm/export.csv", html: HT.icon("download", 15) + "<span>" + esc(t("Exporteren (CSV)")) + "</span>" });
    var left = HT.el("aside.card.ow-list", null, [
      HT.el("div.ow-head", null, [HT.el("h2", { html: HT.icon("users", 20) + "<span>" + esc(t("Klanten")) + "</span>" }), exportBtn]),
      HT.el("div.ow-search", null, [search]), filters, rowsBox
    ]);
    view.append(kpis, HT.el("div.ow", null, [left, pane]));
    search.addEventListener("input", function () { st.q = search.value.trim().toLowerCase(); paint(); });
    function placeholder() { pane.textContent = ""; pane.appendChild(HT.el("div.card.ow-empty", null, [HT.el("p.empty", { text: t("Kies een klant om alles van die klant te zien.") })])); }

    function visible() {
      if (st.filter === "dups") {
        var keys = {}; st.dups.forEach(function (g) { g.keys.forEach(function (k) { keys[k] = 1; }); });
        return st.people.filter(function (p) { return keys[p.key]; });
      }
      return st.people.filter(function (p) {
        if (st.filter === "account" && !p.hasAccount) return false;
        if (st.filter === "repeat" && interactions(p) < 2) return false;
        if (st.filter === "tagged" && !(p.tags || []).length) return false;
        if (!st.q) return true;
        return [p.name, p.email, p.phone, (p.tags || []).join(" ")].join(" ").toLowerCase().indexOf(st.q) > -1;
      });
    }
    function paint() {
      var total = st.people.length, repeat = st.people.filter(function (p) { return interactions(p) >= 2; }).length;
      var spend = st.people.reduce(function (s, p) { return s + p.spend; }, 0);
      kpis.innerHTML = '<div><small>' + esc(t("Klanten")) + "</small><b>" + total + "</b></div>" +
        '<div><small>' + esc(t("Terugkerend")) + "</small><b>" + (total ? Math.round(repeat / total * 100) : 0) + "%</b></div>" +
        '<div><small>' + esc(t("Totaal besteed")) + "</small><b>" + HT.money(spend) + "</b></div>" +
        '<div><small>' + esc(t("Gem. per klant")) + "</small><b>" + HT.money(total ? spend / total : 0) + "</b></div>";
      filters.textContent = "";
      [["", "Alle"], ["account", "Met account"], ["repeat", "Terugkerend"], ["tagged", "Met label"], ["dups", "Mogelijk dubbel · " + st.dups.length]].forEach(function (f) {
        if (f[0] === "dups" && !st.dups.length) return;
        filters.appendChild(HT.el("button.rb-chip" + (st.filter === f[0] ? ".on" : "") + (f[0] === "dups" ? ".warn" : ""), { type: "button", text: t(f[1].split(" · ")[0]) + (f[1].indexOf(" · ") > -1 ? " · " + f[1].split(" · ")[1] : ""), onclick: function () { st.filter = st.filter === f[0] ? "" : f[0]; paint(); } }));
      });
      rowsBox.textContent = "";
      if (st.filter === "dups") { paintDups(); return; }
      var list = visible();
      if (!list.length) { rowsBox.appendChild(HT.el("p.empty", { text: t("Geen klanten gevonden.") })); return; }
      list.slice(0, 400).forEach(function (p) {
        var r = HT.el("button.ow-row.crm-row" + (st.sel === p.key ? ".on" : ""), { type: "button", onclick: function () { select(p.key); } });
        var counts = [p.counts.orders ? HT.icon("cart", 13) + p.counts.orders : "", p.counts.repairs ? HT.icon("wrench", 13) + p.counts.repairs : "", p.counts.buybacks ? HT.icon("download", 13) + p.counts.buybacks : "", p.counts.chats ? HT.icon("chat", 13) + p.counts.chats : ""].filter(Boolean).map(function (x) { return "<i>" + x + "</i>"; }).join("");
        r.innerHTML = '<span class="crm-av">' + esc(initials(p.name || p.email)) + "</span>" +
          '<span class="who"><strong>' + esc(p.name || p.email || p.phone) + (p.hasAccount ? ' <em class="crm-acc">' + esc(t("account")) + "</em>" : "") + "</strong><small>" + esc(p.email || p.phone || "") + "</small>" +
          '<span class="crm-counts">' + counts + ((p.tags || []).slice(0, 2).map(function (tg) { return '<em class="crm-tag">' + esc(tg) + "</em>"; }).join("")) + "</span></span>" +
          '<span class="amt">' + (p.spend ? HT.money(p.spend) : "") + "<small>" + esc(ago(p.last)) + "</small></span>";
        rowsBox.appendChild(r);
      });
    }
    function byKey(k) { return st.people.filter(function (p) { return p.key === k; })[0]; }
    function paintDups() {
      st.dups.forEach(function (g) {
        var ps = g.keys.map(byKey).filter(Boolean);
        if (ps.length < 2) return;
        ps.sort(function (a, b) { return (b.hasAccount - a.hasAccount) || (interactions(b) - interactions(a)); });
        var box = HT.el("div.crm-dup", null, [HT.el("small", { text: t(g.reason) })]);
        ps.forEach(function (p, i) { box.appendChild(HT.el("div.crm-dupp", null, [HT.el("b", { text: (i === 0 ? "★ " : "") + (p.name || "—") }), HT.el("span", { text: [p.email, p.phone].filter(Boolean).join(" · ") })])); });
        box.appendChild(HT.el("button.btn.btn-sm", { type: "button", disabled: !HT.can("customers.update"), text: t("Samenvoegen in") + " " + (ps[0].name || ps[0].email), onclick: function (e) {
          e.currentTarget.disabled = true;
          ps.slice(1).reduce(function (pr, p) { return pr.then(function () { return HT.api("/api/admin/crm/merge", { method: "POST", body: { main: ps[0].key, alias: p.key } }); }); }, Promise.resolve())
            .then(function () { HT.toast(t("Samengevoegd."), "ok"); load(); }).catch(function (err) { HT.toast(err.message, "bad"); });
        } }));
        rowsBox.appendChild(box);
      });
    }
    function select(key) {
      st.sel = key; paint();
      if (wide()) { pane.textContent = ""; pane.appendChild(HT.el("p.empty", { text: t("Laden…") })); detail(key, pane); }
      else { var d = HT.drawer(t("Klant"), function () { load(); }); detail(key, d.body, d); }
    }

    function detail(key, host, drawer) {
      HT.api("/api/admin/crm/person?key=" + encodeURIComponent(key)).then(function (r) {
        var p = r.person; host.textContent = "";
        if (drawer) drawer.setTitle(p.name || p.email || t("Klant"));
        var wa = waLink(p.phone), canEdit = HT.can("customers.update");
        host.appendChild(HT.el("section.card.crm-head", null, [
          HT.el("span.crm-av.lg", { text: initials(p.name || p.email) }),
          HT.el("div", null, [
            HT.el("h2", { text: p.name || p.email || p.phone }),
            HT.el("p", { text: [p.email, p.phone].filter(Boolean).join(" · ") }),
            HT.el("p.hint", { text: t("Klant sinds") + " " + (p.first ? HT.date(p.first) : "—") + " · " + t("laatst") + " " + ago(p.last) })
          ]),
          HT.el("div.crm-actions", null, [
            p.email ? HT.el("a.btn.btn-sm", { href: "mailto:" + p.email, html: HT.icon("mail", 14) + "<span>E-mail</span>" }) : null,
            p.phone ? HT.el("a.btn.btn-sm", { href: "tel:" + String(p.phone).replace(/[^\d+]/g, ""), html: HT.icon("phone", 14) + "<span>" + esc(t("Bellen")) + "</span>" }) : null,
            wa ? HT.el("a.btn.btn-sm", { href: wa, target: "_blank", rel: "noopener", html: HT.icon("chat", 14) + "<span>WhatsApp</span>" }) : null
          ])
        ]));
        host.appendChild(HT.el("div.crm-tiles", { html:
          '<div><small>' + esc(t("Besteed")) + "</small><b>" + HT.money(p.spend) + "</b></div>" +
          '<div><small>' + esc(t("Bestellingen")) + "</small><b>" + p.counts.orders + "</b></div>" +
          '<div><small>' + esc(t("Reparaties")) + "</small><b>" + p.counts.repairs + "</b></div>" +
          '<div><small>' + esc(t("Inkoop")) + "</small><b>" + p.counts.buybacks + (p.boughtFrom ? " · " + HT.money(p.boughtFrom) : "") + "</b></div>" }));
        /* labels + notes */
        var tags = (p.tags || []).slice();
        var tagBox = HT.el("div.seo-tags"), tagIn = HT.el("input", { type: "text", placeholder: t("Label + Enter, bijv. VIP, zakelijk"), maxlength: 30, disabled: !canEdit });
        function paintTags() { tagBox.textContent = ""; tags.forEach(function (tg, i) { tagBox.appendChild(HT.el("span.seo-tag", null, [HT.el("span", { text: tg }), canEdit ? HT.el("button", { type: "button", text: "×", "aria-label": t("Verwijderen"), onclick: function () { tags.splice(i, 1); paintTags(); } }) : null])); }); tagBox.appendChild(tagIn); }
        tagIn.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === ",") && tagIn.value.trim()) { e.preventDefault(); if (tags.indexOf(tagIn.value.trim()) < 0) tags.push(tagIn.value.trim()); tagIn.value = ""; paintTags(); tagIn.focus(); } });
        paintTags();
        var note = HT.el("textarea.input", { rows: 4, maxlength: 4000, placeholder: t("Notities over deze klant (alleen intern)"), disabled: !canEdit }); note.value = p.note || "";
        var saveBtn = HT.el("button.btn.btn-primary.btn-sm", { type: "button", disabled: !canEdit, text: t("Opslaan"), onclick: function () {
          saveBtn.disabled = true;
          if (tagIn.value.trim() && tags.indexOf(tagIn.value.trim()) < 0) tags.push(tagIn.value.trim());
          HT.api("/api/admin/crm/profile", { method: "PUT", body: { key: p.key, note: note.value, tags: tags } }).then(function () {
            HT.toast(t("Opgeslagen."), "ok"); var me = byKey(p.key); if (me) { me.tags = tags.slice(); me.note = note.value; } paint();
          }).catch(function (e) { HT.toast(e.message, "bad"); }).then(function () { saveBtn.disabled = false; });
        } });
        host.appendChild(HT.el("section.card", null, [HT.el("h3", { text: t("Labels en notities"), style: "margin:0 0 10px" }), tagBox, HT.el("div", { style: "height:10px" }), note, HT.el("div.wo-actions", null, [saveBtn])]));
        /* timeline */
        var tl = HT.el("div.crm-tl");
        p.items.forEach(function (it) {
          var s = SRC[it.source] || ["dot", it.source, null], href = s[2] ? s[2](it) : "";
          var row = HT.el(href ? "a.crm-it" : "div.crm-it", href ? { href: href } : null);
          row.innerHTML = '<span class="crm-ic">' + HT.icon(s[0], 15) + "</span>" +
            '<span class="crm-txt"><b>' + esc(t(s[1])) + (it.source === "order" || it.source === "repair" ? " " + esc(HT.orderNo(it.id)) : it.ref ? " " + esc(it.ref) : "") + "</b><small>" + esc([it.label !== s[1] ? it.label : "", HT.date(it.created_at)].filter(Boolean).join(" · ")) + "</small></span>" +
            '<span class="crm-right">' + (it.amount ? "<b>" + HT.money(it.amount) + "</b>" : "") + (it.status ? HT.pill(t(HT.statusLabel(it.status)), HT.statusTone(it.status)) : "") + "</span>";
          tl.appendChild(row);
        });
        host.appendChild(HT.el("section.card", null, [HT.el("h3", { text: t("Geschiedenis") + " (" + p.items.length + ")", style: "margin:0 0 10px" }), tl]));
        /* merge */
        var others = st.people.filter(function (x) { return x.key !== p.key; });
        var pick = HT.el("input.input", { list: "crmMerge", placeholder: t("Zoek de andere klant (naam of e-mail)"), disabled: !canEdit });
        var dl = HT.el("datalist", { id: "crmMerge" }, others.slice(0, 500).map(function (x) { return HT.el("option", { value: (x.name || "") + " — " + (x.email || x.phone) }); }));
        var mergeBtn = HT.el("button.btn.btn-sm", { type: "button", disabled: !canEdit, text: t("Samenvoegen"), onclick: function () {
          var v = pick.value, other = others.filter(function (x) { return ((x.name || "") + " — " + (x.email || x.phone)) === v; })[0];
          if (!other) { HT.toast(t("Kies een klant uit de lijst."), "bad"); return; }
          if (!window.confirm(t("Alles van") + " " + (other.name || other.email) + " " + t("bij deze klant zetten?"))) return;
          HT.api("/api/admin/crm/merge", { method: "POST", body: { main: p.key, alias: other.key } }).then(function () { HT.toast(t("Samengevoegd."), "ok"); load().then(function () { select(p.key); }); }).catch(function (e) { HT.toast(e.message, "bad"); });
        } });
        var mergedList = HT.el("div.crm-merged");
        (p.merged || []).forEach(function (a) {
          mergedList.appendChild(HT.el("div", null, [HT.el("span", { text: a.replace(/^[ep]:/, "") }), canEdit ? HT.el("button.btn.btn-sm", { type: "button", text: t("Ongedaan maken"), onclick: function () {
            HT.api("/api/admin/crm/merge?alias=" + encodeURIComponent(a), { method: "DELETE" }).then(function () { HT.toast(t("Losgekoppeld."), "ok"); load().then(function () { select(p.key); }); }).catch(function (e) { HT.toast(e.message, "bad"); });
          } }) : null]));
        });
        host.appendChild(HT.el("section.card", null, [HT.el("h3", { text: t("Dubbele klant samenvoegen"), style: "margin:0 0 6px" }), HT.el("p.hint", { text: t("Zelfde persoon met een ander e-mailadres of telefoonnummer? Voeg ze samen; dit kun je altijd ongedaan maken.") }), HT.el("div.crm-mergebar", null, [pick, dl, mergeBtn]), mergedList]));
      }).catch(function (e) { host.textContent = ""; host.appendChild(HT.el("p.empty", { text: e.message })); });
    }

    function load() {
      return HT.api("/api/admin/crm").then(function (r) {
        st.people = r.people || []; st.dups = r.duplicates || []; paint();
        if (st.sel && wide() && !pane.querySelector(".crm-head")) select(st.sel);
      }).catch(function (e) { rowsBox.textContent = ""; rowsBox.appendChild(HT.el("p.empty", { text: e.message })); });
    }
    placeholder(); rowsBox.appendChild(HT.el("p.empty", { text: t("Laden…") }));
    load();
  }

  /* Klanten page: Alle klanten (CRM) + Accounts (existing page). */
  HT.pages.clients = {
    render: function (view) {
      var tab = HT.hashParam("tab") === "accounts" ? "accounts" : "crm";
      var tabs = HT.el("div.rp-tabs", { role: "tablist" }), host = HT.el("div");
      view.append(tabs, host);
      function paint() {
        tabs.textContent = ""; host.textContent = "";
        [["crm", "Alle klanten", "users"], ["accounts", "Accounts", "user"]].forEach(function (x) {
          tabs.appendChild(HT.el("button.rp-tab" + (tab === x[0] ? ".on" : ""), { type: "button", role: "tab", "aria-selected": String(tab === x[0]), html: HT.icon(x[2], 16) + "<span>" + esc(t(x[1])) + "</span>", onclick: function () { tab = x[0]; paint(); } }));
        });
        if (tab === "accounts") HT.pages.customers.render(host); else crm(host);
      }
      paint();
    }
  };
})();
