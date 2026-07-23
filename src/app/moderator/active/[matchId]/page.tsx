import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { computeSlaDeadline } from "@/lib/matches";
import { AngledCard } from "@/components/shared/AngledCard";
import { Badge } from "@/components/ui/badge";
import { CredentialsSetForm } from "@/components/matches/CredentialsSetForm";
import { SubmissionForm } from "@/components/matches/SubmissionForm";
import { CountdownTimer } from "@/components/matches/CountdownTimer";
import { DisqualifyButton } from "@/components/matches/DisqualifyButton";
import { formatPKR } from "@/lib/money";
import { formatDateTime } from "@/lib/datetime";

export default async function ModeratorMatchDetailPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const user = await requireUser();
  const { matchId } = await params;

  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match || (match.freelancerId !== user.id && user.role !== "ADMIN")) notFound();

  const [submission, registrations] = await Promise.all([
    prisma.freelancerSubmission.findFirst({
      where: { matchId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.matchRegistration.findMany({
      where: { matchId, paymentStatus: { not: "UNPAID" } },
      include: { player: { select: { pubgIgn: true } } },
    }),
  ]);

  const slaDeadline = computeSlaDeadline(match);
  const canSetCredentials = ["CLAIMED", "CREDENTIALS_SET", "LIVE"].includes(match.status);
  const canSubmit = ["CREDENTIALS_SET", "LIVE"].includes(match.status) && !submission;
  const canDisqualify = !["COMPLETED", "CANCELLED"].includes(match.status);
  const eligibleRegistrations = registrations.filter((r) => !r.disqualified);

  return (
    <div className="flex flex-col gap-4">
      <AngledCard className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <Badge variant="outline">{match.mode}</Badge>
          <Badge variant="outline">{match.status.replace("_", " ")}</Badge>
        </div>
        <h1 className="text-xl font-bold">{match.title}</h1>
        <p className="text-sm text-muted-foreground">
          Start {formatDateTime(match.startTime)} · Bounty {formatPKR(match.moderatorBounty)}
        </p>
      </AngledCard>

      {registrations.length > 0 && (
        <AngledCard>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Registered Players
            </h2>
            <span className="text-[11px] text-muted-foreground">
              Verify PUBG UID/IGN/level/rank in-room before match start
            </span>
          </div>
          <div className="flex flex-col gap-2">
            {registrations.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-2 text-sm">
                <span className={r.disqualified ? "text-muted-foreground line-through" : ""}>
                  {r.player.pubgIgn}
                </span>
                {r.disqualified ? (
                  <Badge variant="outline" className="border-loss/40 text-loss">
                    Disqualified
                  </Badge>
                ) : canDisqualify ? (
                  <DisqualifyButton matchId={match.id} playerId={r.playerId} pubgIgn={r.player.pubgIgn} />
                ) : null}
              </div>
            ))}
          </div>
        </AngledCard>
      )}

      {canSetCredentials && (
        <AngledCard>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Room Credentials
          </h2>
          <CredentialsSetForm
            matchId={match.id}
            existingRoomId={match.roomId}
            existingRoomPassword={match.roomPassword}
          />
        </AngledCard>
      )}

      {canSubmit && (
        <AngledCard>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Submit Results
            </h2>
            <span className="text-xs text-loss">
              SLA: <CountdownTimer target={slaDeadline} />
            </span>
          </div>
          <SubmissionForm
            matchId={match.id}
            registrations={eligibleRegistrations.map((r) => ({
              playerId: r.playerId,
              pubgIgn: r.player.pubgIgn,
              teamId: r.teamId,
            }))}
            payoutStructure={match.payoutStructure as unknown as { placement: number; amount: number }[]}
          />
        </AngledCard>
      )}

      {submission && (
        <AngledCard>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Submission
          </h2>
          <p className="text-sm">
            Status:{" "}
            <span
              className={
                submission.adminApprovalStatus === "APPROVED"
                  ? "text-win"
                  : submission.adminApprovalStatus === "REJECTED"
                    ? "text-loss"
                    : "text-gold"
              }
            >
              {submission.adminApprovalStatus}
            </span>
          </p>
          {submission.adminReviewNote && (
            <p className="mt-1 text-sm text-muted-foreground">Note: {submission.adminReviewNote}</p>
          )}
        </AngledCard>
      )}
    </div>
  );
}
