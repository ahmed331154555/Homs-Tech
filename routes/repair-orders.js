"use strict";
const {
  loadModelImageVersions,
  modelImageUrl,
} = require("./repair-model-images");

const { customerReplyTo } = require("../utils/reply-to");
const {
  normalizeDutchPostcode,
  isPostcodeCovered,
  isLocationCovered,
} = require("../utils/repair-coverage");
const {
  normalizeAgenda,
  publicCatalog,
  buildSchedule,
  isSlotOffered,
  quoteSelection,
  amsterdamNow,
  addDays,
  normalizeShipping,
  shippingComplete,
} = require("../utils/repair-booking");

async function loadBookingSettings(pool) {
  const result = await pool.query(
    `SELECT data->'repairPrices' AS prices,
            data->'repairAgenda' AS agenda,
            data->'repairCoverage' AS areas,
            data->'repairShipping' AS shipping
       FROM site_settings WHERE id = 1`,
  );
  const row = result.rows[0] || {};
  return {
    prices: row.prices,
    agenda: row.agenda,
    areas: row.areas,
    shipping: row.shipping,
  };
}

/* Send-in instructions for the confirmation e-mail. */
function shippingEmailHtml(ship, orderNo, escapeHtml) {
  if (!shippingComplete(ship)) {
    return `<p>We sturen je zo snel mogelijk het adres waar je je toestel naartoe kunt sturen.</p>`;
  }
  const steps = ship.steps
    .map((s) => `<li style="margin:0 0 6px">${escapeHtml(s)}</li>`)
    .join("");
  return `<h3 style="margin:22px 0 8px">Zo stuur je je toestel op</h3>
    <div style="background:#f4f8fc;border:1px solid #dce7f2;border-radius:10px;padding:14px 16px;margin:0 0 12px">
      <b>${escapeHtml(ship.name)}</b><br>
      ${escapeHtml(ship.street)}<br>
      ${escapeHtml(ship.postcode)} ${escapeHtml(ship.city)}<br>
      <span style="color:#5e6f86">o.v.v. ${escapeHtml(orderNo)}</span>
    </div>
    ${steps ? `<ol style="padding-left:20px;margin:0 0 10px">${steps}</ol>` : ""}
    ${ship.note ? `<p>${escapeHtml(ship.note)}</p>` : ""}`;
}

function text(value, max) {
  return String(value == null ? "" : value)
    .trim()
    .slice(0, max);
}

