# BigasHub — Bigasan React PWA

First working development build for Cy's individual ITPE101/ITE101 project.

React + Vite frontend, an actual Node.js/Express API, Prisma ORM and a persistent local PostgreSQL-compatible database. The interface adapts to phone, tablet and desktop widths. All displayed catalog data comes from the backend database. Standard hosted PostgreSQL can be configured through DATABASE_URL in a later deployment stage.

## Start on Windows

1. Install Node.js 22.12 or newer in the 22 or 24 LTS series. This build was checked with Node 24.22.3. Confirm `node -v` and `npm -v` work in a new terminal.
2. Extract this ZIP and open the **bigasan folder containing this package.json** in VS Code. Keep your earlier design-only folder separately if needed.
3. Select **Terminal → New Terminal** and run:

```sh
npm install
npm run dev
```

4. Wait for **BigasHub is ready**, then open [http://localhost:3001](http://localhost:3001).

The first start creates the local development database, schema, 20 rice products, five categories, 80 pack formats, bulk tiers, three coupons and three test accounts. You do not need a database account or Docker to try this stage. Keep one development server running at a time. Stop it with Ctrl+C before starting another.

If client generation was disabled by your npm settings, run `npm run db:generate`, then start again. If ports 3001 or 54329 are already used, set PORT and DEV_DB_PORT in a local .env file; PUBLIC_ORIGIN must match the browser's address.

## Test accounts

Development-only accounts, all with password **BigasanDemo!2026**:

| Email | Role |
| --- | --- |
| cy@bigasan.test | Customer |
| customer@bigasan.test | Second customer for isolation checks |
| admin@bigasan.test | Store administrator |

Or create your own customer through **Create an account**. These shared seed credentials are for development only. Production seeding with these accounts is blocked.

## Try the working features

- Browse, search, filter, sort and paginate the database-backed rice catalog.
- Open a rice, choose 1/5/25/50 kg formats and see a server-calculated quote.
- Sign in, add rice to your cart, change quantities, remove items and use eligible coupons.
- Sign out and sign in again, including with another browser, to verify that the same account's cart persists in the backend.
- Bulk pricing groups every format of the same rice: 25 kg and above gets the configured tier; 50 kg gets the next tier in the seed data. Discounts are integer PHP centavos, never browser-provided totals.
- Sign in as the administrator, open **Store inventory**, and record a stock adjustment with a reason. The backend checks roles, stock limits and audit records.
- Open [http://localhost:3001/api-docs](http://localhost:3001/api-docs) for the implemented API contract.

Sample prices/stock are illustrative project data, not current market quotes. A cart/quote does not reserve stock. The delivery fee is a proposed ₱50 per quote, pending final store policies.

## Current stage and next stages

| Component | Status |
| --- | --- |
| React responsive interface | Implemented; browser/device visual checks still pending |
| Express, Prisma, catalog and local persistence | Implemented and exercised through HTTP |
| Customer accounts, roles and database-backed sessions | Implemented |
| Server cart, shared-weight checks, bulk quotes and coupon validation | Implemented |
| Protected inventory read/adjustment and audit | Implemented |
| Public-catalog PWA cache, manifest, icons and update prompt | Generated in production build; actual installation/offline/update checks still pending |
| Admin product/category/coupon CRUD and dashboard | Next stages |
| Transactional checkout and stock/coupon reservations | Next stage |
| Order lifecycle and purchase history | Next stage |
| Maya hosted sandbox checkout, signed webhooks and reconciliation | Not integrated yet |
| Real AI API and grounded rice assistant | Not integrated yet |
| Public deployment and GitHub/review evidence | Pending |

Checkout is visibly unavailable in this build. No payment success or AI response is simulated. The full design contract remains in backend/openapi.design.yaml; backend/openapi.yaml covers implemented endpoints only. Original design documents are retained under docs and should be read with docs/implementation-status.md.

## Commands

| Command | Purpose |
| --- | --- |
| npm run dev | Starts Express with the Vite development frontend on one origin |
| npm test | Runs eight HTTP integration checks against an isolated PostgreSQL-compatible test database |
| npm run build | Builds React and generates the PWA assets |
| npm run db:generate | Regenerates Prisma client from the checked-in schema |
| npm run db:seed | Upserts development demo data without resetting existing accounts, carts or stock |
| npm start | Production mode; requires built frontend and real production configuration |

Tests run in memory using a separate loopback port 54331. They do not touch the persistent development database. An occupied test port must be freed first. The development database uses PGlite over a loopback PostgreSQL socket, allowing the same Prisma/pg data-access path as standard PostgreSQL. Its single underlying connection is not a substitute for final multi-client concurrency testing against hosted PostgreSQL.

## PWA verification

Run `npm run build` and serve that build over HTTPS when deployment is configured. Manifest, 192/512 px icons, service worker and the update-prompt component are included. Service workers are not enabled on the development server by default. An actual browser must verify installation, public API caching, offline labels and update behavior; a successful build alone does not prove these behaviors.

The service worker only runtime-caches successful public catalog GET requests. It excludes private carts, authentication, inventory, orders and all writes. Offline catalog information is visibly labeled when the device reports an offline connection. Live quote/cart mutations require connectivity. Do not store user data or provider credentials in the service worker or frontend.

## Configuration and persistence

A .env.example lists available settings. No .env file is needed for local startup. DATABASE_URL selects an existing standard PostgreSQL database; the schema must be initialized explicitly before connecting one. Automatic schema initialization is limited to the local embedded development database. Do not point DATABASE_URL at a production database while experimenting.

The local .data directory contains database files and a generated development session secret. It is ignored by Git and excluded from the ZIP. Keep it to preserve accounts and carts across restarts; it is not a source file. No reset command is supplied in this stage to avoid accidental deletion of work.

Production mode requires DATABASE_URL, a random SESSION_SECRET of at least 32 characters, an HTTPS PUBLIC_ORIGIN, prepared database schema and `npm run build`. Sessions are HttpOnly, expiring, SameSite=Lax and Secure in production. All browser mutations require CSRF validation; the frontend and API are served from the same origin. Production startup never silently creates a local database or known test accounts. Public deployment is not completed by this source download.

Keep future Maya/AI keys in backend environment settings. Do not paste private keys into chat, React source, screenshots or Git.

## Evidence and limitations

See docs/foundation-verification.md for actual checks and limitations. The source includes reproducible HTTP tests and a Postman collection with variable placeholders and assertions. This development milestone does not fulfill the entire final-project rubric yet. Instructor concept approval, deadline and the individual review arrangement have not been reported; preserve real review/contribution evidence as development proceeds.
