import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { createTeam, getMyTeams } from "@/lib/teams";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const teams = await getMyTeams(user.id);
  return NextResponse.json({ ok: true, teams });
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const team = await createTeam(user.id);
  return NextResponse.json({ ok: true, team }, { status: 201 });
}