function registerRepairOrderRoutes(
  app,
  { pool, jwt, escapeHtml, fetchImpl, getEnv },
) {
  // ---------------- REPAIR / SERVICE ORDERS ----------------

  app.get("/api/repair/coverage", async (req, res) => {
    try {
      const postcode = normalizeDutchPostcode(req.query.postcode);
      const location = String(req.query.location || "").trim();
      if (!postcode && !location)
        return res
          .status(400)
          .json({ error: "Vul uw plaats of postcode in.", covered: false });
      const result = await pool.query(
        "SELECT data->'repairCoverage' AS areas FROM site_settings WHERE id = 1",
      );
      res.set("Cache-Control", "no-store");
      const areas = result.rows[0]?.areas;
      return res.json({
        success: true,
        covered:
          isLocationCovered(location, areas) ||
          isPostcodeCovered(postcode, areas),
      });
    } catch (error) {
      console.error("Repair coverage check error:", error);
      return res.status(503).json({
        error: "Werkgebied kon niet worden gecontroleerd.",
        covered: false,
      });
    }
  });

  // Price list for the repair wizard (only active prices are exposed).
  app.get("/api/repair/catalog", async (req, res) => {
    try {
      const { prices } = await loadBookingSettings(pool);
      const catalog = publicCatalog(prices);
      const images = await loadModelImageVersions(pool);
      catalog.models.forEach((m) => {
        if (images[m.id]) m.image = modelImageUrl(m.id, images[m.id]);
      });
      res.set("Cache-Control", "public, max-age=60");
      return res.json({ success: true, ...catalog });
    } catch (error) {
      console.error("Repair catalog error:", error);
      return res
        .status(503)
        .json({ error: "Reparatieprijzen konden niet worden geladen." });
    }
  });

  // Bookable days and time slots for home repairs.
  app.get("/api/repair/slots", async (req, res) => {
    try {
      const from = String(req.query.from || "").trim();
      const days = Math.max(1, Math.min(Number(req.query.days) || 7, 21));
      const { agenda } = await loadBookingSettings(pool);
      const today = amsterdamNow().date;
      const start =
        /^\d{4}-\d{2}-\d{2}$/.test(from) && from > today ? from : today;
      const end = addDays(start, days - 1);
      const result = await pool.query(
        `SELECT to_char(appointment_date, 'YYYY-MM-DD') AS date, appointment_time AS time
           FROM service_orders
          WHERE service_category = 'Reparatie'
            AND service_group = 'Aan huis'
            AND appointment_date BETWEEN $1::date AND $2::date
            AND appointment_time IS NOT NULL
            AND status <> 'Geannuleerd'`,
        [start, end],
      );
      res.set("Cache-Control", "no-store");
      return res.json({
        success: true,
        ...buildSchedule(agenda, {
          fromDate: start,
          count: days,
          booked: result.rows,
        }),
      });
    } catch (error) {
      console.error("Repair slots error:", error);
      return res
        .status(503)
        .json({ error: "Beschikbare tijden konden niet worden geladen." });
    }
  });

  app.get("/api/repair/availability", async (req, res) => {
    try {
      const date = String(req.query.date || "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ error: "Ongeldige datum." });
      }

      const result = await pool.query(
        `
      SELECT appointment_time
      FROM service_orders
      WHERE service_category = 'Reparatie'
        AND service_group = 'Aan huis'
        AND appointment_date = $1::date
        AND appointment_time IS NOT NULL
        AND status <> 'Geannuleerd'
      ORDER BY appointment_time
    `,
        [date],
      );

      res.json({
        success: true,
        date,
        booked: result.rows.map((r) => r.appointment_time),
      });
    } catch (error) {
      console.error("Repair availability error:", error);
      res
        .status(500)
        .json({ error: "Beschikbaarheid kon niet worden geladen." });
    }
  });

  app.post("/api/orders", async (req, res) => {
    try {
      const {
        serviceCategory = "",
        serviceName = "",
        serviceGroup = "",
        price = "",
        name = "",
        email = "",
        phone = "",
        username = "",
        imei = "",
        serial = "",
        notes = "",
        priceCurrency = "EUR",
        appointmentDate = "",
        appointmentTime = "",
        extraFields = {},
      } = req.body || {};

      const clean = {
        serviceCategory: String(serviceCategory || "").trim(),
        serviceName: String(serviceName || "").trim(),
        serviceGroup: String(serviceGroup || "").trim(),
        price: String(price || "").trim(),
        name: String(name || "").trim(),
        email: String(email || "")
          .trim()
          .toLowerCase(),
        phone: String(phone || "").trim(),
        username: String(username || "").trim(),
        imei: String(imei || "").trim(),
        serial: String(serial || "").trim(),
        notes: String(notes || "").trim(),
        priceCurrency: String(priceCurrency || "EUR")
          .trim()
          .toUpperCase(),
        appointmentDate: String(appointmentDate || "").trim(),
        appointmentTime: String(appointmentTime || "").trim(),
        extraFields:
          extraFields && typeof extraFields === "object" ? extraFields : {},
      };

      const isRepair = clean.serviceCategory.toLowerCase() === "reparatie";
      const isHomeRepair =
        isRepair && clean.serviceGroup.toLowerCase() === "aan huis";
      const settings = isRepair ? await loadBookingSettings(pool) : {};

      // Wizard bookings: price and service name are computed on the server.
      if (isRepair && clean.extraFields.wizard) {
        const quote = quoteSelection(
          settings.prices,
          clean.extraFields.modelId,
          clean.extraFields.selection,
          clean.extraFields.customDevice,
        );
        if (quote.error) return res.status(400).json({ error: quote.error });
        clean.serviceName = quote.serviceName;
        clean.price = quote.total === null ? "" : quote.total.toFixed(2);
        clean.priceCurrency = "EUR";
        clean.extraFields = {
          wizard: true,
          modelId: quote.model.id,
          model: quote.model.name,
          brand: quote.model.id === "overig" ? "" : quote.model.brand,
          deviceType: quote.model.type,
          selection: quote.items,
          estimatedMinutes: quote.minutes,
          postcode: text(clean.extraFields.postcode, 10),
          houseNumber: text(clean.extraFields.houseNumber, 12),
          street: text(clean.extraFields.street, 120),
          location: text(clean.extraFields.location, 120),
        };
      }

      if (isHomeRepair) {
        const postcode = normalizeDutchPostcode(
          clean.extraFields.postcode || clean.notes,
        );
        const location = String(
          clean.extraFields.location ||
            clean.extraFields.city ||
            clean.notes ||
            "",
        ).trim();
        const areas = settings.areas;
        if (
          !isLocationCovered(location, areas) &&
          !isPostcodeCovered(postcode, areas)
        ) {
          return res.status(403).json({
            error:
              "Reparatie aan huis is niet beschikbaar in uw postcodegebied. Kies Toestel opsturen om uw reparatie per post aan te melden.",
          });
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(clean.appointmentDate)) {
          return res
            .status(400)
            .json({ error: "Kies een datum voor uw afspraak." });
        }
        if (!/^\d{2}:\d{2} - \d{2}:\d{2}$/.test(clean.appointmentTime)) {
          return res
            .status(400)
            .json({ error: "Kies een beschikbaar tijdstip." });
        }
        // Only times the agenda offers (opening hours, closed days, lead time).
        if (
          !isSlotOffered(
            normalizeAgenda(settings.agenda),
            clean.appointmentDate,
            clean.appointmentTime,
          )
        ) {
          return res.status(400).json({
            error:
              "Dit tijdstip is niet (meer) beschikbaar. Kies een ander tijdstip.",
          });
        }
      }

      const serviceInstructions = "";
      const requiredFieldsSnapshot = "[]";
      const sourcePriceSnapshot = "";
      const sourceCurrencySnapshot = "";

      let customerId = null;
      try {
        if (req.cookies.customerToken) {
          const decoded = jwt.verify(
            req.cookies.customerToken,
            getEnv().JWT_SECRET,
          );
          customerId = decoded.customerId || null;
        }
      } catch {}

      const result = await pool.query(
        `INSERT INTO service_orders
       (
         customer_id, service_category, service_name, service_group, price, name,
         email, phone, username, imei, notes, service_source_id, service_source_url,
         price_currency, appointment_date, appointment_time, service_instructions,
         required_fields, source_price, source_currency, extra_fields, status
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
       RETURNING id, status, created_at, appointment_date, appointment_time`,
        [
          customerId,
          clean.serviceCategory,
          clean.serviceName,
          clean.serviceGroup,
          clean.price,
          clean.name,
          clean.email,
          clean.phone,
          clean.username,
          clean.imei,
          clean.notes,
          "",
          "",
          clean.priceCurrency,
          isHomeRepair ? clean.appointmentDate : null,
          isHomeRepair ? clean.appointmentTime : null,
          serviceInstructions,
          requiredFieldsSnapshot,
          sourcePriceSnapshot,
          sourceCurrencySnapshot,
          JSON.stringify(clean.extraFields || {}),
          // Send-in repairs start by waiting for the customer's device.
          isRepair && !isHomeRepair ? "Wacht op toestel" : "Nieuw",
        ],
      );

      // Notify the store owner for repair/service orders as well as quote-form requests.
      if (clean.serviceCategory.toLowerCase() === "reparatie") {
        const notifyEmail =
          getEnv().REPAIR_REQUEST_EMAIL || getEnv().ORDER_NOTIFICATION_EMAIL;
        if (
          getEnv().RESEND_API_KEY &&
          getEnv().RESEND_FROM_EMAIL &&
          notifyEmail
        ) {
          try {
            const appointment = isHomeRepair
              ? `<p><b>Afspraak:</b> ${escapeHtml(clean.appointmentDate)} · ${escapeHtml(clean.appointmentTime)}</p>`
              : "";
            const mailResponse = await fetchImpl(
              "https://api.resend.com/emails",
              {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${getEnv().RESEND_API_KEY}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  from: getEnv().RESEND_FROM_EMAIL,
                  to: [notifyEmail],
                  subject: `Nieuwe HOMS TECH reparatiebestelling #${result.rows[0].id}`,
                  html: `<div style="font-family:Arial,sans-serif;color:#203449">
                <h2>Nieuwe reparatiebestelling #${result.rows[0].id}</h2>
                <p>
                <b>Toestel/service:</b> ${escapeHtml(clean.serviceName)}</p>
                <p>
                <b>Klant:</b> ${escapeHtml(clean.name)}</p>
                <p>
                <b>E-mail:</b> ${escapeHtml(clean.email)}</p>
                <p>
                <b>Telefoon:</b> ${escapeHtml(clean.phone)}</p>
                <p>
                <b>Prijs:</b> ${escapeHtml(clean.price || "Op aanvraag")} ${escapeHtml(clean.priceCurrency || "EUR")}</p>${appointment}<p>
                <b>Opmerking:</b>
                <br>${escapeHtml(clean.notes || "-").replace(/\\n/g, "<br>")}</p>
                <p>Bekijk de aanvraag in de HOMS TECH-admin.</p>
                </div>`,
                }),
              },
            );
            if (!mailResponse.ok)
              console.error(
                "Service repair notification failed:",
                mailResponse.status,
                await mailResponse.text().catch(() => ""),
              );
            else
              console.log(
                "Service repair notification sent:",
                result.rows[0].id,
              );
          } catch (mailError) {
            console.error("Service repair notification error:", mailError);
          }
        } else {
          console.error(
            "Service repair notification skipped: missing RESEND_API_KEY, RESEND_FROM_EMAIL, or notification recipient",
          );
        }
      }

      if (
        clean.serviceCategory.toLowerCase() === "reparatie" &&
        getEnv().RESEND_API_KEY &&
        getEnv().RESEND_FROM_EMAIL
      ) {
        try {
          const customerResponse = await fetchImpl(
            "https://api.resend.com/emails",
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${getEnv().RESEND_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                from: getEnv().RESEND_FROM_EMAIL,
                to: [clean.email],

                reply_to: customerReplyTo(),
                subject: `HOMS TECH — ontvangstbevestiging reparatie #${result.rows[0].id}`,
                html: `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;padding:24px;color:#203449">
              <h2>Bedankt voor uw reparatieaanvraag</h2>
              <p>Beste ${escapeHtml(clean.name)},</p>
              <p>We hebben uw aanvraag voor <b>${escapeHtml(clean.serviceName)}</b> goed ontvangen.</p>
              ${isHomeRepair ? `<p><b>Afspraak aan huis:</b> ${escapeHtml(clean.appointmentDate)} · ${escapeHtml(clean.appointmentTime)}</p>` : ""}
              ${clean.price ? `<p><b>Prijsindicatie:</b> € ${escapeHtml(clean.price.replace(".", ","))}</p>` : ""}
              ${isRepair && !isHomeRepair ? shippingEmailHtml(normalizeShipping(settings.shipping), "HT-" + String(result.rows[0].id).padStart(5, "0"), escapeHtml) : ""}
              <p>Uw ordernummer is <b>HT-${String(result.rows[0].id).padStart(5, "0")}</b>. Hiermee kunt u de status volgen op <a href="https://homs-tech.nl/reparatie-volgen.html?no=${result.rows[0].id}">homs-tech.nl/reparatie-volgen</a>.</p>
              <p>We bekijken uw aanvraag en nemen zo snel mogelijk contact met u op.</p>
              <p>De definitieve reparatieprijs is pas bevestigd nadat we uw aanvraag hebben beoordeeld.</p>
              <p>Met vriendelijke groet,<br>
              <b>HOMS TECH</b>
              </p>
              </div>`,
              }),
            },
          );
          if (!customerResponse.ok)
            console.error(
              "Service repair customer confirmation failed:",
              customerResponse.status,
              await customerResponse.text().catch(() => ""),
            );
          else
            console.log(
              "Service repair customer confirmation sent:",
              result.rows[0].id,
            );
        } catch (mailError) {
          console.error(
            "Service repair customer confirmation error:",
            mailError,
          );
        }
      }

      const ship =
        isRepair && !isHomeRepair ? normalizeShipping(settings.shipping) : null;
      res.status(201).json({
        success: true,
        order: result.rows[0],
        // Send-in address and steps, only for the customer who just booked.
        shipping: ship && shippingComplete(ship) ? ship : null,
      });
    } catch (error) {
      console.error("Create service order error:", error);

      if (
        error &&
        error.code === "23505" &&
        error.constraint === "service_orders_repair_appointment_unique"
      ) {
        return res.status(409).json({
          error: "Dit tijdstip is helaas al bezet. Kies een ander tijdstip.",
        });
      }

      res.status(500).json({
        error: "Bestelling kon niet worden aangemaakt.",
      });
    }
  });
}

module.exports = { registerRepairOrderRoutes };
