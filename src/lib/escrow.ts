import "server-only";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { WITHDRAWAL_KYC_THRESHOLD } from "@/lib/money";
import { verifyPassword } from "@/lib/auth/password";
import { rateLimit } from "@/lib/rate-limit";

type Tx = Prisma.TransactionClient;

export class InsufficientBalanceError extends Error {
  constructor() {
    super("Insufficient balance");
  }
}

export class KycRequiredError extends Error {
  constructor() {
    super("CNIC/KYC verification is required before withdrawing this amount");
  }
}

export class PinNotSetError extends Error {
  constructor() {
    super("Set a withdrawal PIN before requesting a withdrawal");
  }
}

export class InvalidPinError extends Error {
  constructor() {
    super("Incorrect withdrawal PIN");
  }
}

export class PinRateLimitError extends Error {
  constructor() {
    super("Too many incorrect PIN attempts. Try again later.");
  }
}

// ---------------------------------------------------------------------------
// Low-level wallet primitives. Every one of these must run inside a single
// prisma.$transaction — never call two of these across separate round trips,
// or a crash mid-flow can leave money in limbo. Reused directly by the
// Matches and TDM Challenger modules for entry fees / wager escrow.
// ---------------------------------------------------------------------------

export async function debitReal(tx: Tx, userId: string, amount: number) {
  const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId } });
  if (wallet.realBalance < amount) throw new InsufficientBalanceError();
  return tx.wallet.update({
    where: { userId },
    data: { realBalance: { decrement: amount } },
  });
}

export async function creditReal(tx: Tx, userId: string, amount: number) {
  return tx.wallet.update({
    where: { userId },
    data: { realBalance: { increment: amount } },
  });
}

/** Locks funds for a wager or a pending withdrawal request. */
export async function moveRealToEscrow(tx: Tx, userId: string, amount: number) {
  await debitReal(tx, userId, amount);
  return tx.wallet.update({
    where: { userId },
    data: { escrowBalance: { increment: amount } },
  });
}

/** Refunds locked funds back to spendable balance (rejected withdrawal, deleted TDM challenge, cancelled match). */
export async function releaseEscrowToReal(tx: Tx, userId: string, amount: number) {
  await tx.wallet.update({
    where: { userId },
    data: { escrowBalance: { decrement: amount } },
  });
  return creditReal(tx, userId, amount);
}

/** Finalizes locked funds leaving this user's wallet entirely (approved withdrawal, lost wager). */
export async function removeFromEscrow(tx: Tx, userId: string, amount: number) {
  return tx.wallet.update({
    where: { userId },
    data: { escrowBalance: { decrement: amount } },
  });
}

export async function writeAudit(
  tx: Tx,
  params: {
    actorAdminId: string;
    action: string;
    targetType: string;
    targetId: string;
    beforeJson?: Prisma.InputJsonValue;
    afterJson?: Prisma.InputJsonValue;
    note?: string;
  }
) {
  return tx.auditLog.create({ data: params });
}

// ---------------------------------------------------------------------------
// Deposit workflow (manual EasyPaisa/JazzCash TRX ID verification)
// ---------------------------------------------------------------------------

export async function submitDeposit(params: {
  userId: string;
  amount: number;
  paymentGateway: "EASYPAISA" | "JAZZCASH";
  trxIdReference: string;
  proofImageUrl?: string;
}) {
  return prisma.transaction.create({
    data: {
      userId: params.userId,
      type: "DEPOSIT",
      amount: params.amount,
      paymentGateway: params.paymentGateway,
      trxIdReference: params.trxIdReference,
      proofImageUrl: params.proofImageUrl,
      status: "PENDING",
    },
  });
}

export async function reviewDeposit(params: {
  adminId: string;
  transactionId: string;
  decision: "APPROVED" | "REJECTED";
  note?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const record = await tx.transaction.findUniqueOrThrow({ where: { id: params.transactionId } });
    if (record.type !== "DEPOSIT" || record.status !== "PENDING") {
      throw new Error("This deposit is not pending review");
    }

    const walletBefore = await tx.wallet.findUniqueOrThrow({ where: { userId: record.userId } });

    if (params.decision === "APPROVED") {
      await creditReal(tx, record.userId, record.amount);
    }

    const updated = await tx.transaction.update({
      where: { id: record.id },
      data: {
        status: params.decision,
        reviewedByAdminId: params.adminId,
        reviewedAt: new Date(),
        note: params.note,
      },
    });

    const walletAfter = await tx.wallet.findUniqueOrThrow({ where: { userId: record.userId } });

    await writeAudit(tx, {
      actorAdminId: params.adminId,
      action: `DEPOSIT_${params.decision}`,
      targetType: "Transaction",
      targetId: record.id,
      beforeJson: { realBalance: walletBefore.realBalance },
      afterJson: { realBalance: walletAfter.realBalance },
      note: params.note,
    });

    return updated;
  });
}

