import { StatBadge } from "@/components/shared/StatBadge";
import { formatPKR } from "@/lib/money";
import { DepositModal } from "./DepositModal";
import { WithdrawModal } from "./WithdrawModal";

export function WalletBalanceCard({
  realBalance,
  escrowBalance,
  hasWithdrawalPin,
}: {
  realBalance: number;
  escrowBalance: number;
  hasWithdrawalPin: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        <StatBadge label="Available Balance" value={formatPKR(realBalance)} tone="win" />
        <StatBadge label="In Escrow" value={formatPKR(escrowBalance)} tone="gold" />
      </div>
      <div className="flex gap-3">
        <DepositModal />
        <WithdrawModal realBalance={realBalance} hasWithdrawalPin={hasWithdrawalPin} />
      </div>
    </div>
  );
}
