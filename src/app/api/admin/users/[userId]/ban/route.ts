import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { setBanStatus } from "@/lib/users";
import { banSchema } from "@/lib/validators/user";

export async function POST(request: Request, ctx: RouteContext<"/api/admin/users/[userId]/ban">) {
  const auth = await requireRole(["ADMIN"]);
  if ("error" in auth) return auth.error;

  const { userId } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = banSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const user = await setBanStatus({
    adminId: auth.user.id,
    userId,
    isBanned: parsed.data.isBanned,
    reason: parsed.data.reason,
  });
  return NextResponse.json({ ok: true, user });
}
