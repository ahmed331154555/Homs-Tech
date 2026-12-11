/* HOMS TECH admin v2: buy-back requests (Inkoop) as a master/detail page: inspection, offer, customer decision, payout, shipping label. */
(function () {
  "use strict";
  var HT = window.HT,
    t = HT.t,
    esc = HT.esc;
  var STATUSES = [
    "Nieuw",
    "In behandeling",
    "Aanbod klaar",
    "Aanbod verzonden",
    "Klant akkoord",
    "Klant niet akkoord",
    "Voltooid",
  ];
  var EDITABLE = [
    "Nieuw",
    "In behandeling",
  ]; /* the only statuses the server lets the owner set by hand */

  /* ---- pure helpers (exposed for tests) ---- */
  function matches(o, q) {
    if (!q) return true;
    var hay = [o.id, o.order_no, o.name, o.email, o.device, o.phone]
      .join(" ")
      .toLowerCase();
    return hay.indexOf(String(q).toLowerCase()) > -1;
  }
  function counts(list) {
    var c = { "": list.length };
    STATUSES.forEach(function (s) {
      c[s] = 0;
    });
    list.forEach(function (o) {
      if (c[o.status] !== undefined) c[o.status]++;
    });
    return c;
  }
  /* What the owner has to do next for a stand-alone request. */
  function nextStep(o) {
    if (!o || o.trade_in) return "linked";
    if (o.status === "Nieuw" || o.status === "In behandeling") return "inspect";
    if (o.status === "Aanbod klaar") return "send-offer";
    if (o.status === "Aanbod verzonden") return "await-customer";
    if (o.status === "Klant akkoord") return "settle";
    if (o.status === "Klant niet akkoord") return "declined";
    return "done";
  }
  function value(o) {
    return o.sale_inspected_value != null && o.sale_inspected_value !== ""
      ? o.sale_inspected_value
      : o.offered_price;
  }
  HT.buyback = {
    matches: matches,
    answerRows: answerRows,
    counts: counts,
    nextStep: nextStep,
    value: value,
    STATUSES: STATUSES,
    EDITABLE: EDITABLE,
  };

  function pillHtml(text, tone) {
    return HT.pill(text, tone);
  }
  function tone(s) {
    return s === "Klant akkoord" || s === "Voltooid"
      ? "ok"
      : s === "Klant niet akkoord"
        ? "bad"
        : s === "Aanbod klaar"
          ? "warn"
          : s === "Aanbod verzonden"
            ? "violet"
            : s === "Nieuw"
              ? "warn"
              : "info";
  }
  function line(ic, label, v) {
    return (
      '<div class="line"><span class="i">' +
      HT.icon(ic, 15) +
      "</span><div><small>" +
      esc(t(label)) +
      "</small><strong>" +
      v +
      "</strong></div></div>"
    );
  }
  function kv(label, v) {
    return (
      '<div class="kv"><span>' +
      esc(t(label)) +
      "</span><strong>" +
      v +
      "</strong></div>"
    );
  }
  /* Answers arrive either as plain values or as JSON text such as
     {"type":"options","value":"Nee","question":"..."}. Show the question as the
     label and the answer below it; info rows without an answer show a dash. */
  function answerRows(ans) {
    return Object.keys(ans)
      .map(function (key) {
        var item = ans[key];
        if (typeof item === "string") {
          try { item = JSON.parse(item); } catch (e) { item = { value: item }; }
        }
        if (!item || typeof item !== "object") item = { value: item };
        var question = item.question || key;
        var value = item.value == null || item.value === "" ? "—" : String(item.value);
        return (
          '<div class="answer"><p>' + esc(question) + "</p><strong>" + esc(value) + "</strong></div>"
        );
      })
      .join("");
  }
  function card(title, inner) {
    var c = HT.el("section.card");
    c.appendChild(HT.el("h3", { text: t(title), style: "margin-bottom:12px" }));
    [].concat(inner || []).forEach(function (n) {
      if (n) c.appendChild(n);
    });
    return c;
  }
  function when(v) {
    return v ? HT.date(v) : "";
  }
  function no(o) {
    return o.order_no || HT.orderNo(o.id);
  }
  function act(btn, fn, okMsg, ctx) {
    var label = btn.textContent;
    btn.disabled = true;
    return fn()
      .then(function (r) {
        HT.toast(t(okMsg), "ok");
        return ctx.reload(r);
      })
      .catch(function (e) {
        HT.toast(e.message, "bad");
        btn.disabled = false;
        btn.textContent = label;
      });
  }
  function step(cls, dot, title, text, whenText) {
    return HT.el("li" + (cls ? "." + cls : ""), null, [
      HT.el("span.dot", { text: dot }),
      HT.el("div", null, [
        HT.el("strong", { text: title }),
        text ? HT.el("small", { text: text }) : null,
        whenText ? HT.el("small", { text: whenText }) : null,
      ]),
    ]);
  }

  function timeline(o) {
    var ol = HT.el("ol.timeline"),
      s = o.status;
    ol.appendChild(
      step(
        "done",
        "✓",
        t("Aanvraag ontvangen"),
        o.device || "",
        when(o.created_at),
      ),
    );
    if (o.trade_in) {
      ol.appendChild(
        step(
          "cur",
          "◷",
          t("Inruil bij bestelling"),
          HT.orderNo(o.linked_webshop_order_id || ""),
          "",
        ),
      );
      return ol;
    }
    var inspected =
      o.sale_inspected_value != null && o.sale_inspected_value !== "";
    ol.appendChild(
      step(
        inspected ? "done" : "cur",
        inspected ? "✓" : "◷",
        t("Inspectie en definitieve waarde"),
        inspected
          ? HT.money(o.sale_inspected_value) +
              (o.sale_inspection_reason ? " · " + o.sale_inspection_reason : "")
          : t("Nog te doen."),
        "",
      ),
    );
    ol.appendChild(
      step(
        o.final_offer_sent_at ? "done" : "",
        o.final_offer_sent_at ? "✓" : "",
        t("Prijsvoorstel naar klant"),
        "",
        when(o.final_offer_sent_at),
      ),
    );
    var decided =
      s === "Klant akkoord" || s === "Klant niet akkoord" || s === "Voltooid";
    ol.appendChild(
      step(
        s === "Klant niet akkoord" ? "bad" : decided ? "done" : "",
        s === "Klant niet akkoord" ? "!" : decided ? "✓" : "",
        s === "Klant niet akkoord"
          ? t("Klant niet akkoord")
          : t("Klant akkoord"),
        "",
        when(o.sale_approval_decision_at),
      ),
    );
    ol.appendChild(
      step(
        s === "Voltooid" ? "done" : "",
        s === "Voltooid" ? "✓" : "",
        t("Uitbetaald en afgerond"),
        o.sale_settlement_note || "",
        when(o.sale_settled_at),
      ),
    );
    if (o.sale_payout_email_sent_at)
      ol.appendChild(
        step(
          "done",
          "✓",
          t("Bevestigingsmail verstuurd"),
          "",
          when(o.sale_payout_email_sent_at),
        ),
      );
    if (o.shipping_label_uploaded_at)
      ol.appendChild(
        step(
          "done",
          "✓",
          t("PostNL-label geüpload"),
          o.postnl_tracking_number || "",
          when(o.shipping_label_uploaded_at),
        ),
      );
    if (o.shipping_label_email_sent_at)
      ol.appendChild(
        step(
          "done",
          "✓",
          t("Label naar klant gemaild"),
          "",
          when(o.shipping_label_email_sent_at),
        ),
      );
    return ol;
  }

  /* IBAN is shown masked; staff can reveal it when they pay out. */
  function maskIban(v) {
    var s = String(v || "").replace(/\s/g, "");
    return s.length > 8 ? s.slice(0, 4) + " •••• •••• " + s.slice(-4) : s;
  }
  if (typeof document !== "undefined" && typeof document.addEventListener === "function") document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".iban-show");
    if (!b) return;
    var span = b.previousElementSibling;
    if (!span) return;
    var shown = b.getAttribute("data-on") === "1";
    span.textContent = shown ? maskIban(span.getAttribute("data-iban")) : span.getAttribute("data-iban").replace(/(.{4})/g, "$1 ").trim();
    b.setAttribute("data-on", shown ? "0" : "1");
    b.textContent = t(shown ? "Toon" : "Verberg");
  });

  /* Seller check for the opkopersregister: ID, IMEI and stolen check. */
  function verificationCard(o, canEdit, ctx) {
    var v = o.verification && typeof o.verification === "object" ? o.verification : {};
    var complete = !!(v.idType && v.idNumber && v.imei && v.stolenCheck);
    var idType = HT.el("select.input", { disabled: !canEdit }, [["", "Kies document"], ["paspoort", "Paspoort"], ["id-kaart", "ID-kaart"], ["rijbewijs", "Rijbewijs"], ["verblijfsdocument", "Verblijfsdocument"]].map(function (x) { return HT.el("option", { value: x[0], text: t(x[1]), selected: v.idType === x[0] }); }));
    var idNo = HT.el("input.input", { value: v.idNumber || "", maxlength: 30, placeholder: t("Documentnummer"), disabled: !canEdit, autocomplete: "off" });
    var idExp = HT.el("input.input", { type: "date", value: v.idExpiry || "", disabled: !canEdit });
    var imei = HT.el("input.input", { value: v.imei || "", maxlength: 40, placeholder: "IMEI / serienummer", disabled: !canEdit, autocomplete: "off", inputmode: "text" });
    var stolen = HT.el("input", { type: "checkbox", checked: !!v.stolenCheck, disabled: !canEdit });
    var notes = HT.el("input.input", { value: v.notes || "", maxlength: 500, placeholder: t("Opmerking (optioneel)"), disabled: !canEdit });
    var btn = HT.el("button.btn.btn-primary", { type: "button", disabled: !canEdit, text: t("Controle opslaan"), onclick: function () {
      btn.disabled = true;
      HT.api("/api/admin/buyback-orders/" + o.id + "/verification", { method: "PUT", body: { idType: idType.value, idNumber: idNo.value, idExpiry: idExp.value, imei: imei.value, stolenCheck: stolen.checked, notes: notes.value } })
        .then(function (r) { HT.toast(t(r.complete ? "Controle compleet opgeslagen." : "Opgeslagen, maar nog niet compleet."), r.complete ? "ok" : "bad"); return ctx.reload(); })
        .catch(function (e) { btn.disabled = false; HT.toast(e.message, "bad"); });
    } });
    var c = card("Controle verkoper", [
      HT.el("p.hint", { html: esc(t("Verplicht voor opkopers: leg het identiteitsbewijs en het IMEI vast en controleer of het toestel niet als gestolen staat geregistreerd.")) + ' <a href="https://www.stopheling.nl" target="_blank" rel="noopener">stopheling.nl</a>' }),
      HT.el("div", { html: complete ? HT.pill(t("Compleet") + (v.checkedBy ? " · " + v.checkedBy : "") + (v.checkedAt ? " · " + HT.date(v.checkedAt) : ""), "ok") : HT.pill(t("Nog niet gecontroleerd"), "warn"), style: "margin-bottom:10px" }),
      HT.el("div.wo-grid", null, [
        HT.el("label.field", null, [HT.el("span", { text: t("Identiteitsbewijs") }), idType]),
        HT.el("label.field", null, [HT.el("span", { text: t("Documentnummer") }), idNo]),
        HT.el("label.field", null, [HT.el("span", { text: t("Geldig tot") }), idExp]),
        HT.el("label.field", null, [HT.el("span", { text: "IMEI / serienummer" }), imei])
      ]),
      HT.el("label", { style: "display:flex;gap:8px;align-items:center;margin:4px 0 10px;font-size:13.5px" }, [stolen, HT.el("span", { text: t("Gecontroleerd: niet als gestolen geregistreerd") })]),
      notes, HT.el("div.wo-actions", null, [btn])
    ]);
    return c;
  }

  function detail(o, ctx) {
    var wrap = HT.el("div.detail"),
      main = HT.el("div.stack"),
      side = HT.el("div.stack");
    var canEdit = HT.can("buyback_orders.update"),
      canDelete = HT.can("buyback_orders.delete"),
      ns = nextStep(o),
      base = "/api/admin/buyback-orders/" + encodeURIComponent(o.id);
    var phoneDigits = String(o.phone || "").replace(/[^\d+]/g, "");

    main.appendChild(
      HT.el("div.page-head", { style: "margin-bottom:0" }, [
        HT.el("div", null, [
          HT.el("h1", {
            html:
              esc(t("Inkoop")) +
              " " +
              esc(no(o)) +
              " " +
              pillHtml(o.status || "Nieuw", tone(o.status)) +
              (o.trade_in ? " " + pillHtml("Inruil", "info") : ""),
            style:
              "font-size:22px;display:flex;gap:10px;align-items:center;flex-wrap:wrap",
          }),
          HT.el("p", { text: t("Aangevraagd op:") + " " + when(o.created_at) }),
        ]),
        canDelete && !o.trade_in
          ? HT.el("button.btn.btn-danger", {
              type: "button",
              text: t("Verwijderen"),
              onclick: function (e) {
                if (
                  !window.confirm(
                    t("Deze inkoopaanvraag definitief verwijderen?"),
                  )
                )
                  return;
                act(
                  e.currentTarget,
                  function () {
                    return HT.api(base, { method: "DELETE" });
                  },
                  "Inkoopaanvraag verwijderd.",
                  { reload: ctx.close },
                );
              },
            })
          : null,
      ]),
    );

    var c1 = HT.el("section.card"),
      c2 = HT.el("section.card");
    c1.innerHTML =
      "<h3 style='margin-bottom:12px'>" +
      esc(t("Klantgegevens")) +
      "</h3>" +
      line("user", "Naam", esc(o.name || "—")) +
      line(
        "mail",
        "E-mail",
        o.email
          ? '<a href="mailto:' + esc(o.email) + '">' + esc(o.email) + "</a>"
          : "—",
      ) +
      line(
        "phone",
        "Telefoon",
        o.phone
          ? '<a href="tel:' + esc(phoneDigits) + '">' + esc(o.phone) + "</a>"
          : "—",
      ) +
      line("truck", "Adres", esc(o.address || "—")) +
      (phoneDigits
        ? '<a class="btn btn-sm" target="_blank" rel="noopener noreferrer" href="https://wa.me/' +
          esc(phoneDigits.replace(/^\+/, "")) +
          '">WhatsApp</a>'
        : "");
    var checks = [
      ["Conditie", o.condition],
      ["Face ID / Touch ID", o.face_id],
      ["Batterij", o.battery],
      ["Scherm", o.screen],
      ["Opslag", o.storage],
    ].filter(function (r) {
      return r[1];
    });
    c2.innerHTML =
      "<h3 style='margin-bottom:6px'>" +
      esc(t("Toestel")) +
      "</h3>" +
      kv(
        "Toestel",
        esc(o.device || [o.brand, o.model].filter(Boolean).join(" ") || "—"),
      ) +
      checks
        .map(function (r) {
          return kv(r[0], esc(r[1]));
        })
        .join("") +
      kv(
        "Geschatte prijs",
        o.offered_price != null && o.offered_price !== ""
          ? HT.money(o.offered_price)
          : "—",
      ) +
      kv(
        "Definitieve waarde",
        o.sale_inspected_value != null && o.sale_inspected_value !== ""
          ? HT.money(o.sale_inspected_value)
          : "—",
      );
    main.appendChild(HT.el("div.grid2", null, [c1, c2]));

    var ans =
      o.answers && typeof o.answers === "object" && !Array.isArray(o.answers)
        ? o.answers
        : null;
    if (ans && Object.keys(ans).length)
      main.appendChild(
        card("Antwoorden van de klant", [
          HT.el("div.answers", { html: answerRows(ans) }),
        ]),
      );
    main.appendChild(
      card("Uitbetaling", [
        HT.el("div", {
          html:
            kv("Methode", HT.payChip(o.payment_method || "bank")) +
            kv("IBAN", o.iban ? '<span class="iban-mask" data-iban="' + esc(o.iban) + '">' + esc(maskIban(o.iban)) + '</span> <button type="button" class="btn btn-sm iban-show">' + esc(t("Toon")) + "</button>" : "—") +
            kv("Naam rekeninghouder", esc(o.account_holder_name || "—")),
        }),
      ]),
    );
    main.appendChild(verificationCard(o, canEdit, ctx));
    if (o.trade_in)
      main.appendChild(
        card("Inruil bij bestelling", [
          HT.el("div", {
            html:
              kv(
                "Bestelling",
                esc(HT.orderNo(o.linked_webshop_order_id || "")),
              ) +
              kv("Status", esc(o.linked_webshop_status || "—")) +
              kv("Betaling", esc(o.linked_webshop_payment_status || "—")) +
              '<p class="hint" style="margin:8px 0 0">' +
              esc(
                t(
                  "Deze inruil wordt afgehandeld via de bijbehorende bestelling.",
                ),
              ) +
              "</p>",
          }),
        ]),
      );

    /* side: the action that is open right now */
    if (!o.trade_in && canEdit) {
      if (EDITABLE.indexOf(o.status) > -1) {
        var sel = HT.el(
          "select.input",
          null,
          EDITABLE.map(function (s) {
            return HT.el("option", {
              value: s,
              text: t(s),
              selected: s === o.status,
            });
          }),
        );
        side.appendChild(
          card("Status wijzigen", [
            HT.el("div.field", null, [
              HT.el("label", { text: t("Status") }),
              sel,
            ]),
            HT.el("button.btn", {
              type: "button",
              text: t("Status opslaan"),
              onclick: function (e) {
                act(
                  e.currentTarget,
                  function () {
                    return HT.api(base + "/status", {
                      method: "PUT",
                      body: { status: sel.value },
                    });
                  },
                  "Status bijgewerkt.",
                  ctx,
                );
              },
            }),
          ]),
        );
      }
      if (ns === "inspect" || ns === "send-offer") {
        var val = HT.el("input.input", {
          type: "number",
          step: "0.01",
          min: "0",
          max: "100000",
          value: o.sale_inspected_value != null ? o.sale_inspected_value : "",
        });
        var why = HT.el("textarea.input", {
          rows: "3",
          maxlength: "1000",
          placeholder: t("Inspectienotitie (minimaal 5 tekens)"),
        });
        why.value = o.sale_inspection_reason || "";
        side.appendChild(
          card("Inspectie en prijsvoorstel", [
            HT.el("p.hint", {
              text: t(
                "Na opslaan krijgt de klant het prijsvoorstel per e-mail.",
              ),
              style: "margin:0 0 10px",
            }),
            HT.el("div.field", null, [
              HT.el("label", { text: t("Definitieve inkoopwaarde (€)") }),
              val,
            ]),
            HT.el("div.field", null, [
              HT.el("label", { text: t("Inspectienotitie") }),
              why,
            ]),
            HT.el("button.btn.btn-primary", {
              type: "button",
              text: t("Opslaan en voorstel versturen"),
              onclick: function (e) {
                if (!(Number(val.value) >= 0) || val.value === "") {
                  HT.toast(
                    t("Vul een geldige definitieve inkoopwaarde in."),
                    "bad",
                  );
                  return;
                }
                if (why.value.trim().length < 5) {
                  HT.toast(
                    t("Geef een korte inspectienotitie van minimaal 5 tekens."),
                    "bad",
                  );
                  return;
                }
                act(
                  e.currentTarget,
                  function () {
                    return HT.api(base + "/inspection", {
                      method: "PUT",
                      body: {
                        inspectedValue: Number(val.value),
                        reason: why.value.trim(),
                      },
                    });
                  },
                  "Inspectie opgeslagen.",
                  ctx,
                );
              },
            }),
            ns === "send-offer"
              ? HT.el("button.btn", {
                  type: "button",
                  style: "margin-left:8px",
                  text: t("Voorstel opnieuw sturen"),
                  onclick: function (e) {
                    act(
                      e.currentTarget,
                      function () {
                        return HT.api(base + "/offer", {
                          method: "PUT",
                          body: {},
                        });
                      },
                      "Voorstel verstuurd.",
                      ctx,
                    );
                  },
                })
              : null,
          ]),
        );
      }
      if (ns === "await-customer")
        side.appendChild(
          card("Wacht op de klant", [
            HT.el("p.hint", {
              text: t(
                "Het prijsvoorstel is verstuurd. Zodra de klant akkoord geeft, kun je de uitbetaling afronden.",
              ),
              style: "margin:0 0 10px",
            }),
            HT.el("button.btn", {
              type: "button",
              text: t("Voorstel opnieuw sturen"),
              onclick: function (e) {
                act(
                  e.currentTarget,
                  function () {
                    return HT.api(base + "/offer", { method: "PUT", body: {} });
                  },
                  "Voorstel verstuurd.",
                  ctx,
                );
              },
            }),
          ]),
        );
      if (ns === "settle") {
        var note = HT.el("textarea.input", {
          rows: "3",
          maxlength: "1000",
          placeholder: t("Wanneer en hoe is het bedrag overgemaakt?"),
        });
        side.appendChild(
          card("Uitbetaling afronden", [
            HT.el("p.hint", {
              text: t(
                "De klant is akkoord. Betaal het bedrag uit en rond de aanvraag af; het toestel gaat naar het toestelregister.",
              ),
              style: "margin:0 0 10px",
            }),
            note,
            HT.el("button.btn.btn-green", {
              type: "button",
              style: "margin-top:8px",
              text: t("Uitbetaald en afronden"),
              onclick: function (e) {
                var vv = o.verification || {};
                if (!(vv.idType && vv.idNumber && vv.imei && vv.stolenCheck) && !window.confirm(t("De controle van de verkoper (ID, IMEI, gestolen-check) is nog niet compleet. Toch afronden?"))) return;
                if (note.value.trim().length < 5) {
                  HT.toast(
                    t(
                      "Vermeld wanneer en hoe het bedrag aan de klant is overgemaakt.",
                    ),
                    "bad",
                  );
                  return;
                }
                act(
                  e.currentTarget,
                  function () {
                    return HT.api(base + "/settlement", {
                      method: "PUT",
                      body: { settlementNote: note.value.trim() },
                    });
                  },
                  "Aanvraag afgerond.",
                  ctx,
                );
              },
            }),
          ]),
        );
      }
      if (o.status === "Voltooid" && !o.sale_payout_email_sent_at)
        side.appendChild(
          card("Bevestigingsmail", [
            HT.el("p.hint", {
              text: t(
                "De bevestiging van de uitbetaling is nog niet naar de klant gemaild.",
              ),
              style: "margin:0 0 10px",
            }),
            HT.el("button.btn", {
              type: "button",
              text: t("Bevestigingsmail sturen"),
              onclick: function (e) {
                act(
                  e.currentTarget,
                  function () {
                    return HT.api(base + "/settlement-email", {
                      method: "POST",
                      body: {},
                    });
                  },
                  "E-mail verstuurd.",
                  ctx,
                );
              },
            }),
          ]),
        );

      /* shipping label */
      var file = HT.el("input", {
          type: "file",
          accept: "application/pdf,.pdf",
        }),
        track = HT.el("input.input", {
          type: "text",
          maxlength: "80",
          placeholder: t("Track & trace (optioneel)"),
          value: o.postnl_tracking_number || "",
        });
      var hasLabel = !!o.shipping_label_filename;
      side.appendChild(
        card("PostNL-verzendlabel", [
          hasLabel
            ? HT.el("p", {
                html:
                  '<a href="' +
                  esc(base) +
                  '/shipping-label" target="_blank" rel="noopener noreferrer">' +
                  esc(o.shipping_label_filename) +
                  "</a>",
                style: "margin:0 0 10px",
              })
            : HT.el("p.hint", {
                text: t("Nog geen label geüpload."),
                style: "margin:0 0 10px",
              }),
          HT.el("div.field", null, [
            HT.el("label", { text: t("PDF-label") }),
            file,
          ]),
          HT.el("div.field", null, [track]),
          HT.el("button.btn", {
            type: "button",
            text: t("Label opslaan"),
            onclick: function (e) {
              var f = file.files && file.files[0];
              if (!f) {
                HT.toast(t("Kies eerst een PDF-bestand."), "bad");
                return;
              }
              var btn = e.currentTarget;
              var rd = new FileReader();
              rd.onload = function () {
                act(
                  btn,
                  function () {
                    return HT.api(base + "/shipping-label", {
                      method: "PUT",
                      body: {
                        fileName: f.name,
                        trackingNumber: track.value.trim(),
                        fileData: rd.result,
                      },
                    });
                  },
                  "Label opgeslagen.",
                  ctx,
                );
              };
              rd.onerror = function () {
                HT.toast(t("Het bestand kon niet gelezen worden."), "bad");
              };
              rd.readAsDataURL(f);
            },
          }),
          hasLabel
            ? HT.el("button.btn", {
                type: "button",
                style: "margin-left:8px",
                text: t("Label mailen"),
                onclick: function (e) {
                  act(
                    e.currentTarget,
                    function () {
                      return HT.api(base + "/shipping-label-email", {
                        method: "POST",
                        body: {},
                      });
                    },
                    "E-mail verstuurd.",
                    ctx,
                  );
                },
              })
            : null,
        ]),
      );
    }
    side.appendChild(card("Tijdlijn", timeline(o)));
    wrap.appendChild(main);
    wrap.appendChild(side);
    return wrap;
  }

  HT.pages.buyback = {
    render: function (view) {
      var state = { all: [], status: "", q: "", sel: null, first: true };
      var wide = function () {
        return window.matchMedia("(min-width:1100px)").matches;
      };
      var tabs = HT.el("div.tabs.compact", { role: "tablist" });
      var search = HT.el("input.input", {
        type: "search",
        placeholder: t("Zoeken…"),
        "aria-label": t("Zoeken"),
      });
      var rowsBox = HT.el("div.ow-rows"),
        pane = HT.el("div.ow-pane"),
        count = HT.el("span.ow-count");
      var left = HT.el("aside.card.ow-list", null, [
        HT.el("div.ow-head", null, [
          HT.el("h2", {
            html:
              HT.icon("download", 20) + "<span>" + esc(t("Inkoop")) + "</span>",
          }),
          count,
          HT.el("button.btn.btn-sm", {
            type: "button",
            title: t("Vernieuwen"),
            "aria-label": t("Vernieuwen"),
            html: HT.icon("refresh", 15),
            onclick: function () {
              load();
            },
          }),
        ]),
        tabs,
        HT.el("div.ow-search", null, [search]),
        rowsBox,
      ]);
      view.appendChild(HT.el("div.ow", null, [left, pane]));
      placeholder();
      search.addEventListener("input", function () {
        state.q = search.value.trim();
        paint();
      });
      function placeholder() {
        pane.textContent = "";
        pane.appendChild(
          HT.el("div.card.ow-empty", null, [
            HT.el("p.empty", {
              text: t("Selecteer een inkoopaanvraag om de details te zien."),
            }),
          ]),
        );
      }
      function visible() {
        return state.all.filter(function (o) {
          return (
            (!state.status || o.status === state.status) && matches(o, state.q)
          );
        });
      }
      function paint() {
        var c = counts(state.all);
        tabs.textContent = "";
        [""].concat(STATUSES).forEach(function (s) {
          if (s && !c[s] && state.status !== s) return;
          tabs.appendChild(
            HT.el("button.tab" + (state.status === s ? ".on" : ""), {
              type: "button",
              role: "tab",
              "aria-selected": state.status === s ? "true" : "false",
              onclick: function () {
                state.status = s;
                paint();
              },
              html: esc(t(s || "Alle")) + " <b>" + c[s] + "</b>",
            }),
          );
        });
        var rows = visible();
        count.textContent = String(state.all.length);
        rowsBox.textContent = "";
        if (!rows.length) {
          rowsBox.appendChild(
            HT.el("p.empty", { text: t("Geen inkoopaanvragen gevonden.") }),
          );
          return;
        }
        rows.forEach(function (o) {
          var v = value(o),
            r = HT.el(
              "button.ow-row" +
                (String(state.sel) === String(o.id) ? ".on" : ""),
              {
                type: "button",
                "data-id": o.id,
                onclick: function () {
                  select(o.id);
                },
              },
            );
          r.innerHTML =
            '<span class="no">' +
            esc(no(o)) +
            "</span>" +
            '<span class="who"><strong>' +
            esc(o.name || "—") +
            "</strong><small>" +
            esc(o.device || "") +
            " · " +
            esc(when(o.created_at)) +
            "</small></span>" +
            '<span class="amt">' +
            (v != null && v !== "" ? HT.money(v) : "") +
            "</span>" +
            '<span class="st">' +
            pillHtml(o.status || "Nieuw", tone(o.status)) +
            (o.trade_in ? pillHtml("Inruil", "info") : "") +
            "</span>";
          rowsBox.appendChild(r);
        });
      }
      function loadDetail(id, target, ctxExtra) {
        return HT.api("/api/admin/buyback-orders/" + encodeURIComponent(id))
          .then(function (r) {
            target.textContent = "";
            target.appendChild(
              detail(r.order, {
                reload: function () {
                  return load().then(function () {
                    if (!wide()) return loadDetail(id, target, ctxExtra);
                  });
                },
                close: function () {
                  state.sel = null;
                  placeholder();
                  if (ctxExtra) ctxExtra();
                  return load();
                },
              }),
            );
          })
          .catch(function (e) {
            target.textContent = "";
            target.appendChild(HT.el("p.empty", { text: e.message }));
          });
      }
      function select(id) {
        state.sel = id;
        paint();
        if (wide()) {
          pane.textContent = "";
          pane.appendChild(HT.el("p.empty", { text: t("Laden…") }));
          loadDetail(id, pane);
          return;
        }
        var dr = HT.drawer(t("Inkoop") + " " + id, function () {
          load();
        });
        dr.body.appendChild(HT.el("p.empty", { text: t("Laden…") }));
        loadDetail(id, dr.body, function () {
          dr.close();
        });
      }
      function load() {
        if (HT.stats && HT.stats.refresh) HT.stats.refresh();
        rowsBox.textContent = "";
        rowsBox.appendChild(HT.el("p.empty", { text: t("Laden…") }));
        return HT.api("/api/admin/buyback-orders")
          .then(function (r) {
            state.all = r.orders || [];
            paint();
            var want = state.first && HT.hashParam("id");
            var hit = want && state.all.filter(function (o) { return String(o.id) === want; })[0];
            if (hit) {
              state.first = false;
              select(hit.id);
            } else if (state.sel && wide()) loadDetail(state.sel, pane);
            else if (state.first && wide()) {
              var v = visible();
              if (v.length) {
                state.first = false;
                select(v[0].id);
              }
            }
          })
          .catch(function (e) {
            rowsBox.textContent = "";
            rowsBox.appendChild(HT.el("p.empty", { text: e.message }));
          });
      }
      load();
    },
  };
})();
