# HOMS TECH

Website and back office for [homs-tech.nl](https://homs-tech.nl): phone repair,
refurbished phones, a shop for accessories and parts, and phone buyback
("Uw toestel verkopen"). One Node.js/Express server serves the public pages,
the JSON API and the admin dashboard, backed by PostgreSQL.

## Project layout

| Path                  | What it contains                                                                                                                              |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `server.js`           | App setup: middleware, static files, startup, and registration of every route module                                                          |
| `routes/`             | HTTP endpoints, one module per area. Each exports `registerXRoutes(app, deps)`                                                                |
| `utils/`              | Business logic without HTTP: pricing, sanitizers, payments, emails, database schema                                                           |
| `services/suppliers/` | Supplier stock lookups                                                                                                                        |
| `config/database.js`  | PostgreSQL pool and `queryWithConnectionRetry`                                                                                                |
| `*.html`              | Public pages (Dutch). Page data comes from `/api/site?view=…`                                                                                 |
| `assets/`             | Shared CSS, JavaScript and images for public pages and the legacy admin                                                                       |
| `admin/`              | Admin dashboard. `admin/index.html` + `admin/v2/` is the current dashboard; it embeds pages from `admin/legacy.html` that are not rebuilt yet |
| `test/`               | `node:test` suite (`npm test`)                                                                                                                |
| `scripts/`            | CI checks and the production smoke test                                                                                                       |
| `docs/`               | Design standard, email setup, partner API                                                                                                     |

Most site content (phones, shop products, buyback catalog, homepage texts,
contact details) is stored as JSON in the `site_settings` table and edited in
the admin dashboard, not in the HTML files.

## Running locally

Requirements: Node.js 24 and a PostgreSQL database.

```sh
npm ci
cp .env.example .env   # then fill in the values, see below
npm start              # http://localhost:3000
```

The server creates its tables on first start.

### Environment variables

| Variable                                                                         | Purpose                                                         |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `DATABASE_URL`                                                                   | PostgreSQL connection string (required)                         |
| `JWT_SECRET`                                                                     | Signs admin and customer session cookies (required)             |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD`                                               | Owner admin account                                             |
| `ADMIN_TOTP_SECRET`                                                              | Optional two-factor code for the owner login                    |
| `PORT`, `NODE_ENV`                                                               | Server port (default 3000); `production` enables secure cookies |
| `APP_URL`, `PUBLIC_BASE_URL`, `PUBLIC_SITE_URL`                                  | Public site address used in emails and payment redirects        |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL`                                            | Outgoing email (see `docs/RESEND-EMAIL-SETUP.md`)               |
| `RESEND_WEBHOOK_SECRET`, `RESEND_INBOUND_NOTIFY_EMAIL`                           | Incoming email webhook                                          |
| `ORDER_NOTIFICATION_EMAIL`, `REPAIR_REQUEST_EMAIL`, `BUYBACK_NOTIFICATION_EMAIL` | Where owner notifications go                                    |
| `MOLLIE_API_KEY`, `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_MODE`      | Payment providers (can also be set in the admin dashboard)      |
| `DHL_API_KEY`, `POSTNL_API_KEY`                                                  | Shipping labels                                                 |

Never commit `.env` or real keys.

## Tests and checks

```sh
npm test                              # full test suite
node scripts/check-local-assets.js    # every local CSS/JS link in the HTML exists
node scripts/check-admin-inline.js    # admin scripts and inline handlers
node scripts/smoke-production.js      # checks the live site
```

GitHub Actions runs `.github/workflows/ci.yml` on pushes to `main` and
`claude/admin-rebuild` and on every pull request: Prettier on server code and
tests, syntax checks, the asset checks, `npm audit` and the test suite.
`production-smoke.yml` checks the live site once a day and on demand.

## Deployment

The live site is hosted on Render and currently runs the code on the
`claude/admin-rebuild` branch (`main` is behind it). Static assets are cached by version query strings
(`?v=…`); bump the version in the HTML when you change a CSS or JS file.
