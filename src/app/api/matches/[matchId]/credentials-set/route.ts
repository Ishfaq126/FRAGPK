import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { setMatchCredentials, MatchActionError } from "@/lib/matches";
import { credentialsSetSchema } from "@/lib/validators/match";
import { broadcastServer, matchTopic } from "@/lib/realtime/channels";

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/matches/[matchId]/credentials-set">
) {
  const auth = await requireRole(["FREELANCER", "ADMIN"]);
  if ("error" in auth) return auth.error;

  const { matchId } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = credentialsSetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  try {
    const match = await setMatchCredentials({
      matchId,
      actorId: auth.user.id,
      actorRole: auth.user.role as "FREELANCER" | "ADMIN",
      roomId: parsed.data.roomId,
      roomPassword: parsed.data.roomPassword,
    });
    await broadcastServer(matchTopic(matchId), "credentials_set");
    return NextResponse.json({ ok: true, match });
  } catch (err) {
    if (err instanceof MatchActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("credentials-set error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
