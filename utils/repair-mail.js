"use strict";

const { customerReplyTo } = require("./reply-to");

const SITE_URL = "https://homs-tech.nl";

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// "2026-12-16" → "woensdag 16 december"
function dutchDate(iso) {
  const d = new Date(String(iso) + "T12:00:00Z");
  if (Number.isNaN(d.getTime())) return String(iso || "");
  return new Intl.DateTimeFormat("nl-NL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(d);
}

function appointmentEmail(order, kind) {
  const when = `${dutchDate(order.appointment_date)} tussen ${String(
    order.appointment_time || "",
  ).replace(" - ", " en ")}`;
  const trackUrl = `${SITE_URL}/reparatie-volgen.html?no=${order.id}`;
  const intro =
    kind === "moved"
      ? "Uw afspraak voor de reparatie aan huis is verzet. De nieuwe tijd is:"
      : "Een herinnering aan uw afspraak voor de reparatie aan huis:";
  const subject =
    kind === "moved"
      ? `HOMS TECH: uw afspraak is verzet naar ${dutchDate(order.appointment_date)}`
      : `HOMS TECH: herinnering aan uw afspraak ${dutchDate(order.appointment_date)}`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;padding:24px;color:#203449">
  <h2 style="margin:0 0 12px">${kind === "moved" ? "Afspraak verzet" : "Tot snel!"}</h2>
  <p>Beste ${esc(order.name)},</p>
  <p>${intro}</p>
  <p style="font-size:18px;margin:14px 0"><b>${esc(when)}</b></p>
  <p>Reparatie: <b>${esc(order.service_name || "")}</b> (aanvraag #${order.id})</p>
  <p>Zorg dat uw toestel is opgeladen en dat u uw code of wachtwoord weet. Komt het niet uit? Reageer dan op deze e-mail of stuur ons een WhatsApp-bericht.</p>
  <p>Volg uw reparatie via <a href="${trackUrl}">${trackUrl}</a>.</p>
  <p>Met vriendelijke groet,<br><b>HOMS TECH</b></p></div>`;
  return { subject, html };
}

async function sendMail({ env, fetchImpl, to, subject, html }) {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL)
    return { ok: false, error: "E-mail is niet geconfigureerd." };
  if (!to) return { ok: false, error: "Geen e-mailadres bekend." };
  const response = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.RESEND_FROM_EMAIL,
      to: [to],
      reply_to: customerReplyTo(),
      subject,
      html,
    }),
  });
  return response.ok
    ? { ok: true }
    : { ok: false, error: `E-mail mislukt (HTTP ${response.status}).` };
}

module.exports = { appointmentEmail, sendMail, dutchDate };
