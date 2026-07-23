import { z } from "zod";

export const createMatchSchema = z.object({
  title: z.string().trim().min(3, "Title is required"),
  mode: z.enum(["SOLO", "DUO", "SQUAD"]),
  entryFeePerPlayer: z.coerce.number().int().min(0).max(650, "Entry fee cannot exceed Rs 650"),
  prizePool: z.coerce.number().int().min(0),
  killRewardPerKill: z.coerce.number().int().min(0).default(100),
  moderatorBounty: z.coerce.number().int().min(0),
  maxTeams: z.coerce.number().int().min(1),
  startTime: z.string().min(1, "Start time is required"),
  estimatedDurationMin: z.coerce.number().int().min(5).default(30),
  payoutStructure: z
    .array(
      z.object({
        placement: z.coerce.number().int().min(1),
        amount: z.coerce.number().int().min(0),
      })
    )
    .min(1, "At least one payout placement is required"),
});

export const reviewSubmissionSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().trim().optional(),
});

export const credentialsSetSchema = z.object({
  roomId: z.string().trim().min(1, "Room ID is required"),
  roomPassword: z.string().trim().min(1, "Room password is required"),
});

export const disqualifySchema = z.object({
  playerId: z.string().min(1),
  reason: z.string().trim().min(3, "Please describe the discrepancy"),
});

export const submissionSchema = z.object({
  scorecardProofUrl: z.string().trim().optional().or(z.literal("")),
  videoProofUrl: z.string().trim().optional().or(z.literal("")),
  placements: z.array(
    z.object({
      playerId: z.string().min(1),
      placement: z.coerce.number().int().min(1),
    })
  ),
  kills: z.array(
    z.object({
      playerId: z.string().min(1),
      kills: z.coerce.number().int().min(0),
    })
  ),
});
