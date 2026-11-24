const NEXT = Object.freeze({
  paid: "processing",
  processing: "shipped",
  shipped: "delivered",
});

export class FulfillmentPolicy {
  static next(status) {
    return NEXT[status] || null;
  }
}