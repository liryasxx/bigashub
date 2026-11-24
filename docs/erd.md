# Database relationship diagrams

Read these parts together with schema.sql, which is authoritative for fields, keys, checks and indexes. Shared entity names denote the same table across diagrams. Application-level cross-row invariants are explained in database.md.

## Rice catalog and stock

```mermaid
erDiagram
    direction TB
    CATEGORIES ||--o{ PRODUCTS : groups
    PRODUCTS ||--o{ PACK_OPTIONS : offers
    PRODUCTS ||--|| INVENTORY : tracks
    PRODUCTS ||--o{ PRICE_TIERS : prices
    PRODUCTS ||--o{ STOCK_MOVEMENTS : audits
```

## Shopping and historical items

```mermaid
erDiagram
    direction TB
    USERS ||--o| CARTS : owns
    CARTS ||--o{ CART_ITEMS : contains
    PACK_OPTIONS ||--o{ CART_ITEMS : selects
    USERS ||--o{ ORDERS : places
    ORDERS ||--|{ ORDER_ITEMS : snapshots
    PACK_OPTIONS ||--o{ ORDER_ITEMS : references
```

## Allocation and payment

```mermaid
erDiagram
    direction TB
    ORDERS ||--o{ INVENTORY_RESERVATIONS : allocates
    PRODUCTS ||--o{ INVENTORY_RESERVATIONS : reserves
    ORDERS ||--o{ PAYMENT_ATTEMPTS : attempts
    PAYMENT_ATTEMPTS |o--o{ WEBHOOK_EVENTS : receives
```

## Coupons and history

```mermaid
erDiagram
    direction TB
    COUPONS ||--o{ COUPON_REDEMPTIONS : authorizes
    ORDERS ||--o{ COUPON_REDEMPTIONS : uses
    USERS ||--o{ COUPON_REDEMPTIONS : redeems
    ORDERS ||--o{ ORDER_STATUS_HISTORY : records
    ORDERS |o--o{ IDEMPOTENCY_REQUESTS : resolves
    USERS ||--o{ IDEMPOTENCY_REQUESTS : scopes
```

Sessions use the Express session store shape; their user association is in the session JSON, not a database foreign key. An unresolved webhook may have a null payment_attempt_id until reconciliation matches it. Stock movement actor/order references and history actor/payment references are nullable where the corresponding operation is performed by the system.

## Data dictionary

The table below lists the full column inventory. Types, nullability and constraints are defined in schema.sql.

| Table | Columns |
| --- | --- |
| users | id, email, password_hash, display_name, role, created_at, updated_at |
| sessions | sid, sess, expire |
| categories | id, name, slug, active |
| products | id, category_id, sku, slug, name, description, image_url, base_price_centavos_per_kg, active, version, created_at, updated_at |
| pack_options | id, product_id, label, weight_grams, active |
| inventory | product_id, on_hand_grams, reserved_grams, updated_at |
| price_tiers | id, product_id, min_weight_grams, discount_bps, active |
| carts | id, user_id, version, updated_at |
| cart_items | id, cart_id, product_id, pack_option_id, quantity |
| coupons | id, code, type, value, min_spend_centavos, starts_at, expires_at, total_limit, per_customer_limit, active |
| orders | id, order_number, user_id, status, currency, shipping_name, shipping_phone, shipping_address, shipping_city, shipping_postal_code, subtotal_centavos, bulk_discount_centavos, coupon_discount_centavos, shipping_centavos, total_centavos, total_weight_grams, coupon_code_snapshot, cart_version, expires_at, created_at, updated_at |
| order_items | id, order_id, product_id, pack_option_id, product_name_snapshot, format_label_snapshot, pack_weight_grams, quantity, base_price_centavos_per_kg, base_amount_centavos, bulk_discount_bps, bulk_discount_centavos, line_total_centavos |
| inventory_reservations | id, order_id, product_id, generation, weight_grams, state, expires_at, created_at, resolved_at |
| coupon_redemptions | id, coupon_id, order_id, user_id, generation, state, expires_at, created_at |
| payment_attempts | id, order_id, provider, checkout_reference, payment_reference, state, expected_amount_centavos, expected_currency, verified_amount_centavos, verified_currency, verified_at, reservation_generation, checkout_url, error_code, created_at, updated_at |
| webhook_events | id, provider, provider_event_key, payment_attempt_id, event_type, signature_verified_at, redacted_payload, processing_state, attempts, next_attempt_at, locked_until, last_error_code, received_at, processed_at |
| order_status_history | id, order_id, previous_status, next_status, actor_type, actor_id, reason, payment_attempt_id, created_at |
| stock_movements | id, product_id, order_id, actor_id, kind, delta_grams, before_grams, after_grams, reason, reference, created_at |
| idempotency_requests | id, user_id, scope, key, order_id, payment_attempt_id, created_at |
