"use strict";

/*
 * Server-side render of the homepage top bar, so it shows the colours, size
 * and messages from Admin › Berichtenbalk on first paint (no style switch
 * when the bar script loads).
 */

function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}

const BAR_RE =
  /<div class="ht-topbar" id="homeTopBar">[\s\S]*?<\/div><\/div><\/div>/;

function renderAnnouncementBar(html, settings) {
  if (!settings || !BAR_RE.test(html)) return html;
  if (!settings.enabled) return html.replace(BAR_RE, "");
  const items = settings.messages
    .map(
      (m) =>
        '<span class="ht-marquee-item"><b>✓</b>' + escapeHtml(m) + "</span>",
    )
    .join("");
  const style =
    '<style id="homeTopBarStyle">#homeTopBar{height:' +
    settings.height +
    "px!important;min-height:" +
    settings.height +
    "px!important;max-height:" +
    settings.height +
    "px!important;background:" +
    settings.background +
    "!important}#homeTopBar .ht-marquee-item{font-size:" +
    settings.fontSize +
    "px!important;color:" +
    settings.textColor +
    "!important}#homeTopBar .ht-marquee-item b{color:" +
    settings.accentColor +
    "!important}" +
    (settings.mode === "static"
      ? "#homeTopBar .ht-container{justify-content:center!important}#homeTopBar .ht-marquee{width:100%!important;justify-content:center!important;flex-wrap:wrap!important;white-space:normal!important;gap:8px 24px!important}"
      : "") +
    "</style>";
  const json = JSON.stringify(settings).replace(/</g, "\\u003c");
  return html.replace(
    BAR_RE,
    style +
      '<div class="ht-topbar" id="homeTopBar"><div class="ht-container"><div class="ht-marquee">' +
      items +
      "</div></div></div><script>window.__homsBarSettings=" +
      json +
      "</script>",
  );
}

module.exports = { renderAnnouncementBar };
