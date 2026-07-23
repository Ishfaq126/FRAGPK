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

export async function reviewKyc(params: {
  adminId: string;
  userId: string;
  decision: "APPROVED" | "REJECTED";
  note?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.user.findUniqueOrThrow({ where: { id: params.userId } });
    if (before.kycStatus !== "PENDING") {
      throw new UserActionError("This user's KYC is not pending review");
    }

    const after = await tx.user.update({
      where: { id: params.userId },
      data: { kycStatus: params.decision },
      omit: SAFE_OMIT,
    });

    await writeAudit(tx, {
      actorAdminId: params.adminId,
      action: `KYC_${params.decision}`,
      targetType: "User",
      targetId: params.userId,
      beforeJson: { kycStatus: before.kycStatus },
      afterJson: { kycStatus: after.kycStatus },
      note: params.note,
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

export async function submitKyc(params: {
  userId: string;
  cnicNumber: string;
  cnicFrontUrl: string;
  cnicBackUrl: string;
}) {
  return prisma.user.update({
    where: { id: params.userId },
    data: {
      cnicNumber: params.cnicNumber,
      cnicFrontUrl: params.cnicFrontUrl,
      cnicBackUrl: params.cnicBackUrl,
      kycStatus: "PENDING",
    },
    omit: SAFE_OMIT,
  });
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
