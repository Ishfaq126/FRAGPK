import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/dal";
import { removeTeamMember, TeamActionError } from "@/lib/teams";

export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/teams/[id]/members/[userId]">
) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { id, userId } = await ctx.params;

  try {
    await removeTeamMember({ teamId: id, captainId: user.id, memberUserId: userId });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof TeamActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("team remove member error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
