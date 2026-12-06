/* HOMS TECH — promotion banners. Fills every <section data-promo-page="…">
 * with the live banners for that page (Admin › Acties & banners). */
(function () {
  "use strict";
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function safeHref(v) {
    v = String(v || "").trim();
    return /^(https:\/\/|[a-z0-9._\-/]+\.html|#)/i.test(v) ? v : "";
  }
  function safeSrc(v) {
    v = String(v || "").trim();
    return /^(https:\/\/|\/api\/site\/promo-image\/|assets\/|data:image\/(webp|jpeg|png);base64,)/i.test(v) ? v : "";
  }
  /* One banner card; also used for the live preview in the admin. */
  function card(b) {
    var text = esc(b.text || "");
    if (b.code) {
      var chip = '<button type="button" class="hp-code" data-code="' + esc(b.code) + '" title="Kopieer code">' + esc(b.code) + "</button>";
      text = text.indexOf(esc(b.code)) > -1 ? text.split(esc(b.code)).join(chip) : text + (text ? " " : "") + "Code " + chip;
    }
    var img = safeSrc(b.image), href = safeHref(b.buttonLink);
    return '<article class="hp-card t-' + esc(b.theme || "navy") + (img ? "" : " no-img") + '">' +
      '<div class="hp-copy">' +
      (b.kicker ? '<p class="hp-kicker">' + esc(b.kicker) + "</p>" : "") +
      (b.title || b.highlight ? '<h2 class="hp-title">' + esc(b.title) + (b.highlight ? " <span>" + esc(b.highlight) + "</span>" : "") + "</h2>" : "") +
      (text ? '<p class="hp-text">' + text + "</p>" : "") +
      (b.note ? '<p class="hp-note">' + esc(b.note) + "</p>" : "") +
      (b.buttonText && href ? '<a class="hp-btn" href="' + esc(href) + '"' + (/^https:/i.test(href) ? ' target="_blank" rel="noopener"' : "") + "><span>" + esc(b.buttonText) + "</span>" + ARROW + "</a>" : "") +
      "</div>" +
      (img ? '<div class="hp-media"><img src="' + esc(img) + '" alt="" loading="lazy" decoding="async"></div>' : "") +
      "</article>";
  }
  function mount(host, banners) {
    if (!banners.length) { host.hidden = true; return; }
    host.innerHTML = '<div class="hp-track" tabindex="-1">' + banners.map(card).join("") + "</div>" +
      '<div class="hp-dots"' + (banners.length > 1 ? "" : " hidden") + ">" + banners.map(function (_, i) {
        return '<button type="button" aria-label="Actie ' + (i + 1) + '"' + (i ? "" : ' class="on"') + "></button>";
      }).join("") + "</div>";
    host.hidden = false;
    var track = host.querySelector(".hp-track"), dots = [].slice.call(host.querySelectorAll(".hp-dots button")), index = 0, timer = null;
    function go(i) { index = (i + banners.length) % banners.length; track.scrollTo({ left: track.clientWidth * index, behavior: "smooth" }); }
    track.addEventListener("scroll", function () {
      var i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      if (i !== index) index = i;
      dots.forEach(function (d, j) { d.classList.toggle("on", j === index); });
    }, { passive: true });
    dots.forEach(function (d, i) { d.addEventListener("click", function () { go(i); restart(); }); });
    function restart() {
      clearInterval(timer);
      if (banners.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      timer = setInterval(function () { go(index + 1); }, 7000);
    }
    ["pointerenter", "touchstart", "focusin"].forEach(function (ev) { host.addEventListener(ev, function () { clearInterval(timer); }, { passive: true }); });
    host.addEventListener("pointerleave", restart);
    restart();
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".hp-code");
    if (!b) return;
    var code = b.getAttribute("data-code") || "";
    var done = function () { b.classList.add("copied"); b.textContent = "Gekopieerd ✓"; setTimeout(function () { b.classList.remove("copied"); b.textContent = code; }, 1600); };
    if (navigator.clipboard) navigator.clipboard.writeText(code).then(done, done); else done();
  });
  window.HomsPromos = { card: card };
  [].forEach.call(document.querySelectorAll("[data-promo-page]"), function (host) {
    var page = host.getAttribute("data-promo-page");
    fetch("/api/site/promos?page=" + encodeURIComponent(page), { headers: { Accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : { banners: [] }; })
      .then(function (d) { mount(host, Array.isArray(d.banners) ? d.banners : []); })
      .catch(function () { host.hidden = true; });
  });
})();
