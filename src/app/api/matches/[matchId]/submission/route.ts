import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { submitMatchResults, MatchActionError } from "@/lib/matches";
import { submissionSchema } from "@/lib/validators/match";

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/matches/[matchId]/submission">
) {
  const auth = await requireRole(["FREELANCER", "ADMIN"]);
  if ("error" in auth) return auth.error;

  const { matchId } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = submissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const submission = await submitMatchResults({
      matchId,
      freelancerId: auth.user.id,
      scorecardProofUrl: parsed.data.scorecardProofUrl || undefined,
      videoProofUrl: parsed.data.videoProofUrl || undefined,
      placements: parsed.data.placements,
      kills: parsed.data.kills,
    });
    return NextResponse.json({ ok: true, submission }, { status: 201 });
  } catch (err) {
    if (err instanceof MatchActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("submission error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
