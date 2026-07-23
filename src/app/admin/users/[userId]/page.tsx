import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AngledCard } from "@/components/shared/AngledCard";
import { Badge } from "@/components/ui/badge";
import { UserActionsPanel } from "@/components/admin/UserActionsPanel";
import { formatPKR } from "@/lib/money";

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { wallet: true },
  });
  if (!user) notFound();

  return (
    <div className="flex flex-col gap-4">
      <AngledCard className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">{user.pubgIgn}</h1>
          <div className="flex gap-2">
            <Badge variant="outline">{user.role}</Badge>
            {user.isBanned && <Badge variant="outline" className="border-loss/40 text-loss">Banned</Badge>}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm text-muted-foreground sm:grid-cols-4">
          <span>Phone: {user.phone}</span>
          <span>PUBG UID: {user.pubgUid}</span>
          <span>Level: {user.pubgLevel}</span>
          <span>Rank: {user.pubgRank}</span>
          <span>KYC: {user.kycStatus}</span>
          <span>Referral: {user.referralCode}</span>
          <span>Balance: {formatPKR(user.wallet?.realBalance ?? 0)}</span>
          <span>Escrow: {formatPKR(user.wallet?.escrowBalance ?? 0)}</span>
        </div>
      </AngledCard>

      <AngledCard>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Actions</h2>
        <UserActionsPanel
          userId={user.id}
          isBanned={user.isBanned}
          kycStatus={user.kycStatus}
          role={user.role}
        />
      </AngledCard>
    </div>
  );
}
