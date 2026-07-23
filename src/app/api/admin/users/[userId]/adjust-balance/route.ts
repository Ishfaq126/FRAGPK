import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { adjustBalance, InsufficientBalanceError } from "@/lib/escrow";
import { adjustBalanceSchema } from "@/lib/validators/user";

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/admin/users/[userId]/adjust-balance">
) {
  const auth = await requireRole(["ADMIN"]);
  if ("error" in auth) return auth.error;

  const { userId } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = adjustBalanceSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  try {
    const transaction = await adjustBalance({
      adminId: auth.user.id,
      userId,
      amount: parsed.data.amount,
      note: parsed.data.note,
    });
    return NextResponse.json({ ok: true, transaction });
  } catch (err) {
    if (err instanceof InsufficientBalanceError) {
      return NextResponse.json({ error: "Insufficient balance for this deduction" }, { status: 400 });
    }
    throw err;
  }
}
