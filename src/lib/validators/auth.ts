import { z } from "zod";

const phoneRegex = /^(\+92|0)3\d{9}$/;

export const registerSchema = z.object({
  phone: z.string().regex(phoneRegex, "Enter a valid Pakistani mobile number (e.g. 03001234567)"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  pubgUid: z.string().min(5, "PUBG UID looks too short").max(20),
  pubgIgn: z.string().min(2, "PUBG in-game name is required").max(30),
  pubgLevel: z.coerce.number().int().min(1).max(100),
  pubgRank: z.string().min(2, "PUBG rank is required").max(30),
  referralCode: z.string().trim().optional().or(z.literal("")),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  phone: z.string().regex(phoneRegex, "Enter a valid Pakistani mobile number"),
  password: z.string().min(1, "Password is required"),
});

export type LoginInput = z.infer<typeof loginSchema>;
