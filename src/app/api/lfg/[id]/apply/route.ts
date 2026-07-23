import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { applyToLfgPost, LfgActionError } from "@/lib/lfg";

export async function POST(_request: Request, ctx: RouteContext<"/api/lfg/[id]/apply">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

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
