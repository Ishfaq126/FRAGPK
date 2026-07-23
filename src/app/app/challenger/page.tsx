import { requireUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { getTeamCaptains, getTdmCredentials } from "@/lib/tdm";
import { CreateChallengeDialog } from "@/components/tdm/CreateChallengeDialog";
import { ChallengeCard, type ChallengeCardData } from "@/components/tdm/ChallengeCard";
import { EmptyState } from "@/components/shared/EmptyState";

export default async function ChallengerPage() {
  const user = await requireUser();

  const myTeams = await prisma.team.findMany({
    where: { context: "TDM_SIDE", captainId: user.id },
    select: { id: true },
  });
  const myTeamIds = myTeams.map((t) => t.id);

  const challenges = await prisma.tdmChallenge.findMany({
    where: {
      status: { not: "DELETED" },
      OR: [
        { status: "OPEN" },
        { creatorTeamId: { in: myTeamIds } },
        { acceptedByTeamId: { in: myTeamIds } },
      ],
    },
    orderBy: { createdAt: "desc" },
  });

  const teamIds = Array.from(
    new Set(challenges.flatMap((c) => [c.creatorTeamId, c.acceptedByTeamId].filter(Boolean) as string[]))
  );
  const captains = await getTeamCaptains(teamIds);

  const enriched: (ChallengeCardData & { myTeamId: string | null })[] = await Promise.all(
    challenges.map(async (c) => {
      const myTeamId = myTeamIds.includes(c.creatorTeamId)
        ? c.creatorTeamId
        : c.acceptedByTeamId && myTeamIds.includes(c.acceptedByTeamId)
          ? c.acceptedByTeamId
          : null;

      const credentials =
        myTeamId && ["ROOM_SET", "PENDING_REVIEW", "DISPUTED", "COMPLETED"].includes(c.status)
          ? await getTdmCredentials(c.id, user.id)
          : null;

      return {
        id: c.id,
        teamSize: c.teamSize,
        wagerAmount: c.wagerAmount,
        status: c.status,
        creatorTeamId: c.creatorTeamId,
        acceptedByTeamId: c.acceptedByTeamId,
        winnerTeamId: c.winnerTeamId,
        creatorName: captains.get(c.creatorTeamId)?.pubgIgn ?? "Unknown",
        opponentName: c.acceptedByTeamId ? (captains.get(c.acceptedByTeamId)?.pubgIgn ?? "Unknown") : null,
        credentials,
        myTeamId,
      };
    })
  );

  const myChallenges = enriched.filter((c) => c.myTeamId);
  const openChallenges = enriched.filter((c) => c.status === "OPEN" && !c.myTeamId);

  return (
    <div className="flex flex-col gap-6 p-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">TDM Challenger</h1>
        <CreateChallengeDialog />
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          My Challenges
        </h2>
        {myChallenges.length === 0 ? (
          <EmptyState title="No active challenges" description="Post a challenge or accept one below." />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {myChallenges.map((c) => (
              <ChallengeCard key={c.id} challenge={c} myTeamId={c.myTeamId} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Open Challenges
        </h2>
        {openChallenges.length === 0 ? (
          <EmptyState title="No open challenges" description="Be the first to post one." />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {openChallenges.map((c) => (
              <ChallengeCard key={c.id} challenge={c} myTeamId={null} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
