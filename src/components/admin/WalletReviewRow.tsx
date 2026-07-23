"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  TableCell,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { formatPKR } from "@/lib/money";

type Row = {
  id: string;
  type: string;
  amount: number;
  paymentGateway: string | null;
  trxIdReference: string | null;
  createdAt: Date;
  user: { phone: string; pubgIgn: string };
};

export function WalletReviewRow({ tx }: { tx: Row }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState("");

  async function review(decision: "APPROVED" | "REJECTED") {
    setPending(true);
    const res = await fetch(`/api/admin/wallets/${tx.id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, note: note || undefined }),
    });
    const data = await res.json();
    setPending(false);

    if (!res.ok) {
      toast.error(data.error ?? "Review failed");
      return;
    }

    toast.success(`Transaction ${decision.toLowerCase()}`);
    router.refresh();
  }

  return (
    <TableRow>
      <TableCell>{tx.user.pubgIgn}</TableCell>
      <TableCell className="text-muted-foreground">{tx.user.phone}</TableCell>
      <TableCell>{tx.type}</TableCell>
      <TableCell className="text-muted-foreground">
        {tx.paymentGateway ?? "—"} {tx.trxIdReference ? `· ${tx.trxIdReference}` : ""}
      </TableCell>
      <TableCell className="font-medium">{formatPKR(tx.amount)}</TableCell>
      <TableCell className="flex gap-2">
        <Button
          size="sm"
          disabled={pending}
          className="bg-win text-black hover:bg-win/90"
          onClick={() => review("APPROVED")}
        >
          Approve
        </Button>

        <AlertDialog>
          <AlertDialogTrigger render={<Button size="sm" variant="destructive" disabled={pending} />}>
            Reject
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Reject this transaction?</AlertDialogTitle>
              <AlertDialogDescription>
                Provide a reason so the player understands why it was rejected.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <Input
              placeholder="Reason (optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => review("REJECTED")}>Reject</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </TableCell>
    </TableRow>
  );
}
