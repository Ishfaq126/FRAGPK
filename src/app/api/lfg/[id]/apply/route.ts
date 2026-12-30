import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/dal";
import { applyToLfgPost, LfgActionError } from "@/lib/lfg";

export async function POST(_request: Request, ctx: RouteContext<"/api/lfg/[id]/apply">) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { id } = await ctx.params;

  try {
    const application = await applyToLfgPost(id, user.id);
    return NextResponse.json({ ok: true, application }, { status: 201 });
  } catch (err) {
    if (err instanceof LfgActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("lfg apply error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
