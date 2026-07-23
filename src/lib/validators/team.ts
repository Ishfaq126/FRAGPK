import { z } from "zod";

export const addTeamMemberSchema = z.object({
  memberPubgUid: z.string().trim().min(1, "PUBG UID is required"),
});

export const registerTeamSchema = z.object({
  teamId: z.string().min(1),
  splitMode: z.enum(["CAPTAIN_PAYS", "EQUAL", "CUSTOM"]),
  customShares: z.record(z.string(), z.coerce.number().int().min(0)).optional(),
});
