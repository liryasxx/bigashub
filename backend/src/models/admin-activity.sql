CREATE SCHEMA IF NOT EXISTS app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC;

CREATE TABLE IF NOT EXISTS app_private.admin_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  actor_name varchar(100) NOT NULL,
  category varchar(20) NOT NULL CHECK (
    category IN ('products','coupons','inventory','orders','account')
  ),
  action varchar(40) NOT NULL CHECK (
    action IN (
      'product.created','product.updated',
      'coupon.created','coupon.updated',
      'inventory.adjusted','order.status_changed','auth.login'
    )
  ),
  subject_id uuid NOT NULL,
  subject_label varchar(200) NOT NULL,
  before_values jsonb CHECK (
    before_values IS NULL OR jsonb_typeof(before_values) = 'object'
  ),
  after_values jsonb CHECK (
    after_values IS NULL OR jsonb_typeof(after_values) = 'object'
  ),
  reason varchar(500),
  created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS admin_activity_time_idx
  ON app_private.admin_activity(created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS admin_activity_category_time_idx
  ON app_private.admin_activity(category, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS admin_activity_actor_idx
  ON app_private.admin_activity(actor_id);

ALTER TABLE app_private.admin_activity ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.admin_activity FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON app_private.admin_activity FROM anon;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_roles WHERE rolname = 'authenticated'
  ) THEN
    REVOKE ALL ON app_private.admin_activity FROM authenticated;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_roles WHERE rolname = 'bigasan_app'
  ) THEN
    REVOKE ALL ON app_private.admin_activity FROM bigasan_app;

    GRANT USAGE ON SCHEMA app_private TO bigasan_app;
    GRANT SELECT, INSERT
      ON app_private.admin_activity TO bigasan_app;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'app_private'
        AND tablename = 'admin_activity'
        AND policyname = 'activity_backend_select'
    ) THEN
      CREATE POLICY activity_backend_select
        ON app_private.admin_activity
        FOR SELECT TO bigasan_app
        USING (true);
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'app_private'
        AND tablename = 'admin_activity'
        AND policyname = 'activity_backend_insert'
    ) THEN
      CREATE POLICY activity_backend_insert
        ON app_private.admin_activity
        FOR INSERT TO bigasan_app
        WITH CHECK (true);
    END IF;
  END IF;
END $$;

ALTER TABLE app_private.admin_activity
  DROP CONSTRAINT IF EXISTS admin_activity_action_check;

ALTER TABLE app_private.admin_activity
  ADD CONSTRAINT admin_activity_action_check CHECK (
    action IN (
      'product.created',
      'product.updated',
      'product.deleted',
      'coupon.created',
      'coupon.updated',
      'coupon.deleted',
      'inventory.adjusted',
      'order.status_changed',
      'auth.login'
    )
  );

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_roles
    WHERE rolname = 'bigasan_app'
  ) THEN
    GRANT DELETE ON
      public.products,
      public.pack_options,
      public.price_tiers,
      public.inventory,
      public.coupons
    TO bigasan_app;
  END IF;
END $$;