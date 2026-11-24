import "./config/env.js";
import { randomUUID } from "node:crypto";
import {
  MayaCheckoutAdapter,
  MayaSandboxError,
} from "./patterns/maya-checkout.adapter.js";

try {
  const maya = new MayaCheckoutAdapter({
    publicKey: process.env.MAYA_PUBLIC_KEY,
    secretKey: process.env.MAYA_SECRET_KEY,
  });

  const [mode, checkoutId] = process.argv.slice(2);

  if (mode === "create" && process.argv.length === 3) {
    const reference = randomUUID();

    console.log("ENVIRONMENT: Maya Sandbox");
    console.log("TEST_AMOUNT: PHP 10.00");
    console.log("REFERENCE:", reference);

    const checkout = await maya.createCheckout({
      amountCentavos: 1000,
      reference,
    });

    console.log("CHECKOUT_ID:", checkout.checkoutId);
    console.log("OPEN_THIS_URL:", checkout.redirectUrl);
    console.log("After completing the sandbox checkout, run:");
    console.log(
      `node backend/src/check-maya.js status ${checkout.checkoutId}`
    );
  } else if (
    mode === "status" &&
    checkoutId &&
    process.argv.length === 4
  ) {
    const payment = await maya.getPayment(checkoutId);

    console.log("ENVIRONMENT: Maya Sandbox");
    console.log("PAYMENT_STATUS:", payment.status);
    console.log("PROVIDER_IS_PAID:", payment.isPaid);
    console.log("AMOUNT:", payment.amount);
    console.log("CURRENCY:", payment.currency);
    console.log("REFERENCE:", payment.reference);
    console.log(
      "Diagnostic only. Bigasan orders and stock are not updated by this script."
    );
  } else {
    throw new MayaSandboxError(
      "MAYA_INVALID_INPUT",
      "Run: node backend/src/check-maya.js create OR node backend/src/check-maya.js status CHECKOUT_ID"
    );
  }
} catch (error) {
  if (error instanceof MayaSandboxError) {
    console.error("MAYA_TEST_FAILED:", error.code);

    if (error.httpStatus) {
      console.error("HTTP_STATUS:", error.httpStatus);
    }

    console.error(error.message);
  } else {
    console.error("MAYA_TEST_FAILED: Unexpected local error.");
  }

  process.exitCode = 1;
}