import { requireUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { AngledCard } from "@/components/shared/AngledCard";
import { Badge } from "@/components/ui/badge";
import { StatBadge } from "@/components/shared/StatBadge";
import { PubgAccuracyNotice } from "@/components/shared/PubgAccuracyNotice";
import { WithdrawalPinForm } from "@/components/profile/WithdrawalPinForm";
import { ProfileEditForm } from "@/components/profile/ProfileEditForm";
import { formatPKR } from "@/lib/money";
import { formatDate } from "@/lib/datetime";

export default async function ProfilePage() {
  const user = await requireUser();

  // Server Component: rendered once per request, so reading the clock is fine.
  // eslint-disable-next-line react-hooks/purity
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const matchHistory = await prisma.matchRegistration.findMany({
    where: { playerId: user.id, match: { status: "COMPLETED", createdAt: { gte: thirtyDaysAgo } } },
    include: { match: true },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const referralLink = `/register?ref=${user.referralCode}`;

  return (
    <div className="flex flex-col gap-4 p-4">
      <AngledCard className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">{user.pubgIgn}</h1>
            <p className="text-sm text-muted-foreground">PUBG UID {user.pubgUid}</p>
          </div>
          <Badge variant="outline">{user.role}</Badge>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <StatBadge label="Level" value={user.pubgLevel} />
          <StatBadge label="Rank" value={user.pubgRank} tone="gold" />
        </div>
        <ProfileEditForm
          pubgUid={user.pubgUid}
          pubgIgn={user.pubgIgn}
          pubgLevel={user.pubgLevel}
          pubgRank={user.pubgRank}
        />
        <PubgAccuracyNotice />
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Your referral link</p>
          <p className="font-mono text-sm text-pubg-yellow">{referralLink}</p>
        </div>
      </AngledCard>

      <AngledCard>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Withdrawal PIN
        </h2>
        <WithdrawalPinForm hasPin={user.hasWithdrawalPin} />
      </AngledCard>

      <AngledCard>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Match History (last 30 days)
        </h2>
        {matchHistory.length === 0 ? (
          <p className="text-sm text-muted-foreground">No completed matches yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {matchHistory.map((r) => (
              <div key={r.id} className="flex items-center justify-between text-sm">
                <span>{r.match.title}</span>
                <span className="text-muted-foreground">{formatDate(r.match.startTime)}</span>
                <span className="text-loss">-{formatPKR(r.amountPaid)}</span>
              </div>
            ))}
          </div>
        )}
      </AngledCard>
    </div>
  );
}
