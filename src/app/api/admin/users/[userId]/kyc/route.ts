import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { reviewKyc, UserActionError } from "@/lib/users";
import { kycReviewSchema } from "@/lib/validators/user";

export async function POST(request: Request, ctx: RouteContext<"/api/admin/users/[userId]/kyc">) {
  const auth = await requireRole(["ADMIN"]);
  if ("error" in auth) return auth.error;

  const { userId } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = kycReviewSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  try {
    const user = await reviewKyc({
      adminId: auth.user.id,
      userId,
      decision: parsed.data.decision,
      note: parsed.data.note,
    });
    return NextResponse.json({ ok: true, user });
  } catch (err) {
    if (err instanceof UserActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    throw err;
  }
}
