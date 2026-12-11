"use strict";

const { customerReplyTo } = require("./reply-to");

function euro(value) {
  const n = Number(value || 0);
  return new Intl.NumberFormat("nl-NL", {
    style: "currency",
    currency: "EUR",
  }).format(Number.isFinite(n) ? n : 0);
}

const METHOD_LABEL = {
  PayPal: "PayPal",
  Mollie: "iDEAL / Wero",
  iDEAL: "iDEAL",
  CashOnDelivery: "Betalen bij levering",
};

function paymentLine(order) {
  if (order.payment_status === "Paid") return "Betaald";
  if (order.payment_method === "CashOnDelivery")
    return "U betaalt bij levering";
  return "Nog niet betaald";
}

// Order confirmation for the customer. Sent once: right after an online
// payment succeeds, or straight away for cash on delivery. Trade-in orders
// get their own confirmation (webshop-paid-notifications).
async function sendCustomerOrderConfirmation({
  pool,
  orderId,
  fetchImpl,
  getEnv,
  escapeHtml,
}) {
  const env = getEnv() || {};
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL)
    return { sent: false, reason: "mail-not-configured" };
  const id = Number(orderId);
  if (!Number.isInteger(id) || id < 1)
    return { sent: false, reason: "invalid-order" };
  // Claim the send so parallel webhooks cannot mail twice.
  const claimed = await pool.query(
    `UPDATE webshop_orders SET customer_order_email_claimed_at = NOW()
      WHERE id = $1 AND trade_in_order_id IS NULL
        AND customer_order_email_sent_at IS NULL
        AND (customer_order_email_claimed_at IS NULL OR customer_order_email_claimed_at < NOW() - INTERVAL '10 minutes')
        AND (payment_status = 'Paid' OR (payment_method = 'CashOnDelivery' AND payment_status = 'Unpaid'))
      RETURNING id, name, email, street, house_number, postcode, city, items, total,
                payment_method, payment_status`,
    [id],
  );
  const order = claimed.rows[0];
  if (!order) return { sent: false, reason: "not-eligible" };
  const items = Array.isArray(order.items) ? order.items : [];
  const lines = items
    .map((item) => {
      const qty = Number(item.qty || 1);
      return `<tr><td style="padding:8px 0;border-bottom:1px solid #e5edf5">${escapeHtml(String(item.name || item.title || "Product"))}${qty > 1 ? ` × ${qty}` : ""}</td><td style="padding:8px 0;border-bottom:1px solid #e5edf5;text-align:right;white-space:nowrap">${euro(Number(item.unitPrice || 0) * qty)}</td></tr>`;
    })
    .join("");
  const paid = order.payment_status === "Paid";
  const html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;padding:24px;color:#203449;line-height:1.6">
  <h1 style="color:#0f2740;font-size:24px;margin:0 0 12px">${paid ? "Bedankt, uw betaling is ontvangen!" : "Bedankt voor uw bestelling!"}</h1>
  <p>Beste ${escapeHtml(order.name)},</p>
  <p>${paid ? "We hebben uw betaling ontvangen en gaan uw bestelling klaarmaken." : "We hebben uw bestelling ontvangen. U betaalt bij levering."} Hieronder vindt u het overzicht.</p>
  <p><strong>Bestelnummer:</strong> HT-${escapeHtml(String(order.id))}</p>
  <table style="width:100%;border-collapse:collapse;margin:8px 0 4px">${lines}
    <tr><td style="padding:12px 0 0;font-size:18px"><strong>Totaal (incl. btw)</strong></td><td style="padding:12px 0 0;font-size:18px;text-align:right"><strong>${euro(order.total)}</strong></td></tr>
  </table>
  <p><strong>Betaalmethode:</strong> ${escapeHtml(METHOD_LABEL[order.payment_method] || order.payment_method || "—")}<br>
  <strong>Betaling:</strong> ${escapeHtml(paymentLine(order))}</p>
  <p><strong>Verzendadres:</strong><br>${escapeHtml(order.street || "")} ${escapeHtml(order.house_number || "")}<br>${escapeHtml(order.postcode || "")} ${escapeHtml(order.city || "")}</p>
  <p>Bewaar deze e-mail als bevestiging. We sturen een update zodra uw bestelling onderweg is. U heeft 14 dagen bedenktijd; lees meer in onze <a href="https://homs-tech.nl/voorwaarden.html#herroeping">voorwaarden</a>.</p>
  <p>Met vriendelijke groet,<br><strong>HOMS TECH</strong></p>
  <p style="font-size:12px;color:#64748b">https://homs-tech.nl</p></div>`;
  try {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.RESEND_FROM_EMAIL,
        to: [order.email],
        reply_to: customerReplyTo(),
        subject: paid
          ? `HOMS TECH — betaling ontvangen, bestelling HT-${order.id}`
          : `HOMS TECH — bevestiging van bestelling HT-${order.id}`,
        html,
      }),
    });
    if (!response.ok) throw new Error("Resend " + response.status);
    await pool.query(
      "UPDATE webshop_orders SET customer_order_email_sent_at = NOW(), customer_order_email_claimed_at = NULL WHERE id = $1",
      [id],
    );
    return { sent: true };
  } catch (error) {
    await pool.query(
      "UPDATE webshop_orders SET customer_order_email_claimed_at = NULL WHERE id = $1 AND customer_order_email_sent_at IS NULL",
      [id],
    );
    console.error("Customer order confirmation failed:", id, error.message);
    return { sent: false, reason: "send-failed" };
  }
}

module.exports = { sendCustomerOrderConfirmation, euro, paymentLine };
