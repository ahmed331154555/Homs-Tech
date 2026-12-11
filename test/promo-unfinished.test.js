"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { publicPromoBanners } = require("../utils/promo-banners");

test("unfinished banners with the default title stay off the site", () => {
  const base = {
    active: true,
    placements: ["home"],
    kicker: "Actie",
    buttonText: "Bekijk",
    buttonLink: "devices.html",
    theme: "red",
  };
  const out = publicPromoBanners(
    [
      { ...base, id: "a", title: "Nieuwe actie" },
      {
        ...base,
        id: "b",
        title: "Nieuwe actie",
        text: "10% korting op schermen",
      },
      { ...base, id: "c", title: "Black Friday" },
    ],
    "home",
  );
  assert.deepEqual(
    out.map((b) => b.id),
    ["b", "c"],
  );
});
