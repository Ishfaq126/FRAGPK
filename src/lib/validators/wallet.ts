import { z } from "zod";

export const depositSchema = z.object({
  amount: z.coerce.number().int().min(50, "Minimum deposit is Rs 50"),
  paymentGateway: z.enum(["EASYPAISA", "JAZZCASH"]),
  trxIdReference: z.string().trim().min(4, "Enter the transaction ID from your receipt"),
  proofImageUrl: z.string().trim().optional().or(z.literal("")),
});

export const withdrawSchema = z.object({
  amount: z.coerce.number().int().min(100, "Minimum withdrawal is Rs 100"),
  pin: z.string().regex(/^\d{6}$/, "Enter your 6-digit withdrawal PIN"),
});
