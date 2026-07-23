import { prisma } from "@/lib/prisma";
import { LiveOverviewStats } from "@/components/admin/LiveOverviewStats";

export default async function AdminOverviewPage() {
  const [activeMatches, escrowSum, openDisputes, pendingDeposits, pendingWithdrawals] = await Promise.all([
    prisma.match.count({ where: { status: { in: ["UNCLAIMED", "CLAIMED", "CREDENTIALS_SET", "LIVE"] } } }),
    prisma.wallet.aggregate({ _sum: { escrowBalance: true } }),
    prisma.tdmDispute.count({ where: { status: "OPEN" } }),
    prisma.transaction.count({ where: { type: "DEPOSIT", status: "PENDING" } }),
    prisma.transaction.count({ where: { type: "WITHDRAWAL", status: "PENDING" } }),
  ]);

  return (
    <LiveOverviewStats
      initial={{
        activeMatches,
        totalEscrowed: escrowSum._sum.escrowBalance ?? 0,
        openDisputes,
        pendingDeposits,
        pendingWithdrawals,
      }}
    />
  );
}
