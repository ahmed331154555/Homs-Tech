/* HOMS TECH admin v2: Live Chat — inbox with conversations from the website chat.
 * Uses /api/admin/live-chat (list), /:id/messages (read + reply) and /:id/status. */
(function () {
  "use strict";
  var HT = window.HT, t = HT.t, esc = HT.esc;
  var API = "/api/admin/live-chat";
  var QUICK = [
    "Goedendag! Waarmee kan ik u helpen?",
    "Om welk model telefoon gaat het?",
    "U kunt direct een reparatie boeken via https://homs-tech.nl/repair.html",
    "U kunt ons ook bereiken via WhatsApp: +31 6 49033236",
    "Bedankt voor uw bericht. Fijne dag!"
  ];

  var CSS = [
    ".lc{display:grid;grid-template-columns:340px minmax(0,1fr);height:calc(100dvh - 150px);min-height:480px;background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden}",
    ".lc-side{display:flex;flex-direction:column;border-right:1px solid var(--line);min-height:0}",
    ".lc-tools{padding:12px;border-bottom:1px solid var(--line);display:flex;flex-direction:column;gap:8px}",
    ".lc-tabs{display:flex;gap:4px;background:var(--soft);padding:3px;border-radius:10px}",
    ".lc-tabs button{flex:1;border:0;background:transparent;border-radius:8px;padding:7px 8px;font:inherit;font-weight:650;font-size:13px;color:var(--mut);cursor:pointer}",
    ".lc-tabs button.on{background:#fff;color:var(--ink);box-shadow:0 1px 3px rgba(15,23,42,.1)}",
    ".lc-list{flex:1;overflow:auto}",
    ".lc-item{display:flex;gap:10px;width:100%;text-align:left;border:0;border-bottom:1px solid var(--line);background:#fff;padding:12px;cursor:pointer;font:inherit;color:var(--ink)}",
    ".lc-item:hover{background:#f8fafc}.lc-item.on{background:var(--brand-soft)}",
    ".lc-av{width:40px;height:40px;border-radius:50%;background:#e2e8f0;color:#334155;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;flex:0 0 auto;text-transform:uppercase}",
    ".lc-av.new{background:var(--brand);color:#fff}",
    ".lc-mid{flex:1;min-width:0}",
    ".lc-row{display:flex;align-items:center;gap:6px}",
    ".lc-name{flex:1;min-width:0;font-weight:750;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".lc-time{font-size:12px;color:var(--mut);flex:0 0 auto}",
    ".lc-prev{flex:1;min-width:0;font-size:13px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}",
    ".lc-item.unread .lc-prev{color:var(--ink);font-weight:650}",
    ".lc-badge{min-width:20px;height:20px;border-radius:999px;background:var(--brand);color:#fff;font-size:11px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;padding:0 6px;flex:0 0 auto}",
    ".lc-pill{font-size:11px;font-weight:750;border-radius:999px;padding:2px 8px;flex:0 0 auto}",
    ".lc-pill.wait{background:#fff7ed;color:#c2410c}.lc-pill.done{background:#f1f5f9;color:#64748b}",
    ".lc-empty{padding:40px 20px;text-align:center;color:var(--mut);font-size:14px}",
    ".lc-main{display:flex;flex-direction:column;min-width:0;min-height:0;background:#f4f7fb}",
    ".lc-head{display:flex;align-items:center;gap:10px;padding:10px 14px;background:#fff;border-bottom:1px solid var(--line)}",
    ".lc-head .lc-mid small{display:block;color:var(--mut);font-size:12.5px}",
    ".lc-back{display:none}",
    ".lc-msgs{flex:1;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:3px}",
    ".lc-day{align-self:center;font-size:12px;color:var(--mut);background:#e6edf5;border-radius:999px;padding:3px 10px;margin:8px 0}",
    ".lc-b{max-width:72%;padding:9px 13px;border-radius:16px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.45}",
    ".lc-b.them{align-self:flex-start;background:#fff;border:1px solid var(--line);border-bottom-left-radius:5px}",
    ".lc-b.me{align-self:flex-end;background:var(--brand);color:#fff;border-bottom-right-radius:5px}",
    ".lc-meta{font-size:11.5px;color:var(--mut);margin:1px 4px 8px}.lc-meta.me{align-self:flex-end}",
    ".lc-quick{display:flex;gap:6px;overflow-x:auto;padding:8px 12px 0;background:#fff;border-top:1px solid var(--line);scrollbar-width:none}",
    ".lc-quick button{flex:0 0 auto;border:1px solid #cbd8e8;background:#fff;color:#1d4ed8;border-radius:999px;padding:6px 11px;font:inherit;font-size:12.5px;font-weight:650;cursor:pointer;max-width:260px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".lc-quick button:hover{background:var(--brand-soft)}",
    ".lc-form{display:flex;gap:8px;align-items:flex-end;padding:10px 12px 12px;background:#fff}",
    ".lc-form textarea{flex:1;min-width:0;resize:none;min-height:44px;max-height:140px;border:1px solid var(--line);background:#f8fafc;border-radius:22px;padding:11px 15px;font:inherit;font-size:14.5px;line-height:1.4;outline:none}",
    ".lc-form textarea:focus{border-color:var(--brand);background:#fff;box-shadow:0 0 0 3px #2563eb22}",
    ".lc-send{width:44px;height:44px;border-radius:50%;border:0;background:var(--brand);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto}",
    ".lc-send:disabled{opacity:.55;cursor:default}",
    ".lc-closed{padding:12px;background:#fff;border-top:1px solid var(--line);text-align:center;color:var(--mut);font-size:13.5px}",
    ".lc-none{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--mut);gap:8px;text-align:center;padding:20px}",
    ".lc-none .ic{width:56px;height:56px;border-radius:50%;background:#e8f0ff;color:var(--brand);display:flex;align-items:center;justify-content:center}",
    "@media (max-width:820px){",
    ".lc{grid-template-columns:minmax(0,1fr);height:calc(100dvh - 130px)}",
    ".lc-side,.lc-tools{min-width:0}",
    ".lc-main{display:none}",
    ".lc.chatting .lc-side{display:none}.lc.chatting .lc-main{display:flex}",
    ".lc.chatting{position:fixed;inset:0;z-index:300;height:auto;border-radius:0;border:0}",
    ".lc-back{display:inline-flex}",
    ".lc-b{max-width:84%}",
    "}"
  ].join("\n");

  function ensureCss() {
    if (document.getElementById("lc-css")) return;
    document.head.appendChild(HT.el("style", { id: "lc-css", text: CSS }));
  }
  function nameOf(c) { return c.customer_email || t("Bezoeker") + " #" + c.id; }
  function initial(c) { return c.customer_email ? c.customer_email.charAt(0) : "#"; }
  function shortTime(v) {
    var d = new Date(v); if (isNaN(d)) return "";
    var now = new Date();
    if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
    var y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return t("Gisteren");
    return d.toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
  }
  function dayLabel(v) {
    var d = new Date(v); if (isNaN(d)) return "";
    var now = new Date(), y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === now.toDateString()) return t("Vandaag");
    if (d.toDateString() === y.toDateString()) return t("Gisteren");
    return d.toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" });
  }
  function clock(v) { var d = new Date(v); return isNaN(d) ? "" : d.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" }); }

  HT.pages.liveChat = {
    render: function (view) {
      ensureCss();
      var list = [], filter = "open", query = "", currentId = Number(HT.hashParam("id")) || 0, current = null, listTimer = null, msgTimer = null, lastCount = -1;

      view.appendChild(HT.el("div.page-head", null, [
        HT.el("div", null, [HT.el("h1", { text: t("Live Chat") }), HT.el("p", { text: t("Berichten van bezoekers van de website. Antwoord hier; heeft de klant een e-mailadres achtergelaten, dan krijgt die automatisch een e-mail.") })])
      ]));

      var tabs = HT.el("div.lc-tabs");
      [["open", "Open"], ["wait", "Onbeantwoord"], ["all", "Alles"]].forEach(function (f) {
        tabs.appendChild(HT.el("button", { type: "button", "data-f": f[0], text: t(f[1]), onclick: function () { filter = f[0]; paintList(); } }));
      });
      var search = HT.el("input.input", { type: "search", placeholder: t("Zoek op e-mail of bericht…"), "aria-label": t("Zoeken") });
      search.addEventListener("input", function () { query = search.value.trim().toLowerCase(); paintList(); });
      var listBox = HT.el("div.lc-list");
      var side = HT.el("aside.lc-side", null, [HT.el("div.lc-tools", null, [tabs, search]), listBox]);
      var main = HT.el("section.lc-main");
      var wrap = HT.el("div.lc", null, [side, main]);
      view.appendChild(wrap);

      function isWaiting(c) { return c.status !== "closed" && c.last_sender === "customer"; }
      function paintList() {
        Array.prototype.forEach.call(tabs.children, function (b) { b.classList.toggle("on", b.getAttribute("data-f") === filter); });
        listBox.textContent = "";
        var rows = list.filter(function (c) {
          if (filter === "open" && c.status === "closed") return false;
          if (filter === "wait" && !isWaiting(c)) return false;
          if (query && (nameOf(c) + " " + (c.last_message || "")).toLowerCase().indexOf(query) < 0) return false;
          return true;
        });
        if (!rows.length) { listBox.appendChild(HT.el("div.lc-empty", { text: list.length ? t("Geen gesprekken in deze lijst.") : t("Nog geen gesprekken. Zodra iemand de chat op de website gebruikt, verschijnt het hier.") })); return; }
        rows.forEach(function (c) {
          var unread = Number(c.unread) || 0;
          var pill = c.status === "closed" ? HT.el("span.lc-pill.done", { text: t("Gesloten") }) : isWaiting(c) ? HT.el("span.lc-pill.wait", { text: t("Wacht") }) : null;
          listBox.appendChild(HT.el("button.lc-item" + (unread ? ".unread" : "") + (Number(c.id) === currentId ? ".on" : ""), { type: "button", onclick: function () { openChat(Number(c.id)); } }, [
            HT.el("span.lc-av" + (unread ? ".new" : ""), { text: initial(c) }),
            HT.el("span.lc-mid", null, [
              HT.el("span.lc-row", null, [HT.el("span.lc-name", { text: nameOf(c) }), HT.el("span.lc-time", { text: shortTime(c.updated_at) })]),
              HT.el("span.lc-row", null, [HT.el("span.lc-prev", { text: (c.last_sender === "admin" ? t("Jij") + ": " : "") + (c.last_message || "") }), unread ? HT.el("span.lc-badge", { text: unread }) : pill])
            ])
          ]));
        });
      }

      function loadList() {
        if (!view.isConnected) return stop();
        return HT.api(API).then(function (r) {
          list = Array.isArray(r.conversations) ? r.conversations : [];
          paintList();
          return list;
        }).catch(function (e) { listBox.textContent = ""; listBox.appendChild(HT.el("div.lc-empty", { text: e.message || t("Laden mislukt.") })); });
      }

      function paintNone() {
        main.textContent = "";
        main.appendChild(HT.el("div.lc-none", null, [HT.el("div.ic", { html: HT.icon("chat", 26) }), HT.el("strong", { text: t("Kies een gesprek") }), HT.el("span", { text: t("Klik links op een gesprek om de berichten te lezen en te antwoorden.") })]));
      }

      var msgsBox, form, input, sendBtn;
      function paintChat(conv, messages) {
        var c = list.filter(function (x) { return Number(x.id) === Number(conv.id); })[0] || conv;
        main.textContent = "";
        var closed = conv.status === "closed";
        var toggle = HT.el("button.btn.btn-sm" + (closed ? "" : ".btn-danger"), { type: "button", text: closed ? t("Heropenen") : t("Afsluiten"), onclick: function () {
          toggle.disabled = true;
          HT.api(API + "/" + conv.id + "/status", { method: "POST", body: { status: closed ? "open" : "closed" } }).then(function () {
            HT.toast(closed ? t("Gesprek heropend.") : t("Gesprek afgesloten."), "ok");
            loadList(); loadChat(true);
          }).catch(function (e) { toggle.disabled = false; HT.toast(e.message, "bad"); });
        } });
        var sub = conv.customer_email
          ? HT.el("small", null, [HT.el("a", { href: "mailto:" + conv.customer_email, text: conv.customer_email }), " · " + t("krijgt e-mail bij antwoord")])
          : HT.el("small", { text: t("Geen e-mailadres · gestart") + " " + HT.date(conv.created_at) });
        main.appendChild(HT.el("div.lc-head", null, [
          HT.el("button.btn.btn-sm.lc-back", { type: "button", "aria-label": t("Terug"), html: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>', onclick: function () { wrap.classList.remove("chatting"); currentId = 0; current = null; paintList(); } }),
          HT.el("span.lc-av", { text: initial(c) }),
          HT.el("div.lc-mid", null, [HT.el("strong", { text: nameOf(c) }), sub]),
          toggle
        ]));
        msgsBox = HT.el("div.lc-msgs", { role: "log" });
        main.appendChild(msgsBox);
        paintMessages(messages);

        if (closed) {
          main.appendChild(HT.el("div.lc-closed", { text: t("Dit gesprek is afgesloten. Heropen het om te antwoorden.") }));
          form = null; return;
        }
        var quick = HT.el("div.lc-quick");
        QUICK.forEach(function (q) { quick.appendChild(HT.el("button", { type: "button", title: q, text: t(q), onclick: function () { input.value = t(q); autosize(); input.focus(); } })); });
        main.appendChild(quick);
        input = HT.el("textarea", { rows: 1, maxlength: 2000, placeholder: t("Typ je antwoord…"), "aria-label": t("Antwoord") });
        sendBtn = HT.el("button.lc-send", { type: "submit", "aria-label": t("Versturen"), html: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13M13 6l6 6-6 6"/></svg>' });
        form = HT.el("form.lc-form", null, [input, sendBtn]);
        input.addEventListener("input", autosize);
        input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var text = input.value.trim(); if (!text) return;
          sendBtn.disabled = true;
          HT.api(API + "/" + conv.id + "/messages", { method: "POST", body: { message: text } }).then(function () {
            input.value = ""; autosize();
            loadChat(true); loadList();
          }).catch(function (e2) { HT.toast(e2.message || t("Versturen mislukt."), "bad"); }).then(function () { sendBtn.disabled = false; input.focus(); });
        });
        main.appendChild(form);
      }
      function autosize() { if (!input) return; input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 140) + "px"; }

      function paintMessages(messages) {
        var nearBottom = msgsBox.scrollHeight - msgsBox.scrollTop - msgsBox.clientHeight < 80;
        msgsBox.textContent = "";
        var lastDay = "";
        messages.forEach(function (m, i) {
          var day = dayLabel(m.created_at);
          if (day && day !== lastDay) { lastDay = day; msgsBox.appendChild(HT.el("div.lc-day", { text: day })); }
          var me = m.sender === "admin";
          msgsBox.appendChild(HT.el("div.lc-b." + (me ? "me" : "them"), { text: m.message }));
          var next = messages[i + 1];
          var groupEnd = !next || next.sender !== m.sender || clock(next.created_at) !== clock(m.created_at) || dayLabel(next.created_at) !== day;
          if (groupEnd) msgsBox.appendChild(HT.el("div.lc-meta" + (me ? ".me" : ""), { text: (me ? "HOMS TECH · " : "") + clock(m.created_at) }));
        });
        if (nearBottom || lastCount < 0) msgsBox.scrollTop = msgsBox.scrollHeight;
      }

      function loadChat(force) {
        if (!currentId) return;
        if (!view.isConnected) return stop();
        HT.api(API + "/" + currentId + "/messages").then(function (r) {
          var msgs = Array.isArray(r.messages) ? r.messages : [];
          var conv = r.conversation || { id: currentId };
          var changed = !current || current.status !== conv.status;
          if (force || changed || !msgsBox || !msgsBox.isConnected) { lastCount = -1; current = conv; paintChat(conv, msgs); lastCount = msgs.length; return; }
          if (msgs.length !== lastCount) { lastCount = msgs.length; paintMessages(msgs); }
        }).catch(function (e) { HT.toast(e.message || t("Laden mislukt."), "bad"); });
      }

      function openChat(id) {
        currentId = id; current = null; lastCount = -1;
        wrap.classList.add("chatting");
        try { history.replaceState(null, "", "#/chat?id=" + id); } catch (e) {}
        paintList();
        loadChat(true);
        setTimeout(loadList, 600); /* unread count clears after reading */
      }

      function stop() { clearInterval(listTimer); clearInterval(msgTimer); }
      listTimer = setInterval(function () { if (!document.hidden) loadList(); }, 15000);
      msgTimer = setInterval(function () { if (!document.hidden && currentId) loadChat(false); }, 5000);

      paintNone();
      loadList().then(function () { if (currentId) openChat(currentId); });
    }
  };
})();
