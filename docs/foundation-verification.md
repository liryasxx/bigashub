# Foundation verification

Validation date: 22 November 2026. Runtime: Node.js 24.22.3 on Linux. Windows-specific execution and phone/browser visual behavior have not been observed yet.

## Actual evidence

- A clean copy, excluding dependencies, build output and development data, installed with `npm ci`; the postinstall generated Prisma Client successfully.
- Eight automated HTTP integration tests run against an isolated in-memory PostgreSQL-compatible database. They cover the catalog, authentication/password hashing/session rotation, CSRF/origin checks, server pricing and tampering rejection, coupon/stock failures, cart persistence and customer isolation, admin authorization and audited inventory changes, and private-cache/error boundaries.
- Production Vite/PWA build generated the frontend bundle, manifest, service worker and precache assets.
- HTTP startup smoke checks returned the React HTML, transformed entry module, database-backed catalog, Swagger UI and SPA navigation fallback.
- The dependency audit reported zero known vulnerabilities after updating direct packages and pinning patched transitive versions. The overrides target glob/minimatch and Effect without changing to Prisma's release-candidate major version. The lockfile records the tested versions.
- Request/response examples and the initial SQL design were previously validated separately; those historical design reports are retained under docs. They are not additional application HTTP test results.

See http-test-output.txt, build-output.txt, dependency-audit.json and startup-verification.json for recorded outcomes. The Postman collection includes 24 sequenced implemented/negative requests with assertions, but has not been executed in the Postman application itself.

## Limits and next checks

No screenshot or browser automation was available for this build. Confirm actual reflow, touch controls, keyboard-open forms, dialogs, private-cache exclusions, PWA installation and update lifecycle on real desktop/mobile browsers using responsive-ui.md. The stylesheet targets 320 px through desktop widths; CSS and a passing bundle do not prove visual behavior.

PGlite is an actual PostgreSQL engine running in WebAssembly with a single underlying connection. The application uses Prisma/pg over a loopback socket so the production data-access path remains PostgreSQL-based. Multi-connection stock/payment concurrency must still be tested against standard hosted PostgreSQL when transactional checkout is implemented.

Maya sandbox checkout, signed payment events/reconciliation, actual orders and a real AI call are not part of this foundation. The required invalid-signature and AI-fallback tests are pending those integrations. Production hosting, full catalog/coupon administration, real Git/review evidence and remaining rubric deliverables are also pending.

## Findings corrected during this build

1. Prisma introspection treated certain historical payment/coupon relations as one-to-one because only active records were uniquely indexed. The model now preserves list-valued history while SQL retains the active-row constraints.
2. Cart quantity changes serialize through a locked cart row; all pack sizes are regrouped and repriced before persistence. Unknown price/role/total fields fail strict validation.
3. Discount allocation uses exact integer division with BigInt for intermediate products, then distributes leftover centavos in a stable format-ID order.
4. HTTP tests obtain a CSRF token before constructing the first authenticated request, and re-acquire it after session rotation. No protection was weakened to make a test pass.
5. Vulnerable direct/transitive dependencies were upgraded or overridden to patched compatible versions, then checked with clean installation and build/tests.

These are implementation/self-review findings, not an invented external peer review. Follow the instructor's individual-project review arrangement before claiming that criterion complete.
