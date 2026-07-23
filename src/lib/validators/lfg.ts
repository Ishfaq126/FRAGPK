import { z } from "zod";

export const createLfgPostSchema = z.object({
  title: z.string().trim().min(3, "Title is required"),
  description: z.string().trim().min(3, "Description is required"),
  mode: z.enum(["SOLO", "DUO", "SQUAD"]),
  levelRequirementMin: z.coerce.number().int().min(1).optional(),
  rankRequirementMin: z.string().trim().optional().or(z.literal("")),
  slotsTotal: z.coerce.number().int().min(1).max(4),
  expiresInHours: z.coerce.number().int().min(1).max(72).default(24),
});

export const respondApplicationSchema = z.object({
  decision: z.enum(["ACCEPTED", "REJECTED"]),
});
