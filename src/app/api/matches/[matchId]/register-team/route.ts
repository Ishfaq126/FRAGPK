import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { registerTeamForMatch, MatchActionError } from "@/lib/matches";
import { InsufficientBalanceError } from "@/lib/escrow";
import { registerTeamSchema } from "@/lib/validators/team";

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/matches/[matchId]/register-team">
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { matchId } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = registerTeamSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const registrations = await registerTeamForMatch({
      matchId,
      captainId: user.id,
      teamId: parsed.data.teamId,
      splitMode: parsed.data.splitMode,
      customShares: parsed.data.customShares,
    });
    return NextResponse.json({ ok: true, registrations }, { status: 201 });
  } catch (err) {
    if (err instanceof InsufficientBalanceError) {
      return NextResponse.json({ error: "Insufficient balance to cover the entry fee" }, { status: 400 });
    }
    if (err instanceof MatchActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("register team error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
