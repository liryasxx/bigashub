export function paymentCentavos(value) {
  if (!["number", "string"].includes(typeof value)) {
    return null;
  }

  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value));

  if (!match) {
    return null;
  }

  const result =
    BigInt(match[1]) * 100n +
    BigInt((match[2] || "").padEnd(2, "0"));

  return result <= 2147483647n ? Number(result) : null;
}
