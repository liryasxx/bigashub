# Verification plan and current limits

Current results are only design checks: OpenAPI schema validation, example schema validation, PostgreSQL DDL application and integrity-guard checks. Machine-readable results are beside this file. No application HTTP, sandbox payment, AI, browser or real-phone result is claimed.

## Planned HTTP integration checks

Tests must call Express over HTTP against a dedicated PostgreSQL test database. Use repeatable setup/cleanup and one documented test command. Mocks may exercise failure handling; a mock is not evidence of a real Maya/AI integration.

| ID | Case | Expected result | Status |
| --- | --- | --- | --- |
| API-01 | Register/login, duplicate email, invalid credentials and expiring/tampered session | Correct 201/200, 409 and generic 401; password hashes only | Planned |
| API-02 | Customer on every administrator route | 403; anonymous access is 401; no mutation | Planned |
| API-03 | CSRF missing/incorrect and unlisted origin | 403; no mutation | Planned |
| API-04 | Product search/category/price range/sort/pagination | Database-consistent results and metadata; inactive records hidden | Planned |
| API-05 | Price/discount/role/payment-status fields injected into a strict request | 422; no authoritative state change | Planned |
| API-06 | 25 kg sack plus five 1 kg packs of the same rice | One grouped 30,000 g allocation and correct bulk quote | Planned |
| API-07 | Below/at/above bulk tier and split line variants | Correct integer calculation independent of cart splitting | Planned |
| API-08 | Coupon expired, exhausted, below minimum and per-user limit | Specific 422 codes; correct totals unchanged | Planned |
| API-09 | Two separate API clients claim last stock or coupon use | Exactly one eligible allocation; other 409/422; no oversell or overuse | Planned |
| API-10 | Same checkout idempotency key/payload; then different payload | Same original order; changed payload returns 409 | Planned |
| API-11 | Another customer reads/cancels/reconciles an order | 404 or documented 403; no disclosure/mutation | Planned |
| API-12 | Paid-order cancel or skipped fulfillment transition | 409; history unchanged | Planned |
| API-13 | Missing or altered Maya signature | 401; order and inventory unchanged | Planned |
| API-14 | Genuine signed sandbox event repeated | One payment finalization, one stock sale and one transition | Planned |
| API-15 | Payment verification amount/currency/reference mismatch | Flag for review; no false paid state | Planned |
| API-16 | Failed/expired payment followed by safe retry | Release once, reserve new generation, no duplicate order | Planned |
| API-17 | Old failure arrives after a new attempt/success | New allocation and paid status remain intact | Planned |
| API-18 | Missed webhook and server restart after event receipt | Reconciliation/durable event processing safely recovers | Planned |
| API-19 | Late success after stock release, with and without enough stock | Safe reallocation or explicit payment_review; no hidden oversell | Planned |
| API-20 | Real AI request with budget/weight query | Valid product IDs, real database values and AI disclosure | Planned |
| API-21 | Unknown IDs, invalid JSON, timeout, rate limit, injected instructions | Validated rejection/fallback, bounded use, no raw provider error | Planned |
| API-22 | Audited stock change below active reservations | 409 and no partial audit/stock update | Planned |
| API-23 | Dashboard versus paid orders, inventory and history | Figures reconcile exactly with stored records | Planned |

## Responsive and PWA checks

Use the full screen checklist in responsive-ui.md. Minimum representative widths: 320, 390, 768, 1024 and 1440 CSS px. Include physical-phone portrait/landscape observations, keyboard-open forms, dialog scrolling, touch controls, admin card layouts, text zoom and keyboard-only navigation. Browser checks must observe actual rendered behavior; stylesheet inspection alone is insufficient.

Verify manifest/icon validity, standalone installation, built-app service-worker registration, public API caching, offline labels, reconnect revalidation, private-cache exclusions and a user-controlled update prompt. Offline checkout must remain unavailable. Record device/browser, date, steps, expected/actual result and evidence without capturing secrets or personal payment information.

## Evidence record template

| Test ID | Environment/device | Date | Expected | Actual | Result/evidence |
| --- | --- | --- | --- | --- | --- |
| To be populated after execution | | | | | |

Before defense: run a clean setup from README, the required 20+ request collection and HTTP suite, dependency audit, real Maya sandbox flow and AI success/failure flow against deployed HTTPS endpoints. Retain actual output and a backup demo recording. Solo-project code review evidence must follow the instructor's guidance.
