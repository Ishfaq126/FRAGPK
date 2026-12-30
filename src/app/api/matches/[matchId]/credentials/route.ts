import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/dal";
import { getMatchCredentials } from "@/lib/matches";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/matches/[matchId]/credentials">
) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { matchId } = await ctx.params;
  const result = await getMatchCredentials(matchId, user.id);
  return NextResponse.json(result);
}
