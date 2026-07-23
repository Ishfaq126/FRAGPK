import "server-only";
import { prisma } from "@/lib/prisma";

export async function getTopEarners(limit = 20) {
  const grouped = await prisma.transaction.groupBy({
    by: ["userId"],
    where: { type: { in: ["PRIZE_PAYOUT", "BOUNTY"] }, status: "APPROVED" },
    _sum: { amount: true },
    orderBy: { _sum: { amount: "desc" } },
    take: limit,
  });

  const users = await prisma.user.findMany({
    where: { id: { in: grouped.map((g) => g.userId) } },
    select: { id: true, pubgIgn: true, pubgRank: true, role: true },
  });
  const userMap = new Map(users.map((u) => [u.id, u]));

  return grouped
    .map((g) => ({ user: userMap.get(g.userId), totalEarnings: g._sum.amount ?? 0 }))
    .filter((row): row is { user: NonNullable<typeof row.user>; totalEarnings: number } => !!row.user);
}

export async function getTopTdmWinners(limit = 20) {
  const completed = await prisma.tdmChallenge.findMany({
    where: { status: "COMPLETED", winnerTeamId: { not: null } },
    select: { winnerTeamId: true },
  });

  const winCounts = new Map<string, number>();
  for (const c of completed) {
    if (!c.winnerTeamId) continue;
    winCounts.set(c.winnerTeamId, (winCounts.get(c.winnerTeamId) ?? 0) + 1);
  }

  const teams = await prisma.team.findMany({
    where: { id: { in: Array.from(winCounts.keys()) } },
    select: { id: true, captainId: true },
  });
  const captainIds = teams.map((t) => t.captainId);

  const users = await prisma.user.findMany({
    where: { id: { in: captainIds } },
    select: { id: true, pubgIgn: true, pubgRank: true },
  });
  const userMap = new Map(users.map((u) => [u.id, u]));

  const perUserWins = new Map<string, number>();
  for (const team of teams) {
    const wins = winCounts.get(team.id) ?? 0;
    perUserWins.set(team.captainId, (perUserWins.get(team.captainId) ?? 0) + wins);
  }

  return Array.from(perUserWins.entries())
    .map(([userId, wins]) => ({ user: userMap.get(userId), wins }))
    .filter((row): row is { user: NonNullable<typeof row.user>; wins: number } => !!row.user)
    .sort((a, b) => b.wins - a.wins)
    .slice(0, limit);
}
