import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { reviewTdmResult, TdmActionError } from "@/lib/tdm";
import { reviewTdmResultSchema } from "@/lib/validators/tdm";
import { broadcastServer, adminOverviewTopic } from "@/lib/realtime/channels";

export async function POST(request: Request, ctx: RouteContext<"/api/tdm/[id]/review">) {
  const auth = await requireRole(["ADMIN"]);
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = reviewTdmResultSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  try {
    const challenge = await reviewTdmResult({
      adminId: auth.user.id,
      challengeId: id,
      decision: parsed.data.decision,
      note: parsed.data.note,
    });
    if (challenge.status === "DISPUTED") {
      await broadcastServer(adminOverviewTopic(), "dispute_opened");
    }
    return NextResponse.json({ ok: true, challenge });
  } catch (err) {
    if (err instanceof TdmActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("tdm review error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
