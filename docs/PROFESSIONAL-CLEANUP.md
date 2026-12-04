# HOMS TECH — Cleanup log

## December 2026 cleanup (`claude/project-cleanup` → `claude/admin-rebuild`)

- Removed 20 unused images (PNG originals already replaced by WebP, and files
  no page, script, stylesheet or stored setting referenced). `assets/` went from
  about 14.9 MB to 5.1 MB. `assets/repair-van-hero.png` stays because the stored
  repair page settings point to it.
- Removed dead code from `checkout.html` (an inline PayPal button that was never
  rendered; PayPal runs on `payment.html`) and unused variables in `shop.html`,
  `product.html` and `uw-toestel-verkopen.html`.
- Fixed three runtime crashes caused by missing imports: customer login
  (always 500), PayPal capture (payment taken but order not marked paid) and the
  admin trade-in inspection alert.
- Split `server.js` (2,062 → 619 lines) into `routes/admin-session.js`,
  `routes/public-catalog.js` and `routes/site-settings.js`, with no behaviour
  change (verified by running the old and new server against the same
  database and comparing responses and stored data).
- Formatted server code and tests with Prettier; CI now enforces it.
- Replaced three overlapping GitHub workflows, none of which ran on the live
  branch, with `ci.yml` (every PR, `main`, `claude/admin-rebuild`) and a daily
  `production-smoke.yml`.
- Added `README.md`, `.env.example` and `.gitignore`.

## Earlier cleanup (November 2026)

- Extracted the admin dashboard styles and code out of `admin/index.html` into
  `assets/homs-admin.css` and `assets/homs-admin.js`.
- Added the navy/blue admin visual layer and the admin asset checker.
- Enforced the phone-inspection checks before shipping a phone order.

## Still open

- Public HTML pages and admin assets are not Prettier-formatted yet; formatting
  them is a large whitespace-only change best done when no other admin work is
  in flight.
- `assets/homs-admin.js` (legacy admin, ~7,800 lines) shrinks as pages move to
  `admin/v2/`.
