import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { generateReferralCode } from "@/lib/referral";
import { registerSchema } from "@/lib/validators/auth";
import { Prisma } from "@/generated/prisma/client";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limited = rateLimit(`register:${getClientIp(request)}`, 5, 60 * 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many registration attempts. Try again later." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { phone, password, pubgUid, pubgIgn, pubgLevel, pubgRank, referralCode } = parsed.data;

  let referredById: string | undefined;
  if (referralCode) {
    const referrer = await prisma.user.findUnique({ where: { referralCode } });
    referredById = referrer?.id;
  }

  const passwordHash = await hashPassword(password);

  try {
    const user = await prisma.user.create({
      data: {
        phone,
        passwordHash,
        pubgUid,
        pubgIgn,
        pubgLevel,
        pubgRank,
        referralCode: generateReferralCode(),
        referredById,
        wallet: { create: {} },
      },
      select: { id: true, role: true },
    });

    await createSession({ userId: user.id, role: user.role });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const target = (err.meta?.target as string[] | undefined)?.join(", ") ?? "field";
      return NextResponse.json(
        { error: `An account with this ${target} already exists.` },
        { status: 409 }
      );
    }
    console.error("register error", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
