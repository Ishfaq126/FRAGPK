import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { getTeamCaptains } from "@/lib/tdm";
import { AngledCard } from "@/components/shared/AngledCard";
import { Badge } from "@/components/ui/badge";
import { TdmCredentialsSetForm } from "@/components/tdm/TdmCredentialsSetForm";
import { TdmSubmitResultForm } from "@/components/tdm/TdmSubmitResultForm";
import { CountdownTimer } from "@/components/matches/CountdownTimer";
import { formatPKR } from "@/lib/money";

export default async function ModeratorTdmDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  const challenge = await prisma.tdmChallenge.findUnique({ where: { id } });
  if (!challenge || (challenge.freelancerId !== user.id && user.role !== "ADMIN")) notFound();

  const teamIds = [challenge.creatorTeamId, challenge.acceptedByTeamId].filter(Boolean) as string[];
  const captains = await getTeamCaptains(teamIds);
  const creatorName = captains.get(challenge.creatorTeamId)?.pubgIgn ?? "Unknown";
  const opponentName = challenge.acceptedByTeamId
    ? (captains.get(challenge.acceptedByTeamId)?.pubgIgn ?? "Unknown")
    : null;

  const canSetCredentials = ["CLAIMED", "ROOM_SET"].includes(challenge.status);
  const canSubmit = challenge.status === "ROOM_SET";

  return (
    <div className="flex flex-col gap-4">
      <AngledCard className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <Badge variant="outline">{challenge.teamSize.replace(/_/g, " ").toLowerCase()}</Badge>
          <Badge variant="outline">{challenge.status.replace("_", " ")}</Badge>
        </div>
        <h1 className="text-xl font-bold">
          {creatorName} vs {opponentName ?? "?"}
        </h1>
        <p className="text-sm text-loss">{formatPKR(challenge.wagerAmount)} wager</p>
      </AngledCard>

      {canSetCredentials && (
        <AngledCard>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Room Credentials
          </h2>
          <TdmCredentialsSetForm
            challengeId={challenge.id}
            existingRoomId={challenge.roomId}
            existingRoomPassword={challenge.roomPassword}
          />
        </AngledCard>
      )}

      {canSubmit && challenge.acceptedByTeamId && (
        <AngledCard>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Submit Result
            </h2>
            {challenge.slaDeadlineAt && (
              <span className="text-xs text-loss">
                SLA: <CountdownTimer target={challenge.slaDeadlineAt} />
              </span>
            )}
          </div>
          <TdmSubmitResultForm
            challengeId={challenge.id}
            creatorTeamId={challenge.creatorTeamId}
            creatorName={creatorName}
            opponentTeamId={challenge.acceptedByTeamId}
            opponentName={opponentName ?? "Opponent"}
          />
        </AngledCard>
      )}

      {challenge.status === "PENDING_REVIEW" && (
        <AngledCard>
          <p className="text-sm text-gold">Result submitted — awaiting admin review.</p>
        </AngledCard>
      )}
    </div>
  );
}
