"use strict";

// Public company details (KvK, btw, address) for the footer, contact page and
// terms. Single source: the seller details in invoice_settings. Bank details
// (IBAN) stay private.
const PUBLIC_FIELDS = [
  "legalName",
  "tradeName",
  "address",
  "postalCode",
  "city",
  "country",
  "kvkNumber",
  "vatId",
  "email",
  "phone",
  "website",
];

function publicCompanyInfo(raw) {
  const data = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const out = {};
  for (const key of PUBLIC_FIELDS)
    out[key] = String(data[key] ?? "")
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .trim()
      .slice(0, 180);
  // A placeholder like "Kvk" is not a legal name.
  if (/^kvk$/i.test(out.legalName)) out.legalName = "";
  if (!out.tradeName) out.tradeName = "HOMS TECH";
  if (!out.country) out.country = "Nederland";
  return out;
}

// What a Dutch webshop must show before it can sell (Handelsregisterwet,
// Burgerlijk Wetboek 6:230m). Used for the admin readiness checklist.
function companyReadiness(info) {
  const c = publicCompanyInfo(info);
  return [
    { key: "legalName", ok: !!c.legalName, label: "Juridische naam" },
    {
      key: "address",
      ok: !!(c.address && c.postalCode && c.city),
      label: "Vestigingsadres",
    },
    {
      key: "kvkNumber",
      ok: /^\d{8}$/.test(c.kvkNumber.replace(/\s/g, "")),
      label: "KvK-nummer",
    },
    {
      key: "vatId",
      ok: /^NL\d{9}B\d{2}$/i.test(c.vatId.replace(/[\s.]/g, "")),
      label: "Btw-identificatienummer",
    },
    {
      key: "email",
      ok:
        /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email) &&
        !/@inbound\./i.test(c.email),
      label: "Zakelijk e-mailadres",
    },
    {
      key: "phone",
      ok: c.phone.replace(/\D/g, "").length >= 9,
      label: "Telefoonnummer",
    },
  ];
}

module.exports = { publicCompanyInfo, companyReadiness, PUBLIC_FIELDS };
