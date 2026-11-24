import { money, kg } from "../api/client";

export function PriceSummary({ totals }) {
  return (
    <>
      <dl>
        <div>
          <dt>Rice subtotal</dt>
          <dd>{money(totals.subtotalCentavos)}</dd>
        </div>

        <div className="green">
          <dt>Bulk savings</dt>
          <dd>−{money(totals.bulkDiscountCentavos)}</dd>
        </div>

        {totals.couponDiscountCentavos > 0 && (
          <div className="green">
            <dt>Coupon savings</dt>
            <dd>−{money(totals.couponDiscountCentavos)}</dd>
          </div>
        )}

        <div>
          <dt>Delivery</dt>
          <dd>{money(totals.shippingCentavos)}</dd>
        </div>

        <div>
          <dt>Total rice</dt>
          <dd>{kg(totals.totalWeightGrams)}</dd>
        </div>
      </dl>

      <div className="summary-total">
        <span>Total</span>
        <strong>{money(totals.totalCentavos)}</strong>
      </div>
    </>
  );
}

const statusLabels = {
  pending_payment: "Awaiting payment",
  paid: "Paid",
  processing: "Preparing your rice",
  shipped: "On the way",
  delivered: "Delivered",
  cancelled: "Cancelled",
  expired: "Expired",
  payment_review: "Payment under review",
};

export function OrderStatus({ status }) {
  return (
    <span className={"order-status status-" + status}>
      {statusLabels[status] || status}
    </span>
  );
}

export const orderDate = (value) =>
  new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));