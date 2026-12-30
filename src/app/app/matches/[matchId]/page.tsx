import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { countEntrants, getMatchCredentials } from "@/lib/matches";
import { getOrCreateMatchChannel } from "@/lib/chat";
import { AngledCard } from "@/components/shared/AngledCard";
import { Badge } from "@/components/ui/badge";
import { MatchActionPanel } from "@/components/matches/MatchActionPanel";
import { SquadRegistrationPanel } from "@/components/matches/SquadRegistrationPanel";
import { PaySplitShareButton } from "@/components/matches/PaySplitShareButton";
import { CredentialRevealCard } from "@/components/matches/CredentialRevealCard";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { formatPKR } from "@/lib/money";
import { formatDateTime } from "@/lib/datetime";

const MODE_CAPACITY: Record<string, number> = { SOLO: 1, DUO: 2, SQUAD: 4 };

export default async function MatchDetailPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const user = await requireUser();
  const { matchId } = await params;

  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match) notFound();

  const [registration, credentials, entrants] = await Promise.all([
    prisma.matchRegistration.findUnique({
      where: { matchId_playerId: { matchId, playerId: user.id } },
    }),
    getMatchCredentials(matchId, user.id),
    countEntrants(prisma, matchId),
  ]);

  const now = new Date();
  const canRegister =
    ["UNCLAIMED", "CLAIMED", "CREDENTIALS_SET"].includes(match.status) && now < match.startTime;

  let owedShare: number | null = null;
  if (registration?.teamId && registration.paymentStatus === "UNPAID") {
    const teamMember = await prisma.teamMember.findUnique({
      where: { teamId_userId: { teamId: registration.teamId, userId: user.id } },
    });
    owedShare = teamMember?.feeShare ?? null;
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <AngledCard className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <Badge variant="outline">{match.mode}</Badge>
          <Badge variant="outline">{match.status.replace("_", " ")}</Badge>
        </div>
        <h1 className="text-2xl font-bold">{match.title}</h1>
        <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <Stat label="Entry Fee" value={formatPKR(match.entryFeePerPlayer)} tone="gold" />
          <Stat label="Prize Pool" value={formatPKR(match.prizePool)} tone="win" />
          <Stat label="Kill Reward" value={`${formatPKR(match.killRewardPerKill)}/kill`} tone="win" />
          <Stat label="Entrants" value={`${entrants} / ${match.maxTeams}`} />
          <Stat label="Start Time" value={formatDateTime(match.startTime)} />
          <Stat label="Check-in Opens" value={formatDateTime(match.checkInOpensAt)} />
        </div>
      </AngledCard>

      {registration?.disqualified && (
        <AngledCard className="border-loss/40 bg-loss/10">
          <p className="text-sm font-semibold text-loss">You have been disqualified from this match</p>
          {registration.disqualifiedReason && (
            <p className="mt-1 text-sm text-muted-foreground">Reason: {registration.disqualifiedReason}</p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            You will not receive room access or any reward from this match.
          </p>
        </AngledCard>
      )}

      <AngledCard>
        <MatchActionPanel
          matchId={match.id}
          entryFeePerPlayer={match.entryFeePerPlayer}
          isRegistered={!!registration}
          isCheckedIn={!!registration?.checkInStatus}
          checkInOpen={now >= match.checkInOpensAt}
          matchStarted={now >= match.startTime}
        />
        {!registration && (
          <p className="mt-2 text-xs text-muted-foreground">
            Make sure your PUBG UID, IGN, level, and rank are accurate before joining — a mismatch
            found in the room gets you kicked, and any reward you&apos;d have earned is withheld.
          </p>
        )}
      </AngledCard>

      {owedShare != null && owedShare > 0 && (
        <AngledCard>
          <PaySplitShareButton matchId={match.id} amountOwed={owedShare} />
        </AngledCard>
      )}

      {!registration && canRegister && match.mode !== "SOLO" && (
        <AngledCard>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Squad Registration
          </h2>
          <SquadRegistrationPanel
            matchId={match.id}
            entryFeePerPlayer={match.entryFeePerPlayer}
            capacity={MODE_CAPACITY[match.mode] ?? 4}
          />
        </AngledCard>
      )}

      <CredentialRevealCard
        key={`${!!registration}-${!!registration?.checkInStatus}-${credentials.status}`}
        matchId={match.id}
        initial={credentials}
      />

      {(registration || user.role === "ADMIN" || match.freelancerId === user.id) && (
        <AngledCard>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Match Chat
          </h2>
          <MatchChat matchId={match.id} currentUserIgn={user.pubgIgn} />
        </AngledCard>
      )}
    </div>
  );
}

async function MatchChat({ matchId, currentUserIgn }: { matchId: string; currentUserIgn: string }) {
  const channel = await getOrCreateMatchChannel(matchId);
  return <ChatWindow channelId={channel.id} currentUserIgn={currentUserIgn} height="h-72" />;
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "gold" | "win" }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={tone === "gold" ? "text-gold" : tone === "win" ? "text-win" : "text-foreground"}>
        {value}
      </p>
    </div>
  );
}
