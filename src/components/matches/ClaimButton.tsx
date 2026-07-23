"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function ClaimButton({ matchId }: { matchId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function claim() {
    setPending(true);
    const res = await fetch(`/api/matches/${matchId}/claim`, { method: "POST" });
    const data = await res.json();
    setPending(false);

    if (!res.ok) {
      toast.error(data.error ?? "Failed to claim match");
      router.refresh();
      return;
    }

    toast.success("Match claimed");
    router.push(`/moderator/active/${matchId}`);
  }

  return (
    <Button size="sm" disabled={pending} onClick={claim} className="bg-gold text-black hover:bg-gold/90">
      {pending ? "Claiming..." : "Claim"}
    </Button>
  );
}
