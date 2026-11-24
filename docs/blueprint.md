# Bigasan E-Commerce Project Blueprint

Prepared for Mark Cyrell Quinio · ITPE101 and ITE101 · 22 November 2026

Status: the student confirmed bigasan and mobile responsiveness like Qihon. The first React/Vite and Node/Express foundation now implements accounts, a database-backed catalog, a saved cart, bulk quotes and protected inventory. Eight HTTP integration tests and a production build passed. Maya, AI, transactional checkout, hosted deployment and browser/device checks remain pending. Instructor concept approval has not been reported. The current source is Bigasan_Starter_v0.1.zip.

## 1. Recommendation

Build a single-store online bigasan. Customers buy rice by kilo or sack, receive automatic bulk pricing, and pay through Maya Checkout Sandbox. An administrator manages rice, weight-based inventory, price tiers, coupons, and orders. A real AI API helps customers find products using the store's database.

Working name: **BigasHub**. This is a placeholder, with no claim about name availability.

Suggested project title: **BigasHub: An AI-Assisted Rice Ordering and Inventory Management PWA with Maya Sandbox Payments**.

Keep the first release to one store, customer and administrator roles, PHP currency, whole-kilogram purchase increments, and a configured local delivery fee. Delivery is fulfilled manually by the store. This scope supports a solo project while leaving room for all mandatory integrations and evidence. Every customer and administrator screen must adapt to mobile, tablet and desktop widths, including 320 px phones; use Qihon as a reference for responsive, installable behavior without assuming its branding or source code is being reused.

## 2. Instructor documents reviewed

