/* HOMS TECH customer reviews widget: rating summary + latest reviews. */
(() => {
  "use strict";
  const esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  const dateText = (v) => {
    if (!v) return "";
    const d = new Date(v);
    return Number.isNaN(d.getTime())
      ? ""
      : new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", year: "numeric" }).format(d);
  };
  const stars = (n) => "★".repeat(n) + '<span class="off">' + "★".repeat(5 - n) + "</span>";
  const G_ICON =
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.2 7.2 0 0 1-10.8-3.8H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8z"/></svg>';
  const SHOWN = 3;

  function googleReviewUrl() {
    const read = (data) => {
      const url = String(data?.homepage?.footer?.googleReviewUrl || "").trim();
      return /^https:\/\/[^\s"'<>]+$/i.test(url) ? url : "";
    };
    const loader = window.HomsContact?.load
      ? window.HomsContact.load()
      : fetch("/api/site?view=footer", { headers: { Accept: "application/json" } }).then((r) => (r.ok ? r.json() : {}));
    return Promise.resolve(loader).then(read, () => "");
  }

  function card(r, i) {
    const body = String(r.body || "").trim();
    const rating = Math.max(0, Math.min(5, Math.round(Number(r.rating) || 0)));
    const name = String(r.customer_name || "Klant").trim() || "Klant";
    const date = dateText(r.published_at || r.created_at);
    return (
      '<article class="hrw-card">' +
      '<div class="hrw-top"><span class="hrw-av" aria-hidden="true">' + esc(name.charAt(0).toUpperCase()) + "</span>" +
      '<span class="hrw-who"><b>' + esc(name) + "</b>" + (date ? "<small>" + esc(date) + "</small>" : "") + "</span>" +
      '<span class="hrw-stars" aria-label="' + rating + ' van 5 sterren">' + stars(rating) + "</span></div>" +
      (r.title ? '<strong class="hrw-title">' + esc(r.title) + "</strong>" : "") +
      (body ? '<p class="hrw-body">' + esc(body) + "</p>" : "") +
      (body.length > 140 ? '<button type="button" class="hrw-more" data-review-more="' + i + '">Lees meer</button>' : "") +
      (r.admin_reply ? '<div class="hrw-reply"><b>HOMS TECH:</b> ' + esc(r.admin_reply) + "</div>" : "") +
      "</article>"
    );
  }

  function render(host, data, googleUrl) {
    const summary = data.summary || {};
    const reviews = Array.isArray(data.reviews) ? data.reviews : [];
    const count = Number(summary.count) || 0;
    const average = Number(summary.average) || 0;
    const dist = summary.distribution || {};
    const fallback = reviews.reduce((m, r) => ((m[Math.round(r.rating)] = (m[Math.round(r.rating)] || 0) + 1), m), {});
    const amount = (s) => Number(dist[s] ?? fallback[s]) || 0;
    const bars = [5, 4, 3, 2, 1]
      .map((s) => {
        const pct = count ? Math.round((amount(s) / count) * 100) : 0;
        return '<div class="hrw-bar"><span>' + s + '</span><i><b style="width:' + pct + '%"></b></i></div>';
      })
      .join("");
    const google = googleUrl
      ? '<a class="hrw-btn hrw-btn-g" href="' + esc(googleUrl) + '" target="_blank" rel="noopener noreferrer">' + G_ICON + "Review op Google</a>"
      : "";
    host.innerHTML =
      '<div class="hrw">' +
      '<div class="hrw-sum">' +
      '<h2 class="hrw-h">Beoordelingen</h2>' +
      (count ? '<div class="hrw-score"><div class="hrw-avg"><strong>' + average.toFixed(1) + "</strong>" +
      '<span class="hrw-stars" aria-label="' + average.toFixed(1) + ' van 5 sterren">' + stars(Math.round(average)) + "</span>" +
      "<small>" + count + (count === 1 ? " review" : " reviews") + "</small></div>" +
      '<div class="hrw-bars" aria-hidden="true">' + bars + "</div></div>" : "") +
      '<div class="hrw-actions"><a class="hrw-btn" href="/reviews.html">Alle reviews</a>' + google + "</div>" +
      "</div>" +
      (reviews.length
        ? '<div class="hrw-list">' + reviews.slice(0, SHOWN).map(card).join("") + "</div>"
        : '<p class="hrw-empty">Er zijn nog geen gepubliceerde beoordelingen.</p>') +
      "</div>";
    host.addEventListener("click", (e) => {
      const b = e.target.closest("[data-review-more]");
      if (!b) return;
      b.closest(".hrw-card")?.classList.add("is-open");
      b.remove();
    });
  }

  document.querySelectorAll("[data-review-widget]").forEach(async (host) => {
    const type = String(host.dataset.type || "").trim();
    try {
      const [data, googleUrl] = await Promise.all([
        fetch("/api/reviews" + (type ? "?type=" + encodeURIComponent(type) : ""), {
          headers: { Accept: "application/json" },
        }).then(async (r) => {
          const json = await r.json();
          if (!r.ok) throw new Error(json.error || "Reviews unavailable");
          return json;
        }),
        googleReviewUrl(),
      ]);
      render(host, data, googleUrl);
    } catch (error) {
      console.warn("[HOMS TECH] Review widget unavailable:", error);
      host.innerHTML =
        '<p class="hrw-empty">Klantbeoordelingen zijn tijdelijk niet beschikbaar. <a href="/reviews.html">Bekijk alle beoordelingen →</a></p>';
    }
  });
})();
