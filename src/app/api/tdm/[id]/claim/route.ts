import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { claimTdmChallenge, TdmActionError } from "@/lib/tdm";

export async function POST(_request: Request, ctx: RouteContext<"/api/tdm/[id]/claim">) {
  const auth = await requireRole(["FREELANCER", "ADMIN"]);
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;

  try {
    const challenge = await claimTdmChallenge(id, auth.user.id);
    return NextResponse.json({ ok: true, challenge });
  } catch (err) {
    if (err instanceof TdmActionError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    console.error("tdm claim error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
