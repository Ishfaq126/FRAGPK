import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { submitTdmResult, TdmActionError } from "@/lib/tdm";
import { submitTdmResultSchema } from "@/lib/validators/tdm";

export async function POST(request: Request, ctx: RouteContext<"/api/tdm/[id]/submit-result">) {
  const auth = await requireRole(["FREELANCER", "ADMIN"]);
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = submitTdmResultSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  try {
    const challenge = await submitTdmResult({
      challengeId: id,
      freelancerId: auth.user.id,
      winnerTeamId: parsed.data.winnerTeamId,
      proofUrl: parsed.data.proofUrl || undefined,
    });
    return NextResponse.json({ ok: true, challenge }, { status: 201 });
  } catch (err) {
    if (err instanceof TdmActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("tdm submit-result error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
