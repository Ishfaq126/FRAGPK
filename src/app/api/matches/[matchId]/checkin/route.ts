import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { checkInForMatch, MatchActionError } from "@/lib/matches";

export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/matches/[matchId]/checkin">
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { matchId } = await ctx.params;

  try {
    const registration = await checkInForMatch(matchId, user.id);
    return NextResponse.json({ ok: true, registration });
  } catch (err) {
    if (err instanceof MatchActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("match checkin error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
