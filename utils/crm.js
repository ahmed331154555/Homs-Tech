"use strict";

// One customer view across accounts, shop orders, repairs, buybacks and
// chats. People are matched on e-mail, else on phone; duplicates can be
// merged by hand (aliases).
function normEmail(value) {
  const e = String(value || "")
    .trim()
    .toLowerCase();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) ? e : "";
}

function normPhone(value) {
  let d = String(value || "").replace(/\D/g, "");
  if (d.startsWith("0031")) d = d.slice(2);
  if (d.startsWith("06") && d.length === 10) d = "31" + d.slice(1);
  if (d.startsWith("6") && d.length === 9) d = "31" + d;
  return d.length >= 9 ? d : "";
}

function keyOf(row) {
  const e = normEmail(row.email);
  if (e) return "e:" + e;
  const p = normPhone(row.phone);
  return p ? "p:" + p : "";
}

function buildPeople(rows, aliases = {}) {
  const people = new Map();
  // Phone → key of a person with e-mail, so phone-only rows join them.
  const phoneToKey = new Map();
  for (const r of rows) {
    const k = keyOf(r);
    const p = normPhone(r.phone);
    if (k.startsWith("e:") && p && !phoneToKey.has(p)) phoneToKey.set(p, k);
  }
  for (const r of rows) {
    let k = keyOf(r);
    if (!k) continue;
    if (k.startsWith("p:") && phoneToKey.has(k.slice(2)))
      k = phoneToKey.get(k.slice(2));
    while (aliases[k] && aliases[k] !== k) k = aliases[k];
    let person = people.get(k);
    if (!person) {
      person = {
        key: k,
        name: "",
        email: "",
        phone: "",
        hasAccount: false,
        counts: { orders: 0, repairs: 0, buybacks: 0, chats: 0 },
        spend: 0,
        boughtFrom: 0,
        first: null,
        last: null,
        items: [],
      };
      people.set(k, person);
    }
    if (r.name && (!person.name || r.source === "account"))
      person.name = String(r.name).trim();
    if (!person.email && normEmail(r.email)) person.email = normEmail(r.email);
    if (!person.phone && r.phone) person.phone = String(r.phone).trim();
    if (r.source === "account") person.hasAccount = true;
    if (r.source === "order") person.counts.orders++;
    if (r.source === "repair") person.counts.repairs++;
    if (r.source === "buyback") person.counts.buybacks++;
    if (r.source === "chat") person.counts.chats++;
    person.spend += Number(r.spend) || 0;
    person.boughtFrom += Number(r.paidOut) || 0;
    const at = r.created_at ? new Date(r.created_at).getTime() : 0;
    if (at) {
      if (!person.first || at < person.first) person.first = at;
      if (!person.last || at > person.last) person.last = at;
    }
    person.items.push(r);
  }
  return [...people.values()].map((p) => ({
    ...p,
    spend: Math.round(p.spend * 100) / 100,
    boughtFrom: Math.round(p.boughtFrom * 100) / 100,
    first: p.first ? new Date(p.first).toISOString() : null,
    last: p.last ? new Date(p.last).toISOString() : null,
  }));
}

// Possible duplicates: same phone or same name under different keys.
function duplicateGroups(people) {
  const byPhone = new Map();
  const byName = new Map();
  for (const p of people) {
    const ph = normPhone(p.phone);
    if (ph) byPhone.set(ph, [...(byPhone.get(ph) || []), p.key]);
    const nm = String(p.name || "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
    if (nm.length >= 5 && nm.includes(" "))
      byName.set(nm, [...(byName.get(nm) || []), p.key]);
  }
  const seen = new Set();
  const out = [];
  for (const [reason, map] of [
    ["Zelfde telefoon", byPhone],
    ["Zelfde naam", byName],
  ]) {
    for (const keys of map.values()) {
      const uniq = [...new Set(keys)];
      if (uniq.length < 2) continue;
      const id = uniq.slice().sort().join("|");
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({ reason, keys: uniq });
    }
  }
  return out.slice(0, 50);
}

function csvCell(v) {
  const s = String(v ?? "");
  // Guard against spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  return /[";\n]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
}

function toCsv(people) {
  const head = [
    "Naam",
    "E-mail",
    "Telefoon",
    "Account",
    "Bestellingen",
    "Reparaties",
    "Inkoop",
    "Chats",
    "Besteed (EUR)",
    "Uitbetaald (EUR)",
    "Eerste contact",
    "Laatste contact",
    "Labels",
  ];
  const lines = [head.join(";")];
  for (const p of people)
    lines.push(
      [
        p.name,
        p.email,
        p.phone,
        p.hasAccount ? "ja" : "nee",
        p.counts.orders,
        p.counts.repairs,
        p.counts.buybacks,
        p.counts.chats,
        String(p.spend).replace(".", ","),
        String(p.boughtFrom).replace(".", ","),
        p.first ? p.first.slice(0, 10) : "",
        p.last ? p.last.slice(0, 10) : "",
        (p.tags || []).join(", "),
      ]
        .map(csvCell)
        .join(";"),
    );
  return lines.join("\n");
}

module.exports = {
  normEmail,
  normPhone,
  keyOf,
  buildPeople,
  duplicateGroups,
  toCsv,
};
