"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  cleanPlaceId,
  writeReviewUrl,
  normalizeGooglePlace,
  createGoogleReviewsService,
} = require("../utils/google-reviews");

test("place ids are validated and turned into a write-review link", () => {
  assert.equal(
    cleanPlaceId(" ChIJN1t_tDeuEmsRUsoyG83frY4 "),
    "ChIJN1t_tDeuEmsRUsoyG83frY4",
  );
  assert.equal(cleanPlaceId("bad id<script>"), "");
  assert.equal(
    writeReviewUrl("ChIJN1t_tDeuEmsRUsoyG83frY4"),
    "https://search.google.com/local/writereview?placeid=ChIJN1t_tDeuEmsRUsoyG83frY4",
  );
  assert.equal(writeReviewUrl(""), "");
});

test("Google place data is normalized to the widget review shape", () => {
  const out = normalizeGooglePlace(
    {
      rating: 4.86,
      userRatingCount: 23,
      googleMapsUri: "https://maps.google.com/?cid=1",
      reviews: [
        {
          rating: 5,
          text: { text: "Top service" },
          authorAttribution: { displayName: "Jan", uri: "javascript:alert(1)" },
          relativePublishTimeDescription: "2 weken geleden",
        },
        { rating: 4, text: { text: "" } },
      ],
    },
    "ChIJN1t_tDeuEmsRUsoyG83frY4",
  );
  assert.equal(out.rating, 4.9);
  assert.equal(out.count, 23);
  assert.equal(out.reviews.length, 1);
  assert.equal(out.reviews[0].source, "google");
  assert.equal(out.reviews[0].author_url, "");
  assert.match(out.writeUrl, /placeid=ChIJ/);
});

test("Google reviews are cached and disabled without key or place id", async () => {
  let calls = 0;
  const service = createGoogleReviewsService({
    fetchImpl: async (url, options) => {
      calls++;
      assert.match(url, /places\.googleapis\.com\/v1\/places\/ChIJ/);
      assert.equal(options.headers["X-Goog-Api-Key"], "k");
      return {
        ok: true,
        json: async () => ({ rating: 5, userRatingCount: 1, reviews: [] }),
      };
    },
  });
  assert.equal(
    (await service.get({ apiKey: "", placeId: "ChIJN1t_tDeuEmsRUsoyG83frY4" }))
      .enabled,
    false,
  );
  const first = await service.get({
    apiKey: "k",
    placeId: "ChIJN1t_tDeuEmsRUsoyG83frY4",
  });
  await service.get({ apiKey: "k", placeId: "ChIJN1t_tDeuEmsRUsoyG83frY4" });
  assert.equal(first.enabled, true);
  assert.equal(calls, 1);
});

test("Google API errors fall back to disabled without throwing", async () => {
  const service = createGoogleReviewsService({
    fetchImpl: async () => ({
      ok: false,
      status: 403,
      json: async () => ({ error: { message: "denied" } }),
    }),
  });
  const out = await service.get({
    apiKey: "k",
    placeId: "ChIJN1t_tDeuEmsRUsoyG83frY4",
  });
  assert.equal(out.enabled, false);
  assert.match(out.writeUrl, /writereview/);
});
