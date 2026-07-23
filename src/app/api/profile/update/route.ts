import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { updateProfile, UserActionError } from "@/lib/users";
import { updateProfileSchema } from "@/lib/validators/user";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const updated = await updateProfile({ userId: user.id, ...parsed.data });
    return NextResponse.json({ ok: true, user: updated });
  } catch (err) {
    if (err instanceof UserActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("profile update error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
