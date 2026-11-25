CREATE SCHEMA IF NOT EXISTS app_private;

REVOKE ALL ON SCHEMA app_private FROM PUBLIC;

CREATE TABLE IF NOT EXISTS app_private.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  user_id uuid NOT NULL
    REFERENCES public.users(id) ON DELETE CASCADE,

  order_id uuid NOT NULL
    REFERENCES public.orders(id) ON DELETE CASCADE,

  audience varchar(10) NOT NULL
    CHECK (audience IN ('customer', 'admin')),

  event_key varchar(150) NOT NULL,

  kind varchar(30) NOT NULL CHECK (
    kind IN (
      'new_order',
      'payment_confirmed',
      'processing',
      'shipped',
      'delivered',
      'payment_review'
    )
  ),

  title varchar(120) NOT NULL,
  message varchar(350) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  read_at timestamptz,

  UNIQUE (user_id, audience, event_key)
);

CREATE INDEX IF NOT EXISTS notifications_inbox_idx
  ON app_private.notifications(
    user_id,
    created_at DESC,
    id DESC
  );

CREATE INDEX IF NOT EXISTS notifications_unread_idx
  ON app_private.notifications(user_id)
  WHERE read_at IS NULL;

REVOKE ALL ON app_private.notifications FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_roles
    WHERE rolname = 'bigasan_app'
  ) THEN
    GRANT USAGE ON SCHEMA app_private TO bigasan_app;

    GRANT SELECT, INSERT, UPDATE
      ON app_private.notifications
      TO bigasan_app;
  END IF;
END $$;