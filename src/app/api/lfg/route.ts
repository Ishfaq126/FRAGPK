import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/dal";
import { createLfgPost } from "@/lib/lfg";
import { createLfgPostSchema } from "@/lib/validators/lfg";

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const body = await request.json().catch(() => null);
  const parsed = createLfgPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const post = await createLfgPost({
    authorId: user.id,
    title: parsed.data.title,
    description: parsed.data.description,
    mode: parsed.data.mode,
    levelRequirementMin: parsed.data.levelRequirementMin,
    rankRequirementMin: parsed.data.rankRequirementMin || undefined,
    slotsTotal: parsed.data.slotsTotal,
    expiresInHours: parsed.data.expiresInHours,
  });

  return NextResponse.json({ ok: true, post }, { status: 201 });
}
