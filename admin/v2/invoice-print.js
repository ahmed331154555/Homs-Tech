/* HOMS TECH admin v2: a clean, printable invoice for a webshop order.
   The customer picks per phone "Met BTW" (21 % VAT shown) or "Zonder BTW" (margin scheme,
   no VAT shown). Shop items and shipping are 21 % VAT, prices include VAT. */
(function () {
  "use strict";
  var HT = window.HT;
  var VAT = 21;

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function eur(n) { return "€ " + (Math.round((Number(n) || 0) * 100) / 100).toLocaleString("nl-NL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function round(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function dateNl(v) {
    var d = new Date(v);
    return isNaN(d) ? "" : d.toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" });
  }
  function opt(i, key) { var o = i && i.options || {}; return o[key] || i[key] || ""; }
  function qty(i) { return Math.max(1, Number(i.qty || i.quantity || 1) || 1); }
  function unit(i) { return Number(i.unitPrice != null ? i.unitPrice : i.price) || 0; }
  function isPhone(i) { return String(i.type || "").toLowerCase() === "phone"; }
  /* Margin scheme for phones unless the customer chose "Met BTW". */
  function lineVat(i) { return isPhone(i) && !/met\s*btw/i.test(String(opt(i, "vat"))) ? "margin" : "vat"; }
  var PAY = { paid: "Betaald", unpaid: "Openstaand", processing: "In behandeling", failed: "Mislukt" };
  var METHOD = { cashondelivery: "Rembours / betaling bij levering", mollie: "iDEAL / kaart (Mollie)", paypal: "PayPal", banktransfer: "Bankoverschrijving" };

  /* Pure: invoice numbers for one order (exposed for tests). */
  function totals(order) {
    var items = Array.isArray(order.items) ? order.items : [];
    var r = { lines: [], vatBase: 0, vat: 0, margin: 0, shipping: 0, credit: round(order.trade_in_applied_credit), total: round(order.total) };
    var sum = 0;
    items.forEach(function (i) {
      var q = qty(i), gross = round(unit(i) * q), kind = lineVat(i);
      sum += gross;
      r.lines.push({ item: i, qty: q, unit: unit(i), gross: gross, kind: kind });
      if (kind === "margin") r.margin += gross;
      else { var ex = round(gross / (1 + VAT / 100)); r.vatBase += ex; r.vat += round(gross - ex); }
    });
    var other = round(r.total - (sum - r.credit));
    if (other > 0.009) {
      r.shipping = other;
      var sx = round(other / (1 + VAT / 100)); r.vatBase += sx; r.vat += round(other - sx);
    }
    r.vatBase = round(r.vatBase); r.vat = round(r.vat); r.margin = round(r.margin);
    return r;
  }

  function buildInvoiceHtml(order, seller) {
    seller = seller || {};
    var s = totals(order), no = HT && HT.orderNo ? HT.orderNo(order.id) : "HT-" + order.id;
    var name = seller.tradeName || seller.legalName || "HOMS TECH";
    var legal = seller.legalName && seller.legalName.toLowerCase() !== "kvk" && seller.legalName !== name ? seller.legalName : "";
    var missing = [];
    if (!seller.kvkNumber) missing.push("KvK-nummer");
    if (!seller.vatId && s.vat > 0) missing.push("btw-nummer");
    if (!seller.legalName || seller.legalName.toLowerCase() === "kvk") missing.push("juridische naam");
    var payStatus = PAY[String(order.payment_status || "unpaid").toLowerCase()] || order.payment_status || "Openstaand";
    var method = METHOD[String(order.payment_method || "").toLowerCase()] || order.payment_method || "—";
    var rows = s.lines.map(function (l) {
      var i = l.item, details = [opt(i, "storage"), opt(i, "color") || opt(i, "colour"), opt(i, "condition"), opt(i, "battery") ? "Batterij " + opt(i, "battery") : ""].filter(Boolean).join(" · ");
      return "<tr><td><b>" + esc(String(i.name || i.title || "Product").replace(/\bi\s*phone\b/gi, "iPhone")) + "</b>" + (details ? "<small>" + esc(details) + "</small>" : "") + "</td>" +
        '<td class="c">' + l.qty + '</td><td class="r">' + eur(l.unit) + '</td><td class="c">' + (l.kind === "margin" ? "Marge*" : VAT + "%") + '</td><td class="r">' + eur(l.gross) + "</td></tr>";
    }).join("");
    if (s.shipping) rows += '<tr><td><b>Verzend- en overige kosten</b></td><td class="c">1</td><td class="r">' + eur(s.shipping) + '</td><td class="c">' + VAT + '%</td><td class="r">' + eur(s.shipping) + "</td></tr>";
    if (s.credit > 0) rows += '<tr><td><b>Inruil van uw toestel</b><small>Verrekend met deze bestelling</small></td><td class="c">1</td><td class="r">− ' + eur(s.credit) + '</td><td class="c">—</td><td class="r">− ' + eur(s.credit) + "</td></tr>";
    var addr = [[order.street, order.house_number].filter(Boolean).join(" "), [order.postcode, order.city].filter(Boolean).join(" ")].filter(Boolean);
    var sellerLines = [legal, seller.address, [seller.postalCode, seller.city].filter(Boolean).join(" "), seller.country].filter(Boolean);
    var sellerIds = [seller.kvkNumber ? "KvK " + seller.kvkNumber : "", seller.vatId ? "Btw " + seller.vatId : "", seller.iban ? "IBAN " + seller.iban : ""].filter(Boolean);
    var sellerContact = [seller.phone, seller.email, (seller.website || "").replace(/^https?:\/\//, "")].filter(Boolean);
    return '<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      "<title>Factuur " + esc(no) + "</title><style>" +
      "@page{size:A4;margin:16mm 14mm}*{box-sizing:border-box}body{margin:0;font:13px/1.45 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#0f172a;background:#eef2f7}" +
      ".page{max-width:800px;margin:16px auto;background:#fff;padding:36px 40px;border-radius:10px;box-shadow:0 2px 12px #0001}" +
      ".top{display:flex;justify-content:space-between;gap:24px;align-items:flex-start;border-bottom:3px solid #1d4ed8;padding-bottom:18px}" +
      ".brand{font-size:24px;font-weight:800;color:#0b1f4d;letter-spacing:.01em}.muted{color:#64748b}.small{font-size:12px}" +
      "h1{margin:0;font-size:28px;letter-spacing:.08em;color:#1d4ed8;text-align:right}.meta{margin-top:8px;text-align:right}.meta div{display:flex;justify-content:flex-end;gap:10px}.meta span{color:#64748b}" +
      ".parties{display:flex;gap:24px;margin:22px 0}.parties>div{flex:1}.label{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#64748b;font-weight:700;margin-bottom:6px}" +
      "table{width:100%;border-collapse:collapse;margin-top:6px}th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#475569;background:#f1f5f9;padding:9px 10px}" +
      "td{padding:10px;border-bottom:1px solid #e2e8f0;vertical-align:top}td small{display:block;color:#64748b;font-size:11.5px;margin-top:2px}.c{text-align:center}.r{text-align:right;white-space:nowrap}" +
      ".sum{margin:16px 0 0 auto;width:320px}.sum div{display:flex;justify-content:space-between;padding:5px 0}.sum .tot{border-top:2px solid #0f172a;margin-top:6px;padding-top:10px;font-size:18px;font-weight:800}" +
      ".pay{margin-top:18px;padding:12px 14px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0}.paid{color:#15803d;font-weight:700}.open{color:#b45309;font-weight:700}" +
      ".note{margin-top:14px;font-size:11.5px;color:#475569}.foot{margin-top:26px;padding-top:12px;border-top:1px solid #e2e8f0;text-align:center;font-size:11.5px;color:#64748b}" +
      ".warn{max-width:800px;margin:16px auto 0;padding:10px 14px;border-radius:8px;background:#fef3c7;color:#92400e;font-size:13px}" +
      ".bar{max-width:800px;margin:16px auto 0;display:flex;gap:8px;justify-content:flex-end}.bar button{font:inherit;font-weight:700;padding:9px 16px;border-radius:8px;border:1px solid #1d4ed8;background:#1d4ed8;color:#fff;cursor:pointer}" +
      "@media print{body{background:#fff}.page{margin:0;padding:0;box-shadow:none;max-width:none}.warn,.bar{display:none}}" +
      "@media(max-width:640px){.page{padding:20px 16px;margin:0;border-radius:0}.top,.parties{flex-direction:column}h1,.meta{text-align:left}.meta div{justify-content:flex-start}.sum{width:100%}th:nth-child(3),td:nth-child(3){display:none}}" +
      "</style></head><body>" +
      (missing.length ? '<div class="warn">Vul in Facturen → Bedrijfsgegevens nog aan: ' + esc(missing.join(", ")) + ". Een geldige factuur vermeldt deze gegevens.</div>" : "") +
      '<div class="bar"><button type="button" onclick="window.print()">Printen / opslaan als PDF</button></div>' +
      '<div class="page"><div class="top"><div><div class="brand">' + esc(name) + '</div><div class="small muted">' +
      sellerLines.map(esc).join("<br>") + (sellerIds.length ? "<br>" + sellerIds.map(esc).join(" · ") : "") + (sellerContact.length ? "<br>" + sellerContact.map(esc).join(" · ") : "") + "</div></div>" +
      "<div><h1>FACTUUR</h1><div class=\"meta\"><div><span>Factuurnummer</span><b>" + esc(no) + "</b></div><div><span>Factuurdatum</span><b>" + esc(dateNl(order.created_at)) + "</b></div><div><span>Bestelnummer</span><b>" + esc(no) + "</b></div></div></div></div>" +
      '<div class="parties"><div><div class="label">Factuur aan</div><b>' + esc(order.name || "") + "</b><br>" + addr.map(esc).join("<br>") + (addr.length ? "<br>Nederland" : "") +
      (order.email ? "<br>" + esc(order.email) : "") + (order.phone ? "<br>" + esc(order.phone) : "") + "</div>" +
      '<div><div class="label">Levering</div>' + esc(order.shipping_method || "Volgens afspraak") + (order.tracking_number ? "<br>Track & Trace: " + esc(order.tracking_number) : "") + "</div></div>" +
      "<table><thead><tr><th>Omschrijving</th><th class=\"c\">Aantal</th><th class=\"r\">Prijs</th><th class=\"c\">Btw</th><th class=\"r\">Totaal</th></tr></thead><tbody>" + rows + "</tbody></table>" +
      '<div class="sum">' + (s.vatBase ? "<div><span>Bedrag excl. btw (" + VAT + "%)</span><b>" + eur(s.vatBase) + "</b></div><div><span>Btw " + VAT + "%</span><b>" + eur(s.vat) + "</b></div>" : "") +
      (s.margin ? "<div><span>Toestellen onder margeregeling*</span><b>" + eur(s.margin) + "</b></div>" : "") +
      (s.credit > 0 ? "<div><span>Inruil verrekend</span><b>− " + eur(s.credit) + "</b></div>" : "") +
      '<div class="tot"><span>Totaal</span><span>' + eur(s.total) + "</span></div></div>" +
      '<div class="pay">Betaalmethode: <b>' + esc(method) + "</b> · Status: " + (payStatus === "Betaald" ? '<span class="paid">Betaald</span>' : '<span class="open">' + esc(payStatus) + "</span>") +
      (payStatus !== "Betaald" && seller.iban ? "<br>Graag binnen 14 dagen overmaken naar " + esc(seller.iban) + " t.n.v. " + esc(legal || name) + " onder vermelding van " + esc(no) + "." : "") + "</div>" +
      (s.margin ? '<div class="note">* Margeregeling: op deze gebruikte toestellen is de bijzondere regeling voor gebruikte goederen van toepassing (art. 28b Wet op de omzetbelasting 1968). De btw wordt niet apart vermeld en is niet aftrekbaar.</div>' : "") +
      (s.vatBase ? '<div class="note">Alle prijzen zijn inclusief ' + VAT + "% btw, tenzij anders vermeld.</div>" : "") +
      '<div class="foot">Bedankt voor uw aankoop bij ' + esc(name) + ".</div></div></body></html>";
  }

  /* Opens the invoice in a new tab and starts printing. The tab opens right away (inside the
     click) so phones and pop-up blockers allow it; the content follows once the seller details load. */
  function printOrderInvoice(order) {
    var w = window.open("", "_blank");
    if (!w) { HT.toast(HT.t("Sta pop-ups toe om de factuur te openen."), "bad"); return; }
    w.document.write("<p style='font-family:sans-serif;padding:24px'>Factuur laden…</p>");
    var seller = HT.can("site.save") ? HT.api("/api/admin/invoice-settings").then(function (r) { return r.settings || {}; }).catch(function () { return {}; }) : Promise.resolve({});
    seller.then(function (sd) {
      w.document.open(); w.document.write(buildInvoiceHtml(order, sd)); w.document.close();
      setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 400);
    });
  }

  HT.invoicePrint = { totals: totals, buildInvoiceHtml: buildInvoiceHtml };
  HT.printOrderInvoice = printOrderInvoice;
})();
