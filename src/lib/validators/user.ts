import { z } from "zod";

export const banSchema = z.object({
  isBanned: z.boolean(),
  reason: z.string().trim().optional(),
});

export const kycReviewSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().trim().optional(),
});

export const adjustBalanceSchema = z.object({
  amount: z.coerce.number().int().refine((v) => v !== 0, "Amount cannot be zero"),
  note: z.string().trim().min(3, "A note is required for manual adjustments"),
});
