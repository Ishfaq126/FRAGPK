import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/dal";
import { deleteChallenge, TdmActionError } from "@/lib/tdm";

export async function POST(_request: Request, ctx: RouteContext<"/api/tdm/[id]/delete">) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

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
