import { prisma } from "@/lib/prisma";
import { getTeamCaptains } from "@/lib/tdm";
import { AngledCard } from "@/components/shared/AngledCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { ClaimButton } from "@/components/matches/ClaimButton";
import { TdmClaimButton } from "@/components/tdm/TdmClaimButton";
import { formatPKR } from "@/lib/money";
import { formatDateTime } from "@/lib/datetime";

export default async function ModeratorDashboardPage() {
  const [matches, tdmChallenges] = await Promise.all([
    prisma.match.findMany({ where: { status: "UNCLAIMED" }, orderBy: { startTime: "asc" } }),
    prisma.tdmChallenge.findMany({ where: { status: "ACCEPTED" }, orderBy: { createdAt: "asc" } }),
  ]);

  const teamIds = Array.from(
    new Set(tdmChallenges.flatMap((c) => [c.creatorTeamId, c.acceptedByTeamId].filter(Boolean) as string[]))
  );
  const captains = await getTeamCaptains(teamIds);

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Unclaimed Matches
        </h2>
        {matches.length === 0 ? (
          <EmptyState
            title="No unclaimed matches"
            description="Matches admins create will appear here for freelancers to claim."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {matches.map((match) => (
              <AngledCard key={match.id} className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <Badge variant="outline">{match.mode}</Badge>
                  <span className="text-xs text-muted-foreground">{formatDateTime(match.startTime)}</span>
                </div>
                <h3 className="font-semibold">{match.title}</h3>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    Bounty <span className="text-gold">{formatPKR(match.moderatorBounty)}</span>
                  </span>
                  <ClaimButton matchId={match.id} />
                </div>
              </AngledCard>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Unclaimed TDM Rooms
        </h2>
        {tdmChallenges.length === 0 ? (
          <EmptyState
            title="No unclaimed TDM rooms"
            description="Accepted TDM challenges awaiting a room will appear here."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tdmChallenges.map((c) => (
              <AngledCard key={c.id} className="flex flex-col gap-3">
                <Badge variant="outline">{c.teamSize.replace(/_/g, " ").toLowerCase()}</Badge>
                <h3 className="font-semibold">
                  {captains.get(c.creatorTeamId)?.pubgIgn ?? "Unknown"} vs{" "}
                  {c.acceptedByTeamId ? (captains.get(c.acceptedByTeamId)?.pubgIgn ?? "Unknown") : "?"}
                </h3>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-loss">{formatPKR(c.wagerAmount)} wager</span>
                  <TdmClaimButton challengeId={c.id} />
                </div>
              </AngledCard>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
