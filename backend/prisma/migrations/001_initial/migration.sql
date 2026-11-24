-- BigasHub PostgreSQL schema: design-stage draft, not a production migration.
-- Apply only to an EMPTY development/test database after reviewing the concept.
-- UUID generation uses PostgreSQL's built-in gen_random_uuid(). No extensions.
BEGIN;

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(254) NOT NULL UNIQUE CHECK (email = lower(trim(email))),
  password_hash text NOT NULL,
  display_name varchar(100) NOT NULL CHECK (length(trim(display_name)) >= 2),
  role varchar(20) NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Matches the documented connect-pg-simple session-store shape.
CREATE TABLE sessions (
  sid varchar NOT NULL PRIMARY KEY,
  sess json NOT NULL,
  expire timestamp NOT NULL
);
CREATE INDEX sessions_expiry_idx ON sessions(expire);

CREATE TABLE categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(80) NOT NULL,
  slug varchar(100) NOT NULL UNIQUE,
  active boolean NOT NULL DEFAULT true
);
CREATE TABLE products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  sku varchar(40) NOT NULL UNIQUE,
  slug varchar(120) NOT NULL UNIQUE,
  name varchar(120) NOT NULL,
  description varchar(3000) NOT NULL DEFAULT '',
  image_url text,
  base_price_centavos_per_kg integer NOT NULL CHECK (base_price_centavos_per_kg BETWEEN 1 AND 1000000),
  active boolean NOT NULL DEFAULT true,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_catalog_idx ON products(active, category_id, created_at DESC);
