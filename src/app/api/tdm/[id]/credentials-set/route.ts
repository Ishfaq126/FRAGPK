import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { setTdmCredentials, TdmActionError } from "@/lib/tdm";
import { credentialsSetSchema } from "@/lib/validators/match";
import { broadcastServer, tdmTopic } from "@/lib/realtime/channels";

export async function POST(request: Request, ctx: RouteContext<"/api/tdm/[id]/credentials-set">) {
  const auth = await requireRole(["FREELANCER", "ADMIN"]);
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = credentialsSetSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  try {
    const challenge = await setTdmCredentials({
      challengeId: id,
      actorId: auth.user.id,
      actorRole: auth.user.role as "FREELANCER" | "ADMIN",
      roomId: parsed.data.roomId,
      roomPassword: parsed.data.roomPassword,
    });
    // Non-secret ping only — the actual room ID/password is only ever served via
    // the authenticated GET /api/tdm/[id]/credentials endpoint.
    await broadcastServer(tdmTopic(id), "credentials_set");
    return NextResponse.json({ ok: true, challenge });
  } catch (err) {
    if (err instanceof TdmActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("tdm credentials-set error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
