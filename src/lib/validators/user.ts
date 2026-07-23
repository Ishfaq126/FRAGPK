import { z } from "zod";

export const updateProfileSchema = z.object({
  pubgUid: z.string().trim().min(5, "PUBG UID looks too short").max(20),
  pubgIgn: z.string().trim().min(2, "PUBG in-game name is required").max(30),
  pubgLevel: z.coerce.number().int().min(1).max(100),
  pubgRank: z.string().trim().min(2, "PUBG rank is required").max(30),
});

export const banSchema = z.object({
  isBanned: z.boolean(),
  reason: z.string().trim().optional(),
});

export const adjustBalanceSchema = z.object({
  amount: z.coerce.number().int().refine((v) => v !== 0, "Amount cannot be zero"),
  note: z.string().trim().min(3, "A note is required for manual adjustments"),
});