CREATE TABLE pack_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  label varchar(60) NOT NULL,
  weight_grams integer NOT NULL CHECK (weight_grams IN (1000,5000,25000,50000)),
  active boolean NOT NULL DEFAULT true,
  UNIQUE(product_id, weight_grams),
  UNIQUE(id, product_id)
);
CREATE TABLE inventory (
  product_id uuid PRIMARY KEY REFERENCES products(id) ON DELETE RESTRICT,
  on_hand_grams bigint NOT NULL DEFAULT 0 CHECK (on_hand_grams BETWEEN 0 AND 1000000000),
  reserved_grams bigint NOT NULL DEFAULT 0 CHECK (reserved_grams BETWEEN 0 AND 1000000000),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (reserved_grams <= on_hand_grams)
);
CREATE TABLE price_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  min_weight_grams integer NOT NULL CHECK (min_weight_grams BETWEEN 1000 AND 1000000 AND min_weight_grams % 1000 = 0),
  discount_bps integer NOT NULL CHECK (discount_bps BETWEEN 1 AND 10000),
  active boolean NOT NULL DEFAULT true,
  UNIQUE(product_id, min_weight_grams)
);
CREATE TABLE carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id uuid NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  pack_option_id uuid NOT NULL,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 1000),
  UNIQUE(cart_id, pack_option_id),
  FOREIGN KEY(pack_option_id, product_id) REFERENCES pack_options(id, product_id) ON DELETE RESTRICT
);
CREATE TABLE coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(40) NOT NULL UNIQUE CHECK (code = upper(trim(code))),
  type varchar(15) NOT NULL CHECK (type IN ('percentage','fixed')),
  value integer NOT NULL,
  min_spend_centavos integer NOT NULL DEFAULT 0 CHECK (min_spend_centavos >= 0),
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  total_limit integer NOT NULL CHECK (total_limit > 0),
  per_customer_limit integer NOT NULL CHECK (per_customer_limit > 0),
  active boolean NOT NULL DEFAULT true,
  CHECK (expires_at > starts_at),
  CHECK (per_customer_limit <= total_limit),
  CHECK ((type = 'percentage' AND value BETWEEN 1 AND 10000) OR (type = 'fixed' AND value BETWEEN 1 AND 100000000))
);
CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number varchar(40) NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status varchar(30) NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment','paid','processing','shipped','delivered','cancelled','expired','payment_review')),
  currency char(3) NOT NULL DEFAULT 'PHP' CHECK (currency = 'PHP'),
  shipping_name varchar(100) NOT NULL,
  shipping_phone varchar(30) NOT NULL,
  shipping_address varchar(500) NOT NULL,
  shipping_city varchar(100) NOT NULL,
  shipping_postal_code varchar(20) NOT NULL,
  subtotal_centavos integer NOT NULL CHECK (subtotal_centavos >= 0),
  bulk_discount_centavos integer NOT NULL DEFAULT 0 CHECK (bulk_discount_centavos >= 0),
  coupon_discount_centavos integer NOT NULL DEFAULT 0 CHECK (coupon_discount_centavos >= 0),
  shipping_centavos integer NOT NULL CHECK (shipping_centavos >= 0),
  total_centavos integer NOT NULL CHECK (total_centavos >= 0),
  total_weight_grams integer NOT NULL CHECK (total_weight_grams BETWEEN 1000 AND 1000000 AND total_weight_grams % 1000 = 0),
  coupon_code_snapshot varchar(40),
  cart_version integer NOT NULL CHECK (cart_version > 0),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (bulk_discount_centavos::bigint + coupon_discount_centavos <= subtotal_centavos),
  CHECK (total_centavos::bigint = subtotal_centavos::bigint - bulk_discount_centavos - coupon_discount_centavos + shipping_centavos),
  UNIQUE(id, user_id)
);
CREATE INDEX orders_customer_idx ON orders(user_id, created_at DESC);
CREATE INDEX orders_operations_idx ON orders(status, created_at DESC);
CREATE INDEX orders_expiry_idx ON orders(expires_at) WHERE status = 'pending_payment';
CREATE TABLE order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  pack_option_id uuid NOT NULL,
  product_name_snapshot varchar(120) NOT NULL,
  format_label_snapshot varchar(60) NOT NULL,
  pack_weight_grams integer NOT NULL CHECK (pack_weight_grams IN (1000,5000,25000,50000)),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 1000),
  base_price_centavos_per_kg integer NOT NULL CHECK (base_price_centavos_per_kg > 0),
  base_amount_centavos integer NOT NULL CHECK (base_amount_centavos >= 0),
  bulk_discount_bps integer NOT NULL DEFAULT 0 CHECK (bulk_discount_bps BETWEEN 0 AND 10000),
  bulk_discount_centavos integer NOT NULL DEFAULT 0 CHECK (bulk_discount_centavos BETWEEN 0 AND base_amount_centavos),
  line_total_centavos integer NOT NULL CHECK (line_total_centavos >= 0),
  FOREIGN KEY(pack_option_id, product_id) REFERENCES pack_options(id, product_id) ON DELETE RESTRICT,
  CHECK (base_amount_centavos::bigint = base_price_centavos_per_kg::bigint * pack_weight_grams * quantity / 1000),
  CHECK (line_total_centavos = base_amount_centavos - bulk_discount_centavos)
);
CREATE INDEX order_items_order_idx ON order_items(order_id);
CREATE TABLE inventory_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  generation integer NOT NULL DEFAULT 1 CHECK (generation > 0),
  weight_grams integer NOT NULL CHECK (weight_grams BETWEEN 1000 AND 1000000 AND weight_grams % 1000 = 0),
  state varchar(20) NOT NULL CHECK (state IN ('active','committed','released')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  UNIQUE(order_id, product_id, generation),
  CHECK ((state = 'active' AND resolved_at IS NULL) OR (state <> 'active' AND resolved_at IS NOT NULL))
);
CREATE UNIQUE INDEX reservation_active_idx ON inventory_reservations(order_id,product_id) WHERE state = 'active';
CREATE INDEX reservation_expiry_idx ON inventory_reservations(expires_at) WHERE state = 'active';
CREATE TABLE coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id uuid NOT NULL REFERENCES coupons(id) ON DELETE RESTRICT,
  order_id uuid NOT NULL,
  user_id uuid NOT NULL,
  generation integer NOT NULL DEFAULT 1 CHECK (generation > 0),
  state varchar(20) NOT NULL CHECK (state IN ('reserved','committed','released')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(order_id, generation),
  FOREIGN KEY(order_id,user_id) REFERENCES orders(id,user_id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX coupon_active_order_idx ON coupon_redemptions(order_id) WHERE state IN ('reserved','committed');
CREATE INDEX coupon_usage_idx ON coupon_redemptions(coupon_id, user_id, state);
CREATE TABLE payment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  provider varchar(15) NOT NULL DEFAULT 'maya' CHECK (provider = 'maya'),
  checkout_reference varchar(150) UNIQUE,
  payment_reference varchar(150) UNIQUE,
  state varchar(30) NOT NULL CHECK (state IN ('creating','pending','uncertain','succeeded','failed','cancelled','expired','mismatch')),
  expected_amount_centavos integer NOT NULL CHECK (expected_amount_centavos >= 0),
  expected_currency char(3) NOT NULL DEFAULT 'PHP' CHECK (expected_currency = 'PHP'),
  verified_amount_centavos integer CHECK (verified_amount_centavos >= 0),
  verified_currency varchar(10),
  verified_at timestamptz,
  reservation_generation integer NOT NULL CHECK (reservation_generation > 0),
  checkout_url text,
  error_code varchar(80),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (state <> 'succeeded' OR (verified_at IS NOT NULL AND verified_amount_centavos IS NOT NULL AND verified_currency IS NOT NULL AND verified_amount_centavos = expected_amount_centavos AND verified_currency = expected_currency))
);
CREATE INDEX payment_attempts_order_idx ON payment_attempts(order_id, created_at DESC);
CREATE UNIQUE INDEX payment_attempts_active_idx ON payment_attempts(order_id) WHERE state IN ('creating','pending','uncertain');
CREATE TABLE webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider varchar(15) NOT NULL DEFAULT 'maya' CHECK (provider = 'maya'),
  provider_event_key varchar(240) NOT NULL,
  payment_attempt_id uuid REFERENCES payment_attempts(id) ON DELETE RESTRICT,
  event_type varchar(100) NOT NULL,
  signature_verified_at timestamptz NOT NULL,
  redacted_payload jsonb NOT NULL,
  processing_state varchar(20) NOT NULL DEFAULT 'received' CHECK (processing_state IN ('received','processing','processed','retry','ignored','review')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at timestamptz,
  locked_until timestamptz,
  last_error_code varchar(80),
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  UNIQUE(provider, provider_event_key)
);
CREATE INDEX webhook_pending_idx ON webhook_events(processing_state,next_attempt_at);
CREATE TABLE order_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  previous_status varchar(30),
  next_status varchar(30) NOT NULL,
  actor_type varchar(20) NOT NULL CHECK (actor_type IN ('customer','admin','system','maya')),
  actor_id uuid REFERENCES users(id) ON DELETE RESTRICT,
  reason varchar(500) NOT NULL,
  payment_attempt_id uuid REFERENCES payment_attempts(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_history_idx ON order_status_history(order_id, created_at);
CREATE TABLE stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  order_id uuid REFERENCES orders(id) ON DELETE RESTRICT,
  actor_id uuid REFERENCES users(id) ON DELETE RESTRICT,
  kind varchar(20) NOT NULL CHECK (kind IN ('receipt','adjustment','sale')),
  delta_grams bigint NOT NULL CHECK (delta_grams <> 0),
  before_grams bigint NOT NULL CHECK (before_grams >= 0),
  after_grams bigint NOT NULL CHECK (after_grams >= 0),
  reason varchar(500) NOT NULL CHECK (length(trim(reason)) >= 3),
  reference varchar(160),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (after_grams = before_grams + delta_grams),
  CHECK (kind <> 'sale' OR (order_id IS NOT NULL AND delta_grams < 0)),
  CHECK (kind <> 'receipt' OR delta_grams > 0)
);
CREATE UNIQUE INDEX sale_movement_once_idx ON stock_movements(order_id,product_id) WHERE kind = 'sale';
CREATE TABLE idempotency_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  scope varchar(40) NOT NULL CHECK (scope IN ('checkout','payment_retry')),
  key varchar(128) NOT NULL,
  request_sha256 char(64) NOT NULL,
  order_id uuid REFERENCES orders(id) ON DELETE RESTRICT,
  payment_attempt_id uuid REFERENCES payment_attempts(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, scope, key)
);

COMMIT;
