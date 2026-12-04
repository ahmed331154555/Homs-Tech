"use strict";

// Baseline browser protections that do not depend on any page's scripts:
// response headers for every request, and a same-origin check for the admin
// and login endpoints (cookie auth is sent automatically by browsers, so a
// request that comes from another site must never be accepted there).

const GUARDED_PREFIXES = ["/api/admin", "/api/login", "/api/logout"];
const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function securityHeaders({ production = false } = {}) {
  return function securityHeadersMiddleware(req, res, next) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    // Only the directives that cannot break existing pages (no script/style rules).
    res.setHeader(
      "Content-Security-Policy",
      "frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
    );
    if (production) {
      res.setHeader("Strict-Transport-Security", "max-age=15552000");
    }
    next();
  };
}

function hostOf(value) {
  try {
    return new URL(String(value)).host.toLowerCase();
  } catch {
    return "";
  }
}

function sameOriginGuard() {
  return function sameOriginGuardMiddleware(req, res, next) {
    if (!WRITE_METHODS.has(String(req.method || "").toUpperCase()))
      return next();
    const path = String(req.path || req.url || "");
    if (
      !GUARDED_PREFIXES.some(
        (prefix) => path === prefix || path.startsWith(prefix + "/"),
      )
    ) {
      return next();
    }
    const deny = () =>
      res.status(403).json({ error: "Ongeldige herkomst van het verzoek." });
    const origin = req.get("origin");
    if (origin) {
      const expected = String(
        req.get("x-forwarded-host") || req.get("host") || "",
      )
        .split(",")[0]
        .trim()
        .toLowerCase();
      return hostOf(origin) && hostOf(origin) === expected ? next() : deny();
    }
    // No Origin header (non-browser client, or an old browser): refuse only
    // requests the browser itself marks as coming from another site.
    return req.get("sec-fetch-site") === "cross-site" ? deny() : next();
  };
}

module.exports = { securityHeaders, sameOriginGuard };
