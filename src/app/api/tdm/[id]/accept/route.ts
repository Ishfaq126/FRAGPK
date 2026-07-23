import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { acceptChallenge, TdmActionError } from "@/lib/tdm";
import { InsufficientBalanceError } from "@/lib/escrow";
import { acceptChallengeSchema } from "@/lib/validators/tdm";

export async function POST(request: Request, ctx: RouteContext<"/api/tdm/[id]/accept">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await ctx.params;
  const body = await request.json().catch(() => ({}));
  const parsed = acceptChallengeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  try {
    const challenge = await acceptChallenge(id, user.id, parsed.data.teamId);
    return NextResponse.json({ ok: true, challenge });
  } catch (err) {
    if (err instanceof InsufficientBalanceError) {
      return NextResponse.json({ error: "Insufficient balance to cover the wager" }, { status: 400 });
    }
    if (err instanceof TdmActionError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    console.error("tdm accept error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
