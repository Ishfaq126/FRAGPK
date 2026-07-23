import Link from "next/link";
import { requireUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { getTopEarners, getTopTdmWinners } from "@/lib/leaderboard";
import { AngledCard } from "@/components/shared/AngledCard";
import { StatBadge } from "@/components/shared/StatBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { RankBadge } from "@/components/shared/RankBadge";
import { formatPKR } from "@/lib/money";
import {
  Gamepad2,
  Swords,
  Users,
  Wallet as WalletIcon,
  MessageSquare,
  Trophy,
  Target,
} from "lucide-react";

const QUICK_LINKS = [
  { href: "/app/matches", label: "Matches", icon: Gamepad2 },
  { href: "/app/challenger", label: "TDM", icon: Swords },
  { href: "/app/lfg", label: "LFG", icon: Users },
  { href: "/app/squads", label: "My Squads", icon: Target },
  { href: "/app/wallet", label: "Wallet", icon: WalletIcon },
  { href: "/app/chat", label: "Chat", icon: MessageSquare },
];

const ACTIVE_MATCH_STATUSES = ["UNCLAIMED", "CLAIMED", "CREDENTIALS_SET", "LIVE"] as const;

export default async function DashboardPage() {
  const user = await requireUser();

  const myTeamIds = (
    await prisma.teamMember.findMany({ where: { userId: user.id }, select: { teamId: true } })
  ).map((t) => t.teamId);

  const [wallet, activeMatchCount, activeTdmCount, topEarners, topWinners] = await Promise.all([
    prisma.wallet.findUnique({ where: { userId: user.id } }),
    prisma.matchRegistration.count({
      where: { playerId: user.id, match: { status: { in: [...ACTIVE_MATCH_STATUSES] } } },
    }),
    prisma.tdmChallenge.count({
      where: {
        status: { notIn: ["COMPLETED", "DELETED"] },
        OR: [{ creatorTeamId: { in: myTeamIds } }, { acceptedByTeamId: { in: myTeamIds } }],
      },
    }),
    getTopEarners(5),
    getTopTdmWinners(5),
  ]);

  return (
    <div className="flex flex-col gap-6 p-4">
      <AngledCard className="flex flex-col gap-1">
        <h1 className="text-xl font-bold">Welcome, {user.pubgIgn}</h1>
        <p className="text-sm text-muted-foreground">
          Level {user.pubgLevel} · {user.pubgRank}
        </p>
      </AngledCard>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatBadge label="Balance" value={formatPKR(wallet?.realBalance ?? 0)} tone="win" />
        <StatBadge label="In Escrow" value={formatPKR(wallet?.escrowBalance ?? 0)} tone="gold" />
        <StatBadge label="Active Matches" value={activeMatchCount} />
        <StatBadge label="Active TDM" value={activeTdmCount} />
      </div>

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {QUICK_LINKS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href}>
            <AngledCard hoverGlow className="flex flex-col items-center gap-2 py-5 text-center">
              <Icon className="size-5 text-gold" />
              <span className="text-xs font-medium">{label}</span>
            </AngledCard>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AngledCard>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              <Trophy className="size-4 text-gold" /> Top Earners
            </h2>
            <Link href="/leaderboard" className="text-xs text-pubg-yellow hover:underline">
              View all
            </Link>
          </div>
          {topEarners.length === 0 ? (
            <EmptyState title="No earnings recorded yet" />
          ) : (
            <div className="flex flex-col gap-2">
              {topEarners.map((row, i) => (
                <div key={row.user.id} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <RankBadge position={i} />
                    <span className="font-medium">{row.user.pubgIgn}</span>
                  </span>
                  <span className="text-win">{formatPKR(row.totalEarnings)}</span>
                </div>
              ))}
            </div>
          )}
        </AngledCard>

        <AngledCard>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              <Swords className="size-4 text-gold" /> Top TDM Winners
            </h2>
            <Link href="/leaderboard" className="text-xs text-pubg-yellow hover:underline">
              View all
            </Link>
          </div>
          {topWinners.length === 0 ? (
            <EmptyState title="No TDM wins recorded yet" />
          ) : (
            <div className="flex flex-col gap-2">
              {topWinners.map((row, i) => (
                <div key={row.user.id} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <RankBadge position={i} />
                    <span className="font-medium">{row.user.pubgIgn}</span>
                  </span>
                  <span className="text-gold">{row.wins} wins</span>
                </div>
              ))}
            </div>
          )}
        </AngledCard>
      </div>
    </div>
  );
}
