import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { AngledCard } from "@/components/shared/AngledCard";
import { StatBadge } from "@/components/shared/StatBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPKR } from "@/lib/money";
import { formatDateTime } from "@/lib/datetime";

// Live counts/prize pool — must never be a stale build-time snapshot (and a
// static build would otherwise try to query the DB during `next build`,
// before real runtime env vars are available in Docker).
export const dynamic = "force-dynamic";

export default async function Home() {
  const [activeMatches, playerCount, prizePoolSum, openWagers, upcomingMatches] = await Promise.all([
    prisma.match.count({ where: { status: { in: ["UNCLAIMED", "CLAIMED", "CREDENTIALS_SET", "LIVE"] } } }),
    prisma.user.count({ where: { role: "PLAYER" } }),
    prisma.match.aggregate({
      where: { status: { in: ["UNCLAIMED", "CLAIMED", "CREDENTIALS_SET", "LIVE"] } },
      _sum: { prizePool: true },
    }),
    prisma.tdmChallenge.count({ where: { status: "OPEN" } }),
    prisma.match.findMany({
      where: { status: { in: ["UNCLAIMED", "CLAIMED", "CREDENTIALS_SET"] } },
      orderBy: { startTime: "asc" },
      take: 5,
    }),
  ]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-10 px-6 py-24">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="text-sm font-medium uppercase tracking-[0.3em] text-pubg-yellow">
          FragPK
        </span>
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
          PUBG Mobile Esports, TDM Wagers &amp; Matchmaking
        </h1>
        <p className="max-w-xl text-muted-foreground">
          Join Custom Rooms, wager in TDM Challenges, and find your next squad —
          built for Pakistan&apos;s PUBG Mobile competitive scene.
        </p>
        <div className="mt-4 flex gap-3">
          <Button
            className="bg-gold text-black hover:bg-gold/90"
            nativeButton={false}
            render={<Link href="/register">Register</Link>}
          />
          <Button variant="outline" nativeButton={false} render={<Link href="/login">Login</Link>} />
          <Button variant="ghost" nativeButton={false} render={<Link href="/leaderboard">Leaderboard</Link>} />
        </div>
      </div>

      <div className="grid w-full max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
        <StatBadge label="Active Matches" value={activeMatches} tone="gold" />
        <StatBadge label="Players" value={playerCount} />
        <StatBadge label="Prize Pool" value={formatPKR(prizePoolSum._sum.prizePool ?? 0)} tone="win" />
        <StatBadge label="Open Wagers" value={openWagers} tone="loss" />
      </div>

      <AngledCard className="w-full max-w-3xl">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Upcoming Matches
        </p>
        {upcomingMatches.length === 0 ? (
          <p className="text-sm text-muted-foreground">No matches scheduled right now — check back soon.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {upcomingMatches.map((m) => (
              <div key={m.id} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{m.mode}</Badge>
                  <span>{m.title}</span>
                </div>
                <div className="flex items-center gap-3 text-muted-foreground">
                  <span className="text-win">{formatPKR(m.prizePool)}</span>
                  <span>{formatDateTime(m.startTime)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </AngledCard>
    </div>
  );
}
