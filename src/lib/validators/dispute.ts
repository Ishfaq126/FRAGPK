import { z } from "zod";

export const resolveDisputeSchema = z.object({
  winnerTeamId: z.string().min(1),
  resolutionNote: z.string().trim().optional(),
});
