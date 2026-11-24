# Architecture and checkout sequence

Design draft; no running application is claimed.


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


## Payment sequence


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

