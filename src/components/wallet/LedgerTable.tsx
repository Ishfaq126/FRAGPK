import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/EmptyState";
import { formatPKR } from "@/lib/money";
import { formatDate } from "@/lib/datetime";
import { cn } from "@/lib/utils";

type LedgerRow = {
  id: string;
  type: string;
  amount: number;
  status: string;
  paymentGateway: string | null;
  trxIdReference: string | null;
  note: string | null;
  createdAt: Date;
};

const GAIN_TYPES = new Set(["DEPOSIT", "PRIZE_PAYOUT", "BOUNTY", "REFUND"]);
const LOSS_TYPES = new Set(["WITHDRAWAL", "ENTRY_FEE"]);

function isGainRow(type: string, amount: number) {
  if (GAIN_TYPES.has(type)) return true;
  if (LOSS_TYPES.has(type)) return false;
  return amount >= 0; // ADJUSTMENT can go either way
}

function statusTone(status: string) {
  if (status === "APPROVED") return "text-win border-win/30";
  if (status === "REJECTED") return "text-loss border-loss/30";
  return "text-muted-foreground border-white/20";
}

export function LedgerTable({ transactions }: { transactions: LedgerRow[] }) {
  if (transactions.length === 0) {
    return <EmptyState title="No transactions yet" description="Your deposits, withdrawals, and payouts will show up here." />;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Reference</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((t) => {
          const isGain = isGainRow(t.type, t.amount);
          return (
            <TableRow key={t.id}>
              <TableCell className="text-muted-foreground">
                {formatDate(t.createdAt)}
              </TableCell>
              <TableCell>{t.type.replace("_", " ")}</TableCell>
              <TableCell className="text-muted-foreground">
                {t.trxIdReference ?? t.note ?? "—"}
              </TableCell>
              <TableCell>
                <Badge variant="outline" className={cn(statusTone(t.status))}>
                  {t.status}
                </Badge>
              </TableCell>
              <TableCell
                className={cn("text-right font-medium", isGain ? "text-win" : "text-loss")}
              >
                {isGain ? "+" : "-"}
                {formatPKR(Math.abs(t.amount))}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
