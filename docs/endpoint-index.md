# Draft endpoint index

Contract status: designed, not implemented.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /health | Read API health |
| GET | /api/v1/auth/csrf | Get CSRF token for anonymous or signed-in session |
| POST | /api/v1/auth/register | Register a customer |
| POST | /api/v1/auth/login | Sign in and rotate session |
| GET | /api/v1/auth/me | Read current user |
| POST | /api/v1/auth/logout | Destroy current session |
| GET | /api/v1/categories | List active categories |
| GET | /api/v1/products | Search active rice products |
| GET | /api/v1/products/{id} | Read active rice with formats and bulk tiers |
| POST | /api/v1/quotes | Quote mixed rice formats and bulk pricing |
| GET | /api/v1/cart | Read persisted customer cart |
| POST | /api/v1/cart/items | Add a rice selling format to cart |
| PATCH | /api/v1/cart/items/{id} | Set cart-item quantity |
| DELETE | /api/v1/cart/items/{id} | Remove customer cart item |
| POST | /api/v1/checkout | Reserve stock and start Maya checkout |
| GET | /api/v1/orders | List only the signed-in customer orders |
| GET | /api/v1/orders/{id} | Read own order and verified payment status |
| POST | /api/v1/orders/{id}/cancel | Cancel an unpaid order |
| POST | /api/v1/orders/{id}/payment-attempts | Safely retry an unpaid payment |
| POST | /api/v1/orders/{id}/reconcile | Reconcile own order after Maya return |
| POST | /api/v1/webhooks/maya | Receive signed Maya notifications |
| POST | /api/v1/ai/recommendations | Find rice from actual catalog candidates |
| GET | /api/v1/admin/dashboard | Read sales and low-stock summary |
| GET | /api/v1/admin/products | List products including inactive records |
| POST | /api/v1/admin/products | Create product |
| GET | /api/v1/admin/products/{id} | Read product |
| PATCH | /api/v1/admin/products/{id} | Update product |
| DELETE | /api/v1/admin/products/{id} | Deactivate product preserving historical references |
| GET | /api/v1/admin/categories | List categories including inactive records |
| POST | /api/v1/admin/categories | Create categorie |
| GET | /api/v1/admin/categories/{id} | Read categorie |
| PATCH | /api/v1/admin/categories/{id} | Update categorie |
| DELETE | /api/v1/admin/categories/{id} | Deactivate categorie preserving historical references |
| GET | /api/v1/admin/coupons | List coupons including inactive records |
| POST | /api/v1/admin/coupons | Create coupon |
| GET | /api/v1/admin/coupons/{id} | Read coupon |
| PATCH | /api/v1/admin/coupons/{id} | Update coupon |
| DELETE | /api/v1/admin/coupons/{id} | Deactivate coupon preserving historical references |
| GET | /api/v1/admin/pack-options | List pack-options |
| POST | /api/v1/admin/pack-options | Create pack-option |
| PATCH | /api/v1/admin/pack-options/{id} | Update pack-option |
| DELETE | /api/v1/admin/pack-options/{id} | Deactivate pack-option |
| GET | /api/v1/admin/price-tiers | List price-tiers |
| POST | /api/v1/admin/price-tiers | Create price-tier |
| PATCH | /api/v1/admin/price-tiers/{id} | Update price-tier |
| DELETE | /api/v1/admin/price-tiers/{id} | Deactivate price-tier |
| GET | /api/v1/admin/inventory | List shared rice inventory |
| POST | /api/v1/admin/stock-adjustments | Adjust physical grams with an audit reason |
| GET | /api/v1/admin/stock-movements | List inventory audit movements |
| GET | /api/v1/admin/orders | Filter all store orders |
| GET | /api/v1/admin/orders/{id} | Read order for fulfillment or review |
| POST | /api/v1/admin/orders/{id}/transitions | Advance permitted fulfillment status |
| POST | /api/v1/admin/orders/{id}/reconcile | Recover missed payment confirmation |
| GET | /api/v1/admin/webhook-events | List redacted verified event metadata |
