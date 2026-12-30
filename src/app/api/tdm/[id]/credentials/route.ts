import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/dal";
import { getTdmCredentials } from "@/lib/tdm";

export async function GET(_request: Request, ctx: RouteContext<"/api/tdm/[id]/credentials">) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { id } = await ctx.params;
  const result = await getTdmCredentials(id, user.id);
  return NextResponse.json(result);
}
