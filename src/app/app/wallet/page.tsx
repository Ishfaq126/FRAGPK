import { requireUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { AngledCard } from "@/components/shared/AngledCard";
import { WalletBalanceCard } from "@/components/wallet/WalletBalanceCard";
import { LedgerTable } from "@/components/wallet/LedgerTable";

export default async function WalletPage() {
  const user = await requireUser();

  const [wallet, transactions] = await Promise.all([
    prisma.wallet.findUniqueOrThrow({ where: { userId: user.id } }),
    prisma.transaction.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return (
    <div className="flex flex-col gap-6 p-4">
      <AngledCard>
        <WalletBalanceCard
          realBalance={wallet.realBalance}
          escrowBalance={wallet.escrowBalance}
          hasWithdrawalPin={user.hasWithdrawalPin}
        />
      </AngledCard>

      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Ledger
        </h2>
        <AngledCard>
          <LedgerTable transactions={transactions} />
        </AngledCard>
      </div>
    </div>
  );
}
