import { z } from "zod";

export const riceAssistantInput = z.object({
  budgetCentavos: z.number().int().min(100).max(10000000),

  weightGrams: z.union([
    z.literal(1000),
    z.literal(5000),
    z.literal(25000),
    z.literal(50000),
  ]),

  preferences: z.string().trim().min(3).max(400),
}).strict();

export const riceAssistantSelection = z.object({
  packOptionIds: z.array(z.uuid()).max(3).refine(
    (ids) => new Set(ids).size === ids.length,
  ),
}).strict();