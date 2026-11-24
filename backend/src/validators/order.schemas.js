import { z } from "zod";

export const previewInput = z
  .object({
    couponCode: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .transform((value) => value.toUpperCase())
      .optional(),
  })
  .strict();

export const shippingInput = z
  .object({
    name: z.string().trim().min(2).max(100),

    phone: z
      .string()
      .trim()
      .regex(
        /^(?:09\d{9}|\+639\d{9})$/,
        "Enter a Philippine mobile number: 09xxxxxxxxx or +639xxxxxxxxx.",
      ),

    address: z.string().trim().min(8).max(500),

    city: z.string().trim().min(2).max(100),

    postalCode: z
      .string()
      .trim()
      .regex(
        /^\d{4}$/,
        "Enter a four-digit Philippine postal code.",
      ),
  })
  .strict();

export const checkoutInput = z
  .object({
    quoteToken: z.string().min(1).max(4096),
    shipping: shippingInput,
  })
  .strict();

export const idempotencyHeaders = z.object({
  "idempotency-key": z
    .string()
    .min(8)
    .max(128)
    .regex(/^[A-Za-z0-9._:-]+$/),
});

export const cancelInput = z
  .object({
    reason: z.string().trim().min(3).max(500),
  })
  .strict();