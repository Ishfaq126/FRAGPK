import "server-only";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/escrow";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

export class UserActionError extends Error {}

// Every mutation below returns the updated user to its API route, which
// serializes it straight to JSON — never let passwordHash (or other
// sensitive fields) leak into that response.
const SAFE_OMIT = { passwordHash: true, withdrawalPinHash: true } as const;

export async function setBanStatus(params: {
  adminId: string;
  userId: string;
  isBanned: boolean;
  reason?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.user.findUniqueOrThrow({ where: { id: params.userId } });
    const after = await tx.user.update({
      where: { id: params.userId },
      data: { isBanned: params.isBanned, banReason: params.isBanned ? params.reason : null },
      omit: SAFE_OMIT,
    });

    await writeAudit(tx, {
      actorAdminId: params.adminId,
      action: params.isBanned ? "USER_BANNED" : "USER_UNBANNED",
      targetType: "User",
      targetId: params.userId,
      beforeJson: { isBanned: before.isBanned },
      afterJson: { isBanned: after.isBanned },
      note: params.reason,
    });

    return after;
  });
}

/** Setting/changing the withdrawal PIN requires the account password as a secondary check. */
export async function setWithdrawalPin(params: {
  userId: string;
  currentPassword: string;
  newPin: string;
}) {
  if (!/^\d{6}$/.test(params.newPin)) {
    throw new UserActionError("PIN must be exactly 6 digits");
  }

  const user = await prisma.user.findUniqueOrThrow({ where: { id: params.userId } });
  const validPassword = await verifyPassword(params.currentPassword, user.passwordHash);
  if (!validPassword) throw new UserActionError("Incorrect password");

  const withdrawalPinHash = await hashPassword(params.newPin);
  return prisma.user.update({
    where: { id: params.userId },
    data: { withdrawalPinHash },
    omit: SAFE_OMIT,
  });
}

/** Players keep their own PUBG UID/IGN/level/rank current — this is exactly the data freelancers cross-check in the room, per the accuracy policy. */
export async function updateProfile(params: {
  userId: string;
  pubgUid: string;
  pubgIgn: string;
  pubgLevel: number;
  pubgRank: string;
}) {
  try {
    return await prisma.user.update({
      where: { id: params.userId },
      data: {
        pubgUid: params.pubgUid,
        pubgIgn: params.pubgIgn,
        pubgLevel: params.pubgLevel,
        pubgRank: params.pubgRank,
      },
      omit: SAFE_OMIT,
    });
  } catch (err) {
    if (
      err &&
      typeof err === "object" &&
      "code" in err &&
      err.code === "P2002"
    ) {
      throw new UserActionError("That PUBG UID is already registered to another account");
    }
    throw err;
  }
}

export async function promoteToFreelancer(params: { adminId: string; userId: string }) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.user.findUniqueOrThrow({ where: { id: params.userId } });
    if (before.role !== "PLAYER") {
      throw new UserActionError("Only players can be promoted to freelancer");
    }

    const after = await tx.user.update({
      where: { id: params.userId },
      data: { role: "FREELANCER" },
      omit: SAFE_OMIT,
    });

    await writeAudit(tx, {
      actorAdminId: params.adminId,
      action: "ROLE_PROMOTED_FREELANCER",
      targetType: "User",
      targetId: params.userId,
      beforeJson: { role: before.role },
      afterJson: { role: after.role },
    });

    return after;
  });
}
