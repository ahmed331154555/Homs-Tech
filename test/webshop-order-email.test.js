"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  sendCustomerOrderConfirmation,
  euro,
  paymentLine,
} = require("../utils/webshop-order-email");

const esc = (v) => String(v).replace(/</g, "&lt;");

test("euro and payment labels are Dutch", () => {
  assert.equal(euro(32.99).replace(/\s/g, " "), "€ 32,99");
  assert.equal(paymentLine({ payment_status: "Paid" }), "Betaald");
  assert.equal(
    paymentLine({ payment_status: "Unpaid", payment_method: "CashOnDelivery" }),
    "U betaalt bij levering",
  );
});

test("no e-mail when the order is not paid (claim query returns nothing)", async () => {
  const sql = [];
  let fetched = false;
  const r = await sendCustomerOrderConfirmation({
    pool: { query: async (q) => (sql.push(q), { rows: [] }) },
    orderId: 5,
    fetchImpl: async () => ((fetched = true), { ok: true }),
    getEnv: () => ({ RESEND_API_KEY: "k", RESEND_FROM_EMAIL: "a@b.nl" }),
    escapeHtml: esc,
  });
  assert.equal(r.sent, false);
  assert.equal(fetched, false);
  assert.match(
    sql[0],
    /payment_status = 'Paid' OR \(payment_method = 'CashOnDelivery'/,
  );
  assert.match(sql[0], /trade_in_order_id IS NULL/);
});

test("paid order sends once with the paid subject and marks it sent", async () => {
  const sql = [];
  let body;
  const r = await sendCustomerOrderConfirmation({
    pool: {
      query: async (q) => {
        sql.push(q);
        return q.startsWith(
          "UPDATE webshop_orders SET customer_order_email_claimed_at = NOW()",
        )
          ? {
              rows: [
                {
                  id: 36,
                  name: "Aboode",
                  email: "x@y.nl",
                  items: [{ name: "Batterij", qty: 1, unitPrice: 32.99 }],
                  total: 32.99,
                  payment_method: "PayPal",
                  payment_status: "Paid",
                },
              ],
            }
          : { rows: [] };
      },
    },
    orderId: 36,
    fetchImpl: async (_u, opts) => (
      (body = JSON.parse(opts.body)),
      { ok: true }
    ),
    getEnv: () => ({ RESEND_API_KEY: "k", RESEND_FROM_EMAIL: "a@b.nl" }),
    escapeHtml: esc,
  });
  assert.equal(r.sent, true);
  assert.match(body.subject, /betaling ontvangen, bestelling HT-36/);
  assert.match(body.html, /Betaald/);
  assert.match(body.html, /32,99/);
  assert.ok(sql.some((q) => /customer_order_email_sent_at = NOW\(\)/.test(q)));
});
