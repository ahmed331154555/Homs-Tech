"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normPhone,
  buildPeople,
  duplicateGroups,
  toCsv,
} = require("../utils/crm");
const { cleanTags } = require("../routes/crm");

const rows = [
  {
    source: "account",
    id: 1,
    name: "Sara de Vries",
    email: "Sara@Example.com",
    phone: "06 1234 5678",
    created_at: "2026-01-01",
  },
  {
    source: "order",
    id: 10,
    name: "Sara",
    email: "sara@example.com",
    spend: 199,
    created_at: "2026-02-01",
  },
  {
    source: "repair",
    id: 20,
    name: "S. de Vries",
    email: "",
    phone: "+31612345678",
    spend: 89,
    created_at: "2026-03-01",
  },
  {
    source: "buyback",
    id: 30,
    name: "Sara de Vries",
    email: "sara.work@example.com",
    phone: "",
    paidOut: 150,
    created_at: "2026-04-01",
  },
  {
    source: "chat",
    id: 40,
    name: "",
    email: "x@example.com",
    created_at: "2026-05-01",
  },
];

test("phone numbers are normalised to 316…", () => {
  assert.equal(normPhone("06 1234 5678"), "31612345678");
  assert.equal(normPhone("+31 6 12345678"), "31612345678");
  assert.equal(normPhone("0031612345678"), "31612345678");
  assert.equal(normPhone("12"), "");
});

test("rows join on e-mail, phone-only rows join the e-mail person", () => {
  const people = buildPeople(rows);
  const sara = people.find((p) => p.key === "e:sara@example.com");
  assert.equal(sara.name, "Sara de Vries");
  assert.equal(sara.hasAccount, true);
  assert.deepEqual(sara.counts, {
    orders: 1,
    repairs: 1,
    buybacks: 0,
    chats: 0,
  });
  assert.equal(sara.spend, 288);
  assert.equal(people.length, 3);
});

test("merged aliases fold into the main person; duplicates are suggested", () => {
  const before = buildPeople(rows);
  const dups = duplicateGroups(before);
  assert.ok(
    dups.some(
      (g) =>
        g.reason === "Zelfde naam" &&
        g.keys.includes("e:sara@example.com") &&
        g.keys.includes("e:sara.work@example.com"),
    ),
  );
  const after = buildPeople(rows, {
    "e:sara.work@example.com": "e:sara@example.com",
  });
  const sara = after.find((p) => p.key === "e:sara@example.com");
  assert.equal(sara.counts.buybacks, 1);
  assert.equal(sara.boughtFrom, 150);
  assert.equal(after.length, 2);
});

test("CSV export escapes and blocks formula injection", () => {
  const csv = toCsv([
    {
      name: "=HYPERLINK(1)",
      email: "a@b.nl",
      phone: "",
      hasAccount: false,
      counts: { orders: 0, repairs: 0, buybacks: 0, chats: 0 },
      spend: 1.5,
      boughtFrom: 0,
      first: null,
      last: null,
      tags: ["vip"],
    },
  ]);
  assert.match(
    csv.split("\n")[1],
    /^'=HYPERLINK\(1\);a@b\.nl;;nee;0;0;0;0;1,5;0;;;vip$/,
  );
});

test("tags are trimmed, deduplicated and capped", () => {
  assert.deepEqual(cleanTags(" vip, VIP ,zakelijk,vip"), [
    "vip",
    "VIP",
    "zakelijk",
  ]);
  assert.equal(
    cleanTags(Array.from({ length: 20 }, (_, i) => "t" + i)).length,
    12,
  );
});
