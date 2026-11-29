/* HOMS TECH admin: professional layout for phone-order details.
 * Runs when the existing order modal is opened and arranges it like the
 * "Volledige Bestelworkflow" design: customer + order cards, product table
 * with totals, workflow actions and the Orderstatus timeline in a side column.
 * All forms (inspection, payment, shipping, notes) stay in the tabs below.
 */
(function () {
  "use strict";
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(n) {
    try { return new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(Number(n) || 0); }
    catch (e) { return "€ " + (Number(n) || 0).toFixed(2); }
  }
  function when(v) {
    var d = new Date(v);
    if (isNaN(d)) return "";
    return d.toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric" }) + ", " +
      d.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
  }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function can(p) { return typeof hasPermission === "function" && hasPermission(p); }
  function pill(text, tone) { return '<span class="pro-pill is-' + tone + '">' + esc(text) + "</span>"; }
  function statusTone(s) {
    s = String(s || "").toLowerCase();
    if (s === "voltooid") return "ok";
    if (s === "geannuleerd") return "bad";
    if (s === "verzonden") return "violet";
    if (s === "in behandeling") return "warn";
    return "info";
  }
  function payInfo(o) {
    var k = String(o.payment_status || "").trim().toLowerCase();
    if (/^(paid|betaald|completed)$/.test(k)) return ["Betaald", "ok"];
    if (/^(failed|mislukt|cancelled|canceled|geannuleerd)$/.test(k)) return ["Mislukt", "bad"];
    if (/^(processing|pending|in behandeling|in afwachting)$/.test(k)) return ["In behandeling", "warn"];
    return ["Niet betaald", "warn"];
  }

  function line(icon, label, value) {
    return '<div class="pro-line"><span class="pro-ico">' + icon + '</span><div><small>' + esc(label) + "</small><strong>" + value + "</strong></div></div>";
  }
  function row(label, value) {
    return '<div class="pro-row"><span>' + esc(label) + "</span><strong>" + value + "</strong></div>";
  }

  function productTable(order) {
    var items = Array.isArray(order.items) ? order.items : [];
    var subtotal = 0;
    var rows = items.map(function (it) {
      var o = it.options && typeof it.options === "object" ? it.options : {};
      var qty = Math.max(1, Number(it.qty || it.quantity || 1));
      var unit = Number(it.unitPrice != null ? it.unitPrice : it.unit_price != null ? it.unit_price : it.price) || 0;
      subtotal += unit * qty;
      var img = it.image || it.image_url || it.imageUrl || it.thumbnail || it.photo || (Array.isArray(it.images) && it.images[0]) || "";
      var opts = [
        [o.color || o.colour || it.color, "Kleur"],
        [o.storage || it.storage, "Opslag"],
        [o.condition || it.condition, "Kwaliteit"]
      ].filter(function (x) { return x[0]; }).map(function (x) { return "<div>" + x[1] + ": <b>" + esc(x[0]) + "</b></div>"; }).join("");
      return '<tr><td data-l="Product"><div class="pro-prod">' +
        (img ? '<img src="' + esc(img) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : '<span class="pro-prod-ph">📱</span>') +
        "<strong>" + esc(it.name || it.title || it.product_name || "Product") + "</strong></div></td>" +
        '<td data-l="Opties">' + (opts || "—") + '</td><td data-l="Aantal">' + qty + '</td><td data-l="Prijs">' + money(unit) +
        '</td><td data-l="Totaal"><b>' + money(unit * qty) + "</b></td></tr>";
    }).join("");
    var total = Number(order.total) || 0;
    var credit = Number(order.trade_in_applied_credit) || 0;
    var other = total - (subtotal - credit);
    var totals = '<div class="pro-totals">' + '<div><span>Subtotaal</span><b>' + money(subtotal) + "</b></div>" +
      (credit > 0 ? '<div><span>Inruilwaarde</span><b>− ' + money(credit) + "</b></div>" : "") +
      (Math.abs(other) > 0.009 ? "<div><span>Verzending &amp; overige kosten</span><b>" + money(other) + "</b></div>" : '<div><span>Verzending</span><b>' + money(0) + "</b></div>") +
      '<div class="is-total"><span>Totaal</span><b>' + money(total) + "</b></div></div>";
    return '<div class="pro-table-wrap"><table class="pro-table"><thead><tr><th>Product</th><th>Opties</th><th>Aantal</th><th>Prijs</th><th>Totaal</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="5">Geen producten</td></tr>') + "</tbody></table></div>" + totals;
  }

  function clickTab(id) {
    var b = document.getElementById("ht-phone-tab-" + id);
    if (b) { b.click(); var p = document.getElementById("ht-phone-panel-" + id); if (p) p.scrollIntoView({ behavior: "smooth", block: "start" }); }
  }

  function enhance(modal) {
    var order = window.__homsLastWebshopOrder;
    var panel = modal.querySelector(".phone-order-detail-panel");
    if (!order || !panel || modal.querySelector(".pro-order")) return;
    var label = panel.getAttribute("aria-label") || "";
    if (label.indexOf("#" + order.id) < 0) return;

    var addr1 = [order.street, order.house_number].filter(Boolean).join(" ");
    var addr2 = [order.postcode, order.city].filter(Boolean).join(" ");
    var phoneDigits = String(order.phone || "").replace(/[^\d+]/g, "");
    var pay = payInfo(order);
    var notes = Array.isArray(order.notes) ? order.notes : [];
    var tracking = order.tracking_number
      ? (order.tracking_url ? '<a href="' + esc(order.tracking_url) + '" target="_blank" rel="noopener noreferrer">' + esc(order.tracking_number) + "</a>" : esc(order.tracking_number))
      : "Nog niet aangemaakt";

    var wrap = el("div", "pro-order");
    var main = el("div", "pro-main");
    var side = el("aside", "pro-side");

    var head = el("div", "pro-head");
    head.innerHTML = '<div><h3>Bestelling #' + esc(order.id) + " " + pill(order.status || "Nieuw", statusTone(order.status)) + "</h3><p>Geplaatst op: " + esc(when(order.created_at)) + "</p></div>" +
      '<div class="pro-head-actions"><button type="button" class="pro-btn" data-pro="print">🖨 Printen</button><button type="button" class="pro-btn" data-pro="pdf" title="Kies in het printvenster: Opslaan als PDF">⭳ PDF</button></div>';
    main.append(head);

    var cards = el("div", "pro-cards");
    cards.innerHTML =
      '<section class="pro-card"><h4>👤 Klantgegevens</h4>' +
      line("♙", "Naam", esc(order.name || "Niet opgegeven")) +
      line("✉", "E-mail", order.email ? '<a href="mailto:' + esc(order.email) + '">' + esc(order.email) + "</a>" : "Niet opgegeven") +
      line("✆", "Telefoon", order.phone ? '<a href="tel:' + esc(phoneDigits) + '">' + esc(order.phone) + "</a>" : "Niet opgegeven") +
      line("⌖", "Verzendadres", (addr1 || addr2) ? esc(addr1) + "<br>" + esc(addr2) + "<br>Nederland" : "Niet opgegeven") +
      (phoneDigits ? '<a class="pro-btn pro-wa" target="_blank" rel="noopener noreferrer" href="https://wa.me/' + esc(phoneDigits.replace(/^\+/, "")) + '">WhatsApp</a>' : "") +
      "</section>" +
      '<section class="pro-card"><h4>▤ Bestelgegevens</h4>' +
      row("Betaalmethode", esc(order.payment_method || "Niet geregistreerd") + " " + pill(pay[0], pay[1])) +
      row("Verzendmethode", esc(order.shipping_method || "Nog niet gekozen")) +
      row("Track & Trace", tracking) +
      row("Opmerkingen", notes.length ? esc(notes[0].note) : "Geen") +
      (order.inventory_deducted_at ? row("Voorraad", pill("Bijgewerkt", "ok")) : row("Voorraad", pill("Nog niet verwerkt", "info"))) +
      "</section>";
    main.append(cards);

    var products = el("section", "pro-card pro-products", "<h4>📦 Producten</h4>" + productTable(order));
    main.append(products);

    var actions = el("div", "pro-actions");
    var st = order.status;
    var next = { "Nieuw": ["In behandeling", "▶ Naar in behandeling", "violet"], "In behandeling": ["Verzonden", "🚚 Verzenden", "violet"], "Verzonden": ["Voltooid", "✓ Afronden", "green"] }[st];
    if (can("webshop_orders.update")) {
      if (!/^(paid|betaald|completed)$/i.test(String(order.payment_status || ""))) {
        var chk = el("button", "pro-btn pro-green", "✓ Betaling controleren");
        chk.type = "button"; chk.addEventListener("click", function () { clickTab("payment"); });
        actions.append(chk);
      }
      if (next) {
        var nb = el("button", "pro-btn pro-" + next[2], next[1]);
        nb.type = "button";
        nb.addEventListener("click", function () { if (typeof updateWebshopOrderStatus === "function") updateWebshopOrderStatus(Number(order.id), next[0]); });
        actions.append(nb);
      }
    }
    var lbl = el("button", "pro-btn", "♧ Verzendlabel");
    lbl.type = "button";
    lbl.addEventListener("click", function () { if (typeof printWebshopShippingLabel === "function") printWebshopShippingLabel(Number(order.id)); });
    actions.append(lbl);
    var sel = panel.querySelector(".order-status-select");
    if (sel) {
      var holder = el("label", "pro-status-select");
      holder.append(document.createTextNode("Status wijzigen"));
      holder.append(sel);
      actions.append(holder);
    }
    main.append(actions);

    // Workflow timeline moves to the side column.
    var tl = panel.querySelector(".ht-phone-timeline");
    var wf = el("section", "pro-card pro-workflow", "<h4>◷ Orderstatus (Workflow)</h4>");
    if (tl) wf.append(tl);
    side.append(wf);
    var more = el("section", "pro-card pro-quick");
    more.innerHTML = "<h4>Beheer</h4><p>Telefooncontrole, betaling, verzending en notities vind je hieronder.</p>";
    [["inspection", "✓ Telefooncontrole"], ["payment", "▤ Betaling"], ["shipping", "♧ Verzending"], ["notes", "✎ Notities & log"]].forEach(function (t) {
      if (!document.getElementById("ht-phone-tab-" + t[0])) return;
      var b = el("button", "pro-btn", t[1]); b.type = "button";
      b.addEventListener("click", function () { clickTab(t[0]); });
      more.append(b);
    });
    side.append(more);

    wrap.append(main, side);
    var top = panel.querySelector(".ht-order-detail-top");
    top.parentNode.insertBefore(wrap, top.nextSibling);
    panel.classList.add("has-pro");

    head.querySelector('[data-pro="print"]').addEventListener("click", function () { window.print(); });
    head.querySelector('[data-pro="pdf"]').addEventListener("click", function () { window.print(); });
  }

  function check() {
    var m = document.getElementById("orderDetailsModal");
    if (m && m.classList.contains("phone-order-detail-overlay") && m.dataset.pro !== "1") {
      m.dataset.pro = "1";
      try { enhance(m); } catch (e) { if (window.console) console.error("[order-pro]", e); }
    }
  }
  function init() {
    new MutationObserver(check).observe(document.body, { childList: true });
    check();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
