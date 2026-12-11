(() => {
  if (window.__homsLiveChatLoaded) return;
  window.__homsLiveChatLoaded = true;

  const tokenKey = "homsTechLiveChatToken";
  const seenKey = "homsTechLiveChatSeen";
  const emailSkipKey = "homsTechLiveChatEmailSkip";
  const store = {
    get(k) {
      try {
        return localStorage.getItem(k) || "";
      } catch {
        return "";
      }
    },
    set(k, v) {
      try {
        if (v) localStorage.setItem(k, v);
        else localStorage.removeItem(k);
      } catch {}
    },
  };

  const icon = {
    chat: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
    send: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    msg: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/></svg>',
    tool: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/></svg>',
    track: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    sell: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18h2"/></svg>',
    wa: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>',
  };

  const style = document.createElement("style");
  style.textContent = `
#homs-ai-launch{position:fixed;right:18px;bottom:18px;z-index:9998;width:56px;height:56px;display:inline-flex;align-items:center;justify-content:center;padding:0;border:0;border-radius:50%;background:#0b63ce;color:#fff;box-shadow:0 8px 22px rgba(7,29,45,.28);cursor:pointer;transition:transform .18s ease;-webkit-tap-highlight-color:transparent}
#homs-ai-launch:hover{transform:translateY(-2px)}
#homs-ai-launch:active{transform:scale(.95)}
#homs-ai-launch:focus-visible{outline:3px solid #93c5fd;outline-offset:3px}
#homs-ai-launch .hc-badge{position:absolute;top:-2px;right:-2px;min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:#ef4444;color:#fff;font:700 11px/20px Inter,system-ui,sans-serif;border:2px solid #fff;box-sizing:content-box}
#homs-ai-launch .hc-badge[hidden]{display:none}
#homs-ai-panel{position:fixed;right:20px;bottom:88px;z-index:9999;width:min(380px,calc(100vw - 28px));height:min(640px,calc(100dvh - 110px));background:#f4f7fb;color:#0b1b2b;border-radius:20px;box-shadow:0 22px 60px rgba(7,29,45,.28);display:none;flex-direction:column;overflow:hidden;font:14px/1.45 Inter,system-ui,-apple-system,"Segoe UI",Arial,sans-serif;-webkit-font-smoothing:antialiased}
#homs-ai-panel.open{display:flex;animation:hcIn .18s ease-out}
@keyframes hcIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
#homs-ai-panel *{box-sizing:border-box}
#homs-ai-panel button{font:inherit}
#homs-ai-panel svg{flex:0 0 auto;max-width:none}
.hc-ibtn svg{width:22px!important;height:22px!important}
.hc-mail .hc-x svg{width:16px!important;height:16px!important}
.hc-send svg{width:20px!important;height:20px!important}
.hc-ic svg{width:20px!important;height:20px!important}
.hc-go svg,.hc-card .go svg{width:18px!important;height:18px!important}
#homs-ai-launch svg{width:26px!important;height:26px!important}
.hc-view{display:none;flex:1;min-height:0;flex-direction:column}
#homs-ai-panel[data-view=home] .hc-home,#homs-ai-panel[data-view=chat] .hc-chat{display:flex}
.hc-ibtn{border:0;background:transparent;color:#fff;width:36px;height:36px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto}
.hc-ibtn:hover{background:rgba(255,255,255,.12)}
.hc-av{position:relative;width:38px;height:38px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;flex:0 0 auto;overflow:hidden}
.hc-av img{width:30px;height:auto}
.hc-av b{font:800 13px/1 Inter,system-ui,sans-serif;color:#071d2d}
.hc-on{position:absolute;right:0;bottom:0;width:11px;height:11px;border-radius:50%;background:#22c55e;border:2px solid #071d2d}
.hc-avwrap{position:relative;flex:0 0 auto}
.hc-avwrap .hc-on{right:-1px;bottom:-1px}
.hc-hero{background:#071d2d;color:#fff;padding:16px 16px 22px}
.hc-hero-top{display:flex;align-items:center;justify-content:space-between}
.hc-brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:15px;letter-spacing:.02em;color:#fff}
.hc-hero h2{margin:16px 0 2px;font-size:22px;font-weight:800;letter-spacing:-.01em;color:#fff}
.hc-hero p{margin:0;color:#b9cde0;font-size:14px}
.hc-status{display:flex;align-items:center;gap:8px;margin-top:12px;font-size:12.5px;color:#d6e4f2}
.hc-status i{width:8px;height:8px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 3px rgba(34,197,94,.22);flex:0 0 auto}
.hc-list{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px;margin-top:-10px}
.hc-card{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:#fff;border:1px solid #e3ebf3;border-radius:14px;padding:12px 12px;color:#0b1b2b;text-decoration:none;cursor:pointer;transition:border-color .15s,box-shadow .15s}
.hc-card:hover{border-color:#bcd3ea;box-shadow:0 4px 14px rgba(7,29,45,.07)}
.hc-card.main{border-color:#0b63ce;box-shadow:0 6px 18px rgba(11,99,206,.12)}
.hc-ic{width:38px;height:38px;border-radius:11px;background:#e8f1fd;color:#0b63ce;display:flex;align-items:center;justify-content:center;flex:0 0 auto}
.hc-ic.wa{background:#dcfce7;color:#16a34a}
.hc-card .t{flex:1;min-width:0}
.hc-card strong{display:block;font-size:14px;font-weight:700}
.hc-card small{display:block;color:#64748b;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hc-card .go{color:#94a3b8;flex:0 0 auto}
.hc-foot{padding:8px 12px 12px;text-align:center;color:#94a3b8;font-size:11.5px}
.hc-head{background:#071d2d;color:#fff;padding:10px 8px 10px 6px;display:flex;align-items:center;gap:8px}
.hc-head .t{flex:1;min-width:0}
.hc-head strong{display:block;font-size:15px;font-weight:700}
.hc-head small{display:block;color:#9fc0de;font-size:12px}
.hc-msgs{flex:1;overflow:auto;padding:14px 12px 8px;display:flex;flex-direction:column;gap:3px;overscroll-behavior:contain}
.hc-day{align-self:center;font-size:11.5px;color:#64748b;background:#e6edf5;border-radius:999px;padding:3px 10px;margin:6px 0}
.hc-b{max-width:80%;padding:8px 12px;border-radius:16px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.42}
.hc-b.bot{align-self:flex-start;background:#fff;border:1px solid #e3ebf3;border-bottom-left-radius:5px}
.hc-b.me{align-self:flex-end;background:#0b63ce;color:#fff;border-bottom-right-radius:5px}
.hc-b.err{align-self:center;background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;font-size:13px}
.hc-meta{font-size:11px;color:#94a3b8;margin:1px 4px 8px}
.hc-meta.me{align-self:flex-end}
.hc-chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 4px}
.hc-chip{border:1px solid #c9d8e8;background:#fff;color:#0b4f9f;border-radius:999px;padding:7px 12px;font-size:13px;font-weight:600;cursor:pointer}
.hc-chip:hover{background:#eef5fd;border-color:#0b63ce}
.hc-mail{align-self:stretch;background:#fff;border:1px solid #e3ebf3;border-radius:14px;padding:12px;margin:8px 0;position:relative}
.hc-mail p{margin:0 26px 8px 0;font-size:13px;color:#334155}
.hc-mail form{display:flex;gap:6px}
.hc-mail input{flex:1;min-width:0;height:38px;border:1px solid #cbd7e2;border-radius:10px;padding:0 10px;font:inherit;font-size:14px}
.hc-mail button[type=submit]{border:0;border-radius:10px;background:#071d2d;color:#fff;padding:0 12px;font-weight:700;cursor:pointer}
.hc-mail .hc-x{position:absolute;top:6px;right:6px;border:0;background:transparent;color:#94a3b8;width:28px;height:28px;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center}
.hc-mail.ok{color:#15803d;font-size:13px;font-weight:600}
.hc-form{display:flex;align-items:flex-end;gap:8px;padding:10px 10px calc(10px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid #e3ebf3}
.hc-form textarea{flex:1;min-width:0;resize:none;max-height:110px;min-height:42px;border:1px solid #d5e0ea;background:#f6f9fc;border-radius:21px;padding:10px 14px;font:inherit;font-size:15px;line-height:1.4;outline:none}
.hc-form textarea:focus{border-color:#0b63ce;background:#fff;box-shadow:0 0 0 3px rgba(11,99,206,.14)}
.hc-send{width:42px;height:42px;border-radius:50%;border:0;background:#0b63ce;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto}
.hc-send:disabled{background:#9bbce6;cursor:default}
.hc-closed{padding:12px;background:#fff;border-top:1px solid #e3ebf3;text-align:center;font-size:13px;color:#64748b}
.hc-closed button{margin-top:8px;border:0;border-radius:999px;background:#0b63ce;color:#fff;padding:9px 16px;font-weight:700;cursor:pointer}
@media (max-width:560px){
#homs-ai-launch{right:14px;bottom:14px;width:52px;height:52px}
#homs-ai-panel{inset:0;width:100%;height:100%;height:100dvh;border-radius:0;box-shadow:none}
html.homs-chat-open,html.homs-chat-open body{overflow:hidden!important}
html.homs-chat-open #homs-ai-launch{display:none}
}
`;
  /* Keep the chat button clear of sticky bars at the bottom of the screen
   * (repair wizard "Verder" bar, checkout bars, …). */
  style.textContent += "#homs-ai-launch{transform:translateY(calc(-1 * var(--homs-float-lift,0px)));transition:transform .2s ease}";
  document.head.appendChild(style);
  let liftFrame = 0;
  function updateLift() {
    liftFrame = 0;
    let lift = 0;
    const vh = window.innerHeight;
    document.querySelectorAll(".rw-bar, [data-float-avoid]").forEach(function (el) {
      if (!el.offsetParent) return;
      const r = el.getBoundingClientRect();
      if (r.height && r.top < vh && r.bottom > vh - 90 && r.right > window.innerWidth - 90)
        lift = Math.max(lift, Math.ceil(vh - r.top) + 6);
    });
    document.documentElement.style.setProperty("--homs-float-lift", lift + "px");
  }
  function queueLift() { if (!liftFrame) liftFrame = requestAnimationFrame(updateLift); }
  window.addEventListener("scroll", queueLift, { passive: true });
  window.addEventListener("resize", queueLift);
  document.addEventListener("click", function () { setTimeout(queueLift, 120); }, true);
  setTimeout(queueLift, 400);

  const launch = document.createElement("button");
  launch.id = "homs-ai-launch";
  launch.type = "button";
  launch.innerHTML = icon.chat + '<span class="hc-badge" hidden></span>';
  launch.setAttribute("aria-label", "Chat met HOMS TECH");
  launch.setAttribute("aria-expanded", "false");
  const badge = launch.querySelector(".hc-badge");

  const panel = document.createElement("section");
  panel.id = "homs-ai-panel";
  panel.dataset.view = "home";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "HOMS TECH klantenservice");
  panel.innerHTML = `
    <div class="hc-view hc-home">
      <div class="hc-hero">
        <div class="hc-hero-top">
          <span class="hc-brand"><span class="hc-avwrap"><span class="hc-av"><b>HT</b></span><span class="hc-on"></span></span>HOMS TECH</span>
          <button class="hc-ibtn" type="button" data-close aria-label="Sluiten">${icon.x}</button>
        </div>
        <h2>Hoi 👋</h2>
        <p>Hoe kunnen we je helpen?</p>
        <div class="hc-status"><i></i><span data-hours>We reageren meestal binnen 10 minuten</span></div>
      </div>
      <div class="hc-list">
        <button class="hc-card main" type="button" data-open-chat>
          <span class="hc-ic">${icon.msg}</span>
          <span class="t"><strong data-chat-title>Stuur ons een bericht</strong><small data-chat-sub>We reageren meestal binnen 10 minuten</small></span>
          <span class="go">${icon.next}</span>
        </button>
        <a class="hc-card" href="/repair.html">
          <span class="hc-ic">${icon.tool}</span>
          <span class="t"><strong>Reparatieprijs berekenen</strong><small>Direct de prijs voor jouw toestel</small></span>
          <span class="go">${icon.next}</span>
        </a>
        <a class="hc-card" href="/reparatie-volgen.html">
          <span class="hc-ic">${icon.track}</span>
          <span class="t"><strong>Reparatie volgen</strong><small>Bekijk de status van je reparatie</small></span>
          <span class="go">${icon.next}</span>
        </a>
        <a class="hc-card" href="/uw-toestel-verkopen.html">
          <span class="hc-ic">${icon.sell}</span>
          <span class="t"><strong>Toestel verkopen</strong><small>Ontvang direct een bod</small></span>
          <span class="go">${icon.next}</span>
        </a>
        <a class="hc-card" data-wa href="#" target="_blank" rel="noopener" hidden>
          <span class="hc-ic wa">${icon.wa}</span>
          <span class="t"><strong>WhatsApp ons</strong><small>Liever via WhatsApp? Dat kan ook</small></span>
          <span class="go">${icon.next}</span>
        </a>
      </div>
      <div class="hc-foot">HOMS TECH · Rotterdam</div>
    </div>
    <div class="hc-view hc-chat">
      <header class="hc-head">
        <button class="hc-ibtn" type="button" data-back aria-label="Terug">${icon.back}</button>
        <span class="hc-avwrap"><span class="hc-av"><b>HT</b></span><span class="hc-on"></span></span>
        <span class="t"><strong>HOMS TECH Support</strong><small>Meestal binnen 10 min antwoord</small></span>
        <button class="hc-ibtn" type="button" data-close aria-label="Sluiten">${icon.x}</button>
      </header>
      <div class="hc-msgs" role="log" aria-live="polite"></div>
      <form class="hc-form">
        <textarea name="message" rows="1" maxlength="2000" placeholder="Typ je bericht…" aria-label="Bericht"></textarea>
        <button class="hc-send" type="submit" aria-label="Versturen">${icon.send}</button>
      </form>
      <div class="hc-closed" hidden>Dit gesprek is afgesloten.<br><button type="button" data-new>Nieuw gesprek starten</button></div>
    </div>
  `;
  document.body.append(launch, panel);

  const msgs = panel.querySelector(".hc-msgs");
  const form = panel.querySelector(".hc-form");
  const input = form.elements.message;
  const sendBtn = form.querySelector(".hc-send");
  const closedBox = panel.querySelector(".hc-closed");

  let token = store.get(tokenKey);
  let hasEmail = false;
  let lastDay = "";
  let lastAdminId = Number(store.get(seenKey)) || 0;
  let timer = null;
  let refreshing = false;
  const seen = new Set();
  const MAX_RENDERED_MESSAGES = 300;

  // Contact details (opening hours, WhatsApp) from Admin › Footer.
  fetch("/api/chat/info", { credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : null))
    .then((info) => {
      if (!info) return;
      if (info.hours) {
        panel.querySelector("[data-hours]").textContent =
          "Bereikbaar " + info.hours;
      }
      if (info.whatsapp) {
        const wa = panel.querySelector("[data-wa]");
        wa.href = "https://wa.me/" + info.whatsapp;
        wa.hidden = false;
      }
    })
    .catch(() => {});

  function time(value) {
    const d = value ? new Date(value) : new Date();
    return isNaN(d)
      ? ""
      : d.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
  }
  function dayLabel(value) {
    const d = value ? new Date(value) : new Date();
    if (isNaN(d)) return "";
    const today = new Date();
    const y = new Date(today);
    y.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return "Vandaag";
    if (d.toDateString() === y.toDateString()) return "Gisteren";
    return d.toLocaleDateString("nl-NL", { day: "numeric", month: "long" });
  }
  function scrollDown() {
    msgs.scrollTop = msgs.scrollHeight;
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function add(message) {
    const id = message.id == null ? null : String(message.id);
    if (id && seen.has(id)) return;
    if (id) seen.add(id);
    removeWelcome();
    const day = dayLabel(message.created_at);
    if (day && day !== lastDay) {
      lastDay = day;
      msgs.insertBefore(el("div", "hc-day", day), mailCard);
    }
    const mine = message.sender === "customer";
    const bubble = el("div", "hc-b " + (mine ? "me" : "bot"), message.message);
    const meta = el(
      "div",
      "hc-meta" + (mine ? " me" : ""),
      (mine ? "" : "HOMS TECH · ") + time(message.created_at),
    );
    if (id) bubble.dataset.messageId = id;
    msgs.insertBefore(bubble, mailCard);
    msgs.insertBefore(meta, mailCard);
    // Keep memory bounded on very long conversations.
    let bubbles = msgs.querySelectorAll(".hc-b");
    while (bubbles.length > MAX_RENDERED_MESSAGES) {
      const oldest = bubbles[0];
      const oldestId = oldest.dataset.messageId;
      if (oldestId) seen.delete(oldestId);
      const next = oldest.nextElementSibling;
      if (next && next.classList.contains("hc-meta")) next.remove();
      oldest.remove();
      bubbles = msgs.querySelectorAll(".hc-b");
    }
    // Only the last bubble of a group keeps its time line.
    const prev = bubble.previousElementSibling;
    const prevBubble = prev && prev.previousElementSibling;
    if (
      prev &&
      prev.classList.contains("hc-meta") &&
      prevBubble &&
      prevBubble.classList.contains(mine ? "me" : "bot") &&
      prev.textContent === meta.textContent
    ) {
      prev.remove();
    }
    if (!mine && id && Number(id) > lastAdminId) {
      lastAdminId = Number(id);
      if (panel.classList.contains("open")) store.set(seenKey, String(id));
    }
    if (mine) maybeAskEmail();
    scrollDown();
  }

  function showError(text) {
    msgs.insertBefore(el("div", "hc-b err", text), mailCard);
    scrollDown();
  }

  // Welcome message with quick topics (only shown before the first message).
  let welcome = null;
  function showWelcome() {
    if (token || welcome) return;
    welcome = el("div");
    welcome.appendChild(
      el("div", "hc-b bot", "Hallo! 👋 Waarmee kunnen we je helpen?"),
    );
    const chips = el("div", "hc-chips");
    [
      "Prijs voor een reparatie",
      "Status van mijn reparatie",
      "Toestel verkopen",
      "Vraag over een bestelling",
    ].forEach((label) => {
      const chip = el("button", "hc-chip", label);
      chip.type = "button";
      chip.addEventListener("click", () => send(label));
      chips.appendChild(chip);
    });
    welcome.appendChild(chips);
    msgs.insertBefore(welcome, mailCard);
  }
  function removeWelcome() {
    if (welcome) {
      welcome.remove();
      welcome = null;
    }
  }

  // Optional e-mail so we can notify the customer when we reply.
  const mailCard = el("div", "hc-mail");
  mailCard.hidden = true;
  mailCard.innerHTML =
    '<button class="hc-x" type="button" aria-label="Sluiten">' +
    icon.x +
    "</button><p>Wil je een e-mail ontvangen zodra we reageren?</p>" +
    '<form><input type="email" required placeholder="naam@voorbeeld.nl" aria-label="E-mailadres"><button type="submit">Opslaan</button></form>';
  msgs.appendChild(mailCard);
  mailCard.querySelector(".hc-x").addEventListener("click", () => {
    mailCard.hidden = true;
    store.set(emailSkipKey, token || "1");
  });
  mailCard.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = mailCard.querySelector("input").value.trim();
    if (!email || !token) return;
    try {
      const r = await fetch(
        "/api/chat/conversations/" + encodeURIComponent(token) + "/email",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ email }),
        },
      );
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(data.error || "Opslaan is mislukt.");
      hasEmail = true;
      mailCard.className = "hc-mail ok";
      mailCard.textContent = "✓ We sturen je een e-mail zodra we reageren.";
      setTimeout(() => (mailCard.hidden = true), 4000);
    } catch (error) {
      showError(error.message);
    }
  });
  function maybeAskEmail() {
    if (!token || hasEmail || store.get(emailSkipKey) === token) return;
    if (!mailCard.classList.contains("ok")) mailCard.hidden = false;
  }

  function updateHome(lastText) {
    panel.querySelector("[data-chat-title]").textContent = token
      ? "Ga verder met je gesprek"
      : "Stuur ons een bericht";
    if (lastText) panel.querySelector("[data-chat-sub]").textContent = lastText;
  }

  function setClosed(closed) {
    form.hidden = closed;
    closedBox.hidden = !closed;
  }

  async function refresh() {
    if (!token || refreshing) return;
    refreshing = true;
    try {
      const response = await fetch(
        "/api/chat/conversations/" + encodeURIComponent(token) + "/messages",
        { credentials: "same-origin", cache: "no-store" },
      );
      if (!response.ok) {
        if (response.status === 404) {
          token = "";
          store.set(tokenKey, "");
          updateHome();
        }
        return;
      }
      const data = await response.json();
      hasEmail = Boolean(data.hasEmail);
      const list = Array.isArray(data.messages) ? data.messages : [];
      list.forEach(add);
      if (list.length) updateHome(list[list.length - 1].message);
      setClosed(data.status === "closed");
      updateBadge(list);
    } catch {
    } finally {
      refreshing = false;
    }
  }

  function updateBadge(list) {
    if (panel.classList.contains("open") && panel.dataset.view === "chat") {
      badge.hidden = true;
      if (lastAdminId) store.set(seenKey, String(lastAdminId));
      return;
    }
    const seenId = Number(store.get(seenKey)) || 0;
    const unread = list.filter(
      (m) => m.sender !== "customer" && Number(m.id) > seenId,
    ).length;
    badge.textContent = String(unread);
    badge.hidden = !unread;
  }

  function stopPolling() {
    if (timer) clearInterval(timer);
    timer = null;
  }
  function startPolling() {
    if (!panel.classList.contains("open") || document.hidden || timer) return;
    refresh();
    timer = setInterval(refresh, 5000);
  }

  function showView(view) {
    panel.dataset.view = view;
    if (view === "chat") {
      showWelcome();
      badge.hidden = true;
      if (lastAdminId) store.set(seenKey, String(lastAdminId));
      setTimeout(() => {
        scrollDown();
        if (window.matchMedia("(min-width: 561px)").matches) input.focus();
      }, 30);
    }
  }

  function open(view) {
    panel.classList.add("open");
    document.documentElement.classList.add("homs-chat-open");
    launch.setAttribute("aria-expanded", "true");
    showView(view || (token ? "chat" : "home"));
    startPolling();
  }
  function close() {
    panel.classList.remove("open");
    document.documentElement.classList.remove("homs-chat-open");
    launch.setAttribute("aria-expanded", "false");
    stopPolling();
  }

  launch.addEventListener("click", () =>
    panel.classList.contains("open") ? close() : open(),
  );
  panel
    .querySelectorAll("[data-close]")
    .forEach((b) => b.addEventListener("click", close));
  panel
    .querySelector("[data-back]")
    .addEventListener("click", () => showView("home"));
  panel
    .querySelector("[data-open-chat]")
    .addEventListener("click", () => showView("chat"));
  panel.querySelector("[data-new]").addEventListener("click", () => {
    token = "";
    store.set(tokenKey, "");
    hasEmail = false;
    seen.clear();
    lastDay = "";
    Array.from(msgs.children).forEach((n) => n !== mailCard && n.remove());
    mailCard.hidden = true;
    setClosed(false);
    updateHome("We reageren meestal binnen 10 minuten");
    showWelcome();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && panel.classList.contains("open")) close();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopPolling();
    else startPolling();
  });

  function autosize() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 110) + "px";
  }
  input.addEventListener("input", autosize);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      form.requestSubmit();
    }
  });

  async function send(message) {
    if (!message) return;
    sendBtn.disabled = true;
    try {
      if (!token) {
        const response = await fetch("/api/chat/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ message }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw Error(data.error || "Bericht versturen is mislukt.");
        }
        token = data.token;
        store.set(tokenKey, token);
        if (Array.isArray(data.messages)) data.messages.forEach(add);
        updateHome(message);
      } else {
        // The server is the source of truth; refresh() adds the message once.
        const response = await fetch(
          "/api/chat/conversations/" + encodeURIComponent(token) + "/messages",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ message }),
          },
        );
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw Error(data.error || "Bericht versturen is mislukt.");
        }
        await refresh();
      }
      startPolling();
      return true;
    } catch (error) {
      showError(error.message || "Bericht versturen is mislukt.");
      return false;
    } finally {
      sendBtn.disabled = false;
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = input.value.trim();
    if (!message) return;
    input.value = "";
    autosize();
    const ok = await send(message);
    if (!ok) input.value = message;
    input.focus();
  });

  // Link from the reply e-mail: /?chat=<token> opens that conversation.
  try {
    const url = new URL(location.href);
    const fromMail = url.searchParams.get("chat");
    if (fromMail && /^[a-f0-9]{64}$/.test(fromMail)) {
      token = fromMail;
      store.set(tokenKey, token);
      url.searchParams.delete("chat");
      history.replaceState(null, "", url.pathname + url.search + url.hash);
      setTimeout(() => open("chat"), 300);
    }
  } catch {}

  updateHome();
  // Show an unread badge on the launcher when there is a new reply.
  if (token) refresh();
})();
