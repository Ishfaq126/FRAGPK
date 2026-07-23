import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { submitKyc } from "@/lib/users";
import { z } from "zod";

const schema = z.object({
  cnicNumber: z.string().trim().min(13, "Enter a valid 13-digit CNIC number"),
  cnicFrontUrl: z.string().trim().min(1, "Front image is required"),
  cnicBackUrl: z.string().trim().min(1, "Back image is required"),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const updated = await submitKyc({ userId: user.id, ...parsed.data });
  return NextResponse.json({ ok: true, user: updated });
}