// ---------------------------------------------------------------------------
// Withdrawal workflow — funds are held in escrow from request time (not
// approval time) so a user can't double-spend a pending withdrawal.
// ---------------------------------------------------------------------------

export async function getCumulativeApprovedWithdrawals(userId: string): Promise<number> {
  const result = await prisma.transaction.aggregate({
    where: { userId, type: "WITHDRAWAL", status: "APPROVED" },
    _sum: { amount: true },
  });
  return result._sum.amount ?? 0;
}

export async function requestWithdrawal(params: { userId: string; amount: number; pin: string }) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: params.userId } });

  if (!user.withdrawalPinHash) throw new PinNotSetError();

  // 6-digit PIN is only 1M combinations — rate limit attempts hard.
  const limited = rateLimit(`withdrawal-pin:${params.userId}`, 5, 15 * 60_000);
  if (!limited.ok) throw new PinRateLimitError();

  const validPin = await verifyPassword(params.pin, user.withdrawalPinHash);
  if (!validPin) throw new InvalidPinError();

  const cumulative = await getCumulativeApprovedWithdrawals(params.userId);

  if (cumulative + params.amount > WITHDRAWAL_KYC_THRESHOLD && user.kycStatus !== "APPROVED") {
    throw new KycRequiredError();
  }

  return prisma.$transaction(async (tx) => {
    await moveRealToEscrow(tx, params.userId, params.amount);
    return tx.transaction.create({
      data: {
        userId: params.userId,
        type: "WITHDRAWAL",
        amount: params.amount,
        status: "PENDING",
      },
    });
  });
}

export async function reviewWithdrawal(params: {
  adminId: string;
  transactionId: string;
  decision: "APPROVED" | "REJECTED";
  note?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const record = await tx.transaction.findUniqueOrThrow({ where: { id: params.transactionId } });
    if (record.type !== "WITHDRAWAL" || record.status !== "PENDING") {
      throw new Error("This withdrawal is not pending review");
    }

    const walletBefore = await tx.wallet.findUniqueOrThrow({ where: { userId: record.userId } });

    if (params.decision === "APPROVED") {
      await removeFromEscrow(tx, record.userId, record.amount);
    } else {
      await releaseEscrowToReal(tx, record.userId, record.amount);
    }

    const updated = await tx.transaction.update({
      where: { id: record.id },
      data: {
        status: params.decision,
        reviewedByAdminId: params.adminId,
        reviewedAt: new Date(),
        note: params.note,
      },
    });

    const walletAfter = await tx.wallet.findUniqueOrThrow({ where: { userId: record.userId } });

    await writeAudit(tx, {
      actorAdminId: params.adminId,
      action: `WITHDRAWAL_${params.decision}`,
      targetType: "Transaction",
      targetId: record.id,
      beforeJson: { realBalance: walletBefore.realBalance, escrowBalance: walletBefore.escrowBalance },
      afterJson: { realBalance: walletAfter.realBalance, escrowBalance: walletAfter.escrowBalance },
      note: params.note,
    });

    return updated;
  });
}

// ---------------------------------------------------------------------------
// Manual balance adjustment (admin correction, positive or negative)
// ---------------------------------------------------------------------------

export async function adjustBalance(params: {
  adminId: string;
  userId: string;
  amount: number; // positive = credit, negative = debit
  note: string;
}) {
  return prisma.$transaction(async (tx) => {
    const walletBefore = await tx.wallet.findUniqueOrThrow({ where: { userId: params.userId } });

    if (params.amount >= 0) {
      await creditReal(tx, params.userId, params.amount);
    } else {
      await debitReal(tx, params.userId, -params.amount);
    }

    const record = await tx.transaction.create({
      data: {
        userId: params.userId,
        type: "ADJUSTMENT",
        amount: params.amount,
        status: "APPROVED",
        reviewedByAdminId: params.adminId,
        reviewedAt: new Date(),
        note: params.note,
      },
    });

    const walletAfter = await tx.wallet.findUniqueOrThrow({ where: { userId: params.userId } });

    await writeAudit(tx, {
      actorAdminId: params.adminId,
      action: "BALANCE_ADJUSTMENT",
      targetType: "Wallet",
      targetId: params.userId,
      beforeJson: { realBalance: walletBefore.realBalance },
      afterJson: { realBalance: walletAfter.realBalance },
      note: params.note,
    });

    return record;
  });
}
