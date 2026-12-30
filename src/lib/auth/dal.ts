import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionPayload } from "@/lib/auth/session";
import type { Role } from "@/generated/prisma/enums";

/**
 * Live DB lookup (not just the JWT claims) so a ban or role change takes
 * effect immediately instead of waiting for the session to expire.
 * Cached per request via React's `cache` to avoid duplicate queries.
 */
export const getCurrentUser = cache(async () => {
  const session = await getSessionPayload();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      phone: true,
      pubgUid: true,
      pubgIgn: true,
      pubgLevel: true,
      pubgRank: true,
      role: true,
      isBanned: true,
      referralCode: true,
      withdrawalPinHash: true,
    },
  });
  if (!user) return null;

  const { withdrawalPinHash, ...safe } = user;
  return { ...safe, hasWithdrawalPin: !!withdrawalPinHash };
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** For Server Components/pages: redirects instead of returning null. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.isBanned) redirect("/banned");
  return user;
}

export async function requirePageRole(roles: Role[]): Promise<CurrentUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/app/dashboard");
  return user;
}

/** For Route Handlers open to every role — still rejects signed-out and banned accounts. */
export function requireApiUser() {
  return requireRole(["PLAYER", "FREELANCER", "ADMIN"]);
}

/**
 * For Route Handlers: returns a ready-to-return NextResponse on failure
 * instead of throwing, so handlers stay simple:
 *   const auth = await requireRole(["ADMIN"]);
 *   if ("error" in auth) return auth.error;
 */
export async function requireRole(
  roles: Role[]
): Promise<{ user: CurrentUser } | { error: NextResponse }> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Not authenticated" }, { status: 401 }) };
  }
  if (user.isBanned) {
    return { error: NextResponse.json({ error: "Account banned" }, { status: 403 }) };
  }
  if (!roles.includes(user.role)) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { user };
}
