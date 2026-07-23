import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { createMatch } from "@/lib/matches";
import { createMatchSchema } from "@/lib/validators/match";
import { parsePktDateTimeLocal } from "@/lib/datetime";

export async function POST(request: Request) {
  const auth = await requireRole(["ADMIN"]);
  if ("error" in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = createMatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const startTime = parsePktDateTimeLocal(parsed.data.startTime);
  if (Number.isNaN(startTime.getTime()) || startTime <= new Date()) {
    return NextResponse.json({ error: "Start time must be in the future" }, { status: 400 });
  }

  const match = await createMatch({
    adminId: auth.user.id,
    title: parsed.data.title,
    mode: parsed.data.mode,
    entryFeePerPlayer: parsed.data.entryFeePerPlayer,
    prizePool: parsed.data.prizePool,
    payoutStructure: parsed.data.payoutStructure,
    killRewardPerKill: parsed.data.killRewardPerKill,
    moderatorBounty: parsed.data.moderatorBounty,
    maxTeams: parsed.data.maxTeams,
    startTime,
    estimatedDurationMin: parsed.data.estimatedDurationMin,
  });

  return NextResponse.json({ ok: true, match }, { status: 201 });
}
