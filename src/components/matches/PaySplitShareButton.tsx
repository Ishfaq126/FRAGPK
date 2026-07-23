"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatPKR } from "@/lib/money";

export function PaySplitShareButton({ matchId, amountOwed }: { matchId: string; amountOwed: number }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function pay() {
    setPending(true);
    const res = await fetch(`/api/matches/${matchId}/pay-share`, { method: "POST" });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      toast.error(data.error ?? "Payment failed");
      return;
    }
    toast.success("Your share is paid");
    router.refresh();
  }

  return (
    <Button disabled={pending} onClick={pay} className="w-full bg-gold text-black hover:bg-gold/90">
      {pending ? "Paying..." : `Pay your share — ${formatPKR(amountOwed)}`}
    </Button>
  );
}
