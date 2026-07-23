import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { claimMatch, MatchActionError } from "@/lib/matches";

export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/matches/[matchId]/claim">
) {
  const auth = await requireRole(["FREELANCER", "ADMIN"]);
  if ("error" in auth) return auth.error;

  const { matchId } = await ctx.params;

  try {
    const match = await claimMatch(matchId, auth.user.id);
    return NextResponse.json({ ok: true, match });
  } catch (err) {
    if (err instanceof MatchActionError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    console.error("match claim error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
