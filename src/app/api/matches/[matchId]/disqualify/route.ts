import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { disqualifyRegistration, MatchActionError } from "@/lib/matches";
import { disqualifySchema } from "@/lib/validators/match";

export async function POST(request: Request, ctx: RouteContext<"/api/matches/[matchId]/disqualify">) {
  const auth = await requireRole(["FREELANCER", "ADMIN"]);
  if ("error" in auth) return auth.error;

  const { matchId } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = disqualifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const registration = await disqualifyRegistration({
      matchId,
      playerId: parsed.data.playerId,
      reason: parsed.data.reason,
      actorId: auth.user.id,
      actorRole: auth.user.role as "FREELANCER" | "ADMIN",
    });
    return NextResponse.json({ ok: true, registration });
  } catch (err) {
    if (err instanceof MatchActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("disqualify error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
