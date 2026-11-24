# Database and transaction design

The executable PostgreSQL draft is database/schema.sql. It is a design artifact, not an applied production migration. The implementation will map these relations to Prisma and create versioned migrations. UUIDs are application resource identifiers. All prices use PHP centavos, all stock uses integer grams, and the initial selling formats are 1, 5, 25 and 50 kg.

## Integrity boundaries

Database CHECK constraints enforce allowed enums, nonnegative amounts, exact order total arithmetic, stock reservations no greater than physical stock, positive quantities, valid selling weights and verified successful payment amounts. Foreign keys preserve historical references; a composite format/product foreign key blocks a format being attached to the wrong rice. Unique/partial indexes protect active reservations, active payment attempts, coupon use per order, sales movement and idempotency references.

Cross-row business rules remain service responsibilities in transactions: all item totals must equal the order subtotal; reservation grams must equal grouped order-item grams; the inventory reserved counter must agree with active reservations; coupon count limits must be enforced; histories must correspond to an allowed order transition. A row CHECK cannot guarantee these cross-table properties.

Both API and database validation matter. Translate constraint failures into documented 409/422 errors; never expose SQL or internal constraint names.

## Checkout transaction

1. Authenticate, verify CSRF/origin and validate a strict request. Capture a bounded cart version and canonical payload hash.
2. Insert/lock the customer/scope/idempotency-key row. Same key and payload returns the existing outcome; same key with a different payload is 409 IDEMPOTENCY_CONFLICT. Keep the key associated with the historical order for this project, rather than silently expiring it and enabling duplicates.
3. Lock cart and product rows in ascending product-ID order. Validate catalog/format state and the requested cart version. Limit total cart weight to 1,000 kg and calculate all amounts using bounded integer arithmetic.
4. Lock inventory rows in the same order. Sum grams across every format of each rice. Conditionally increase reserved_grams only if on_hand_grams - reserved_grams covers the request.
5. Lock the coupon row when present, then check date, spend and customer/global reserved+committed usage. Expired reservations are ignored only after their release has been committed consistently.
6. Create pending order, immutable item/price snapshots, inventory and coupon reservations, initial history, creating payment attempt, and idempotency link in one transaction.
7. Commit before making an external Maya call. Persist returned reference/URL in a short second transaction. On uncertain timeouts, mark the attempt uncertain and reconcile before permitting another payment attempt.

This lock order must also be followed by retry, cancellation, expiry and finalization paths to avoid deadlocks. Retry serialization failures a small bounded number of times; never retry a provider charge creation blindly.

## Pricing and historical values

Group by rice product before selecting a bulk tier. Compute base subtotal in centavos. The quantity tier yields a product-group discount rounded down once. Allocate that group's integer discount across its item rows in proportion to base amounts, then distribute leftover centavos in a stable pack-option-ID order; allocated discounts must sum exactly to the group discount. This prevents cart-line splitting from changing the result.

Coupon minimum spend uses merchandise subtotal after bulk discounts. Apply one coupon to merchandise only, cap it at eligible value, round its discount down once, then add the configured delivery fee. A percentage coupon stores basis points, so 500 means 5%. A fixed coupon stores centavos. Reject client-supplied monetary fields. Payment amounts are converted to/from the provider format using an explicit decimal parser/formatter, with no binary floating-point calculation.

## Payment finalization

Verify the signature with Maya's documented canonical signing procedure and timestamp tolerance. Keep received bytes in request memory for verification; persist only the redacted operational payload. Durably insert a stable unique provider event key, acknowledge, then retrieve authoritative payment status/amount/currency/reference from Maya outside a long transaction.

In a transaction, lock the order and associated inventory in the agreed order. Record the payment verification. A successful, matching payment for the current allocation consumes stock exactly once, commits coupon usage and records sale/history rows. A successful payment with unavailable stock or invalid pricing requires payment_review and an explicit admin resolution, not a false unpaid or fulfilled status. An additional successful payment for an already paid order is visible for review and never consumes stock twice.

Only the attempt whose reservation_generation still owns an active allocation may release that allocation on failure. Old failures cannot release the new retry's stock. Retry obtains a new generation and fresh reservations only after proving the old attempt cannot still capture payment. Cancelled orders require a new checkout; an expired order retry must pass pricing, coupon and stock revalidation. If its immutable amounts are no longer valid, reject ORDER_REQUOTE_REQUIRED and direct the customer to a new checkout.

Idempotent reconciliation uses this same finalizer. Worker leases and retry metadata in webhook_events support recovery if the server stops after acknowledgement. Timestamp/nonce are delivery properties, not the payment event's permanent identity.

## Lifecycle

| From | Allowed next state | Authority |
| --- | --- | --- |
| pending_payment | paid | Verified matching provider result with allocated stock |
| pending_payment | cancelled | Customer, after payment/cancellation safety checks |
| pending_payment | expired | Reservation expiry process |
| pending_payment, cancelled, expired | payment_review | Late verified success requiring review |
| expired | pending_payment | Safe retry with unchanged valid totals and fresh allocation |
| paid | processing | Administrator |
| processing | shipped | Administrator |
| shipped | delivered | Administrator |
| payment_review | paid | Administrator reconciliation after verified payment and safe allocation |

Every transition creates a status-history row in the same transaction. An admin cannot simply PATCH an order to paid. A payment_review order remains flagged until the reconciliation path proves a valid resolution. This project does not implement real refunds.

## Seed and reset design

Provide at least 20 distinct rice products across White, Brown, Red, Black and Glutinous categories; valid formats, stock and tiers; 3 coupons including percentage and fixed types; 1 admin and 2 customers with password hashes generated by the application. Clearly label all example prices and quantities as fictional seed data. Use stable SKU/code identifiers so seeding can safely upsert. Development reset requires an explicit non-production environment and a dedicated development/test database URL; never infer safety from a database name alone.

Reference: [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html).
