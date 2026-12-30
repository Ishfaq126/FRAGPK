import "server-only";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { verifyPassword } from "@/lib/auth/password";
import { rateLimit } from "@/lib/rate-limit";

type Tx = Prisma.TransactionClient;

export class InsufficientBalanceError extends Error {
  constructor() {
    super("Insufficient balance");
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

/**
 * The balance check and the decrement must be a SINGLE atomic operation, not
 * a read-then-write — otherwise two concurrent debits (a double-click, two
 * browser tabs, a retried request) can both read the same pre-debit balance,
 * both pass the check, and both decrement, driving the wallet negative. The
 * `realBalance: { gte: amount }` condition is evaluated by Postgres as part
 * of the same UPDATE that does the decrement, so a concurrent second
 * transaction is forced to re-evaluate it against the already-decremented
 * value (via the row lock the first UPDATE holds) instead of stale data.
 */
export async function debitReal(tx: Tx, userId: string, amount: number) {
  const result = await tx.wallet.updateMany({
    where: { userId, realBalance: { gte: amount } },
    data: { realBalance: { decrement: amount } },
  });
  if (result.count === 0) {
    const wallet = await tx.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new Error("Wallet not found");
    throw new InsufficientBalanceError();
  }
  return tx.wallet.findUniqueOrThrow({ where: { userId } });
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

/**
 * Refunds locked funds back to spendable balance (rejected withdrawal,
 * deleted TDM challenge, cancelled match). Same atomic-conditional pattern as
 * debitReal — the escrow decrement can never take a wallet's escrowBalance
 * negative, even if this were ever (mistakenly, or via a race) invoked twice
 * for the same hold.
 */
export async function releaseEscrowToReal(tx: Tx, userId: string, amount: number) {
  const result = await tx.wallet.updateMany({
    where: { userId, escrowBalance: { gte: amount } },
    data: { escrowBalance: { decrement: amount } },
  });
  if (result.count === 0) {
    throw new Error(`Escrow release mismatch for user ${userId}: refusing to release more than is held`);
  }
  return creditReal(tx, userId, amount);
}

/** Finalizes locked funds leaving this user's wallet entirely (approved withdrawal, lost wager). */
export async function removeFromEscrow(tx: Tx, userId: string, amount: number) {
  const result = await tx.wallet.updateMany({
    where: { userId, escrowBalance: { gte: amount } },
    data: { escrowBalance: { decrement: amount } },
  });
  if (result.count === 0) {
    throw new Error(`Escrow removal mismatch for user ${userId}: refusing to remove more than is held`);
  }
  return tx.wallet.findUniqueOrThrow({ where: { userId } });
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
    // Atomically claim the PENDING row before touching any money — if this
    // deposit was already reviewed (including by a concurrent duplicate
    // request, e.g. a double-click), `count` comes back 0 and we abort
    // before ever crediting the wallet a second time.
    const claim = await tx.transaction.updateMany({
      where: { id: params.transactionId, type: "DEPOSIT", status: "PENDING" },
      data: {
        status: params.decision,
        reviewedByAdminId: params.adminId,
        reviewedAt: new Date(),
        note: params.note,
      },
    });
    if (claim.count === 0) {
      throw new Error("This deposit is not pending review");
    }

    const record = await tx.transaction.findUniqueOrThrow({ where: { id: params.transactionId } });

    if (params.decision === "APPROVED" && record.trxIdReference) {
      // One gateway receipt = one credit. The lock serializes approvals of
      // the same TRX ID so two admins can't both pass the check below.
      const trxId = record.trxIdReference;
      const lockKey = `deposit:${record.paymentGateway}:${trxId.toLowerCase()}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
      const alreadyCredited = await tx.transaction.findFirst({
        where: {
          id: { not: record.id },
          type: "DEPOSIT",
          status: "APPROVED",
          paymentGateway: record.paymentGateway,
          trxIdReference: { equals: trxId, mode: "insensitive" },
        },
      });
      if (alreadyCredited) {
        throw new Error("This TRX ID has already been credited on another deposit");
      }
    }

    const walletBefore = await tx.wallet.findUniqueOrThrow({ where: { userId: record.userId } });

    if (params.decision === "APPROVED") {
      await creditReal(tx, record.userId, record.amount);
    }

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

    return record;
  });
}

// ---------------------------------------------------------------------------
// Withdrawal workflow — funds are held in escrow from request time (not
// approval time) so a user can't double-spend a pending withdrawal.
// ---------------------------------------------------------------------------

export async function requestWithdrawal(params: { userId: string; amount: number; pin: string }) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: params.userId } });

  if (!user.withdrawalPinHash) throw new PinNotSetError();

  // 6-digit PIN is only 1M combinations — rate limit attempts hard.
  const limited = rateLimit(`withdrawal-pin:${params.userId}`, 5, 15 * 60_000);
  if (!limited.ok) throw new PinRateLimitError();

  const validPin = await verifyPassword(params.pin, user.withdrawalPinHash);
  if (!validPin) throw new InvalidPinError();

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
    // Same atomic-claim-first pattern as reviewDeposit — otherwise a
    // double-reject could call releaseEscrowToReal twice and double-credit
    // the user's real balance.
    const claim = await tx.transaction.updateMany({
      where: { id: params.transactionId, type: "WITHDRAWAL", status: "PENDING" },
      data: {
        status: params.decision,
        reviewedByAdminId: params.adminId,
        reviewedAt: new Date(),
        note: params.note,
      },
    });
    if (claim.count === 0) {
      throw new Error("This withdrawal is not pending review");
    }

    const record = await tx.transaction.findUniqueOrThrow({ where: { id: params.transactionId } });
    const walletBefore = await tx.wallet.findUniqueOrThrow({ where: { userId: record.userId } });

    if (params.decision === "APPROVED") {
      await removeFromEscrow(tx, record.userId, record.amount);
    } else {
      await releaseEscrowToReal(tx, record.userId, record.amount);
    }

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

    return record;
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
