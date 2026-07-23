"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

export function DisqualifyButton({ matchId, playerId, pubgIgn }: { matchId: string; playerId: string; pubgIgn: string }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);

  async function submit() {
    setPending(true);
    const res = await fetch(`/api/matches/${matchId}/disqualify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId, reason }),
    });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      toast.error(data.error ?? "Failed to disqualify player");
      return;
    }
    toast.success(`${pubgIgn} disqualified`);
    router.refresh();
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="destructive" size="xs" disabled={pending} />}>
        Disqualify
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Disqualify {pubgIgn}?</AlertDialogTitle>
          <AlertDialogDescription>
            Use this only when their in-game PUBG UID, IGN, level, or rank doesn&apos;t match what
            they registered with. They lose room access immediately and won&apos;t receive any
            reward from this match. This is announced in the match chat and can&apos;t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Input
          placeholder="Describe the discrepancy (e.g. IGN doesn't match room member)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={submit} disabled={reason.trim().length < 3}>
            Disqualify
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
