import { prisma } from "@/lib/prisma";
import { getTeamCaptains } from "@/lib/tdm";
import { AngledCard } from "@/components/shared/AngledCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { ModeratorReviewRow } from "@/components/admin/ModeratorReviewRow";
import { TdmReviewRow } from "@/components/admin/TdmReviewRow";
import { computeSlaDeadline } from "@/lib/matches";
import { formatPKR } from "@/lib/money";

export default async function ModeratorReviewsPage() {
  const [submissions, tdmPending] = await Promise.all([
    prisma.freelancerSubmission.findMany({
      where: { adminApprovalStatus: "PENDING" },
      orderBy: { submittedAt: "asc" },
      include: {
        match: {
          include: { registrations: { include: { player: { select: { id: true, pubgIgn: true } } } } },
        },
        freelancer: { select: { pubgIgn: true, phone: true } },
      },
    }),
    prisma.tdmChallenge.findMany({
      where: { status: "PENDING_REVIEW" },
      orderBy: { submittedAt: "asc" },
      include: { freelancer: { select: { pubgIgn: true, phone: true } } },
    }),
  ]);

  const teamIds = Array.from(
    new Set(tdmPending.flatMap((c) => [c.creatorTeamId, c.acceptedByTeamId].filter(Boolean) as string[]))
  );
  const captains = await getTeamCaptains(teamIds);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="mb-4 text-xl font-bold">SLA Review Board</h1>

        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Match Results
        </h2>
        {submissions.length === 0 ? (
          <EmptyState title="Nothing to review" description="Freelancer submissions awaiting approval will show up here." />
        ) : (
          <div className="flex flex-col gap-3">
            {submissions.map((s) => {
              const slaDeadline = computeSlaDeadline(s.match);
              const breached = new Date() > slaDeadline;
              const results = s.finalScoresJson as {
                placements: { playerId: string; placement: number }[];
                kills: { playerId: string; kills: number }[];
              } | null;
              const nameById = new Map(s.match.registrations.map((r) => [r.playerId, r.player.pubgIgn]));

              return (
                <AngledCard key={s.id} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold">{s.match.title}</h3>
                      <p className="text-xs text-muted-foreground">
                        Submitted by {s.freelancer.pubgIgn} ({s.freelancer.phone})
                      </p>
                    </div>
                    <Badge variant="outline" className={breached ? "border-loss/40 text-loss" : ""}>
                      {breached ? "SLA breached" : "Within SLA"}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-2 text-sm">
                    {(results?.placements ?? []).map((row, i) => (
                      <span key={i} className="rounded-md bg-white/5 px-2 py-1">
                        #{row.placement} {nameById.get(row.playerId) ?? row.playerId}
                      </span>
                    ))}
                  </div>

                  {(results?.kills ?? []).some((k) => k.kills > 0) && (
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                      {(results?.kills ?? [])
                        .filter((k) => k.kills > 0)
                        .map((k, i) => (
                          <span key={i} className="rounded-md bg-white/5 px-2 py-1">
                            {nameById.get(k.playerId) ?? k.playerId}: {k.kills} kills
                          </span>
                        ))}
                    </div>
                  )}

                  {s.scorecardProofUrl && (
                    <a
                      href={s.scorecardProofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm text-pubg-yellow hover:underline"
                    >
                      View proof
                    </a>
                  )}

                  <ModeratorReviewRow matchId={s.matchId} />
                </AngledCard>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          TDM Results
        </h2>
        {tdmPending.length === 0 ? (
          <EmptyState title="Nothing to review" description="Freelancer-submitted TDM results will show up here." />
        ) : (
          <div className="flex flex-col gap-3">
            {tdmPending.map((c) => {
              const breached = c.slaDeadlineAt ? new Date() > c.slaDeadlineAt : false;
              const creatorName = captains.get(c.creatorTeamId)?.pubgIgn ?? "Unknown";
              const opponentName = c.acceptedByTeamId
                ? (captains.get(c.acceptedByTeamId)?.pubgIgn ?? "Unknown")
                : "?";
              const proposedWinnerName = c.proposedWinnerTeamId === c.creatorTeamId ? creatorName : opponentName;

              return (
                <AngledCard key={c.id} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold">
                        {creatorName} vs {opponentName}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Submitted by {c.freelancer?.pubgIgn} ({c.freelancer?.phone})
                      </p>
                    </div>
                    <Badge variant="outline" className={breached ? "border-loss/40 text-loss" : ""}>
                      {breached ? "SLA breached" : "Within SLA"}
                    </Badge>
                  </div>

                  <p className="text-sm">
                    Proposed winner: <span className="text-win">{proposedWinnerName}</span> ·{" "}
                    <span className="text-loss">{formatPKR(c.wagerAmount)}</span> wager
                  </p>

                  {c.proofUrl && (
                    <a href={c.proofUrl} target="_blank" rel="noreferrer" className="text-sm text-pubg-yellow hover:underline">
                      View proof
                    </a>
                  )}

                  <TdmReviewRow challengeId={c.id} />
                </AngledCard>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
