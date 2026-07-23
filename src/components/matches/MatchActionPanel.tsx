"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatPKR } from "@/lib/money";

export function MatchActionPanel({
  matchId,
  entryFeePerPlayer,
  isRegistered,
  isCheckedIn,
  checkInOpen,
  matchStarted,
}: {
  matchId: string;
  entryFeePerPlayer: number;
  isRegistered: boolean;
  isCheckedIn: boolean;
  checkInOpen: boolean;
  matchStarted: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function join() {
    setPending(true);
    const res = await fetch(`/api/matches/${matchId}/register`, { method: "POST" });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      toast.error(data.error ?? "Failed to join match");
      return;
    }
    toast.success(`Joined — ${formatPKR(entryFeePerPlayer)} entry fee paid`);
    router.refresh();
  }

  async function checkIn() {
    setPending(true);
    const res = await fetch(`/api/matches/${matchId}/checkin`, { method: "POST" });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      toast.error(data.error ?? "Check-in failed");
      return;
    }
    toast.success("Checked in");
    router.refresh();
  }

  if (matchStarted) {
    return <p className="text-sm text-muted-foreground">This match has started.</p>;
  }

  if (!isRegistered) {
    return (
      <Button disabled={pending} onClick={join} className="w-full bg-gold text-black hover:bg-gold/90">
        {pending ? "Joining..." : `Join — ${formatPKR(entryFeePerPlayer)}`}
      </Button>
    );
  }

  if (isCheckedIn) {
    return <p className="text-sm text-win">You&apos;re registered and checked in.</p>;
  }

  if (!checkInOpen) {
    return <p className="text-sm text-muted-foreground">Registered — check-in opens closer to start time.</p>;
  }

  return (
    <Button disabled={pending} onClick={checkIn} className="w-full bg-win text-black hover:bg-win/90">
      {pending ? "Checking in..." : "Check In"}
    </Button>
  );
}
