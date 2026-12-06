"use strict";

// Google reviews via the Places API (New). Google returns at most five
// reviews per place; results are cached so the site makes few paid calls.

const PLACE_ID_PATTERN = /^[A-Za-z0-9_-]{10,300}$/;
const CACHE_MS = 6 * 60 * 60 * 1000;
const ERROR_CACHE_MS = 10 * 60 * 1000;
const FIELD_MASK = "rating,userRatingCount,googleMapsUri,reviews";

function cleanPlaceId(value) {
  const id = String(value || "").trim();
  return PLACE_ID_PATTERN.test(id) ? id : "";
}

function writeReviewUrl(placeId) {
  const id = cleanPlaceId(placeId);
  return id
    ? "https://search.google.com/local/writereview?placeid=" +
        encodeURIComponent(id)
    : "";
}

function httpsUrl(value) {
  const url = String(value || "").trim();
  return /^https:\/\/[^\s"'<>]+$/i.test(url) ? url : "";
}

function text(value, max) {
  return String(value == null ? "" : value)
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim()
    .slice(0, max);
}

function normalizeGooglePlace(place, placeId) {
  const source = place && typeof place === "object" ? place : {};
  const reviews = (Array.isArray(source.reviews) ? source.reviews : [])
    .map((review) => {
      const author = review?.authorAttribution || {};
      const rating = Math.round(Number(review?.rating) || 0);
      const body = text(review?.text?.text || review?.originalText?.text, 2000);
      return {
        source: "google",
        customer_name: text(author.displayName, 80) || "Google gebruiker",
        author_url: httpsUrl(author.uri),
        rating: Math.max(1, Math.min(5, rating || 5)),
        title: "",
        body,
        admin_reply: "",
        published_at: text(review?.publishTime, 40),
        relative_time: text(review?.relativePublishTimeDescription, 40),
      };
    })
    .filter((review) => review.body);
  const rating = Number(source.rating);
  return {
    enabled: true,
    rating: Number.isFinite(rating) ? Math.round(rating * 10) / 10 : 0,
    count: Math.max(0, Math.round(Number(source.userRatingCount) || 0)),
    url: httpsUrl(source.googleMapsUri),
    writeUrl: writeReviewUrl(placeId),
    reviews,
  };
}

function createGoogleReviewsService({
  fetchImpl = global.fetch,
  now = Date.now,
} = {}) {
  let cache = null;

  async function get({ apiKey, placeId }) {
    const id = cleanPlaceId(placeId);
    const key = String(apiKey || "").trim();
    if (!id || !key) return { enabled: false, writeUrl: writeReviewUrl(id) };
    if (cache && cache.id === id && cache.expires > now()) return cache.value;
    try {
      const response = await fetchImpl(
        "https://places.googleapis.com/v1/places/" +
          encodeURIComponent(id) +
          "?languageCode=nl&regionCode=NL",
        {
          headers: {
            "X-Goog-Api-Key": key,
            "X-Goog-FieldMask": FIELD_MASK,
            Accept: "application/json",
          },
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          (data && data.error && data.error.message) ||
            "HTTP " + response.status,
        );
      }
      const value = normalizeGooglePlace(data, id);
      cache = { id, value, expires: now() + CACHE_MS };
      return value;
    } catch (error) {
      console.warn("[REVIEWS] Google reviews unavailable:", error.message);
      // Keep showing the last good result; otherwise back off for a while.
      const value =
        cache && cache.id === id
          ? cache.value
          : { enabled: false, writeUrl: writeReviewUrl(id) };
      cache = { id, value, expires: now() + ERROR_CACHE_MS };
      return value;
    }
  }

  return { get, clear: () => (cache = null) };
}

module.exports = {
  cleanPlaceId,
  writeReviewUrl,
  normalizeGooglePlace,
  createGoogleReviewsService,
};