| Source | What was established |
| --- | --- |
| [ITPE101_FINAL_PROJECT_INSTRUCTIONAL_DOCUMENT.docx](https://chatgpt.com/library?file_id=libfile_f661ca167c88819195b142695298ad73&account_id=personal), 27 pages | Four project levels, mandatory API and OOP requirements, security, deliverables, milestones, and the 100-point rubric. |
| [LAB ACT 10.pdf](https://chatgpt.com/library?file_id=libfile_f8da70dfcb048191a65dd6ffbcc29f2c&account_id=personal), 10 pages | ITE101 React PWA installation, manifest, offline API caching, service-worker update prompt, and verification requirements. This is a laboratory activity, not a separate final-project rubric. |

The student reports that this is an individual project and that the instructor suggested Maya. Use that scope. The ITPE101 document still contains group wording for peer review, contributions, and Git history, although its score summary labels the criteria individual. Record actual individual work and ask the instructor how to adapt peer review; do not invent collaborators, reviews, or contribution history.

The document requires an approved one-page concept statement and a design pack before implementation (B.3.2 L3-01, C.5). A bigasan is a proposed additional concept under B.3.1, so instructor approval is needed before implementing its business rules. The draft below makes that review concrete.

The PWA laboratory's own submission includes an independent-work rule and an automatic-zero rule for heavy generative-AI reliance. Its technical requirements inform this architecture; its checkpoint answers and screenshots should come from the student's own observations. A separate ITE101 final rubric was not found in the searches performed.

## 3. One-page concept statement draft

**Business and problem.** BigasHub is an online ordering system for a local rice retailer. Customers need to compare available rice, choose suitable quantities, understand bulk prices, and place orders without visiting the store first. The retailer needs to avoid selling more rice than is available when several customers buy different pack sizes of the same product.

**Customers.** Households and small food businesses browse rice by category, compare price per kilogram, choose packs, manage their cart, apply eligible coupons, provide delivery information, and pay through Maya's sandbox-hosted checkout. Customers can view only their own orders and cancel an unpaid order.

**Administrator.** The store operator maintains products, categories, selling formats, stock receipts and adjustments, bulk-pricing tiers, coupons, and order fulfillment. Stock adjustments require a reason and retain the actor, previous quantity, new quantity, and timestamp.

**Differentiated feature 1: shared weight inventory across selling formats.** A rice product can offer 1 kg, 5 kg, 25 kg, and 50 kg formats where configured. All formats consume the same product stock measured internally in grams. One 25 kg sack plus five 1 kg packs reserves 30,000 grams. A transaction must reject the purchase if insufficient unreserved stock remains. The first version assumes rice can be repacked; guaranteeing unopened branded sacks would require separate inventory and is outside this draft.

**Differentiated feature 2: automatic bulk pricing.** The backend groups the customer's requested weight by rice product, selects that product's eligible quantity tier, and calculates the bulk discount. Splitting the same rice into several cart lines cannot change its eligibility. Tier rules are administered separately from coupons. Prices and tier details are snapshotted into the order so later catalog changes do not rewrite a purchase.

**AI feature.** A customer can ask, for example, “Show rice options for 10 kg within my budget.” The backend retrieves active, available candidates, computes quotes using its pricing rules, and sends only necessary catalog information to a real AI provider. It validates returned IDs and renders names, prices, quantities, and availability from database records. Unsupported product claims are excluded. Provider failure falls back to ordinary search with a clear label.

**System boundary.** React PWA storefront and admin screens, Node.js/Express REST API, PostgreSQL database, Maya Checkout Sandbox, and one real AI provider. The system demonstrates test payments and manual local fulfillment. It does not process live payments or operate a multi-seller marketplace.

## 4. Mandatory requirements and planned evidence

| Area and source IDs | Planned implementation and evidence |
| --- | --- |
| Core system, L1-01–L1-13 | Registration and login; customer/admin permissions; searchable, filterable, sortable, paginated catalog; details; server-persisted cart; checkout; order history; Maya; product, inventory, coupon and order administration; dashboard. |
| Seed data, L1-13 | Repeatable development seed: at least 20 distinct product records, 5 categories, 1 admin, 2 customers, 3 coupons. Pack options do not substitute for the 20 products. Demonstration names, prices, and quantities are explicitly seed data. |
| Business integrity, L2-01–L2-09 | Percentage/fixed coupons, minimum spend, expiry and usage limits; server totals; atomic reservations and release; order transitions; verified, idempotent webhooks; reconciliation; payment retries and amount checks. |
| Differentiation, L3-01–L3-05 | Approved statement; shared weight inventory; bulk pricing; business-rules document; endpoint, UI flow, data changes and tests for each feature. |
| Real AI, L4-01–L4-10 | Backend-only provider call; database retrieval; structured schema validation; known product IDs; authoritative product fields; timeout/fallback; prompt constraints; rate and length limits; AI disclosure; documentation. |
| API, T-01–T-09 | Routes → controllers → services → repositories/models; /api/v1 resources; validation; standard responses; HTTP status codes; pagination; contract first; safe seed/reset commands. |
| Documentation/tests, T-10–T-15 and T-25 | OpenAPI 3, live Swagger UI, Postman/Bruno collection with at least 20 requests and assertions, negative cases, at least 6 automated HTTP integration tests against a test database, dated actual results. |
| Patterns/OOP, T-16–T-20 | MVC, Singleton database client, Strategy pricing; abstract PricingRule with two abstract operations and two working subclasses; composed CheckoutService; encapsulated state. |
| Design, T-21–T-24 | Architecture, checkout sequence, ERD, class model and an OpenAPI contract consumed by the frontend. This blueprint is a starting point; the complete OpenAPI file remains a design-stage task. |
| Review/history, T-26–T-28 | Incremental Git commits, documented refactor and substantive review findings. Confirm the permitted individual-project review arrangement with the instructor. |
| Security, S-01–S-14 | Hashed passwords, expiring sessions, server roles, validated input, ORM/parameterized queries, secret configuration, verified payment events, origin controls, headers/rate limits, safe errors, untrusted AI handling, dependency audit and HTTPS. |
| ITE101 PWA lab | React + Vite + vite-plugin-pwa; valid manifest and 192/512 PNG icons; installable standalone app; offline shell and cached public API data; useRegisterSW update prompt; built-app DevTools checks. |

Required submission also includes source and lockfiles, README, database and architecture documentation, business rules, payment and AI documentation, test results, review/refactor record, actual contribution statement, deployed frontend/API URLs, and a backup demo recording (C.1–C.4).

## 5. Architecture

| Layer | Proposed choice | Responsibility |
| --- | --- | --- |
| Frontend | React, Vite, React Router, JavaScript, Context | Customer/admin screens, forms, navigation, API consumption and presentation. |
| PWA | vite-plugin-pwa and Workbox | Installation, app-shell/public-catalog caching, offline indicator and update prompt. |
| API | Current supported Node.js LTS and Express | Authentication, roles, validation, business rules, Maya and AI requests. Versions will be verified and pinned during setup. |
| Persistence | PostgreSQL with Prisma ORM | Relationships, constraints, transactions, stock, carts, orders, payment attempts and event history. |
| Authentication | Express sessions in PostgreSQL | HttpOnly cookie, production Secure flag, expiry, role checks, CSRF protection for writes. |
| Payments | Maya Checkout Sandbox | Hosted test checkout, signed payment notifications and server-side status retrieval. |
| AI | Gemini API, proposed | One grounded rice-discovery feature; model selected from current account availability during integration. No free quota is assumed. |
| Verification | Supertest + a test runner; Postman or Bruno; Swagger UI | HTTP tests, executable API collection and browsable contract. |

```mermaid
flowchart TD
    subgraph Client["Customer or admin device"]
        UI["React PWA"]
        Cache["Public offline cache"]
        UI <--> Cache
    end
    UI -->|"HTTPS /api/v1"| API["Express API"]
    API --> DB["PostgreSQL"]
    API -->|"Create and retrieve payments"| Maya["Maya Sandbox"]
    Maya -->|"Signed webhook"| API
    UI -->|"Hosted checkout navigation"| Maya
    API -->|"Catalog candidates only"| AI["Real AI provider"]
```

The browser is untrusted. It sends product IDs, format IDs, counts, coupon codes and delivery details. It cannot set authoritative prices, roles, payment state, stock, or totals. Only Express accesses the application database and provider credentials.

Use one repository with frontend/, backend/, docs/, and postman/ folders following C.3. Do not add a second implementation of the backend in frontend code or call a database service directly from React.

Proposed deployment follows the instructor's topology: static React hosting, a host that runs an actual Node/Express service, and hosted PostgreSQL. Exact providers and costs remain undecided. During development, Vite proxies /api to Express. In production, prefer a same-origin /api reverse proxy so session cookies work consistently; verify proxy headers, CSRF/origin checks and HTTPS end to end. Public webhook ingress reaches Express directly. The current Sites server runtime is a Worker runtime, so it must not replace the required Node/Express backend without instructor approval.

## 6. Initial data model

| Table/group | Important fields and constraints |
| --- | --- |
| users, sessions | Unique normalized email, password hash, customer/admin role; expiring server sessions. |
| categories | Unique slug, active state; seed at least 5 meaningful rice categories. |
| products | Category, unique SKU/slug, name, description, image URL, base price per kg in centavos, active state. |
| pack_options | Product, label, positive weight_grams, active state; one configured selling format per product/weight combination. |
| inventory | One row per product; on_hand_grams and reserved_grams; 0 ≤ reserved ≤ on_hand. |
| stock_movements | Product, gram delta, before/after values, reason, actor, timestamp and reference. |
| price_tiers | Product, minimum grams, discount basis points, active state; unique threshold per product. |
| carts, cart_items | One active customer cart; product/format/count; positive counts; unique cart/format combination. |
| coupons, coupon_redemptions | Unique code, type/value, expiry, minimum spend, total/per-user limits; pending usage reservations and committed redemptions tied to orders. |
| orders, order_items | Customer, status, shipping snapshot, integer money totals; item name, weight, price and tier snapshots. |
| inventory_reservations | Order/product/grams, expiry, active/committed/released state; transitions protected against repeated processing. |
| payment_attempts | Order, provider, unique external checkout/payment reference where present, attempt state, amount and currency. Multiple attempts may belong to one order. |
| webhook_events | Unique provider event key, verified receipt, processing state, retry metadata and redacted operational information. |
| order_status_history | Order, previous/next status, actor, reason and timestamp. |
| idempotency_requests | Unique customer/key pair, request hash, order reference and outcome; same key with a different payload is rejected. |

Store weight as integer grams and money as integer PHP centavos. Initially accept only whole-kilogram formats. Display kg and pesos by formatting stored values. Do not use floating-point money or store separate independent stock totals for each pack.

```mermaid
erDiagram
    CATEGORY ||--o{ PRODUCT : groups
    PRODUCT ||--o{ PACK_OPTION : offers
    PRODUCT ||--|| INVENTORY : tracks
    PRODUCT ||--o{ PRICE_TIER : prices
    USER ||--o{ ORDER : places
    ORDER ||--|{ ORDER_ITEM : contains
    PACK_OPTION ||--o{ ORDER_ITEM : snapshots
    ORDER ||--o{ INVENTORY_RESERVATION : reserves
    PRODUCT ||--o{ INVENTORY_RESERVATION : allocates
    ORDER ||--o{ PAYMENT_ATTEMPT : attempts
    PAYMENT_ATTEMPT ||--o{ WEBHOOK_EVENT : receives
```

This ERD is a core relationship sketch. The implementation-stage ERD must include all actual tables, fields, keys and indexes.

## 7. Business rules to approve

1. **Shared stock:** sum requested grams by product across all pack formats. Lock/update affected inventory rows in a consistent product-ID order. Reserve only when available grams cover the entire request. Commit the cart snapshot, order and reservations together.
2. **Bulk eligibility:** total grams per product determine its best active tier. Illustrative seed tiers might offer a discount from 25 kg and a larger discount from 50 kg. These are proposed demo policies, not current rice market prices.
3. **Pricing order:** base merchandise subtotal → bulk discount → one eligible coupon → configured delivery fee. Show the components separately. Minimum-spend eligibility uses the merchandise subtotal after bulk pricing. Cap discounts at eligible merchandise value.
4. **Rounding:** use integer arithmetic; compute base merchandise values in centavos and round each discount down to a whole centavo once per documented calculation group. Preserve the calculation snapshot on the order. Establish expected values in tests before implementing the calculation.
5. **Stock accounting:** reserve by increasing reserved_grams. Verified payment decreases both on_hand_grams and reserved_grams by the allocated grams. Failure/expiry releases reserved_grams once. Repeated events cannot repeat either action.
6. **Coupons:** reserve usage capacity at checkout in the same transaction as the order. Verified payment commits usage; failed/expired/cancelled checkout releases it. Two checkouts cannot claim the final coupon use.
7. **Cart versus checkout:** a cart is not a reservation. Revalidate stock, formats, price tiers, coupons and delivery information at checkout and before retrying payment.
8. **Catalog changes:** deactivate products/formats instead of breaking historic order references. Manual stock changes cannot reduce physical stock below outstanding reservations.
9. **Payment authority:** the return URL alone cannot mark an order paid. A verified event or explicit backend reconciliation must confirm provider status, amount, PHP currency and the expected merchant/order/payment reference.
10. **Late payment:** if payment succeeds after stock was released, attempt to allocate stock transactionally. If unavailable, retain the actual successful payment record, flag payment_review, alert the admin and do not silently oversell or mark fulfillment ready. No real refund processing is in scope.
11. **Cancellation:** only an unpaid order can be customer-cancelled. Paid orders cannot be moved backward by a failure notification from an older payment attempt.

## 8. Order and payment flow

Normal order lifecycle: pending_payment → paid → processing → shipped → delivered. Pending orders can become cancelled or expired. A verified successful payment that cannot safely allocate stock enters payment_review. Document the allowed recovery transition before implementation; never use arbitrary status edits.

```mermaid
sequenceDiagram
    participant UI as React PWA
    participant API as Express API
    participant DB as PostgreSQL
    participant Maya as Maya Sandbox
    UI->>API: Checkout with idempotency key
    API->>DB: Transaction: price, reserve, create pending order
    DB-->>API: Stored order and reservations
    API->>Maya: Create hosted checkout
    Maya-->>API: Checkout reference and URL
    API->>DB: Persist payment attempt
    API-->>UI: Order ID and checkout URL
    UI->>Maya: Complete sandbox checkout
    Maya->>API: Signed webhook
    API->>API: Validate timestamp and provider signature
    API->>DB: Durably insert unique event
    API-->>Maya: Acknowledge accepted event
    API->>Maya: Retrieve authoritative payment
    Maya-->>API: Status, amount and currency
    API->>DB: Transaction: finalize payment, stock and history
    UI->>API: Read order status
    alt Webhook was missed
        UI->>API: Request reconciliation after return
        API->>Maya: Retrieve payment status
        API->>DB: Apply same idempotent finalization
    end
```

External calls stay outside long database transactions. If checkout creation times out after Maya may have accepted it, record an uncertain attempt and reconcile using supported provider references before blindly creating another checkout. Payment retries must revalidate/reserve inventory and coupon usage and must not create a second order for the original idempotency key.

Maya-specific verification must follow Maya's current signature specification. Preserve the received body, parse carefully, and apply its documented signing-input procedure rather than copying a different gateway's raw-body HMAC example. The current documentation describes RSA-SHA256, signature/timestamp headers and two verification keys. Idempotency must use a stable provider event identity, or documented payment ID/status identity if no independent event ID exists; delivery timestamp and nonce are not stable business event IDs.

After signature verification, persist events before acknowledging them. An in-process worker can process durable pending events with bounded retries, including recovery on startup. Reconciliation remains available when a webhook or worker run is missed. Invalid signatures produce 401 and do not change an order. Demonstrate real sandbox notifications; development fixtures cannot substitute for the live integration.

## 9. API planning inventory

These routes are proposed, not implemented. Write the full OpenAPI 3 draft before coding, with auth, request/response schemas, errors and examples for every operation.

| Module | Proposed endpoints |
| --- | --- |
| Authentication | POST /api/v1/auth/register; POST /api/v1/auth/login; POST /api/v1/auth/logout; GET /api/v1/auth/me; GET /api/v1/auth/csrf |
| Catalog | GET /api/v1/categories; GET /api/v1/products; GET /api/v1/products/:id |
| Rice quotes | POST /api/v1/quotes, accepting format IDs, counts and optional coupon; returns authoritative grouped weight, prices and discounts without reserving stock |
| Cart | GET /api/v1/cart; POST /api/v1/cart/items; PATCH /api/v1/cart/items/:id; DELETE /api/v1/cart/items/:id |
| Orders | POST /api/v1/checkout; GET /api/v1/orders; GET /api/v1/orders/:id; POST /api/v1/orders/:id/cancel; POST /api/v1/orders/:id/payment-attempts; POST /api/v1/orders/:id/reconcile |
| Payments | POST /api/v1/webhooks/maya, provider-authenticated rather than customer-session-authenticated |
| AI | POST /api/v1/ai/recommendations |
| Admin catalog | CRUD /api/v1/admin/products and /api/v1/admin/categories; manage product pack formats and price tiers through documented collection endpoints |
| Admin operations | GET /api/v1/admin/dashboard; inventory listing and POST stock-adjustments; coupon CRUD; order list/detail; explicit order transitions; payment reconciliation and event inspection |
| Operations/docs | GET /health; Swagger UI at /api-docs |

Use success envelopes with success, data and optional meta. Error envelopes contain success:false, an error code/message/details object and requestId. Use 401 for unauthenticated, 403 for forbidden, 404 for absent records, 409 for stock/state/idempotency conflicts, 422 for invalid input or coupon rules, and 429 for rate limiting. A 204 deletion response has no body. All list endpoints have bounded pagination and whitelisted sorting/filtering.

## 10. Patterns and OOP plan

| Requirement | Actual planned use |
| --- | --- |
| MVC | React views consume API controllers; controllers delegate business behavior to services and persistence to repositories/models. Route files only compose routers and middleware. |
| Singleton, creational | One initialized ORM/database client per server process, injected into repositories. Test setup can supply a separate test client. |
| Strategy, behavioral | PricingService selects RetailPricingRule or BulkPricingRule for a product's ordered weight. Both are used in real quotes and checkout. |
| Abstract class | PricingRule cannot be instantiated directly and requires two operations: matches(context) and calculate(context). Concrete retail/bulk subclasses implement both; shared validation/rounding helpers belong on the base or shared utility as appropriate. |
| Composition | CheckoutService has PricingService, InventoryService, CouponService, OrderRepository and MayaPaymentService collaborators. It does not inherit their responsibilities. |

```mermaid
classDiagram
    class PricingRule {
        <<abstract>>
        +matches(context)
        +calculate(context)
    }
    class RetailPricingRule
    class BulkPricingRule
    class PricingService
    class CheckoutService
    class InventoryService
    PricingRule <|-- RetailPricingRule
    PricingRule <|-- BulkPricingRule
    PricingService o-- PricingRule
    CheckoutService o-- PricingService
    CheckoutService o-- InventoryService
```

For each pattern, document the concrete problem, exact files/classes, collaborators, live request trace, trade-offs and a rejected alternative. Both subclasses need meaningful execution and test evidence. A single payment gateway satisfies the payment requirement; do not implement an unused second gateway solely to create an inheritance example.

## 11. AI and PWA behavior

The proposed AI flow is: validate bounded request → retrieve catalog candidates → compute available quantity and pricing through services → ask the real provider for structured product IDs/reasons → validate schema and candidate IDs → rehydrate authoritative product fields → return labeled recommendations. Treat user prompts and catalog text as untrusted data. Exclude identity, addresses, sessions and provider secrets from prompts. Keep budgets, inventory checks and all calculations in application code.

Use configurable timeout, input/output limits and per-user/IP rate limits. Define and test a fallback search result that explicitly states AI was unavailable. Do not describe fallback results as a successful AI call. Select and verify a supported model, structured-output mechanism and quota when integrating the student's account.

Cache the app shell, product images and only public successful GET catalog responses. Use NetworkFirst for public catalog data and a visible offline/stale-data indicator. Offline users can view previously cached rice information; checkout, login, payment, live AI and admin mutations require a connection. Do not replay payment/order POST requests from a service-worker queue. Do not cache sessions, customer orders, admin data or webhook traffic. Clear any user-specific local UI state on logout.

Configure a manifest, real PNG icons at 192 and 512 px with the requested maskable purpose, and a useRegisterSW update prompt. Revalidate all prices and stock when the connection returns. Verify installation, cached API rendering and the update lifecycle against a production build/preview, not just a development server.

### Responsive interface acceptance criteria

- Verify representative layouts at 320, 390, 768, 1024 and 1440 CSS pixels; preserve portrait and landscape usability and browser zoom/reflow.
- No page-level horizontal scrolling. Product and order grids collapse; admin tables use stacked records on phones with the same available actions.
- Use a compact mobile header and bottom navigation with safe-area padding; desktop navigation expands. Keep focused controls and checkout actions visible above the software keyboard and browser chrome.
- Keep primary touch controls at least 44 by 44 CSS pixels with space between quantity controls. Use persistent labels, appropriate mobile keyboard types and inline validation.
- Product pages, carts and checkout become single-column on narrow screens. Desktop checkout can place its order summary beside the form. Keep totals visible without covering fields or error messages.
- Give dialogs a bounded height and scrollable body; support focus management, Escape and visible close controls. Drawers must not trap page content offscreen.
- Test catalog, format selection, cart editing, login, checkout, order status, AI fallback and admin inventory operations on a real phone as well as desktop. Record observations only after actually testing.
- Mobile responsive layout and PWA installation are distinct requirements. Verify both. Offline catalog data never authorizes checkout or implies current stock.

## 12. Development stages and completion checks

| Stage | Work | Check before moving on |
| --- | --- | --- |
| 1. Concept and requirements | Confirm bigasan scope, deadline and individual review arrangement; submit the one-page concept for instructor approval. | Approved concept and two written business rules. |
| 2. Design pack | Complete schema/ERD, architecture and payment sequence, class model, OpenAPI draft, requirement map and test plan. | Frontend/API contract and integrity rules reviewable before implementation. |
| 3. Foundation | Create repository, React/Vite frontend, Express layering, ORM migrations, repeatable seed and environment examples. | Frontend reaches a real API and test database; no secrets in source. |
| 4. Accounts and catalog | Sessions, roles, validation, catalog and admin CRUD. | Customer/admin access tests and seed minimums pass. |
| 5. Rice rules and cart | Formats, shared grams, bulk tiers, quote API, persisted cart and coupons. | Mixed-pack inventory and tier-boundary tests pass. |
| 6. Checkout integrity | Transactions, stock/coupon reservations, order state machine and request idempotency. | Concurrent last-stock and duplicate-checkout tests pass. |
| 7. Maya sandbox | Hosted checkout, real signed webhook, amount/currency verification, durable processing, retries and reconciliation. | Successful, failed, invalid-signature, repeated-event and missed-webhook cases demonstrated. |
| 8. Real AI | Provider access, candidate retrieval, structured output validation, rate limits and fallback. | One real successful call plus unknown-ID, malformed-output and timeout cases. |
| 9. PWA | Manifest/icons, public cache, offline UI and update prompt. | Installation and built-app offline/update checks observed on desktop and phone. |
| 10. Deployment and defense | HTTPS frontend/API, database, environment configuration, docs/collection, real test results and recording. | Fresh setup from README, deployed purchase/admin/AI flow and explainable code. |

These are stages, not promised calendar dates. The deadline has not been provided.

## 13. Initial verification plan

At minimum, implement the six automated HTTP integration cases required by T-14: authentication, role enforcement, checkout pricing, stock conflict, invalid webhook signature, and AI fallback. Expand with business-specific and payment-integrity cases where needed:

| Case | Expected evidence |
| --- | --- |
| Mixed formats | A 25 kg format plus five 1 kg formats reserves exactly 30,000 g from one product. |
| Concurrent inventory | Competing checkouts for the last stock yield one allocation and one 409; reserved stock never exceeds physical stock. |
| Bulk boundaries | Just below/at a configured tier threshold yields the correct price. Splitting cart lines does not alter it. |
| Client tampering | Submitted price/discount/total cannot change the server calculation. |
| Coupons | Expired/ineligible coupons fail with specific 422 codes; final-use concurrency does not exceed the limit. |
| Duplicate checkout | Same customer/key/payload returns the same order; changed payload with the same key returns 409. |
| Webhook safety | Missing/altered signature returns 401; duplicate valid events cannot double-finalize stock or payments. |
| Amount mismatch | A retrieved payment with different amount/currency is flagged and cannot mark the order paid. |
| Payment recovery | Reconciliation recovers a missed webhook using the same idempotent finalization path. |
| Late/old events | Late success after release and an older failed attempt cannot silently corrupt stock or paid status. |
| AI grounding | Unknown product IDs are rejected; displayed catalog fields come from the database. |
| AI failure | Timeout, rate limit or invalid JSON produces the documented response/fallback with no secret or raw error. |
| PWA boundaries | Previously loaded public data renders offline; private data is absent from the service-worker cache and checkout requires a connection. |

Record actual output and dates as work is completed. All current cases are planned, not run.

## 14. External documentation checked

Official documentation accessed on 22 November 2026. Recheck exact provider contracts and supported package/model versions during implementation.

- [Maya Checkout overview and sandbox environment](https://developers.maya.ph/reference/about-maya-checkout)
- [Maya sandbox credentials and test cards](https://developers.maya.ph/reference/sandbox-credentials-and-cards)
- [Maya webhook security](https://developers.maya.ph/reference/webhook-security)
- [Gemini structured output documentation](https://aistudio.google.com/docs/structured-output)
- [Vite PWA guide](https://vite-pwa-org.netlify.app/guide/)
- [Vite PWA React integration](https://vite-pwa-org.netlify.app/frameworks/react)
- [Vite PWA update prompt](https://vite-pwa-org.netlify.app/guide/prompt-for-update)
- [Prisma transactions](https://www.prisma.io/docs/orm/fundamentals/transactions)

Shared Maya test credentials are available for initial exploration, but shared merchant configuration may interfere with controlled webhook testing. Prefer isolated sandbox credentials when available and verify real signed callback delivery early. No credentials have been copied into this blueprint.

## 15. Outstanding decisions

- Instructor concept approval; the student has confirmed bigasan as the chosen concept.
- Submission/defense deadline, section and any separate ITE101 final rubric.
- Instructor-approved review evidence for an individual project.
- Actual store name/catalog, allowed pack sizes, bulk tiers, coupon stacking policy, delivery area and delivery fee.
- Database/hosting accounts and a real AI API account; isolated Maya sandbox access where available. Configure keys through environment settings rather than chat or source code.

Completed deliverables: Bigasan_Design_Pack.zip and Bigasan_Starter_v0.1.zip. The starter includes 16 implemented API operations, 24 Postman requests, an eight-case HTTP suite and a clean-install guide. The full planned contract remains separate. Next: verify the running interface on the student’s PC/phone, then complete administrative catalog functions and transactional checkout before Maya and AI integration. Instructor topic approval remains a submission requirement; no approval is claimed.
