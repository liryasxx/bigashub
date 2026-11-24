import { z } from "zod";

const status = z.string().regex(/^[A-Z][A-Z0-9_]{1,79}$/);

export const mayaWebhookPayload = z
  .object({
    id: z.uuid(),
    paymentStatus: status.optional(),
    status: status.optional(),
    requestReferenceNumber: z.string().max(36).nullable().optional(),
  })
  .passthrough()
  .refine((body) => Boolean(body.paymentStatus || body.status));