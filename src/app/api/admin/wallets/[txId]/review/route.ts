import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { reviewDeposit, reviewWithdrawal } from "@/lib/escrow";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const reviewSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().trim().optional(),
});

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/admin/wallets/[txId]/review">
) {
  const auth = await requireRole(["ADMIN"]);
  if ("error" in auth) return auth.error;

  const { txId } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const record = await prisma.transaction.findUnique({ where: { id: txId } });
  if (!record) return NextResponse.json({ error: "Transaction not found" }, { status: 404 });

  try {
    const result =
      record.type === "DEPOSIT"
        ? await reviewDeposit({
            adminId: auth.user.id,
            transactionId: txId,
            decision: parsed.data.decision,
            note: parsed.data.note,
          })
        : await reviewWithdrawal({
            adminId: auth.user.id,
            transactionId: txId,
            decision: parsed.data.decision,
            note: parsed.data.note,
          });

    return NextResponse.json({ ok: true, transaction: result });
  } catch (err) {
    console.error("wallet review error", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Something went wrong" },
      { status: 400 }
    );
  }
}
