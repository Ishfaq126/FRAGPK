import Link from "next/link";
import { requireUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { getTeamCaptains } from "@/lib/tdm";
import { AngledCard } from "@/components/shared/AngledCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPKR } from "@/lib/money";
import { formatDateTime } from "@/lib/datetime";

export default async function ModeratorActivePage() {
  const user = await requireUser();

  const [matches, tdmChallenges] = await Promise.all([
    prisma.match.findMany({
      where: {
        freelancerId: user.id,
        status: { in: ["CLAIMED", "CREDENTIALS_SET", "LIVE", "PENDING_REVIEW"] },
      },
      orderBy: { startTime: "asc" },
    }),
    prisma.tdmChallenge.findMany({
      where: { freelancerId: user.id, status: { in: ["CLAIMED", "ROOM_SET", "PENDING_REVIEW"] } },
      orderBy: { claimedAt: "asc" },
    }),
  ]);

  const teamIds = Array.from(
    new Set(tdmChallenges.flatMap((c) => [c.creatorTeamId, c.acceptedByTeamId].filter(Boolean) as string[]))
  );
  const captains = await getTeamCaptains(teamIds);

  if (matches.length === 0 && tdmChallenges.length === 0) {
    return (
      <EmptyState
        title="No active claims"
        description="Claim a match or TDM room from the unclaimed pool to get started."
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {matches.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Active Matches
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {matches.map((match) => (
              <AngledCard key={match.id} className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <Badge variant="outline">{match.mode}</Badge>
                  <Badge variant="outline">{match.status.replace("_", " ")}</Badge>
                </div>
                <h3 className="font-semibold">{match.title}</h3>
                <p className="text-xs text-muted-foreground">{formatDateTime(match.startTime)}</p>
                <Button
                  size="sm"
                  render={<Link href={`/moderator/active/${match.id}`}>Manage</Link>}
                  nativeButton={false}
                />
              </AngledCard>
            ))}
          </div>
        </section>
      )}

      {tdmChallenges.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Active TDM Rooms
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tdmChallenges.map((c) => (
              <AngledCard key={c.id} className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <Badge variant="outline">{c.teamSize.replace(/_/g, " ").toLowerCase()}</Badge>
                  <Badge variant="outline">{c.status.replace("_", " ")}</Badge>
                </div>
                <h3 className="font-semibold">
                  {captains.get(c.creatorTeamId)?.pubgIgn ?? "Unknown"} vs{" "}
                  {c.acceptedByTeamId ? (captains.get(c.acceptedByTeamId)?.pubgIgn ?? "Unknown") : "?"}
                </h3>
                <p className="text-xs text-loss">{formatPKR(c.wagerAmount)} wager</p>
                <Button
                  size="sm"
                  render={<Link href={`/moderator/active/tdm/${c.id}`}>Manage</Link>}
                  nativeButton={false}
                />
              </AngledCard>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
