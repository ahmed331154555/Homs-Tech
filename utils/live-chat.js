"use strict";

const { createBoundedRateLimiter } = require("./bounded-rate-limit");

// Public chat: 30 messages per IP in 15 minutes, with a hard memory ceiling.
const allowLiveChat = createBoundedRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  maxEntries: 5000,
});

function liveChatFirstReply() {
  return "Bedankt voor uw bericht! Een medewerker van HOMS TECH reageert zo snel mogelijk hier in de chat.";
}

function normalizeChatEmail(value) {
  const email = String(value || "")
    .trim()
    .toLowerCase()
    .slice(0, 160);
  return /^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(email) ? email : "";
}

// Public contact details for the chat welcome screen (from Admin › Footer).
function publicChatInfo(footer) {
  const f = footer && typeof footer === "object" ? footer : {};
  const clean = (v, n) =>
    String(v || "")
      .trim()
      .slice(0, n);
  const digits = (v) => String(v || "").replace(/[^\d]/g, "");
  return {
    hours: clean(f.hours, 80),
    whatsapp: digits(f.whatsapp || f.phone).slice(0, 20),
    phone: clean(f.phone, 30),
  };
}

function escapeChatHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}

// E-mail the customer when the team replies in the chat (if they left an
// address). The caller limits how often this is sent per conversation.
function createChatReplyNotifier({
  getEnv = () => process.env,
  fetchImpl = global.fetch,
} = {}) {
  return async function notifyChatReply({ email, token, message }) {
    const env = getEnv();
    if (!env.RESEND_API_KEY || !email) return false;
    const link =
      "https://homs-tech.nl/?chat=" + encodeURIComponent(String(token || ""));
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.RESEND_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
        to: [email],
        subject: "HOMS TECH heeft op uw bericht gereageerd",
        html:
          '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;color:#172330;line-height:1.6">' +
          '<h2 style="margin:0 0 12px;color:#071d2d">Nieuw antwoord van HOMS TECH</h2>' +
          '<div style="background:#f4f7fb;border-radius:12px;padding:14px 16px;white-space:pre-wrap">' +
          escapeChatHtml(String(message || "").slice(0, 1200)) +
          "</div>" +
          '<p style="margin:20px 0"><a href="' +
          link +
          '" style="display:inline-block;background:#0b63ce;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:bold">Open de chat</a></p>' +
          '<p style="font-size:12px;color:#64748b">Team HOMS TECH · homs-tech.nl</p></div>',
      }),
    });
    return response.ok;
  };
}

module.exports = {
  allowLiveChat,
  liveChatFirstReply,
  normalizeChatEmail,
  publicChatInfo,
  createChatReplyNotifier,
};
