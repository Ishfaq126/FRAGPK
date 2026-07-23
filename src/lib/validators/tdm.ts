import { z } from "zod";
import { TDM_MIN_WAGER } from "@/lib/pricing";

export const createChallengeSchema = z.object({
  teamSize: z.enum(["ONE_V_ONE", "TWO_V_TWO", "FOUR_V_FOUR"]),
  wagerAmount: z.coerce
    .number()
    .int()
    .min(TDM_MIN_WAGER, `Minimum wager is Rs ${TDM_MIN_WAGER}`),
  teamId: z.string().min(1).optional(),
});

export const acceptChallengeSchema = z.object({
  teamId: z.string().min(1).optional(),
});

export const submitTdmResultSchema = z.object({
  winnerTeamId: z.string().min(1),
  proofUrl: z.string().trim().optional().or(z.literal("")),
});

export const reviewTdmResultSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().trim().optional(),
});

export const raiseDisputeSchema = z.object({
  reason: z.string().trim().min(3, "Please describe the issue"),
});
