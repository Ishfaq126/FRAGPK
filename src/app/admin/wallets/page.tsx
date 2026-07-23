import { prisma } from "@/lib/prisma";
import { AngledCard } from "@/components/shared/AngledCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { WalletReviewRow } from "@/components/admin/WalletReviewRow";

export default async function AdminWalletsPage() {
  const pending = await prisma.transaction.findMany({
    where: { status: "PENDING", type: { in: ["DEPOSIT", "WITHDRAWAL"] } },
    orderBy: { createdAt: "asc" },
    include: { user: { select: { phone: true, pubgIgn: true } } },
  });

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">Pending Deposits & Withdrawals</h1>
      <AngledCard>
        {pending.length === 0 ? (
          <EmptyState title="Nothing pending" description="Deposit and withdrawal requests will show up here." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Player</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pending.map((tx) => (
                <WalletReviewRow key={tx.id} tx={tx} />
              ))}
            </TableBody>
          </Table>
        )}
      </AngledCard>
    </div>
  );
}
