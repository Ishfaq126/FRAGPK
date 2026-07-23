import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { reviewSubmission, MatchActionError } from "@/lib/matches";
import { prisma } from "@/lib/prisma";
import { reviewSubmissionSchema } from "@/lib/validators/match";

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/matches/[matchId]/review">
) {
  const auth = await requireRole(["ADMIN"]);
  if ("error" in auth) return auth.error;

  const { matchId } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = reviewSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const submission = await prisma.freelancerSubmission.findFirst({
    where: { matchId, adminApprovalStatus: "PENDING" },
    orderBy: { createdAt: "desc" },
  });
  if (!submission) {
    return NextResponse.json({ error: "No pending submission for this match" }, { status: 404 });
  }

  try {
    const result = await reviewSubmission({
      adminId: auth.user.id,
      submissionId: submission.id,
      decision: parsed.data.decision,
      note: parsed.data.note,
    });
    return NextResponse.json({ ok: true, submission: result });
  } catch (err) {
    if (err instanceof MatchActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("match review error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
