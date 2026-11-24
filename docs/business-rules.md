# Business rules

Student concept confirmed; business policies await the required instructor review.


1. **Shared stock:** sum requested grams by product across all pack formats. Lock/update affected inventory rows in a consistent product-ID order. Reserve only when available grams cover the entire request. Commit the cart snapshot, order and reservations together.
2. **Bulk eligibility:** total grams per product determine its best active tier. Illustrative seed tiers might offer a discount from 25 kg and a larger discount from 50 kg. These are proposed demo policies, not current rice market prices.
3. **Pricing order:** base merchandise subtotal → bulk discount → one eligible coupon → configured delivery fee. Show the components separately. Minimum-spend eligibility uses the merchandise subtotal after bulk pricing. Cap discounts at eligible merchandise value.
4. **Rounding:** use integer arithmetic; compute base merchandise values in centavos and round each discount down to a whole centavo once per documented calculation group. Preserve the calculation snapshot on the order. Establish expected values in tests before implementing the calculation.
5. **Stock accounting:** reserve by increasing reserved_grams. Verified payment decreases both on_hand_grams and reserved_grams by the allocated grams. Failure/expiry releases reserved_grams once. Repeated events cannot repeat either action.
6. **Coupons:** reserve usage capacity at checkout in the same transaction as the order. Verified payment commits usage; failed/expired/cancelled checkout releases it. Two checkouts cannot claim the final coupon use.
7. **Cart versus checkout:** a cart is not a reservation. Revalidate stock, formats, price tiers, coupons and delivery information at checkout and before retrying payment.
8. **Catalog changes:** deactivate products/formats instead of breaking historic order references. Manual stock changes cannot reduce physical stock below outstanding reservations.
9. **Payment authority:** the return URL alone cannot mark an order paid. A verified event or explicit backend reconciliation must confirm provider status, amount, PHP currency and the expected merchant/order/payment reference.
10. **Late payment:** if payment succeeds after stock was released, attempt to allocate stock transactionally. If unavailable, retain the actual successful payment record, flag payment_review, alert the admin and do not silently oversell or mark fulfillment ready. No real refund processing is in scope.
11. **Cancellation:** only an unpaid order can be customer-cancelled. Paid orders cannot be moved backward by a failure notification from an older payment attempt.


Calculation allocation and retry-generation details are in database.md. A priced cart has no stock guarantee until checkout commits reservations.

| Rule | Endpoint or service boundary | Expected violation |
| --- | --- | --- |
| Shared grams across formats | Quote, cart and checkout; InventoryService | 409 OUT_OF_STOCK |
| Bulk tier by total product weight | POST /api/v1/quotes and checkout; PricingService | 422 INVALID_QUANTITY or 409 PRICING_CHANGED |
| Coupon eligibility/limits | Quotes and checkout; CouponService | 422 COUPON_EXPIRED, COUPON_EXHAUSTED, COUPON_MIN_SPEND or COUPON_CUSTOMER_LIMIT |
| Optimistic cart version | Checkout | 409 CART_CHANGED |
| Stock-adjustment safety | Admin stock-adjustments | 409 STOCK_RESERVED |
| Payment idempotency | Checkout, retries, callbacks and reconciliation | 409 IDEMPOTENCY_CONFLICT; duplicate valid event acknowledged safely |
| Customer ownership | Orders, cancellation, retry and reconciliation | 404 NOT_FOUND |
| Paid/fulfillment lifecycle | Cancel and admin transitions | 409 ILLEGAL_ORDER_TRANSITION |
| Signature check | Maya webhook | 401 INVALID_WEBHOOK_SIGNATURE |
| Retry requires current valid quote | Payment-attempt creation | 409 ORDER_REQUOTE_REQUIRED |
| Pending/uncertain prior payment | Payment-attempt creation | 409 PAYMENT_STILL_PENDING |
| AI request bounds | AI recommendations | 422 VALIDATION_FAILED or 429 RATE_LIMITED |
