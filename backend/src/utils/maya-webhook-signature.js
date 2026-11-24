import { createPublicKey, createVerify } from "node:crypto";
import { MAYA_SANDBOX_WEBHOOK_KEYS } from "../config/maya-webhook-keys.js";

const TIMESTAMP_TOLERANCE_MS = 5 * 60 * 1000;

function flatten(value, prefix = "", depth = 0) {
  if (depth > 16) {
    throw new Error("Webhook nesting limit exceeded.");
  }

  const parts = [];

  for (const [name, item] of Object.entries(value)) {
    if (item === null || item === undefined || item === "") {
      continue;
    }

    const path = prefix ? `${prefix}.${name}` : name;

    if (typeof item === "object") {
      parts.push(...flatten(item, path, depth + 1));
      continue;
    }

    if (!["string", "boolean", "number"].includes(typeof item)) {
      throw new Error("Unsupported webhook value.");
    }

    if (typeof item === "number" && !Number.isFinite(item)) {
      throw new Error("Invalid webhook number.");
    }

    parts.push(`${path}=${String(item)}`);
  }

  return parts;
}

export function mayaWebhookSigningString(payload, nonce) {
  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload)
  ) {
    throw new Error("Webhook payload must be an object.");
  }

  return `${flatten(payload).sort().join("&")}&nonce=${nonce}`;
}

export function createMayaWebhookVerifier({
  publicKeys = MAYA_SANDBOX_WEBHOOK_KEYS,
  now = Date.now,
} = {}) {
  if (!Array.isArray(publicKeys) || publicKeys.length === 0) {
    throw new Error("Webhook public keys are required.");
  }

  const keys = publicKeys.map((key) => createPublicKey(key));

  return function verifyWebhook(
    payload,
    signatureHeader,
    timestampHeader,
  ) {
    try {
      const timestampText = String(timestampHeader ?? "");

      if (
        !/^\d+$/.test(timestampText) ||
        timestampText.length > 16
      ) {
        return false;
      }

      const timestamp = Number(timestampText);
      const currentTime = now();

      if (
        !Number.isSafeInteger(timestamp) ||
        !Number.isSafeInteger(currentTime) ||
        Math.abs(currentTime - timestamp) >
          TIMESTAMP_TOLERANCE_MS
      ) {
        return false;
      }

      if (
        typeof signatureHeader !== "string" ||
        signatureHeader.length > 4096
      ) {
        return false;
      }

      const fields = new Map();

      for (const part of signatureHeader.split(",")) {
        const separator = part.indexOf("=");

        if (separator <= 0) return false;

        const name = part.slice(0, separator).trim();
        const value = part.slice(separator + 1).trim();

        if (!name || !value || fields.has(name)) {
          return false;
        }

        fields.set(name, value);
      }

      const nonce = fields.get("nonce");
      const signature = fields.get("v1");

      if (
        typeof nonce !== "string" ||
        !/^[A-Za-z0-9_-]{1,256}$/.test(nonce) ||
        typeof signature !== "string" ||
        signature.length > 2048 ||
        signature.length % 2 !== 0 ||
        !/^[a-fA-F0-9]+$/.test(signature)
      ) {
        return false;
      }

      const message = mayaWebhookSigningString(payload, nonce);

      return keys.some((key) => {
        const verifier = createVerify("RSA-SHA256");
        verifier.update(message, "utf8");
        verifier.end();

        return verifier.verify(key, signature, "hex");
      });
    } catch {
      return false;
    }
  };
}

export const verifyMayaWebhook = createMayaWebhookVerifier();