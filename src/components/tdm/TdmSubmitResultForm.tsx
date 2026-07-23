"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function TdmSubmitResultForm({
  challengeId,
  creatorTeamId,
  creatorName,
  opponentTeamId,
  opponentName,
}: {
  challengeId: string;
  creatorTeamId: string;
  creatorName: string;
  opponentTeamId: string;
  opponentName: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [winnerTeamId, setWinnerTeamId] = useState<string>("");
  const [proofUrl, setProofUrl] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!winnerTeamId) {
      toast.error("Pick a winner");
      return;
    }
    setPending(true);
    const res = await fetch(`/api/tdm/${challengeId}/submit-result`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ winnerTeamId, proofUrl: proofUrl || undefined }),
    });
    const data = await res.json();
    setPending(false);

    if (!res.ok) {
      toast.error(data.error ?? "Failed to submit result");
      return;
    }
    toast.success("Result submitted for admin review");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label>Winner</Label>
        <div className="flex gap-2">
          <Button
            type="button"
            variant={winnerTeamId === creatorTeamId ? "default" : "outline"}
            className={winnerTeamId === creatorTeamId ? "bg-win text-black hover:bg-win/90" : ""}
            onClick={() => setWinnerTeamId(creatorTeamId)}
          >
            {creatorName}
          </Button>
          <Button
            type="button"
            variant={winnerTeamId === opponentTeamId ? "default" : "outline"}
            className={winnerTeamId === opponentTeamId ? "bg-win text-black hover:bg-win/90" : ""}
            onClick={() => setWinnerTeamId(opponentTeamId)}
          >
            {opponentName}
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="tdmProofUrl">Proof URL (screenshot/video, optional)</Label>
        <Input
          id="tdmProofUrl"
          placeholder="https://..."
          value={proofUrl}
          onChange={(e) => setProofUrl(e.target.value)}
        />
      </div>

      <Button type="submit" disabled={pending} className="bg-win text-black hover:bg-win/90">
        {pending ? "Submitting..." : "Submit result for review"}
      </Button>
    </form>
  );
}
