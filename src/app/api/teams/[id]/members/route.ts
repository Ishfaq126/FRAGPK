import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/dal";
import { addTeamMember, TeamActionError } from "@/lib/teams";
import { addTeamMemberSchema } from "@/lib/validators/team";

export async function POST(request: Request, ctx: RouteContext<"/api/teams/[id]/members">) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = addTeamMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const member = await addTeamMember({
      teamId: id,
      captainId: user.id,
      memberPubgUid: parsed.data.memberPubgUid,
    });
    return NextResponse.json({ ok: true, member }, { status: 201 });
  } catch (err) {
    if (err instanceof TeamActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("team add member error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
