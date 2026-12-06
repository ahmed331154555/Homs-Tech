/* HOMS TECH admin v2: E-mail — inbox, reader and composer.
 * Uses /api/admin/emails (list), /:id (read, marks inbound as read), DELETE /:id and /send. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var API = "/api/admin/emails";
  var MAX_FILE = 10 * 1024 * 1024, MAX_TOTAL = 20 * 1024 * 1024;
  var ACCEPT = ".jpg,.jpeg,.png,.webp,.gif,.heic,.pdf,.doc,.docx,.xls,.xlsx,.txt";
  var SVG = {
    back: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
    reply: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 8 5 12l5 4"/><path d="M5 12h9a5 5 0 0 1 5 5v1"/></svg>',
    clip: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5 12.5 20a5 5 0 0 1-7-7L14 4.5a3.3 3.3 0 0 1 4.7 4.7L10.2 17.7a1.7 1.7 0 0 1-2.4-2.4L15.5 7.6"/></svg>',
    send: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
    file: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h9l4 4v16H6z"/><path d="M14 2v5h5"/></svg>'
  };

  var CSS = [
    ".em{display:grid;grid-template-columns:360px minmax(0,1fr);height:calc(100dvh - 150px);min-height:520px;background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden}",
    ".em-side{display:flex;flex-direction:column;border-right:1px solid var(--line);min-height:0}",
    ".em-tools{padding:12px;border-bottom:1px solid var(--line);display:flex;flex-direction:column;gap:8px}",
    ".em-tabs{display:flex;gap:4px;background:var(--soft);padding:3px;border-radius:10px}",
    ".em-tabs button{flex:1;border:0;background:transparent;border-radius:8px;padding:7px 6px;font:inherit;font-weight:650;font-size:13px;color:var(--mut);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px}",
    ".em-tabs button.on{background:#fff;color:var(--ink);box-shadow:0 1px 3px rgba(15,23,42,.1)}",
    ".em-tabs b{min-width:18px;height:18px;border-radius:999px;background:var(--brand);color:#fff;font-size:11px;display:inline-flex;align-items:center;justify-content:center;padding:0 5px}",
    ".em-list{flex:1;overflow:auto}",
    ".em-item{display:flex;gap:10px;width:100%;text-align:left;border:0;border-bottom:1px solid var(--line);background:#fff;padding:12px;cursor:pointer;font:inherit;color:var(--ink);position:relative}",
    ".em-item:hover{background:#f8fafc}.em-item.on{background:var(--brand-soft)}",
    ".em-item.unread::before{content:'';position:absolute;left:4px;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:var(--brand)}",
    ".em-av{width:38px;height:38px;border-radius:50%;background:#e2e8f0;color:#334155;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;flex:0 0 auto;text-transform:uppercase}",
    ".em-av.out{background:#e8f0ff;color:var(--brand)}",
    ".em-mid{flex:1;min-width:0}",
    ".em-row{display:flex;align-items:center;gap:6px}",
    ".em-who{flex:1;min-width:0;font-size:13.5px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".em-item.unread .em-who,.em-item.unread .em-subj{font-weight:800}",
    ".em-time{font-size:12px;color:var(--mut);flex:0 0 auto}",
    ".em-subj{font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px;font-weight:600}",
    ".em-prev{font-size:12.5px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}",
    ".em-tag{font-size:11px;font-weight:700;border-radius:999px;padding:1px 7px;background:#f1f5f9;color:#64748b;flex:0 0 auto}",
    ".em-empty{padding:40px 20px;text-align:center;color:var(--mut);font-size:14px}",
    ".em-main{display:flex;flex-direction:column;min-width:0;min-height:0}",
    ".em-bar{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--line);flex-wrap:wrap}",
    ".em-bar .sp{flex:1}",
    ".em-back{display:none}",
    ".em-read{flex:1;overflow:auto;padding:20px 24px}",
    ".em-read h2{margin:0 0 14px;font-size:20px;line-height:1.3}",
    ".em-meta{display:flex;gap:12px;align-items:center;margin-bottom:18px}",
    ".em-meta strong{display:block;font-size:14px}.em-meta small{display:block;color:var(--mut);font-size:12.5px;overflow-wrap:anywhere}",
    ".em-body{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14.5px;line-height:1.65;color:#1e293b}",
    ".em-quote-btn{margin-top:12px;border:1px solid var(--line);background:#f8fafc;border-radius:8px;padding:2px 10px;font:inherit;font-weight:800;color:var(--mut);cursor:pointer;letter-spacing:2px}",
    ".em-quote{white-space:pre-wrap;overflow-wrap:anywhere;margin-top:10px;padding-left:12px;border-left:3px solid var(--line);color:var(--mut);font-size:13.5px;line-height:1.6}",
    ".em-files{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px}",
    ".em-file{display:flex;align-items:center;gap:8px;border:1px solid var(--line);background:#f8fafc;border-radius:10px;padding:7px 10px;max-width:260px;font-size:12.5px}",
    ".em-file span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".em-file small{color:var(--mut);flex:0 0 auto}",
    ".em-file button{border:0;background:transparent;color:#b42318;font-size:16px;cursor:pointer;padding:0 2px}",
    ".em-none{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--mut);gap:8px;text-align:center;padding:20px}",
    ".em-none .ic{width:56px;height:56px;border-radius:50%;background:#e8f0ff;color:var(--brand);display:flex;align-items:center;justify-content:center}",
    ".em-form{flex:1;overflow:auto;display:flex;flex-direction:column}",
    ".em-field{display:flex;align-items:center;gap:8px;padding:4px 18px;border-bottom:1px solid var(--line)}",
    ".em-field label{width:84px;flex:0 0 auto;color:var(--mut);font-size:13px;font-weight:650}",
    ".em-field input{flex:1;min-width:0;border:0;outline:0;padding:10px 0;font:inherit;font-size:14.5px;background:transparent}",
    ".em-field .lnk{border:0;background:transparent;color:var(--brand);font:inherit;font-size:13px;font-weight:700;cursor:pointer;padding:4px 6px}",
    ".em-tb{display:flex;gap:2px;padding:6px 14px;border-bottom:1px solid var(--line);background:#fafcff}",
    ".em-tb button{border:0;background:transparent;border-radius:6px;min-width:32px;height:30px;font:inherit;font-weight:800;color:#41536a;cursor:pointer}",
    ".em-tb button:hover{background:#eaf1fb}",
    ".em-form textarea{flex:1;min-height:220px;border:0;outline:0;resize:none;padding:16px 18px;font:inherit;font-size:14.5px;line-height:1.6}",
    ".em-sig{padding:0 18px 12px;color:var(--mut);font-size:12.5px}",
    ".em-foot{display:flex;align-items:center;gap:8px;padding:10px 14px;border-top:1px solid var(--line);flex-wrap:wrap;background:#fff}",
    ".em-foot .sp{flex:1}",
    ".em-foot small{color:var(--mut);font-size:12px}",
    ".em-files-c{padding:0 18px 10px;margin:0}",
    "@media (max-width:860px){",
    ".em{grid-template-columns:minmax(0,1fr);height:calc(100dvh - 130px)}",
    ".em-side,.em-tools{min-width:0}",
    ".em-main{display:none}",
    ".em.reading .em-side{display:none}.em.reading .em-main{display:flex}",
    ".em.reading{position:fixed;inset:0;z-index:300;height:auto;border-radius:0;border:0}",
    ".em-back{display:inline-flex}",
    ".em-read{padding:16px}",
    ".em-field label{width:70px}",
    "}"
  ].join("\n");

  function ensureCss() {
    if (document.getElementById("em-css")) return;
    document.head.appendChild(HT.el("style", { id: "em-css", text: CSS }));
  }
  function who(m) { return m.direction === "inbound" ? (m.from_address || t("Onbekend")) : t("Aan") + ": " + (m.to_addresses || []).join(", "); }
  function addr(m) { return m.direction === "inbound" ? m.from_address : (m.to_addresses || [])[0]; }
  function initial(v) { var s = String(v || "").replace(/^.*<|>.*$/g, "").trim(); return s ? s.charAt(0) : "?"; }
  function shortTime(v) {
    var d = new Date(v); if (isNaN(d)) return "";
    var now = new Date();
    if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
    var y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return t("Gisteren");
    return d.toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
  }
  function size(n) { n = Number(n) || 0; return n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " kB"; }
  function plainFromHtml(html) {
    var d = document.createElement("div");
    d.innerHTML = String(html || "").replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|tr|li|h\d)>/gi, "\n");
    return (d.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
  }
  /* Split the new text from the quoted history ("> ..." or "Op ... schreef ..."). */
  function splitQuote(text) {
    var lines = String(text || "").split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      if (/^\s*>/.test(l) || /^(Op|On) .{4,120}(schreef|wrote).{0,60}:\s*$/i.test(l) || /^-{2,}\s*(Original Message|Oorspronkelijk bericht)/i.test(l)) {
        var main = lines.slice(0, i).join("\n").trim();
        if (main) return [main, lines.slice(i).join("\n").trim()];
        break;
      }
    }
    return [String(text || "").trim(), ""];
  }
  function toBase64(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result).split(",")[1] || ""); };
      r.onerror = function () { reject(new Error(t("Bestand kon niet worden gelezen."))); };
      r.readAsDataURL(file);
    });
  }

  HT.pages.email = {
    render: function (view) {
      ensureCss();
      var list = [], filter = "inbox", query = "", currentId = 0;

      var newBtn = HT.el("button.btn.btn-primary", { type: "button", html: HT.icon("plus", 16) + "<span>" + esc(t("Nieuw bericht")) + "</span>", onclick: function () { compose(null); } });
      var refreshBtn = HT.el("button.btn", { type: "button", "aria-label": t("Vernieuwen"), html: HT.icon("refresh", 16), onclick: function () { load(); } });
      view.appendChild(HT.el("div.page-head", null, [
        HT.el("div", null, [HT.el("h1", { text: t("E-mail") }), HT.el("p", { text: t("Berichten van klanten en e-mails die je vanuit HOMS TECH verstuurt.") })]),
        HT.el("div.rb-head-actions", null, [refreshBtn, newBtn])
      ]));

      var tabs = HT.el("div.em-tabs");
      var search = HT.el("input.input", { type: "search", placeholder: t("Zoek op afzender of onderwerp…"), "aria-label": t("Zoeken") });
      search.addEventListener("input", function () { query = search.value.trim().toLowerCase(); paintList(); });
      var listBox = HT.el("div.em-list");
      var side = HT.el("aside.em-side", null, [HT.el("div.em-tools", null, [tabs, search]), listBox]);
      var main = HT.el("section.em-main");
      var wrap = HT.el("div.em", null, [side, main]);
      view.appendChild(wrap);

      function paintTabs() {
        var unread = list.filter(function (m) { return m.direction === "inbound" && !m.is_read; }).length;
        tabs.textContent = "";
        [["inbox", "Inbox", unread], ["sent", "Verzonden e-mails", 0], ["all", "Alles", 0]].forEach(function (f) {
          tabs.appendChild(HT.el("button" + (filter === f[0] ? ".on" : ""), { type: "button", onclick: function () { filter = f[0]; paintTabs(); paintList(); } }, [(f[0] === "sent" && HT.lang !== "ar" ? "Verzonden" : t(f[1])), f[2] ? HT.el("b", { text: f[2] }) : null]));
        });
      }
      function paintList() {
        listBox.textContent = "";
        var rows = list.filter(function (m) {
          if (filter === "inbox" && m.direction !== "inbound") return false;
          if (filter === "sent" && m.direction !== "outbound") return false;
          if (query && (who(m) + " " + (m.subject || "") + " " + (m.preview || "")).toLowerCase().indexOf(query) < 0) return false;
          return true;
        });
        if (!rows.length) { listBox.appendChild(HT.el("div.em-empty", { text: list.length ? t("Geen berichten in deze lijst.") : t("Nog geen e-mails.") })); return; }
        rows.forEach(function (m) {
          var unread = m.direction === "inbound" && !m.is_read, files = Array.isArray(m.attachments) ? m.attachments.length : 0;
          listBox.appendChild(HT.el("button.em-item" + (unread ? ".unread" : "") + (Number(m.id) === currentId ? ".on" : ""), { type: "button", onclick: function () { openMail(Number(m.id)); } }, [
            HT.el("span.em-av" + (m.direction === "outbound" ? ".out" : ""), { text: initial(addr(m)) }),
            HT.el("span.em-mid", null, [
              HT.el("span.em-row", null, [HT.el("span.em-who", { text: who(m) }), HT.el("span.em-time", { text: shortTime(m.created_at) })]),
              HT.el("span.em-row", null, [HT.el("span.em-subj", { text: m.subject || t("(geen onderwerp)") }), files ? HT.el("span.em-tag", { html: "📎 " + files }) : null, filter === "all" && m.direction === "outbound" ? HT.el("span.em-tag", { text: t("Verzonden e-mails") }) : null]),
              HT.el("span.em-prev", { text: String(m.preview || "").replace(/\s+/g, " ").split(/\s(?:>|(?:Op|On) .{4,120}?(?:schreef|wrote))/i)[0] })
            ])
          ]));
        });
      }
      function load() {
        if (!view.isConnected) return;
        return HT.api(API).then(function (r) {
          list = Array.isArray(r.emails) ? r.emails : [];
          paintTabs(); paintList();
        }).catch(function (e) { listBox.textContent = ""; listBox.appendChild(HT.el("div.em-empty", { text: e.message || t("Laden mislukt.") })); });
      }

      function paintNone() {
        main.textContent = "";
        main.appendChild(HT.el("div.em-none", null, [HT.el("div.ic", { html: HT.icon("mail", 26) }), HT.el("strong", { text: t("Kies een bericht") }), HT.el("span", { text: t("Klik links op een e-mail om die te lezen, of schrijf een nieuw bericht.") })]));
      }
      function backBtn() {
        return HT.el("button.btn.btn-sm.em-back", { type: "button", "aria-label": t("Terug"), html: SVG.back, onclick: function () { wrap.classList.remove("reading"); currentId = 0; paintList(); paintNone(); } });
      }

      function openMail(id) {
        currentId = id;
        wrap.classList.add("reading");
        paintList();
        main.textContent = "";
        main.appendChild(HT.el("div.em-none", { text: t("Laden…") }));
        HT.api(API + "/" + id).then(function (r) {
          var m = r.email; if (!m || currentId !== id) return;
          var cached = list.filter(function (x) { return Number(x.id) === id; })[0];
          if (cached && !cached.is_read) { cached.is_read = true; paintTabs(); paintList(); }
          paintMail(m);
        }).catch(function (e) { main.textContent = ""; main.appendChild(HT.el("div.em-none", { text: e.message })); });
      }

      function paintMail(m) {
        main.textContent = "";
        var inbound = m.direction === "inbound";
        var del = HT.el("button.btn.btn-sm.btn-danger", { type: "button", html: HT.icon("trash", 15) + "<span>" + esc(t("Verwijderen")) + "</span>", onclick: function () {
          if (!window.confirm(t("Deze e-mail uit de HOMS TECH inbox verwijderen?"))) return;
          HT.api(API + "/" + m.id, { method: "DELETE" }).then(function () {
            HT.toast(t("E-mail verwijderd."), "ok");
            list = list.filter(function (x) { return Number(x.id) !== Number(m.id); });
            currentId = 0; wrap.classList.remove("reading"); paintTabs(); paintList(); paintNone();
          }).catch(function (e) { HT.toast(e.message, "bad"); });
        } });
        main.appendChild(HT.el("div.em-bar", null, [
          backBtn(),
          inbound ? HT.el("button.btn.btn-sm.btn-primary", { type: "button", html: SVG.reply + "<span>" + esc(t("Beantwoorden")) + "</span>", onclick: function () { compose(m); } }) : null,
          HT.el("span.sp"), del
        ]));
        var text = m.text_body || plainFromHtml(m.html_body) || t("Geen tekstinhoud beschikbaar.");
        var parts = splitQuote(text);
        var read = HT.el("div.em-read", null, [
          HT.el("h2", { text: m.subject || t("(geen onderwerp)") }),
          HT.el("div.em-meta", null, [
            HT.el("span.em-av" + (inbound ? "" : ".out"), { text: initial(addr(m)) }),
            HT.el("div", null, [
              HT.el("strong", { text: inbound ? m.from_address : "HOMS TECH" }),
              HT.el("small", { text: t("Aan") + ": " + (m.to_addresses || []).join(", ") }),
              HT.el("small", { text: HT.date(m.created_at) })
            ])
          ]),
          HT.el("div.em-body", { text: parts[0] })
        ]);
        if (parts[1]) {
          var q = HT.el("div.em-quote", { text: parts[1] }); q.hidden = true;
          read.appendChild(HT.el("button.em-quote-btn", { type: "button", title: t("Eerdere berichten tonen"), text: "•••", onclick: function () { q.hidden = !q.hidden; } }));
          read.appendChild(q);
        }
        var files = Array.isArray(m.attachments) ? m.attachments : [];
        if (files.length) {
          read.appendChild(HT.el("div.em-files", null, files.map(function (f) {
            return HT.el("div.em-file", { title: f.filename || "" }, [HT.el("i", { html: SVG.file }), HT.el("span", { text: f.filename || f.name || t("Bijlage") }), f.size ? HT.el("small", { text: size(f.size) }) : null]);
          })));
        }
        main.appendChild(read);
      }

      function compose(replyTo) {
        currentId = replyTo ? Number(replyTo.id) : 0;
        wrap.classList.add("reading");
        paintList();
        main.textContent = "";
        var files = [];
        var to = HT.el("input", { type: "email", placeholder: "klant@email.nl", value: replyTo ? replyTo.from_address || "" : "", autocomplete: "off" });
        var cc = HT.el("input", { type: "text", placeholder: "extra@email.nl", autocomplete: "off" });
        var bcc = HT.el("input", { type: "text", placeholder: "extra@email.nl", autocomplete: "off" });
        var subj = HT.el("input", { type: "text", maxlength: 240, placeholder: t("Onderwerp van de e-mail"), value: replyTo ? (/^re:/i.test(replyTo.subject || "") ? replyTo.subject : "Re: " + (replyTo.subject || "")) : "" });
        var body = HT.el("textarea", { placeholder: t("Typ hier je bericht…"), "aria-label": t("Bericht") });
        var ccRow = HT.el("div.em-field", null, [HT.el("label", { text: "Cc" }), cc]); ccRow.hidden = true;
        var bccRow = HT.el("div.em-field", null, [HT.el("label", { text: "Bcc" }), bcc]); bccRow.hidden = true;
        var ccBtn = HT.el("button.lnk", { type: "button", text: "Cc", onclick: function () { ccRow.hidden = !ccRow.hidden; if (!ccRow.hidden) cc.focus(); } });
        var bccBtn = HT.el("button.lnk", { type: "button", text: "Bcc", onclick: function () { bccRow.hidden = !bccRow.hidden; if (!bccRow.hidden) bcc.focus(); } });
        function wrapSel(a, b) {
          var s = body.selectionStart, e = body.selectionEnd;
          if (s === e) return body.focus();
          body.setRangeText(a + body.value.slice(s, e) + b, s, e, "select"); body.focus();
        }
        function bullets() {
          var s = body.value.lastIndexOf("\n", body.selectionStart - 1) + 1, e = body.selectionEnd;
          var block = body.value.slice(s, e).split("\n").map(function (l) { return /^• /.test(l) ? l : "• " + l; }).join("\n");
          body.setRangeText(block, s, e, "end"); body.focus();
        }
        var tb = HT.el("div.em-tb", null, [
          HT.el("button", { type: "button", title: t("Vet"), html: "<b>B</b>", onclick: function () { wrapSel("**", "**"); } }),
          HT.el("button", { type: "button", title: t("Cursief"), html: "<i>I</i>", onclick: function () { wrapSel("_", "_"); } }),
          HT.el("button", { type: "button", title: t("Onderstrepen"), html: "<u>U</u>", onclick: function () { wrapSel("__", "__"); } }),
          HT.el("button", { type: "button", title: t("Opsomming"), text: "•", onclick: bullets })
        ]);
        var fileBox = HT.el("div.em-files.em-files-c");
        var picker = HT.el("input", { type: "file", multiple: true, accept: ACCEPT, hidden: true });
        function paintFiles() {
          fileBox.textContent = "";
          files.forEach(function (f, i) {
            fileBox.appendChild(HT.el("div.em-file", null, [HT.el("i", { html: SVG.file }), HT.el("span", { text: f.name }), HT.el("small", { text: size(f.size) }), HT.el("button", { type: "button", "aria-label": t("Verwijderen"), text: "×", onclick: function () { files.splice(i, 1); paintFiles(); } })]));
          });
        }
        picker.addEventListener("change", function () {
          var total = files.reduce(function (s, f) { return s + f.size; }, 0);
          Array.prototype.forEach.call(picker.files, function (f) {
            if (files.length >= 10) return HT.toast(t("Maximaal 10 bijlagen."), "bad");
            if (f.size > MAX_FILE || total + f.size > MAX_TOTAL) return HT.toast(t("Bijlagen mogen maximaal 10 MB per bestand en 20 MB totaal zijn."), "bad");
            total += f.size; files.push(f);
          });
          picker.value = ""; paintFiles();
        });
        var sendBtn = HT.el("button.btn.btn-primary", { type: "submit", html: SVG.send + "<span>" + esc(t("Versturen")) + "</span>" });
        var form = HT.el("form.em-form", null, [
          HT.el("div.em-field", null, [HT.el("label", { text: t("Aan") }), to, ccBtn, bccBtn]),
          ccRow, bccRow,
          HT.el("div.em-field", null, [HT.el("label", { text: t("Onderwerp") }), subj]),
          tb, body,
          HT.el("div.em-sig", { text: "— HOMS TECH | Customer Support · www.homs-tech.nl" }),
          fileBox
        ]);
        var foot = HT.el("div.em-foot", null, [
          HT.el("button.btn.btn-sm", { type: "button", html: SVG.clip + "<span>" + esc(t("Bijlage")) + "</span>", onclick: function () { picker.click(); } }),
          picker,
          HT.el("small", { text: t("Max. 10 MB per bestand") }),
          HT.el("span.sp"),
          HT.el("button.btn.btn-sm", { type: "button", text: t("Annuleren"), onclick: function () { if (replyTo) openMail(Number(replyTo.id)); else { wrap.classList.remove("reading"); currentId = 0; paintList(); paintNone(); } } }),
          sendBtn
        ]);
        sendBtn.addEventListener("click", function () { form.requestSubmit(); });
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          if (!to.value.trim() || !subj.value.trim() || !body.value.trim()) return HT.toast(t("Vul een e-mailadres, onderwerp en bericht in."), "bad");
          sendBtn.disabled = true;
          Promise.all(files.map(function (f) { return toBase64(f).then(function (c) { return { filename: f.name, content: c, content_type: f.type || "" }; }); }))
            .then(function (attachments) {
              var payload = { to: to.value.trim(), cc: cc.value.trim(), bcc: bcc.value.trim(), subject: subj.value.trim(), text: body.value, attachments: attachments };
              if (replyTo) payload.replyToId = Number(replyTo.id);
              return HT.api(API + "/send", { method: "POST", body: payload });
            })
            .then(function (r) {
              HT.toast(t("Verzonden naar") + " " + r.to, "ok");
              currentId = 0; wrap.classList.remove("reading"); paintNone();
              filter = "sent"; load();
            })
            .catch(function (err) { HT.toast(err.message || t("Versturen mislukt."), "bad"); })
            .then(function () { sendBtn.disabled = false; });
        });
        main.appendChild(HT.el("div.em-bar", null, [backBtn(), HT.el("strong", { text: replyTo ? t("Antwoord") : t("Nieuw bericht") })]));
        main.appendChild(form);
        main.appendChild(foot);
        setTimeout(function () { (replyTo ? body : to).focus(); }, 30);
      }

      paintTabs(); paintNone(); load();
      var timer = setInterval(function () { if (!view.isConnected) return clearInterval(timer); if (!document.hidden) load(); }, 30000);
    }
  };
})();
