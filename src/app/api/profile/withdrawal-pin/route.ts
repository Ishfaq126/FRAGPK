import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { setWithdrawalPin, UserActionError } from "@/lib/users";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { z } from "zod";

const schema = z.object({
  currentPassword: z.string().min(1, "Password is required"),
  newPin: z.string().regex(/^\d{6}$/, "PIN must be exactly 6 digits"),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const limited = rateLimit(`set-pin:${getClientIp(request)}:${user.id}`, 10, 15 * 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    await setWithdrawalPin({
      userId: user.id,
      currentPassword: parsed.data.currentPassword,
      newPin: parsed.data.newPin,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof UserActionError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    throw err;
  }
}
