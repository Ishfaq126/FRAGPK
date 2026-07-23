import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { getMatchCredentials } from "@/lib/matches";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/matches/[matchId]/credentials">
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { matchId } = await ctx.params;
  const result = await getMatchCredentials(matchId, user.id);
  return NextResponse.json(result);
}
