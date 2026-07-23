import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { raiseDispute, TdmActionError } from "@/lib/tdm";
import { raiseDisputeSchema } from "@/lib/validators/tdm";
import { broadcastServer, adminOverviewTopic } from "@/lib/realtime/channels";

export async function POST(request: Request, ctx: RouteContext<"/api/tdm/[id]/dispute">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = raiseDisputeSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  try {
    const challenge = await raiseDispute({ challengeId: id, raisedById: user.id, reason: parsed.data.reason });
    await broadcastServer(adminOverviewTopic(), "dispute_opened");
    return NextResponse.json({ ok: true, challenge });
  } catch (err) {
    if (err instanceof TdmActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("tdm dispute error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
