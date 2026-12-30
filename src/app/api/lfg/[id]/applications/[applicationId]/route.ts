import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/dal";
import { respondToApplication, LfgActionError } from "@/lib/lfg";
import { respondApplicationSchema } from "@/lib/validators/lfg";

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/lfg/[id]/applications/[applicationId]">
) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { id, applicationId } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = respondApplicationSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  try {
    const application = await respondToApplication({
      postId: id,
      applicationId,
      authorId: user.id,
      decision: parsed.data.decision,
    });
    return NextResponse.json({ ok: true, application });
  } catch (err) {
    if (err instanceof LfgActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("lfg respond error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
