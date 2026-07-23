import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { resolveDispute, TdmActionError } from "@/lib/tdm";
import { resolveDisputeSchema } from "@/lib/validators/dispute";

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/admin/tdm-disputes/[id]/resolve">
) {
  const auth = await requireRole(["ADMIN"]);
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = resolveDisputeSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  try {
    const challenge = await resolveDispute({
      adminId: auth.user.id,
      disputeId: id,
      winnerTeamId: parsed.data.winnerTeamId,
      resolutionNote: parsed.data.resolutionNote,
    });
    return NextResponse.json({ ok: true, challenge });
  } catch (err) {
    if (err instanceof TdmActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("dispute resolve error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
