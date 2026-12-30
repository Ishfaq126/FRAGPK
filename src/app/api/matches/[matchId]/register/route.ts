import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/dal";
import { registerForMatch, MatchActionError } from "@/lib/matches";
import { InsufficientBalanceError } from "@/lib/escrow";

export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/matches/[matchId]/register">
) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { matchId } = await ctx.params;

  try {
    const registration = await registerForMatch(matchId, user.id);
    return NextResponse.json({ ok: true, registration }, { status: 201 });
  } catch (err) {
    if (err instanceof InsufficientBalanceError) {
      return NextResponse.json({ error: "Insufficient balance to cover the entry fee" }, { status: 400 });
    }
    if (err instanceof MatchActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("match register error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
