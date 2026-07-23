import { prisma } from "@/lib/prisma";
import { getTeamCaptains } from "@/lib/tdm";
import { AngledCard } from "@/components/shared/AngledCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { DisputeResolutionRow } from "@/components/admin/DisputeResolutionRow";

export default async function AdminTdmDisputesPage() {
  const disputes = await prisma.tdmDispute.findMany({
    where: { status: "OPEN" },
    orderBy: { createdAt: "asc" },
    include: { tdmChallenge: true },
  });

  const teamIds = Array.from(
    new Set(
      disputes.flatMap((d) => [d.tdmChallenge.creatorTeamId, d.tdmChallenge.acceptedByTeamId].filter(Boolean) as string[])
    )
  );
  const captains = await getTeamCaptains(teamIds);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">TDM Disputes</h1>
      {disputes.length === 0 ? (
        <EmptyState title="No open disputes" description="Disagreements between TDM participants will show up here." />
      ) : (
        <AngledCard className="flex flex-col gap-3">
          {disputes.map((d) => (
            <DisputeResolutionRow
              key={d.id}
              disputeId={d.id}
              creatorTeamId={d.tdmChallenge.creatorTeamId}
              creatorName={captains.get(d.tdmChallenge.creatorTeamId)?.pubgIgn ?? "Unknown"}
              opponentTeamId={d.tdmChallenge.acceptedByTeamId}
              opponentName={
                d.tdmChallenge.acceptedByTeamId
                  ? (captains.get(d.tdmChallenge.acceptedByTeamId)?.pubgIgn ?? "Unknown")
                  : null
              }
              wagerAmount={d.tdmChallenge.wagerAmount}
              reason={d.reason}
            />
          ))}
        </AngledCard>
      )}
    </div>
  );
}
