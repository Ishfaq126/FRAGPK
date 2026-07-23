import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireRole(["ADMIN"]);
  if ("error" in auth) return auth.error;

  const [activeMatches, escrowSum, openDisputes, pendingDeposits, pendingWithdrawals] = await Promise.all([
    prisma.match.count({ where: { status: { in: ["UNCLAIMED", "CLAIMED", "CREDENTIALS_SET", "LIVE"] } } }),
    prisma.wallet.aggregate({ _sum: { escrowBalance: true } }),
    prisma.tdmDispute.count({ where: { status: "OPEN" } }),
    prisma.transaction.count({ where: { type: "DEPOSIT", status: "PENDING" } }),
    prisma.transaction.count({ where: { type: "WITHDRAWAL", status: "PENDING" } }),
  ]);

  return NextResponse.json({
    activeMatches,
    totalEscrowed: escrowSum._sum.escrowBalance ?? 0,
    openDisputes,
    pendingDeposits,
    pendingWithdrawals,
  });
}
