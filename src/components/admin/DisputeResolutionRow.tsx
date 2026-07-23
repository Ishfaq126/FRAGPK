"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatPKR } from "@/lib/money";

export function DisputeResolutionRow({
  disputeId,
  creatorTeamId,
  creatorName,
  opponentTeamId,
  opponentName,
  wagerAmount,
  reason,
}: {
  disputeId: string;
  creatorTeamId: string;
  creatorName: string;
  opponentTeamId: string | null;
  opponentName: string | null;
  wagerAmount: number;
  reason: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function resolve(winnerTeamId: string) {
    setPending(true);
    const res = await fetch(`/api/admin/tdm-disputes/${disputeId}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ winnerTeamId }),
    });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      toast.error(data.error ?? "Failed to resolve dispute");
      return;
    }
    toast.success("Dispute resolved and payout released");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-loss/20 bg-loss/5 p-3">
      <p className="text-sm text-muted-foreground">{reason}</p>
      <p className="text-sm">
        {creatorName} vs {opponentName ?? "?"} — <span className="text-loss">{formatPKR(wagerAmount)}</span> wager
      </p>
      <div className="flex gap-2">
        <Button size="sm" disabled={pending} onClick={() => resolve(creatorTeamId)} className="bg-win text-black hover:bg-win/90">
          {creatorName} wins
        </Button>
        {opponentTeamId && (
          <Button size="sm" disabled={pending} onClick={() => resolve(opponentTeamId)} className="bg-win text-black hover:bg-win/90">
            {opponentName} wins
          </Button>
        )}
      </div>
    </div>
  );
}
