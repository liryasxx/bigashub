# Implementation status — foundation 0.1.0

This file updates the original design baseline, whose diagrams and full contract describe the intended complete system. The actual React application and Express backend now exist. User requirement: responsive behavior on phones, tablets and desktops like Qihon.

Implemented paths: /, /rice/:id, /cart, /login, /register, /account and /admin. The /orders screen explicitly states that purchase history is not available until checkout is implemented. The backend currently implements 16 operations in backend/openapi.yaml; the full 54-operation plan is retained separately in backend/openapi.design.yaml.

Actual modules: routes, controllers, services, repositories, middleware, request schemas and Prisma models. MVC, the singleton database client and the two pricing strategies run in actual HTTP flows. PricingRule has two abstract operations; RetailPricingRule and BulkPricingRule implement them, and PricingService composes them. CartService composes a cart repository and pricing service.

The local setup uses persistent PGlite PostgreSQL over a loopback socket, with PrismaPg and a shared database pool. Standard PostgreSQL is supported through a configured URL; native hosted-PostgreSQL deployment/concurrency has not yet been tested. The initial reviewed SQL retains CHECK/partial-index protections that Prisma cannot fully express. Historical coupon/payment reverse relations are modeled as lists, including where an index only makes *active* rows unique.

Remaining work: administrative catalog/category/coupon CRUD, checkout/idempotency, transactional stock/coupon reservation and release, payment attempts, real Maya calls, signature verification, event processing/reconciliation, actual orders, real AI calls/validation/fallback, production hosting and full rubric evidence. No empty/mocked provider response counts as that integration.

Responsive rules and PWA assets are implemented; browser and actual-device checks are pending because a browser-control route was unavailable during this build. See responsive-ui.md for exact acceptance tests. Catalog fallback from a network timeout still needs explicit cached-response age/source labeling as part of PWA verification, in addition to the existing navigator-offline banner.

Git/review evidence and the instructor's concept-approval status must reflect actual events. This source package is a development milestone, not a claim of a completed, defended final project.
