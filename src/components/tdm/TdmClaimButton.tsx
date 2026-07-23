"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function TdmClaimButton({ challengeId }: { challengeId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function claim() {
    setPending(true);
    const res = await fetch(`/api/tdm/${challengeId}/claim`, { method: "POST" });
    const data = await res.json();
    setPending(false);

    if (!res.ok) {
      toast.error(data.error ?? "Failed to claim challenge");
      router.refresh();
      return;
    }

    toast.success("Challenge claimed");
    router.push(`/moderator/active/tdm/${challengeId}`);
  }

  return (
    <Button size="sm" disabled={pending} onClick={claim} className="bg-gold text-black hover:bg-gold/90">
      {pending ? "Claiming..." : "Claim"}
    </Button>
  );
}
