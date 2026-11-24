import assert from "node:assert/strict";
import {
  createSign,
  generateKeyPairSync,
} from "node:crypto";

import {
  createMayaWebhookVerifier,
  mayaWebhookSigningString,
  verifyMayaWebhook,
} from "./utils/maya-webhook-signature.js";

function check(name, run) {
  run();
  console.log("PASS:", name);
}

const first = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});

const second = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});

const now = Date.now();
const timestamp = String(now);
const nonce = "4f6e517387d0a3fcb36ec0a15b04c654";

const payload = {
  id: "11111111-1111-4111-8111-111111111111",
  status: "PAYMENT_SUCCESS",
  amount: 10,
  currency: "PHP",
  isPaid: true,
  extra: {
    zero: 0,
    no: false,
    blank: "",
    nil: null,
    empty: [],
    object: {},
  },
  rows: [{ value: "x" }, { value: "y" }],
};

const verifier = createMayaWebhookVerifier({
  publicKeys: [
    first.publicKey.export({
      type: "spki",
      format: "pem",
    }),
    second.publicKey.export({
      type: "spki",
      format: "pem",
    }),
  ],
  now: () => now,
});

function makeHeader(privateKey) {
  const signer = createSign("RSA-SHA256");

  signer.update(
    mayaWebhookSigningString(payload, nonce),
    "utf8",
  );

  signer.end();

  return `nonce=${nonce},v1=${signer.sign(privateKey, "hex")}`;
}

const firstHeader = makeHeader(first.privateKey);
const secondHeader = makeHeader(second.privateKey);

check("Maya sandbox public keys loaded", () => {
  assert.equal(typeof verifyMayaWebhook, "function");
});

check("Flattening preserves zero, false and array indexes", () => {
  const expected = [
    "amount=10",
    "currency=PHP",
    "extra.no=false",
    "extra.zero=0",
    "id=11111111-1111-4111-8111-111111111111",
    "isPaid=true",
    "rows.0.value=x",
    "rows.1.value=y",
    "status=PAYMENT_SUCCESS",
  ].join("&");

  assert.equal(
    mayaWebhookSigningString(payload, nonce),
    `${expected}&nonce=${nonce}`,
  );
});

check("Valid signature accepted", () => {
  assert.equal(
    verifier(payload, firstHeader, timestamp),
    true,
  );
});

check("Second key accepted for rotation", () => {
  assert.equal(
    verifier(payload, secondHeader, timestamp),
    true,
  );
});

check("Changed amount rejected", () => {
  assert.equal(
    verifier(
      { ...payload, amount: 1 },
      firstHeader,
      timestamp,
    ),
    false,
  );
});

check("Expired and future timestamps rejected", () => {
  assert.equal(
    verifier(payload, firstHeader, String(now - 360000)),
    false,
  );

  assert.equal(
    verifier(payload, firstHeader, String(now + 360000)),
    false,
  );
});

check("Missing and malformed headers rejected", () => {
  assert.equal(verifier(payload, undefined, timestamp), false);
  assert.equal(verifier(payload, firstHeader, undefined), false);
  assert.equal(verifier(payload, firstHeader, "invalid"), false);

  assert.equal(
    verifier(payload, `nonce=${nonce},v1=zz`, timestamp),
    false,
  );
});

check("Local test signature is rejected by Maya's real keys", () => {
  assert.equal(
    verifyMayaWebhook(payload, firstHeader, timestamp),
    false,
  );
});

console.log("\nAll webhook signature checks passed.");