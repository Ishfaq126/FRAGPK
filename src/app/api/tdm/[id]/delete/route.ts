import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { deleteChallenge, TdmActionError } from "@/lib/tdm";

export async function POST(_request: Request, ctx: RouteContext<"/api/tdm/[id]/delete">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await ctx.params;

  try {
    const challenge = await deleteChallenge(id, user.id);
    return NextResponse.json({ ok: true, challenge });
  } catch (err) {
    if (err instanceof TdmActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("tdm delete error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
