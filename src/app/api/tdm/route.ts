import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/dal";
import { createChallenge, TdmActionError } from "@/lib/tdm";
import { InsufficientBalanceError } from "@/lib/escrow";
import { createChallengeSchema } from "@/lib/validators/tdm";

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json().catch(() => null);
  const parsed = createChallengeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  try {
    const challenge = await createChallenge({
      creatorId: user.id,
      teamSize: parsed.data.teamSize,
      wagerAmount: parsed.data.wagerAmount,
      teamId: parsed.data.teamId,
    });
    return NextResponse.json({ ok: true, challenge }, { status: 201 });
  } catch (err) {
    if (err instanceof InsufficientBalanceError) {
      return NextResponse.json({ error: "Insufficient balance to cover the wager" }, { status: 400 });
    }
    if (err instanceof TdmActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("tdm create error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
