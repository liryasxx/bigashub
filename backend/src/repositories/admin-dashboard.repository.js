export class AdminDashboardRepository {
  constructor(db) {
    this.db = db;
  }

  admin(id) {
    return this.db.users.findUnique({
      where: { id },
      select: { role: true },
    });
  }

  async report(period, now) {
    const unit = {
      today: "day",
      week: "week",
      month: "month",
    }[period];

    const [row] = await this.db.$queryRaw`
      WITH bounds AS (
        SELECT
          date_trunc(
            ${unit}::text,
            ${now}::timestamptz AT TIME ZONE 'Asia/Manila'
          ) AT TIME ZONE 'Asia/Manila' AS start_at,
          ${now}::timestamptz AS through_at
      ),
      verified_orders AS (
        SELECT
          o.id,
          o.status,
          o.total_centavos,
          o.total_weight_grams,
          proof.paid_at
        FROM orders o
        JOIN LATERAL (
          SELECT MIN(pa.verified_at) AS paid_at
          FROM payment_attempts pa
          WHERE pa.order_id = o.id
            AND pa.provider = 'maya'
            AND pa.state = 'succeeded'
            AND pa.verified_at IS NOT NULL
            AND pa.expected_amount_centavos = o.total_centavos
            AND pa.verified_amount_centavos = o.total_centavos
            AND pa.expected_currency = o.currency
            AND pa.verified_currency = o.currency
            AND NULLIF(btrim(pa.checkout_reference), '') IS NOT NULL
            AND NULLIF(btrim(pa.payment_reference), '') IS NOT NULL
        ) proof ON proof.paid_at IS NOT NULL
        WHERE o.status IN (
          'paid', 'processing', 'shipped', 'delivered'
        )
          AND o.currency = 'PHP'
      ),
      period_orders AS (
        SELECT o.*
        FROM verified_orders o
        CROSS JOIN bounds b
        WHERE o.paid_at >= b.start_at
          AND o.paid_at < b.through_at
      ),
      top_products AS (
        SELECT
          p.id,
          p.name,
          SUM(i.pack_weight_grams::bigint * i.quantity) AS grams,
          SUM(i.quantity::bigint) AS packs
        FROM period_orders o
        JOIN order_items i ON i.order_id = o.id
        JOIN products p ON p.id = i.product_id
        GROUP BY p.id, p.name
        ORDER BY grams DESC, packs DESC, p.name, p.id
        LIMIT 5
      ),
      low_stock AS (
        SELECT
          p.id,
          p.name,
          p.sku,
          COALESCE(
            i.on_hand_grams - i.reserved_grams, 0
          ) AS available
        FROM products p
        LEFT JOIN inventory i ON i.product_id = p.id
        WHERE p.active
          AND COALESCE(
            i.on_hand_grams - i.reserved_grams, 0
          ) < 25000
      ),
      stock_list AS (
        SELECT *
        FROM low_stock
        ORDER BY available, name, id
        LIMIT 5
      ),
      calendar AS (
        SELECT s.day::date AS day
        FROM bounds b
        CROSS JOIN LATERAL generate_series(
          (b.start_at AT TIME ZONE 'Asia/Manila')::date,
          (b.through_at AT TIME ZONE 'Asia/Manila')::date,
          INTERVAL '1 day'
        ) s(day)
      ),
      daily_sales AS (
        SELECT
          (paid_at AT TIME ZONE 'Asia/Manila')::date AS day,
          SUM(total_centavos::bigint) AS sales,
          COUNT(*) AS orders
        FROM period_orders
        GROUP BY day
      )
      SELECT jsonb_build_object(
        'start', (SELECT start_at FROM bounds),
        'through', (SELECT through_at FROM bounds),

        'summary', (
          SELECT jsonb_build_object(
            'salesCentavos',
              COALESCE(SUM(total_centavos::bigint), 0)::text,
            'paidOrders', COUNT(*)::text,
            'riceGrams',
              COALESCE(SUM(total_weight_grams::bigint), 0)::text
          )
          FROM period_orders
        ),

        'attention', (
          SELECT jsonb_build_object(
            'awaitingPreparation',
              COUNT(*) FILTER (WHERE status = 'paid')::text,
            'preparing',
              COUNT(*) FILTER (WHERE status = 'processing')::text,
            'outForDelivery',
              COUNT(*) FILTER (WHERE status = 'shipped')::text,
            'paymentReview', (
              SELECT COUNT(*)::text
              FROM orders
              WHERE status = 'payment_review'
            )
          )
          FROM verified_orders
        ),

        'topProducts', COALESCE((
          SELECT jsonb_agg(
            jsonb_build_object(
              'productId', id,
              'productName', name,
              'weightGrams', grams::text,
              'packCount', packs::text
            )
            ORDER BY grams DESC, packs DESC, name, id
          )
          FROM top_products
        ), '[]'::jsonb),

        'lowStockTotal', (
          SELECT COUNT(*)::text FROM low_stock
        ),

        'lowStock', COALESCE((
          SELECT jsonb_agg(
            jsonb_build_object(
              'productId', id,
              'productName', name,
              'sku', sku,
              'availableGrams', available::text
            )
            ORDER BY available, name, id
          )
          FROM stock_list
        ), '[]'::jsonb),

        'daily', (
          SELECT jsonb_agg(
            jsonb_build_object(
              'day', c.day::text,
              'salesCentavos', COALESCE(d.sales, 0)::text,
              'paidOrders', COALESCE(d.orders, 0)::text
            )
            ORDER BY c.day
          )
          FROM calendar c
          LEFT JOIN daily_sales d ON d.day = c.day
        )
      ) AS report
    `;

    return row.report;
  }
}