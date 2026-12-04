/* HOMS TECH admin v2: registered customers as a master/detail page: list, details, edit, password reset, delete, create. */
(function () {
  "use strict";
  var HT = window.HT,
    t = HT.t,
    esc = HT.esc;
  var BASE = "/api/admin/customers";

  /* ---- pure helpers (exposed for tests) ---- */
  function matches(c, q) {
    if (!q) return true;
    var hay = [c.id, c.name, c.email, c.phone, c.address]
      .join(" ")
      .toLowerCase();
    return hay.indexOf(String(q).toLowerCase()) > -1;
  }
  /* Client-side mirror of utils/customer-validation.js, so mistakes show before a round trip. */
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  function validate(input, needPassword) {
    var c = {
      name: String(input.name || "").trim(),
      email: String(input.email || "")
        .trim()
        .toLowerCase(),
      phone: String(input.phone || "").trim(),
      address: String(input.address || "").trim(),
      password: String(input.password || ""),
    };
    if (!c.name || !c.email) return "Naam en e-mail zijn verplicht.";
    if (c.name.length > 120) return "De naam mag maximaal 120 tekens bevatten.";
    if (c.email.length > 254 || !EMAIL.test(c.email))
      return "Vul een geldig e-mailadres in.";
    if (c.phone.length > 40)
      return "Het telefoonnummer mag maximaal 40 tekens bevatten.";
    if (c.address.length > 500)
      return "Het adres mag maximaal 500 tekens bevatten.";
    if (needPassword && c.password.length < 8)
      return "Het wachtwoord moet minimaal 8 tekens bevatten.";
    if (needPassword && c.password.length > 256)
      return "Het wachtwoord is te lang.";
    return null;
  }
  function initials(name) {
    var parts = String(name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    return (
      (parts[0] || "?").charAt(0) +
      (parts.length > 1 ? parts[parts.length - 1].charAt(0) : "")
    ).toUpperCase();
  }
  HT.customers = {
    matches: matches,
    validate: validate,
    initials: initials,
    BASE: BASE,
  };

  function when(v) {
    return v ? HT.date(v) : "";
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
  function card(title, inner) {
    var c = HT.el("section.card");
    c.appendChild(HT.el("h3", { text: t(title), style: "margin-bottom:12px" }));
    [].concat(inner || []).forEach(function (n) {
      if (n) c.appendChild(n);
    });
    return c;
  }
  function field(label, input) {
    return HT.el("div.field", null, [
      HT.el("label", { text: t(label) }),
      input,
    ]);
  }
  function input(attrs, value) {
    var el = HT.el("input.input", attrs);
    el.value = value == null ? "" : value;
    return el;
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

  function editForm(c, ctx) {
    var name = input(
      { type: "text", maxlength: "120", autocomplete: "off" },
      c.name,
    );
    var email = input(
      { type: "email", maxlength: "254", autocomplete: "off" },
      c.email,
    );
    var phone = input(
      { type: "tel", maxlength: "40", autocomplete: "off" },
      c.phone,
    );
    var address = HT.el("textarea.input", { rows: "3", maxlength: "500" });
    address.value = c.address || "";
    var save = HT.el("button.btn.btn-primary", {
      type: "button",
      text: t("Opslaan"),
      onclick: function (e) {
        var body = {
          name: name.value,
          email: email.value,
          phone: phone.value,
          address: address.value,
        };
        var err = validate(body, false);
        if (err) {
          HT.toast(t(err), "bad");
          return;
        }
        act(
          e.currentTarget,
          function () {
            return HT.api(BASE + "/" + encodeURIComponent(c.id), {
              method: "PUT",
              body: body,
            });
          },
          "Klantgegevens opgeslagen.",
          ctx,
        );
      },
    });
    return card("Gegevens aanpassen", [
      field("Naam", name),
      field("E-mailadres", email),
      field("Telefoon", phone),
      field("Adres", address),
      HT.el("div", { style: "margin-top:8px" }, [save]),
    ]);
  }

  function passwordForm(c, ctx) {
    var pw = input({
      type: "password",
      minlength: "8",
      maxlength: "256",
      autocomplete: "new-password",
    });
    var pw2 = input({
      type: "password",
      minlength: "8",
      maxlength: "256",
      autocomplete: "new-password",
    });
    var btn = HT.el("button.btn", {
      type: "button",
      text: t("Wachtwoord wijzigen"),
      onclick: function (e) {
        if (pw.value.length < 8) {
          HT.toast(t("Het wachtwoord moet minimaal 8 tekens bevatten."), "bad");
          return;
        }
        if (pw.value !== pw2.value) {
          HT.toast(t("De wachtwoorden zijn niet gelijk."), "bad");
          return;
        }
        act(
          e.currentTarget,
          function () {
            return HT.api(BASE + "/" + encodeURIComponent(c.id) + "/password", {
              method: "PUT",
              body: { password: pw.value },
            });
          },
          "Wachtwoord gewijzigd.",
          {
            reload: function () {
              pw.value = "";
              pw2.value = "";
              return ctx.reload();
            },
          },
        );
      },
    });
    return card("Wachtwoord wijzigen", [
      HT.el("p.hint", {
        text: t("Stel een nieuw wachtwoord in (minimaal 8 tekens)."),
        style: "margin:0 0 10px",
      }),
      field("Nieuw wachtwoord", pw),
      field("Herhaal wachtwoord", pw2),
      HT.el("div", { style: "margin-top:8px" }, [btn]),
    ]);
  }

  function detail(c, ctx) {
    /* Contact details first; password and edit forms come after (no-promote). */
    var wrap = HT.el("div.detail.no-promote"),
      main = HT.el("div.stack"),
      side = HT.el("div.stack");
    var canEdit = HT.can("customers.update"),
      canDelete = HT.can("customers.delete");
    var phoneDigits = String(c.phone || "").replace(/[^\d+]/g, "");

    main.appendChild(
      HT.el("div.page-head", { style: "margin-bottom:0" }, [
        HT.el("div", null, [
          HT.el("h1", { text: c.name || "—", style: "font-size:22px" }),
          HT.el("p", { text: t("Klant sinds") + " " + when(c.created_at) }),
        ]),
        canDelete
          ? HT.el("button.btn.btn-danger", {
              type: "button",
              text: t("Account verwijderen"),
              onclick: function (e) {
                if (
                  !window.confirm(t("Dit klantaccount definitief verwijderen?"))
                )
                  return;
                act(
                  e.currentTarget,
                  function () {
                    return HT.api(BASE + "/" + encodeURIComponent(c.id), {
                      method: "DELETE",
                    });
                  },
                  "Klantaccount verwijderd.",
                  {
                    reload: function () {
                      ctx.close();
                      return ctx.reload();
                    },
                  },
                );
              },
            })
          : null,
      ]),
    );

    var info = HT.el("section.card");
    info.innerHTML =
      "<h3 style='margin-bottom:6px'>" +
      esc(t("Contactgegevens")) +
      "</h3>" +
      kv(
        "E-mail",
        c.email
          ? '<a href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a>"
          : "—",
      ) +
      kv(
        "Telefoon",
        c.phone
          ? '<a href="tel:' + esc(phoneDigits) + '">' + esc(c.phone) + "</a>"
          : "—",
      ) +
      kv("Adres", esc(c.address || "—")) +
      kv("Klantnummer", esc(String(c.id)));
    main.appendChild(info);

    if (canEdit) {
      main.appendChild(editForm(c, ctx));
      side.appendChild(passwordForm(c, ctx));
    }
    wrap.appendChild(main);
    wrap.appendChild(side);
    return wrap;
  }

  function createForm(ctx) {
    var name = input({ type: "text", maxlength: "120", autocomplete: "off" });
    var email = input({ type: "email", maxlength: "254", autocomplete: "off" });
    var phone = input({ type: "tel", maxlength: "40", autocomplete: "off" });
    var address = HT.el("textarea.input", { rows: "3", maxlength: "500" });
    var pw = input({
      type: "password",
      minlength: "8",
      maxlength: "256",
      autocomplete: "new-password",
    });
    var save = HT.el("button.btn.btn-primary", {
      type: "button",
      text: t("Klant aanmaken"),
      onclick: function (e) {
        var body = {
          name: name.value,
          email: email.value,
          phone: phone.value,
          address: address.value,
          password: pw.value,
        };
        var err = validate(body, true);
        if (err) {
          HT.toast(t(err), "bad");
          return;
        }
        act(
          e.currentTarget,
          function () {
            return HT.api(BASE, { method: "POST", body: body });
          },
          "Klant aangemaakt.",
          {
            reload: function (r) {
              return ctx.reload(r && r.customer ? r.customer.id : null);
            },
          },
        );
      },
    });
    var box = HT.el("div.stack", null, [
      HT.el("p.hint", {
        text: t(
          "De klant krijgt een welkomstmail. Het account is direct actief.",
        ),
        style: "margin:0",
      }),
      field("Naam", name),
      field("E-mailadres", email),
      field("Telefoon", phone),
      field("Adres", address),
      field("Wachtwoord", pw),
      HT.el("div", null, [save]),
    ]);
    return box;
  }

  HT.pages.customers = {
    render: function (view) {
      var state = { all: [], q: "", sel: null, creating: false };
      var wide = function () {
        return window.matchMedia("(min-width:1100px)").matches;
      };
      var search = HT.el("input.input", {
        type: "search",
        placeholder: t("Zoeken…"),
        "aria-label": t("Zoeken"),
      });
      var rowsBox = HT.el("div.ow-rows"),
        pane = HT.el("div.ow-pane"),
        count = HT.el("span.ow-count");
      var addBtn = HT.can("customers.update")
        ? HT.el("button.btn.btn-primary.btn-sm", {
            type: "button",
            text: t("+ Klant"),
            onclick: function () {
              state.creating = true;
              state.sel = null;
              paintRows();
              openCreate();
            },
          })
        : null;
      var left = HT.el("aside.card.ow-list", null, [
        HT.el("div.ow-head", null, [
          HT.el("h2", {
            html:
              HT.icon("users", 20) + "<span>" + esc(t("Klanten")) + "</span>",
          }),
          count,
          addBtn,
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
        HT.el("div.ow-search", null, [search]),
        rowsBox,
      ]);
      view.appendChild(HT.el("div.ow", null, [left, pane]));
      placeholder();
      search.addEventListener("input", function () {
        state.q = search.value.trim();
        paintRows();
      });

      function placeholder() {
        pane.textContent = "";
        pane.appendChild(
          HT.el("div.card.ow-empty", null, [
            HT.el("p.empty", {
              text: t("Selecteer een klant om de gegevens te zien."),
            }),
          ]),
        );
      }
      function visible() {
        return state.all.filter(function (c) {
          return matches(c, state.q);
        });
      }
      function paintRows() {
        var rows = visible();
        count.textContent = String(state.all.length);
        rowsBox.textContent = "";
        if (!state.all.length) {
          rowsBox.appendChild(
            HT.el("p.empty", { text: t("Nog geen geregistreerde klanten.") }),
          );
          return;
        }
        if (!rows.length) {
          rowsBox.appendChild(
            HT.el("p.empty", { text: t("Geen klanten gevonden.") }),
          );
          return;
        }
        rows.forEach(function (c) {
          var r = HT.el(
            "button.ow-row" + (String(state.sel) === String(c.id) ? ".on" : ""),
            {
              type: "button",
              "data-id": c.id,
              onclick: function () {
                select(c.id);
              },
            },
          );
          r.innerHTML =
            '<span class="no">' +
            esc(initials(c.name)) +
            "</span>" +
            '<span class="who"><strong>' +
            esc(c.name || "—") +
            "</strong><small>" +
            esc(c.email || "") +
            "</small></span>" +
            '<span class="amt">' +
            esc(c.phone || "") +
            "</span>";
          rowsBox.appendChild(r);
        });
      }
      function openCreate() {
        if (wide()) {
          pane.textContent = "";
          pane.appendChild(
            HT.el("div.card", null, [
              HT.el("h2", {
                text: t("Klant aanmaken"),
                style: "margin:0 0 12px",
              }),
              createForm({ reload: load, close: function () {} }),
            ]),
          );
          return;
        }
        var dr = HT.drawer(t("Klant aanmaken"), function () {
          load();
        });
        dr.body.appendChild(
          createForm({
            reload: function (id) {
              dr.close();
              return load(id);
            },
            close: function () {
              dr.close();
            },
          }),
        );
      }
      function loadDetail(id, target, afterClose) {
        var c = state.all.find(function (x) {
          return String(x.id) === String(id);
        });
        if (!c) {
          placeholder();
          return;
        }
        target.textContent = "";
        target.appendChild(
          detail(c, {
            reload: function () {
              return load(id);
            },
            close: function () {
              state.sel = null;
              placeholder();
              if (afterClose) afterClose();
            },
          }),
        );
      }
      function select(id) {
        state.sel = id;
        state.creating = false;
        paintRows();
        if (wide()) {
          loadDetail(id, pane);
          return;
        }
        var dr = HT.drawer(t("Klant"), function () {
          load();
        });
        loadDetail(id, dr.body, function () {
          dr.close();
        });
      }
      function load(selectId) {
        rowsBox.textContent = "";
        rowsBox.appendChild(HT.el("p.empty", { text: t("Laden…") }));
        return HT.api(BASE)
          .then(function (r) {
            state.all = r.customers || [];
            if (selectId != null) state.sel = selectId;
            paintRows();
            if (state.sel != null && wide()) loadDetail(state.sel, pane);
            else if (
              state.sel == null &&
              state.all.length &&
              wide() &&
              !state.creating
            ) {
              select(state.all[0].id);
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
