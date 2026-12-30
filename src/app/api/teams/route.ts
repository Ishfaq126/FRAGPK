import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/dal";
import { createTeam, getMyTeams } from "@/lib/teams";

export async function GET() {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const teams = await getMyTeams(user.id);
  return NextResponse.json({ ok: true, teams });
}

export async function POST() {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const team = await createTeam(user.id);
  return NextResponse.json({ ok: true, team }, { status: 201 });
}
