/* HOMS TECH admin v2: Telefoonbestellingen — list with "what needs action" and an
 * order page built around the next step (prepare -> check -> ship -> delivered).
 * Uses the existing /api/admin/webshop-orders endpoints. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var API = "/api/admin/webshop-orders";
  var PHONE_TYPES = ["phone", "telefoon", "smartphone", "iphone", "mobile", "device"];
  var CHECKS = [
    ["model_storage_color", "Model, opslag en kleur komen overeen"], ["screen_touch", "Scherm en touchscreen werken correct"],
    ["battery", "Batterij gecontroleerd"], ["face_id_touch_id", "Face ID / Touch ID gecontroleerd"],
    ["cameras", "Voor- en achtercamera gecontroleerd"], ["speakers_microphone", "Luidsprekers en microfoon gecontroleerd"],
    ["charging", "Opladen en laadpoort gecontroleerd"], ["network_wifi_sim", "Netwerk, wifi en simkaart gecontroleerd"],
    ["icloud_activation_lock", "iCloud en activeringsslot gecontroleerd"], ["cosmetic_condition", "Uiterlijke staat gecontroleerd"],
    ["cleaning", "Toestel gereinigd"], ["accessories", "Accessoires gecontroleerd"],
    ["secure_packaging", "Veilig verpakt"], ["shipping_address", "Verzendadres gecontroleerd"]
  ];
  var STEPS = [["Ontvangen"], ["Betaald"], ["Klaarmaken"], ["Verzonden"], ["Geleverd"]];

  var CSS = [
    ".po-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:12px}",
    ".po-kpi{background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px 14px;text-align:start;font:inherit;color:var(--ink);cursor:pointer}",
    ".po-kpi small{display:block;color:var(--mut);font-size:12.5px;font-weight:600}",
    ".po-kpi b{display:block;font-size:22px;margin-top:2px;letter-spacing:-.01em}",
    ".po-kpi.hot b{color:#c2410c}",
    ".po-bar{display:flex;gap:8px;align-items:center;margin-bottom:10px}",
    ".po-bar .input{flex:1;min-width:0}",
    ".po-tabs{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;margin-bottom:10px;scrollbar-width:none}",
    ".po-tab{flex:0 0 auto;border:1px solid var(--line);background:#fff;border-radius:999px;padding:7px 12px;font:inherit;font-size:13px;font-weight:650;color:#334155;cursor:pointer;display:inline-flex;gap:6px;align-items:center}",
    ".po-tab b{font-size:11.5px;background:#eef2f7;color:#475569;border-radius:999px;padding:1px 7px}",
    ".po-tab.on{background:var(--ink);border-color:var(--ink);color:#fff}.po-tab.on b{background:rgba(255,255,255,.2);color:#fff}",
    ".po-tab.hot b{background:#ffedd5;color:#c2410c}",
    ".po-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:10px}",
    ".po-card{display:flex;gap:12px;align-items:center;width:100%;text-align:start;background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px;font:inherit;color:var(--ink);cursor:pointer;min-width:0}",
    ".po-card:hover{border-color:#bcd3ea;box-shadow:0 4px 14px rgba(15,23,42,.06)}",
    ".po-img{width:52px;height:60px;border-radius:12px;background:#f1f5f9;display:flex;align-items:center;justify-content:center;flex:0 0 auto;overflow:hidden;color:#94a3b8}",
    ".po-img img{width:100%;height:100%;object-fit:contain}",
    ".po-mid{flex:1;min-width:0}",
    ".po-top{display:flex;gap:8px;align-items:baseline}",
    ".po-top strong{flex:1;min-width:0;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".po-top b{font-size:15px;flex:0 0 auto}",
    ".po-sub{display:block;font-size:12.5px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}",
    ".po-pills{display:flex;gap:5px;flex-wrap:wrap;margin-top:6px}",
    ".po-p{font-size:11.5px;font-weight:750;border-radius:999px;padding:2px 8px;background:#f1f5f9;color:#475569}",
    ".po-p.ok{background:#dcfce7;color:#166534}.po-p.warn{background:#fef3c7;color:#92400e}.po-p.bad{background:#fee2e2;color:#991b1b}.po-p.info{background:#dbeafe;color:#1e40af}.po-p.vio{background:#ede9fe;color:#5b21b6}.po-p.hot{background:#ffedd5;color:#c2410c}",
    ".po-empty{background:#fff;border:1px dashed #cbd5e1;border-radius:14px;padding:34px 16px;text-align:center;color:var(--mut)}",
    /* detail */
    ".pd-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}",
    ".pd-head h1{margin:0;font-size:22px;display:flex;align-items:center;gap:8px}",
    ".pd-head .sp{flex:1}",
    ".pd-grid{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:12px;align-items:start}",
    ".pd-col{display:flex;flex-direction:column;gap:12px;min-width:0}",
    ".pd-card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px;min-width:0}",
    ".pd-card>h3{margin:0 0 10px;font-size:14.5px;display:flex;align-items:center;gap:8px}",
    ".pd-card>h3 .sp{flex:1}",
    ".pd-steps{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}",
    ".pd-steps div{text-align:center;font-size:12px;color:var(--mut);font-weight:650}",
    ".pd-steps i{display:block;height:6px;border-radius:999px;background:#e2e8f0;margin-bottom:6px}",
    ".pd-steps .d i{background:#2563eb}.pd-steps .d{color:#1e3a8a}",
    ".pd-steps .c i{background:linear-gradient(90deg,#2563eb 50%,#e2e8f0 50%)}[dir=rtl] .pd-steps .c i{background:linear-gradient(270deg,#2563eb 50%,#e2e8f0 50%)}.pd-steps .c{color:var(--ink)}",
    ".pd-steps.x i{background:#fecaca}",
    ".pd-next{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:14px;padding:12px;border-radius:12px;background:#f8fafc;border:1px solid #e2e8f0}",
    ".pd-next .tx{flex:1;min-width:200px}",
    ".pd-next .tx strong{display:block;font-size:14px}",
    ".pd-next .tx small{color:var(--mut);font-size:12.5px}",
    ".pd-next .btn{min-height:46px;font-size:15px;padding:0 20px}",
    ".pd-item{display:flex;gap:14px;align-items:center}",
    ".pd-item .po-img{width:84px;height:96px}",
    ".pd-item strong{font-size:17px;display:block}",
    ".pd-facts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}",
    ".pd-fact{font-size:12.5px;background:#f1f5f9;border-radius:8px;padding:4px 9px;color:#334155;display:inline-flex;align-items:center;gap:6px}",
    ".pd-sw{width:11px;height:11px;border-radius:50%;border:1px solid rgba(0,0,0,.15);display:inline-block}",
    ".pd-row{display:flex;justify-content:space-between;gap:10px;padding:7px 0;font-size:14px;border-top:1px solid #f1f5f9;align-items:center}",
    ".pd-row:first-of-type{border-top:0}",
    ".pd-row span{color:var(--mut)}",
    ".pd-total{display:flex;justify-content:space-between;padding-top:10px;margin-top:4px;border-top:1px solid var(--line);font-size:17px;font-weight:800}",
    ".pd-who{display:flex;gap:12px;align-items:center;margin-bottom:10px}",
    ".pd-av{width:42px;height:42px;border-radius:50%;background:#e8f0ff;color:#1d4ed8;display:flex;align-items:center;justify-content:center;font-weight:800;flex:0 0 auto}",
    ".pd-who strong{display:block;font-size:15px}",
    ".pd-who small{color:var(--mut);font-size:12.5px}",
    ".pd-acts{display:flex;gap:6px;flex-wrap:wrap}",
    ".pd-ic{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:10px;padding:7px 10px;font-size:13px;font-weight:650;color:#334155;background:#fff;text-decoration:none;cursor:pointer;font-family:inherit}",
    ".pd-ic.wa{color:#15803d;border-color:#bbf7d0;background:#f0fdf4}",
    ".pd-addr{font-size:14px;line-height:1.55;margin:10px 0 0;padding:10px 12px;background:#f8fafc;border-radius:10px;position:relative}",
    ".pd-prog{height:8px;border-radius:999px;background:#eef2f7;overflow:hidden;margin:2px 0 10px}",
    ".pd-prog i{display:block;height:100%;background:#16a34a}",
    ".pd-checks{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px}",
    ".pd-check{display:flex;gap:8px;align-items:center;padding:8px 10px;border:1px solid var(--line);border-radius:10px;font-size:13.5px;cursor:pointer;background:#fff}",
    ".pd-check.on{background:#f0fdf4;border-color:#bbf7d0}",
    ".pd-check input{width:18px;height:18px;accent-color:#16a34a}",
    ".pd-feed{list-style:none;margin:0;padding:0}",
    ".pd-feed li{display:flex;gap:10px;padding:9px 0;border-top:1px solid #f1f5f9;font-size:13.5px}",
    ".pd-feed li:first-child{border-top:0}",
    ".pd-feed i{width:28px;height:28px;border-radius:50%;background:#eef2f7;color:#475569;display:flex;align-items:center;justify-content:center;flex:0 0 auto;font-style:normal;font-size:13px}",
    ".pd-feed .note i{background:#fef3c7;color:#92400e}",
    ".pd-feed strong{display:block}",
    ".pd-feed small{color:var(--mut);font-size:12px}",
    ".pd-feed p{margin:2px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}",
    ".pd-note{display:flex;gap:8px;margin-bottom:8px}",
    ".pd-note textarea{flex:1;min-height:42px;resize:vertical}",
    ".pd-menu{position:relative}",
    ".pd-pop{position:absolute;inset-inline-end:0;top:calc(100% + 6px);background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 30px rgba(15,23,42,.14);min-width:230px;padding:6px;z-index:40}",
    ".pd-pop button{display:flex;width:100%;align-items:center;gap:8px;border:0;background:transparent;text-align:start;padding:9px 10px;border-radius:8px;font:inherit;font-size:14px;color:var(--ink);cursor:pointer}",
    ".pd-pop button:hover{background:#f1f5f9}.pd-pop button.danger{color:#b91c1c}",
    ".pd-pop hr{border:0;border-top:1px solid var(--line);margin:4px 0}",
    ".pd-warn{background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;border-radius:12px;padding:10px 12px;font-size:13.5px;margin-top:10px}",
    "@media (max-width:980px){.pd-grid{display:flex;flex-direction:column;align-items:stretch}.pd-col{display:contents}.o1{order:1}.o2{order:2}.o3{order:3}.o4{order:4}.o5{order:5}.o6{order:6}.o7{order:7}}",
    ".pd-tags{display:flex;gap:6px;flex-wrap:wrap;align-items:center;min-width:0}",
    "@media (max-width:700px){.pd-head{flex-wrap:nowrap}.pd-head h1{font-size:19px}.pd-head .sp{display:none}.pd-tags{flex:1}.po-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.po-list{grid-template-columns:minmax(0,1fr)}.pd-steps div span{display:none}.pd-next .btn{width:100%}.pd-item .po-img{width:64px;height:76px}}"
  ].join("\n");
  function ensureCss() {
    if (document.getElementById("po-css")) return;
    document.head.appendChild(HT.el("style", { id: "po-css", text: CSS }));
  }

  /* ---------- helpers ---------- */
  function items(o) { return Array.isArray(o.items) ? o.items : []; }
  function isPhoneItem(i) { return PHONE_TYPES.indexOf(String(i && (i.type || i.product_type || i.category || "") || "").toLowerCase()) > -1; }
  function mainItem(o) { return items(o).filter(isPhoneItem)[0] || items(o)[0] || {}; }
  function opt(i, k) { var o = i && i.options && typeof i.options === "object" ? i.options : {}; return o[k] || (i && i[k]) || ""; }
  function unit(i) { return Number(i.unitPrice != null ? i.unitPrice : i.unit_price != null ? i.unit_price : i.price) || 0; }
  function qty(i) { return Math.max(1, Number(i.qty || i.quantity || 1)); }
  function paidOf(o) { return HT.payInfo(o)[0] === "Betaald"; }
  function cashLike(o) { return /rembours|contant|cash|ontvangst|pin/i.test(String(o.payment_method || "")); }
  function checksOf(o) { return o.inspection_checks && typeof o.inspection_checks === "object" ? o.inspection_checks : {}; }
  function checksDone(o) { var c = checksOf(o); return CHECKS.filter(function (x) { return c[x[0]] === true; }).length; }
  function needsAction(o) {
    if (o.status !== "Nieuw" && o.status !== "In behandeling") return false;
    return HT.payInfo(o)[1] !== "bad";
  }
  function waitingPay(o) { return !paidOf(o) && !cashLike(o) && o.status !== "Geannuleerd" && HT.payInfo(o)[1] !== "bad"; }
  function statusPill(o) {
    var s = o.status || "Nieuw";
    var map = { "Nieuw": ["Nieuw", "hot"], "In behandeling": ["Klaarmaken", "info"], "Verzonden": ["Verzonden", "vio"], "Voltooid": ["Geleverd", "ok"], "Geannuleerd": ["Geannuleerd", "bad"] };
    var m = map[s] || [s, ""];
    return HT.el("span.po-p" + (m[1] ? "." + m[1] : ""), { text: t(m[0]) });
  }
  function payPill(o) { var p = HT.payInfo(o); return HT.el("span.po-p." + p[1], { text: t(p[0]) }); }
  var SWATCH = { zwart: "#111827", middernacht: "#111827", "space grey": "#4b5563", grijs: "#6b7280", wit: "#f8fafc", sterrenlicht: "#f5f0e6", zilver: "#e5e7eb", goud: "#e9d3a6", blauw: "#2563eb", groen: "#16a34a", "midnight green": "#2f4f3e", rood: "#dc2626", paars: "#7c3aed", roze: "#f9a8d4", geel: "#facc15" };
  function swatch(c) { return SWATCH[String(c || "").toLowerCase()] || "#cbd5e1"; }

  /* Photos: match the order item to the phone catalogue (public, light). */
  var catalog = null;
  function loadCatalog() {
    if (catalog) return catalog;
    catalog = fetch("/api/site?view=devices", { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (d) { return Array.isArray(d.phones) ? d.phones : []; }).catch(function () { return []; });
    return catalog;
  }
  function photoFor(i, phones) {
    var direct = i.image || i.image_url || i.imageUrl || (Array.isArray(i.images) && i.images[0]) || "";
    if (direct) return direct;
    var name = String(i.name || i.title || "").toLowerCase();
    var p = phones.filter(function (x) { return x && x.name && name.indexOf(String(x.name).toLowerCase()) === 0; })
      .sort(function (a, b) { return String(b.name).length - String(a.name).length; })[0];
    if (!p) return "";
    var color = opt(i, "color"), g = p.colorGalleryImages || {}, ci = p.colorImages || {};
    var list = Object.keys(g).filter(function (k) { return k.toLowerCase() === String(color).toLowerCase(); }).map(function (k) { return g[k]; })[0];
    if (Array.isArray(list) && list[0]) return list[0];
    var first = Object.keys(g).map(function (k) { return g[k] && g[k][0]; }).filter(Boolean)[0];
    return (color && ci[color]) || first || "";
  }
  function photoEl(src, cls) {
    var box = HT.el("span" + (cls || ".po-img"));
    if (src) {
      var im = HT.el("img", { src: src, alt: "", loading: "lazy" });
      im.addEventListener("error", function () { box.innerHTML = HT.icon("phone", 24); });
      box.appendChild(im);
    } else box.innerHTML = HT.icon("phone", 24);
    return box;
  }
  function copy(text) {
    var done = function () { HT.toast(t("Gekopieerd") + ": " + text, "ok"); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, done);
    else { var ta = HT.el("textarea", { style: "position:fixed;opacity:0" }); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); } catch (e) {} ta.remove(); done(); }
  }

  /* ---------- list ---------- */
  function listView(view) {
    var st = { all: [], tab: "action", q: "" };
    try { var saved = JSON.parse(sessionStorage.getItem("homsPhoneOrdersTab") || "{}"); if (saved.tab) st.tab = saved.tab; } catch (e) {}
    var kpis = HT.el("div.po-kpis");
    var search = HT.el("input.input", { type: "search", placeholder: t("Zoek op nummer, klant, telefoon of model…"), "aria-label": t("Zoeken") });
    var refresh = HT.el("button.btn", { type: "button", "aria-label": t("Vernieuwen"), html: HT.icon("refresh", 16), onclick: function () { load(); } });
    var tabs = HT.el("div.po-tabs", { role: "tablist" });
    var list = HT.el("div.po-list");
    view.appendChild(HT.el("div.page-head", null, [HT.el("div", null, [HT.el("h1", { text: t("Telefoonbestellingen") }), HT.el("p", { text: t("Bestellingen van telefoons uit de webshop. Begin bij ‘Actie nodig’.") })])]));
    view.append(kpis, HT.el("div.po-bar", null, [search, refresh]), tabs, list);
    search.addEventListener("input", function () { st.q = search.value.trim().toLowerCase(); paintList(); });

    var TABS = [
      ["action", "Actie nodig", needsAction, true],
      ["pay", "Wacht op betaling", waitingPay],
      ["shipped", "Verzonden", function (o) { return o.status === "Verzonden"; }],
      ["done", "Geleverd", function (o) { return o.status === "Voltooid"; }],
      ["cancel", "Geannuleerd", function (o) { return o.status === "Geannuleerd"; }],
      ["all", "Alle", function () { return true; }]
    ];
    function phonesOnly() { return st.all.filter(function (o) { return !HT.isShopOrder(o); }); }
    function paint() {
      var all = phonesOnly(), now = Date.now(), d30 = now - 30 * 86400000;
      var paid30 = all.filter(function (o) { return paidOf(o) && o.status !== "Geannuleerd" && new Date(o.created_at).getTime() >= d30; });
      var rev = paid30.reduce(function (s, o) { return s + (Number(o.total) || 0); }, 0);
      var toShip = all.filter(needsAction).length;
      kpis.textContent = "";
      [["Actie nodig", String(toShip), "action", toShip > 0], ["Wacht op betaling", String(all.filter(waitingPay).length), "pay"], ["Omzet 30 dagen", HT.money(rev, 0), "all"], ["Gem. bestelling", paid30.length ? HT.money(rev / paid30.length, 0) : "—", "all"]].forEach(function (k) {
        kpis.appendChild(HT.el("button.po-kpi" + (k[3] ? ".hot" : ""), { type: "button", onclick: function () { st.tab = k[2]; remember(); paint(); } }, [HT.el("small", { text: t(k[0]) }), HT.el("b", { text: k[1] })]));
      });
      tabs.textContent = "";
      TABS.forEach(function (tb) {
        var n = all.filter(tb[2]).length;
        tabs.appendChild(HT.el("button.po-tab" + (st.tab === tb[0] ? ".on" : "") + (tb[3] && n ? ".hot" : ""), { type: "button", role: "tab", onclick: function () { st.tab = tb[0]; remember(); paint(); } }, [t(tb[1]), HT.el("b", { text: n })]));
      });
      paintList();
    }
    function remember() { try { sessionStorage.setItem("homsPhoneOrdersTab", JSON.stringify({ tab: st.tab })); } catch (e) {} }
    function hay(o) {
      return [o.id, HT.orderNo(o.id), o.name, o.email, o.phone, o.postcode, o.city, o.tracking_number, items(o).map(function (i) { return i.name || ""; }).join(" ")].join(" ").toLowerCase();
    }
    function paintList() {
      var tab = TABS.filter(function (x) { return x[0] === st.tab; })[0] || TABS[0];
      var rows = phonesOnly().filter(function (o) { return tab[2](o) && (!st.q || hay(o).indexOf(st.q) > -1); })
        .sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
      list.textContent = "";
      if (!rows.length) {
        list.appendChild(HT.el("div.po-empty", { text: st.tab === "action" && !st.q ? t("Alles is bijgewerkt. Er wacht nu geen bestelling op jou.") : t("Geen bestellingen in deze lijst.") }));
        return;
      }
      loadCatalog().then(function (phones) {
        list.textContent = "";
        rows.forEach(function (o) {
          var i = mainItem(o), color = opt(i, "color"), storage = opt(i, "storage"), cond = opt(i, "condition");
          var extra = items(o).length > 1 ? " +" + (items(o).length - 1) : "";
          var pills = [statusPill(o), payPill(o)];
          if (o.status === "In behandeling" && checksDone(o) < CHECKS.length) pills.push(HT.el("span.po-p", { text: t("Controle") + " " + checksDone(o) + "/" + CHECKS.length }));
          if (o.trade_in_order_id) pills.push(HT.el("span.po-p.vio", { text: t("Inruil") }));
          list.appendChild(HT.el("button.po-card", { type: "button", onclick: function () { location.hash = "#/phone-orders?id=" + encodeURIComponent(o.id); } }, [
            photoEl(photoFor(i, phones)),
            HT.el("span.po-mid", null, [
              HT.el("span.po-top", null, [HT.el("strong", { text: (i.name || t("Telefoon")) + extra }), HT.el("b", { text: HT.money(o.total, 0) })]),
              HT.el("span.po-sub", { text: [color, storage, cond].filter(Boolean).join(" · ") }),
              HT.el("span.po-sub", { text: HT.orderNo(o.id) + " · " + (o.name || "—") + " · " + HT.date(o.created_at) }),
              HT.el("span.po-pills", null, pills)
            ])
          ]));
        });
      });
    }
    function load() {
      list.textContent = ""; list.appendChild(HT.el("div.po-empty", { text: t("Laden…") }));
      return HT.api(API).then(function (r) { st.all = r.orders || []; paint(); })
        .catch(function (e) { list.textContent = ""; list.appendChild(HT.el("div.po-empty", { text: e.message })); });
    }
    load();
  }

  /* ---------- detail ---------- */
  function detailView(view, id) {
    var holder = HT.el("div");
    view.appendChild(holder);
    function load() {
      holder.textContent = ""; holder.appendChild(HT.el("div.po-empty", { text: t("Laden…") }));
      return Promise.all([HT.api(API + "/" + encodeURIComponent(id)), loadCatalog()]).then(function (res) {
        holder.textContent = "";
        holder.appendChild(render(res[0].order || res[0], res[1]));
      }).catch(function (e) { holder.textContent = ""; holder.appendChild(HT.el("div.po-empty", { text: e.message })); });
    }
    function reload() { if (HT.stats && HT.stats.refresh) HT.stats.refresh(); return load(); }
    function act(btn, fn, okMsg) {
      if (btn) btn.disabled = true;
      return fn().then(function () { if (okMsg) HT.toast(t(okMsg), "ok"); return reload(); })
        .catch(function (e) { HT.toast(e.message, "bad"); if (btn) btn.disabled = false; });
    }
    function setStatus(o, status, btn) {
      return act(btn, function () { return HT.api(API + "/" + o.id + "/status", { method: "PUT", body: { status: status } }); }, "Status bijgewerkt.");
    }

    function shipSheet(o) {
      var dr = HT.drawer(t("Verzenden"));
      var car = HT.el("select.input", null, [["PostNL", "PostNL"], ["DHL", "DHL"], ["", "Anders / zelf bezorgd"]].map(function (d) { return HT.el("option", { value: d[0], text: t(d[1]), selected: d[0] === (o.shipping_method || "PostNL") }); }));
      var trk = HT.el("input.input", { value: o.tracking_number || "", placeholder: "3SABCD1234567", dir: "ltr", maxlength: "160" });
      var url = HT.el("input.input", { type: "url", value: o.tracking_url || "", placeholder: "https://…", dir: "ltr", maxlength: "1000" });
      var go = HT.el("button.btn.btn-primary", { type: "button", style: "width:100%;margin-top:6px", html: HT.icon("truck", 16) + "<span>" + esc(t("Opslaan en als verzonden markeren")) + "</span>" });
      go.addEventListener("click", function () {
        go.disabled = true;
        HT.api(API + "/" + o.id + "/shipping", { method: "PUT", body: { shipping_method: car.value, tracking_number: trk.value.trim(), tracking_url: url.value.trim(), payment_status: o.payment_status || "Unpaid" } })
          .then(function () { return HT.api(API + "/" + o.id + "/status", { method: "PUT", body: { status: "Verzonden" } }); })
          .then(function () { dr.close(); HT.toast(t("Bestelling verzonden."), "ok"); reload(); })
          .catch(function (e) { HT.toast(e.message, "bad"); go.disabled = false; });
      });
      dr.body.append(
        HT.el("label.field", null, [HT.el("span", { text: t("Vervoerder") }), car]),
        HT.el("label.field", null, [HT.el("span", { text: t("Trackingnummer") }), trk]),
        HT.el("label.field", null, [HT.el("span", { text: t("Tracking-link (optioneel)") }), url]),
        HT.el("p.hint", { text: t("Stuur de klant de track & trace ook even via WhatsApp of e-mail.") }), go);
      setTimeout(function () { trk.focus(); }, 50);
    }
    function paySheet(o) {
      var dr = HT.drawer(t("Betaalstatus"));
      var cur = String(o.payment_status || "Unpaid").toLowerCase();
      var sel = HT.el("select.input", null, [["Unpaid", "Niet betaald"], ["Processing", "In behandeling"], ["Paid", "Betaald"], ["Failed", "Mislukt"]].map(function (d) { return HT.el("option", { value: d[0], text: t(d[1]), selected: d[0].toLowerCase() === cur }); }));
      var go = HT.el("button.btn.btn-primary", { type: "button", style: "width:100%", text: t("Opslaan") });
      go.addEventListener("click", function () { act(go, function () { return HT.api(API + "/" + o.id + "/payment", { method: "PUT", body: { payment_status: sel.value } }); }, "Betaalstatus opgeslagen.").then(function () { dr.close(); }); });
      dr.body.append(
        HT.el("div.pd-row", null, [HT.el("span", { text: t("Methode") }), HT.el("b", { text: o.payment_method || "—" })]),
        HT.el("div.pd-row", null, [HT.el("span", { text: t("Transactie-ID") }), HT.el("b", { dir: "ltr", text: o.mollie_payment_id || o.paypal_order_id || "—" })]),
        HT.el("label.field", { style: "margin-top:12px" }, [HT.el("span", { text: t("Betaalstatus") }), sel]),
        HT.el("p.hint", { text: t("Bij Betaald wordt de voorraad automatisch bijgewerkt.") }), go);
    }
    function refundSheet(o) {
      var dr = HT.drawer(t("Terugbetalingen"));
      var refunds = Array.isArray(o.refunds) ? o.refunds : [];
      var reserved = refunds.filter(function (r) { return ["Processing", "Pending manual", "Processed"].indexOf(r.status) > -1; }).reduce(function (s, r) { return s + Number(r.amount || 0); }, 0);
      var remaining = Math.max(0, Number(o.total || 0) - reserved);
      refunds.forEach(function (r) {
        var state = r.status === "Processed" ? "Terugbetaald" : r.status === "Pending manual" ? "Handmatig uit te voeren" : r.status === "Processing" ? "Wordt verwerkt" : "Mislukt";
        var row = HT.el("div.pd-row", null, [HT.el("span", { text: HT.date(r.created_at) + (r.reason ? " · " + r.reason : "") }), HT.el("b", { text: HT.money(r.amount) + " · " + t(state) })]);
        dr.body.appendChild(row);
        if (r.status === "Pending manual") dr.body.appendChild(HT.el("button.btn.btn-sm", { type: "button", text: t("Handmatige terugbetaling bevestigen"), onclick: function (e) {
          act(e.currentTarget, function () { return HT.api(API + "/" + o.id + "/refund/" + r.id + "/complete", { method: "PUT", body: {} }); }, "Terugbetaling bevestigd.").then(function () { dr.close(); });
        } }));
      });
      if (paidOf(o) && remaining > 0.009) {
        var amt = HT.el("input.input", { type: "number", step: "0.01", min: "0.01", max: remaining.toFixed(2), value: remaining.toFixed(2) });
        var canMollie = o.payment_method === "Mollie" && !!o.mollie_payment_id;
        var meth = HT.el("select.input", null, (canMollie ? [HT.el("option", { value: "Mollie", text: t("Automatisch via Mollie") })] : []).concat([HT.el("option", { value: "Manual", text: t("Handmatig (bankoverschrijving)") })]));
        var why = HT.el("input.input", { maxlength: "500", placeholder: t("Bijv. toestel retour") });
        var go = HT.el("button.btn.btn-danger", { type: "button", style: "width:100%;margin-top:6px", text: t("Terugbetaling starten") });
        go.addEventListener("click", function () {
          if (!window.confirm(t("Terugbetaling van") + " " + HT.money(amt.value) + " " + t("starten?"))) return;
          act(go, function () { return HT.api(API + "/" + o.id + "/refund", { method: "POST", body: { amount: Number(amt.value), method: meth.value, reason: why.value.trim() } }); }, "Terugbetaling geregistreerd.").then(function () { dr.close(); });
        });
        dr.body.append(HT.el("label.field", { style: "margin-top:12px" }, [HT.el("span", { text: t("Bedrag (€)") }), amt]), HT.el("label.field", null, [HT.el("span", { text: t("Methode") }), meth]), HT.el("label.field", null, [HT.el("span", { text: t("Reden") }), why]), go);
      } else if (!refunds.length) dr.body.appendChild(HT.el("p.hint", { text: t("Terugbetalen kan zodra de bestelling betaald is.") }));
    }

    function render(o, phones) {
      var canEdit = HT.can("webshop_orders.update"), paid = paidOf(o), cancelled = o.status === "Geannuleerd";
      var wrap = HT.el("div");
      var done = checksDone(o), allChecked = done === CHECKS.length;

      /* header */
      var pop = HT.el("div.pd-pop", { hidden: true });
      var moreBtn = HT.el("button.btn", { type: "button", "aria-haspopup": "true", "aria-label": t("Meer acties"), text: "⋯", onclick: function (e) { e.stopPropagation(); pop.hidden = !pop.hidden; } });
      document.addEventListener("click", function h() { if (!pop.isConnected) { document.removeEventListener("click", h); return; } pop.hidden = true; });
      function mi(icon, text, fn, cls) { pop.appendChild(HT.el("button" + (cls || ""), { type: "button", html: HT.icon(icon, 16) + "<span>" + esc(t(text)) + "</span>", onclick: function () { pop.hidden = true; fn(); } })); }
      mi("print", "Factuur printen", function () { HT.printOrderInvoice(o); });
      if (canEdit) {
        mi("invoice", "Betaalstatus wijzigen", function () { paySheet(o); });
        mi("truck", "Verzendgegevens", function () { shipSheet(o); });
        mi("download", "Terugbetalingen", function () { refundSheet(o); });
        pop.appendChild(HT.el("hr"));
        [["Nieuw", "Nieuw"], ["In behandeling", "Klaarmaken"], ["Verzonden", "Verzonden"], ["Voltooid", "Geleverd"]].forEach(function (s) {
          if (s[0] !== o.status) mi("refresh", t("Status") + ": " + t(s[1]), function () { setStatus(o, s[0], moreBtn); });
        });
        if (!cancelled) { pop.appendChild(HT.el("hr")); mi("close", "Bestelling annuleren", function () { if (window.confirm(t("Deze bestelling annuleren?"))) setStatus(o, "Geannuleerd", moreBtn); }, ".danger"); }
      }
      if (HT.can("webshop_orders.delete")) mi("trash", "Bestelling verwijderen", function () {
        if (!window.confirm(t("Deze bestelling definitief verwijderen?"))) return;
        HT.api(API + "/" + o.id, { method: "DELETE" }).then(function () { HT.toast(t("Bestelling verwijderd."), "ok"); location.hash = "#/phone-orders"; }).catch(function (e) { HT.toast(e.message, "bad"); });
      }, ".danger");
      wrap.appendChild(HT.el("div.pd-head", null, [
        HT.el("a.btn.btn-sm", { href: "#/phone-orders", "aria-label": t("Alle bestellingen"), html: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>' }),
        HT.el("h1", null, [HT.el("bdi", { text: HT.orderNo(o.id) }), HT.el("button.pd-ic", { type: "button", "aria-label": t("Kopiëren"), html: HT.icon("copy", 14), onclick: function () { copy(HT.orderNo(o.id)); } })]),
        HT.el("span.pd-tags", null, [statusPill(o), payPill(o)]), HT.el("span.sp"),
        HT.el("div.pd-menu", null, [moreBtn, pop])
      ]));

      /* progress + next step */
      var later = o.status === "Verzonden" || o.status === "Voltooid";
      var flags = [true, paid, later, later, o.status === "Voltooid"];
      var cur = flags.indexOf(false);
      var steps = HT.el("div.pd-steps" + (cancelled ? ".x" : ""));
      STEPS.forEach(function (x, i) { steps.appendChild(HT.el("div" + (flags[i] ? ".d" : i === cur && !cancelled ? ".c" : ""), null, [HT.el("i"), HT.el("span", { text: t(x[0]) })])); });
      var next = null;
      if (canEdit && !cancelled) {
        if (o.status === "Nieuw") next = ["Begin met klaarmaken", "Je pakt de telefoon en doet de controle.", "Start klaarmaken", function (b) { setStatus(o, "In behandeling", b); }];
        else if (o.status === "In behandeling" && !allChecked) next = ["Controle afronden", done + " van " + CHECKS.length + " punten gedaan. Nodig voor verzenden.", "Naar de controle", function () { var c = document.getElementById("pd-checks"); if (c) c.scrollIntoView({ behavior: "smooth", block: "start" }); }];
        else if (o.status === "In behandeling") next = ["Klaar om te verzenden", "Vul de vervoerder en de track & trace in en markeer als verzonden.", "Verzenden", function () { shipSheet(o); }];
        else if (o.status === "Verzonden") next = ["Onderweg naar de klant", o.tracking_number ? (o.shipping_method || "") + " · " + o.tracking_number : t("Geen track & trace"), "Markeer als geleverd", function (b) { setStatus(o, "Voltooid", b); }];
      }
      var progress = HT.el("section.pd-card.o1", null, [steps]);
      if (cancelled) progress.appendChild(HT.el("div.pd-warn", { text: t("Deze bestelling is geannuleerd.") }));
      if (next) {
        var nb = HT.el("button.btn.btn-primary", { type: "button", text: t(next[2]) });
        nb.addEventListener("click", function () { next[3](nb); });
        progress.appendChild(HT.el("div.pd-next", null, [HT.el("div.tx", null, [HT.el("strong", { text: t(next[0]) }), HT.el("small", { text: next[1] })]), nb]));
      } else if (o.status === "Voltooid") progress.appendChild(HT.el("div.pd-next", null, [HT.el("div.tx", null, [HT.el("strong", { text: t("Afgerond") }), HT.el("small", { text: t("De klant heeft de telefoon ontvangen.") })])]));
      if (waitingPay(o)) progress.appendChild(HT.el("div.pd-warn", null, [t("Nog niet betaald via") + " " + (o.payment_method || "—") + ". ", canEdit ? HT.el("a", { href: "#", text: t("Betaalstatus wijzigen"), onclick: function (e) { e.preventDefault(); paySheet(o); } }) : null]));

      /* phone + money */
      var main = HT.el("div.pd-col"), side = HT.el("div.pd-col");
      var prod = HT.el("section.pd-card.o2", null, [HT.el("h3", { text: t(items(o).length > 1 ? "Producten" : "Telefoon") })]);
      var subtotal = 0;
      items(o).forEach(function (i, k) {
        var q = qty(i), u = unit(i); subtotal += u * q;
        var facts = HT.el("div.pd-facts");
        var color = opt(i, "color"), storage = opt(i, "storage"), cond = opt(i, "condition");
        if (color) facts.appendChild(HT.el("span.pd-fact", null, [HT.el("i.pd-sw", { style: "background:" + swatch(color) }), color]));
        if (storage) facts.appendChild(HT.el("span.pd-fact", { text: storage }));
        if (cond) facts.appendChild(HT.el("span.pd-fact", { text: t(cond) }));
        ["battery", "vat", "tradeIn"].forEach(function (key) { var v = opt(i, key); if (v && typeof v !== "object") facts.appendChild(HT.el("span.pd-fact", { text: v })); });
        prod.appendChild(HT.el("div.pd-item", { style: k ? "margin-top:12px;padding-top:12px;border-top:1px solid #f1f5f9" : "" }, [
          photoEl(photoFor(i, phones)),
          HT.el("div", { style: "min-width:0;flex:1" }, [HT.el("strong", { text: i.name || i.title || t("Product") }), facts,
            HT.el("div", { style: "margin-top:8px;font-weight:800" }, [q > 1 ? q + " × " + HT.money(u) + " = " : "", HT.money(u * q)])])
        ]));
      });
      var total = Number(o.total) || 0, credit = Number(o.trade_in_applied_credit) || 0, other = total - (subtotal - credit);
      var money = HT.el("section.pd-card.o4", null, [
        HT.el("h3", null, [t("Betaling"), HT.el("span.sp"), HT.el("span", { html: HT.payChip(o.payment_method) })]),
        HT.el("div.pd-row", null, [HT.el("span", { text: t("Telefoon") }), HT.el("b", { text: HT.money(subtotal) })]),
        credit > 0 ? HT.el("div.pd-row", null, [HT.el("span", { text: t("Inruilwaarde") }), HT.el("b", { text: "− " + HT.money(credit) })]) : null,
        Math.abs(other) > 0.009 ? HT.el("div.pd-row", null, [HT.el("span", { text: t("Verzending en overige") }), HT.el("b", { text: HT.money(other) })]) : null,
        HT.el("div.pd-total", null, [HT.el("span", { text: t("Totaal") }), HT.el("span", { text: HT.money(total) })])
      ]);
      main.append(progress, prod);

      /* inspection */
      var saved = checksOf(o), boxes = {};
      var bar = HT.el("i", { style: "width:" + Math.round(100 * done / CHECKS.length) + "%" });
      var count = HT.el("span.po-p" + (allChecked ? ".ok" : ""), { text: done + "/" + CHECKS.length });
      var grid = HT.el("div.pd-checks");
      CHECKS.forEach(function (c) {
        var cb = HT.el("input", { type: "checkbox", checked: saved[c[0]] === true, disabled: !canEdit || cancelled });
        var lab = HT.el("label.pd-check" + (saved[c[0]] === true ? ".on" : ""), null, [cb, t(c[1])]);
        cb.addEventListener("change", function () {
          lab.classList.toggle("on", cb.checked);
          var n = CHECKS.filter(function (x) { return boxes[x[0]].checked; }).length;
          bar.style.width = Math.round(100 * n / CHECKS.length) + "%"; count.textContent = n + "/" + CHECKS.length;
          saveChecks.hidden = false;
        });
        boxes[c[0]] = cb; grid.appendChild(lab);
      });
      var allBtn = canEdit && !cancelled ? HT.el("button.btn.btn-sm", { type: "button", text: t("Alles aanvinken"), onclick: function () { CHECKS.forEach(function (c) { if (!boxes[c[0]].checked) { boxes[c[0]].checked = true; boxes[c[0]].dispatchEvent(new Event("change")); } }); } }) : null;
      var saveChecks = HT.el("button.btn.btn-primary", { type: "button", hidden: true, style: "margin-top:10px", text: t("Controle opslaan"), onclick: function (e) {
        var checks = {}; CHECKS.forEach(function (c) { checks[c[0]] = boxes[c[0]].checked; });
        act(e.currentTarget, function () { return HT.api(API + "/" + o.id + "/inspection", { method: "PUT", body: { checks: checks } }); }, "Controle opgeslagen.");
      } });
      var insp = HT.el("details.pd-card.o6", { id: "pd-checks", open: o.status === "In behandeling" && !allChecked ? true : null }, [
        HT.el("summary", { style: "list-style:none;cursor:pointer" }, [HT.el("h3", { style: "margin:0" }, [t("Controle voor verzending"), HT.el("span.sp"), count])]),
        HT.el("div.pd-prog", { style: "margin-top:10px" }, [bar]),
        HT.el("div", { style: "display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px" }, [HT.el("small.hint", { text: t("Alle punten zijn nodig voordat je kunt verzenden.") }), allBtn]),
        grid, saveChecks
      ]);
      main.appendChild(insp);

      /* activity: history + notes + refunds */
      var feed = [];
      feed.push({ at: o.created_at, icon: "★", title: t("Bestelling geplaatst"), text: HT.money(total) + (o.payment_method ? " · " + o.payment_method : "") });
      (Array.isArray(o.status_history) ? o.status_history : []).forEach(function (h) { feed.push({ at: h.created_at, icon: "→", title: t("Status") + ": " + t(HT.statusLabel(h.status)), text: h.created_by || h.changed_by || "" }); });
      (Array.isArray(o.notes) ? o.notes : []).forEach(function (n) { feed.push({ at: n.created_at, icon: "✎", cls: "note", title: t("Notitie") + (n.created_by ? " · " + n.created_by : ""), body: n.note }); });
      (Array.isArray(o.refunds) ? o.refunds : []).forEach(function (r) { feed.push({ at: r.processed_at || r.created_at, icon: "↩", title: t("Terugbetaling") + " " + HT.money(r.amount), text: r.status + (r.reason ? " · " + r.reason : "") }); });
      feed.sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
      var ul = HT.el("ul.pd-feed");
      feed.forEach(function (f) { ul.appendChild(HT.el("li" + (f.cls ? "." + f.cls : ""), null, [HT.el("i", { text: f.icon }), HT.el("div", { style: "min-width:0" }, [HT.el("strong", { text: f.title }), f.body ? HT.el("p", { text: f.body }) : null, HT.el("small", { text: [HT.date(f.at), f.text].filter(Boolean).join(" · ") })])])); });
      var noteBox = null;
      if (canEdit) {
        var ta = HT.el("textarea.input", { rows: "1", maxlength: "2000", placeholder: t("Notitie toevoegen…") });
        noteBox = HT.el("div.pd-note", null, [ta, HT.el("button.btn", { type: "button", text: t("Opslaan"), onclick: function (e) {
          if (!ta.value.trim()) return HT.toast(t("Schrijf eerst een notitie."), "bad");
          act(e.currentTarget, function () { return HT.api(API + "/" + o.id + "/notes", { method: "POST", body: { note: ta.value.trim() } }); }, "Notitie opgeslagen.");
        } })]);
      }
      main.appendChild(HT.el("section.pd-card.o7", null, [HT.el("h3", { text: t("Activiteit") }), noteBox, ul]));

      /* customer + delivery */
      var digits = String(o.phone || "").replace(/[^\d+]/g, "");
      /* WhatsApp needs the international number: 06… -> 316…, 0031… -> 31… */
      var wa = digits.replace(/^\+/, "").replace(/^00/, "").replace(/^0(?=[1-9])/, "31");
      var a1 = [o.street, o.house_number].filter(Boolean).join(" "), a2 = [o.postcode, o.city].filter(Boolean).join(" ");
      var acts = HT.el("div.pd-acts", null, [
        digits ? HT.el("a.pd-ic.wa", { href: "https://wa.me/" + wa, target: "_blank", rel: "noopener noreferrer", html: HT.icon("chat", 15) + "<span>WhatsApp</span>" }) : null,
        digits ? HT.el("a.pd-ic", { href: "tel:" + digits, html: HT.icon("phone", 15) + "<span>" + esc(t("Bellen")) + "</span>" }) : null,
        o.email ? HT.el("a.pd-ic", { href: "#/emails", html: HT.icon("mail", 15) + "<span>" + esc(t("E-mail")) + "</span>", onclick: function () { copy(o.email); } }) : null
      ]);
      var cust = HT.el("section.pd-card.o3", null, [
        HT.el("h3", { text: t("Klant") }),
        HT.el("div.pd-who", null, [HT.el("span.pd-av", { text: String(o.name || "?").trim().charAt(0).toUpperCase() }), HT.el("div", { style: "min-width:0" }, [HT.el("strong", { text: o.name || "—" }),
          HT.el("small", { dir: "ltr", text: [o.phone, o.email].filter(Boolean).join(" · ") })])]),
        acts,
        a1 || a2 ? HT.el("div.pd-addr", null, [a1, HT.el("br"), a2, HT.el("br"), "Nederland",
          HT.el("button.pd-ic", { type: "button", style: "position:absolute;top:8px;inset-inline-end:8px;padding:5px 7px", "aria-label": t("Adres kopiëren"), html: HT.icon("copy", 14), onclick: function () { copy([a1, a2, "Nederland"].filter(Boolean).join(", ")); } })]) : null
      ]);
      var ship = HT.el("section.pd-card.o5", null, [
        HT.el("h3", null, [t("Verzending"), HT.el("span.sp"), canEdit ? HT.el("button.btn.btn-sm", { type: "button", text: t("Wijzigen"), onclick: function () { shipSheet(o); } }) : null]),
        HT.el("div.pd-row", null, [HT.el("span", { text: t("Vervoerder") }), HT.el("b", { text: o.shipping_method || t("Nog niet gekozen") })]),
        HT.el("div.pd-row", null, [HT.el("span", { text: "Track & Trace" }), o.tracking_number ? HT.el("b", { dir: "ltr" }, [o.tracking_url ? HT.el("a", { href: o.tracking_url, target: "_blank", rel: "noopener noreferrer", text: o.tracking_number }) : o.tracking_number]) : HT.el("b", { text: "—" })]),
        HT.el("div.pd-row", null, [HT.el("span", { text: t("Besteld op") }), HT.el("b", { text: HT.date(o.created_at) })]),
        o.trade_in_order_id ? HT.el("div.pd-row", null, [HT.el("span", { text: t("Inruil") }), HT.el("a", { href: "#/buyback?id=" + encodeURIComponent(o.trade_in_order_id), text: t("Inkoop") + " #" + o.trade_in_order_id + " · " + t(o.trade_in_status || "—") })]) : null
      ]);
      side.append(cust, money, ship);
      wrap.appendChild(HT.el("div.pd-grid", null, [main, side]));
      return wrap;
    }
    load();
  }

  HT.pages.phoneOrders = {
    render: function (view) {
      ensureCss();
      var id = HT.hashParam("id");
      if (id) detailView(view, id); else listView(view);
    }
  };
})();
