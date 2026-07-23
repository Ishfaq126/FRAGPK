import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { getTdmCredentials } from "@/lib/tdm";

export async function GET(_request: Request, ctx: RouteContext<"/api/tdm/[id]/credentials">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await ctx.params;
  const result = await getTdmCredentials(id, user.id);
  return NextResponse.json(result);
}
