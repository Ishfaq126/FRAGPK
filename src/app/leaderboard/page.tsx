import { Trophy, Swords } from "lucide-react";
import { getTopEarners, getTopTdmWinners } from "@/lib/leaderboard";
import { AngledCard } from "@/components/shared/AngledCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { RankBadge } from "@/components/shared/RankBadge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatPKR } from "@/lib/money";

// Same reasoning as the landing page: live rankings, not a build-time snapshot.
export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const [earners, winners] = await Promise.all([getTopEarners(), getTopTdmWinners()]);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-10">
      <div>
        <h1 className="text-2xl font-bold">Leaderboard</h1>
        <p className="text-sm text-muted-foreground">Top earners and TDM champions across FragPK.</p>
      </div>

      <section>
        <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          <Trophy className="size-4 text-gold" /> Top Earners
        </h2>
        <AngledCard>
          {earners.length === 0 ? (
            <EmptyState title="No earnings recorded yet" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Player</TableHead>
                  <TableHead>Rank</TableHead>
                  <TableHead className="text-right">Total Earnings</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {earners.map((row, i) => (
                  <TableRow key={row.user.id}>
                    <TableCell>
                      <RankBadge position={i} />
                    </TableCell>
                    <TableCell className="font-medium">{row.user.pubgIgn}</TableCell>
                    <TableCell className="text-muted-foreground">{row.user.pubgRank}</TableCell>
                    <TableCell className="text-right text-win">{formatPKR(row.totalEarnings)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </AngledCard>
      </section>

      <section>
        <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          <Swords className="size-4 text-gold" /> Most TDM Wins
        </h2>
        <AngledCard>
          {winners.length === 0 ? (
            <EmptyState title="No TDM wins recorded yet" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Player</TableHead>
                  <TableHead>Rank</TableHead>
                  <TableHead className="text-right">Wins</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {winners.map((row, i) => (
                  <TableRow key={row.user.id}>
                    <TableCell>
                      <RankBadge position={i} />
                    </TableCell>
                    <TableCell className="font-medium">{row.user.pubgIgn}</TableCell>
                    <TableCell className="text-muted-foreground">{row.user.pubgRank}</TableCell>
                    <TableCell className="text-right text-gold">{row.wins}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </AngledCard>
      </section>
    </div>
  );
}
