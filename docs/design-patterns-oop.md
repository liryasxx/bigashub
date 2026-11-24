# Patterns, OOP and request ownership

Design status only: the classes below are planned, not claimed as existing production code.

## MVC

Problem: a single file that handles HTTP, calculates prices and queries the database is hard to validate and explain. Express routes will only connect middleware and controller methods. Controllers parse validated input and format standard responses. Services implement business rules. Repositories/ORM models implement persistence; React components present server results.

Planned files: backend/src/routes/catalog.routes.js, controllers/catalog.controller.js, services/catalog.service.js, repositories/product.repository.js, and frontend/src/pages/ShopPage.jsx. A GET /api/v1/products request follows exactly that route/controller/service/repository chain before the UI renders it. Additional boundaries add files and indirection; the benefit is testability and a clear location for rules. A single route file with embedded SQL was rejected because it mixes responsibilities.

## Singleton database client — creational

Problem: creating a new database client for each request wastes connections. backend/src/config/database.js will initialize and export one client per server process; repositories receive that instance through their constructors. Test setup passes its dedicated test client. Pool settings and orderly shutdown belong in this module, not in route handlers.

The single instance is per process, not globally shared across machines. No customer-specific or request-specific state is stored in it. A pool per request was rejected; a global mutable service registry was also rejected because it hides dependencies.

## Strategy pricing — behavioral

Problem: retail and bulk pricing use the same inputs and return the same price-breakdown shape but follow different eligibility/calculation paths. backend/src/patterns/pricing/PricingRule.js defines the abstract contract. RetailPricingRule.js and BulkPricingRule.js extend it. PricingService owns an ordered list of these collaborators and selects a matching rule for each product's grouped cart weight.

The abstract operations are matches(context) and calculate(context). Direct base instantiation throws; a missing operation throws a clear unimplemented-contract error. Both subclasses are used through the same base contract. Shared validation and rounding helpers are reused without a deep class hierarchy. Retail returns no bulk discount; bulk selects the eligible configured tier and returns the correct grouped discount. Both paths must be exercised over the real quote/checkout API.

This requires more classes than a short conditional. It is justified by the assessed abstract-class/polymorphism requirement and keeps the two real pricing policies independently explainable. An unused second payment gateway was rejected: Maya alone meets the provider requirement, and an invented integration would not add real behavior.

## Composition and encapsulation

CheckoutService receives PricingService, InventoryService, CouponService, OrderRepository, IdempotencyRepository and MayaPaymentService. It owns their orchestration but does not inherit from them. Repositories share the caller's transaction context; services do not silently start independent nested transactions.

InventoryService exposes reservation/commit/release methods; routes cannot modify its counters directly. MayaPaymentService hides API authentication, request formatting and provider error mapping. AIService retrieves candidates, calls its provider adapter, validates output and hydrates product records. Secrets stay in backend configuration, not in objects serialized to HTTP.

## Class model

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
    PricingRule <|-- RetailPricingRule
    PricingRule <|-- BulkPricingRule
    PricingService o-- PricingRule
    CheckoutService o-- PricingService
```

## Evidence to add during implementation

Replace planned file paths with exact implemented paths, demonstrate a request through each pattern, show both pricing strategies in HTTP tests, and record one refactor with a concrete before/after behavior explanation. Record real review findings and the instructor-approved individual-project review arrangement. None of that evidence is fabricated at this milestone.
