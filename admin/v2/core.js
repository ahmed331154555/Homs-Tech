/* HOMS TECH admin v2: core helpers shared by every page module (window.HT). */
(function () {
  "use strict";
  var HT = (window.HT = { pages: {}, user: null, lang: "nl", dict: {} });
  try { HT.lang = localStorage.getItem("homsAdminLang") === "ar" ? "ar" : "nl"; } catch (e) {}

  /* i18n: Dutch strings are the keys; Arabic comes from HT.dict (see i18n.js). */
  HT.t = function (s) { return HT.lang === "ar" && HT.dict[s] ? HT.dict[s] : s; };
  HT.setLang = function (l) {
    try { localStorage.setItem("homsAdminLang", l); } catch (e) {}
    location.reload();
  };
  document.documentElement.lang = HT.lang;
  document.documentElement.dir = HT.lang === "ar" ? "rtl" : "ltr";

  HT.esc = function (v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  /* el("div.card", {onclick: fn, "data-x": 1}, [children|string]) */
  HT.el = function (sel, attrs, kids) {
    var parts = String(sel).split("."), node = document.createElement(parts[0] || "div");
    if (parts.length > 1) node.className = parts.slice(1).join(" ");
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k.slice(0, 2) === "on" && typeof v === "function") node.addEventListener(k.slice(2), v);
      else if (k === "html") node.innerHTML = v;
      else if (k === "text") node.textContent = v;
      else node.setAttribute(k, v === true ? "" : v);
    });
    [].concat(kids == null ? [] : kids).forEach(function (c) {
      if (c == null || c === false) return;
      node.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
    });
    return node;
  };
  HT.money = function (n, digits) {
    try {
      return new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", minimumFractionDigits: digits == null ? 2 : digits, maximumFractionDigits: digits == null ? 2 : digits }).format(Number(n) || 0);
    } catch (e) { return "€ " + (Number(n) || 0).toFixed(2); }
  };
  HT.date = function (v, withTime) {
    var d = new Date(v);
    if (isNaN(d)) return "";
    var s = d.toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric" });
    return withTime === false ? s : s + ", " + d.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
  };
  /* Calendar day ("2026-12-07") as "ma 7 dec 2026", without timezone shifts. */
  HT.day = function (iso) {
    var d = new Date(String(iso).slice(0, 10) + "T12:00:00Z");
    if (isNaN(d)) return "";
    return d.toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  };
  /* Read a value from the hash query, e.g. #/orders?id=12 -> "12". */
  HT.hashParam = function (name) {
    var q = String(location.hash || "").split("?")[1] || "";
    var m = q.split("&").map(function (kv) { return kv.split("="); }).filter(function (kv) { return kv[0] === name; })[0];
    return m ? decodeURIComponent(m[1] || "") : "";
  };
  HT.can = function (p) {
    var u = HT.user;
    if (!u) return false;
    var perms = u.permissions || [];
    return u.role === "superadmin" || perms.indexOf("*") > -1 || !p || perms.indexOf(p) > -1;
  };

  /* Icons: 24x24 line icons. */
  var ICONS = {
    dash: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    phone: '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>',
    cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.2a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 8H6"/>',
    wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    download: '<path d="M12 3v12m0 0-4-4m4 4 4-4M4 20h16"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.7 7L4 20l1.1-4.2A8 8 0 1 1 21 12z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M17 5.5a3 3 0 0 1 0 5.8M18.5 14.3c1.7.8 2.8 2.5 2.8 4.7"/>',
    box: '<path d="m12 2 9 5v10l-9 5-9-5V7z"/><path d="m3 7 9 5 9-5M12 12v10"/>',
    tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1.4"/>',
    stock: '<path d="M4 7l8-4 8 4v10l-8 4-8-4z"/><path d="M4 7l8 4 8-4M12 11v10"/>',
    invoice: '<path d="M6 2h9l4 4v16H6z"/><path d="M14 2v5h5M9 12h7M9 16h7"/>',
    megaphone: '<path d="M3 11v2a1 1 0 0 0 1 1h3l8 4V6L7 10H4a1 1 0 0 0-1 1zM19 9a4 4 0 0 1 0 6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>',
    out: '<path d="M10 17l-5-5 5-5M5 12h12M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5"/>',
    print: '<path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><rect x="6" y="14" width="12" height="7" rx="1"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4"/>',
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>', star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>', shield: '<path d="M12 3 5 6v5.5c0 4.3 3 7.9 7 9.5 4-1.6 7-5.2 7-9.5V6z"/><path d="m9 12 2 2 4-4"/>', link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>', layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>', list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>', ext: '<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>', check: '<path d="m5 12 5 5 9-10"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    truck: '<path d="M2 6h11v10H2zM13 9h4l4 4v3h-8z"/><circle cx="6.5" cy="18" r="1.8"/><circle cx="17.5" cy="18" r="1.8"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    percent: '<path d="M19 5 5 19"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>'
  };
  HT.icon = function (name, size) {
    size = size || 20;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || "") + "</svg>";
  };

  /* API: JSON in/out, readable errors, session-expiry hook. */
  HT.api = function (url, opts) {
    opts = opts || {};
    var init = { method: opts.method || "GET", credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } };
    if (opts.body !== undefined) { init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(opts.body); }
    if (opts.headers) Object.keys(opts.headers).forEach(function (k) { init.headers[k] = opts.headers[k]; });
    return fetch(url, init).then(function (r) {
      return r.text().then(function (txt) {
        var data = {};
        try { data = txt ? JSON.parse(txt) : {}; } catch (e) { data = {}; }
        if (r.status === 401 && !opts.noAuthRedirect && HT.onUnauthorized) HT.onUnauthorized();
        if (!r.ok) { var err = new Error(data.error || ("HTTP " + r.status)); err.status = r.status; err.data = data; throw err; }
        return data;
      });
    });
  };

  HT.toast = function (msg, type) {
    var box = document.getElementById("toast");
    if (!box) return;
    var n = HT.el("div", { class: type || "", text: msg, role: "status" });
    box.appendChild(n);
    setTimeout(function () { n.remove(); }, type === "bad" ? 6000 : 3500);
  };

  /* Right-hand drawer. Returns {body, setTitle, close}. */
  HT.drawer = function (title, onClose) {
    var wrap = HT.el("div.drawer-wrap", { role: "dialog", "aria-modal": "true", "aria-label": title });
    var body = HT.el("div.drawer-body");
    var h = HT.el("h2", { text: title });
    var closeBtn = HT.el("button.btn.btn-sm", { type: "button", "aria-label": HT.t("Sluiten"), html: HT.icon("close", 16) + "<span>" + HT.esc(HT.t("Sluiten")) + "</span>" });
    var top = HT.el("div.drawer-top", null, [h, closeBtn]);
    var panel = HT.el("div.drawer", null, [top, body]);
    wrap.appendChild(panel);
    function close() {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      wrap.remove();
      if (onClose) onClose();
    }
    function onKey(e) { if (e.key === "Escape") close(); }
    closeBtn.addEventListener("click", close);
    wrap.addEventListener("mousedown", function (e) { if (e.target === wrap) close(); });
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    document.body.appendChild(wrap);
    return { body: body, setTitle: function (t) { h.textContent = t; }, close: close, top: top };
  };

  HT.orderNo = function (id) { return "HT-" + id; };
  HT.statusLabel = function (s) { return s === "Voltooid" ? "Afgerond" : s === "Wacht op leverancier" ? "Wacht op onderdeel" : s; };
  HT.pill = function (text, tone) { return '<span class="pill ' + (tone || "mut") + '">' + HT.esc(HT.t(HT.statusLabel(text))) + "</span>"; };
  HT.statusTone = function (s) {
    s = String(s || "").toLowerCase();
    if (s === "voltooid" || s === "afgerond" || s === "afgeleverd" || s === "gerepareerd") return "ok";
    if (s === "geannuleerd" || s === "mislukt" || s === "klant niet akkoord") return "bad";
    if (s === "verzonden" || s === "resultaat ontvangen") return "violet";
    if (/^wacht op /.test(s)) return "warn";
    if (s === "in behandeling" || s === "nieuw") return s === "nieuw" ? "warn" : "info";
    if (s === "toestel ontvangen" || s === "in reparatie") return "info";
    return "info";
  };
  HT.payInfo = function (o) {
    var k = String(o.payment_status || "").trim().toLowerCase();
    if (/^(paid|betaald|completed)$/.test(k)) return ["Betaald", "ok"];
    if (/^(failed|mislukt|cancelled|canceled|geannuleerd)$/.test(k)) return ["Mislukt", "bad"];
    if (/^(processing|pending|in behandeling|in afwachting)$/.test(k)) return ["In behandeling", "warn"];
    return ["Niet betaald", "warn"];
  };
  /* Payment methods: one fixed colour per method, so a method looks the same in every list and detail view. */
  HT.payMethod = function (m) {
    var k = String(m || "").trim().toLowerCase();
    if (/^(mollie|ideal)$/.test(k)) return [k === "ideal" ? "iDEAL" : "Mollie", "pm-mollie"];
    if (k === "paypal") return ["PayPal", "pm-paypal"];
    if (/^(bank|overboeking|bankoverschrijving|transfer)$/.test(k)) return ["Bank", "pm-bank"];
    if (k === "pin") return ["Pin", "pm-pin"];
    if (/^(contant|cash)$/.test(k)) return ["Contant", "pm-cash"];
    return [k ? String(m).trim() : "Niet geregistreerd", "pm-none"];
  };
  HT.payChip = function (m) {
    var p = HT.payMethod(m);
    return '<span class="pm ' + p[1] + '">' + HT.esc(HT.t(p[0])) + "</span>";
  };
})();
