import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { promoteToFreelancer, UserActionError } from "@/lib/users";

export async function POST(_request: Request, ctx: RouteContext<"/api/admin/users/[userId]/promote">) {
  const auth = await requireRole(["ADMIN"]);
  if ("error" in auth) return auth.error;

  const { userId } = await ctx.params;

  try {
    const user = await promoteToFreelancer({ adminId: auth.user.id, userId });
    return NextResponse.json({ ok: true, user });
  } catch (err) {
    if (err instanceof UserActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    throw err;
  }
}
