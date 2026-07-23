"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type RegisteredPlayer = { playerId: string; pubgIgn: string; teamId: string | null };

export function SubmissionForm({
  matchId,
  registrations,
  payoutStructure,
}: {
  matchId: string;
  registrations: RegisteredPlayer[];
  payoutStructure: { placement: number; amount: number }[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [scorecardProofUrl, setScorecardProofUrl] = useState("");
  const [placementPicks, setPlacementPicks] = useState<Record<number, string>>({});
  const [kills, setKills] = useState<Record<string, string>>({});

  const sortedPlacements = [...payoutStructure].sort((a, b) => a.placement - b.placement);

  // A team's placement is credited once, split by fee contribution — so the
  // dropdown only needs to offer one representative name per team, not every
  // member of it, to avoid an admin accidentally double-crediting a squad.
  const distinctEntrants = Array.from(
    new Map(
      registrations.map((r) => [r.teamId ?? r.playerId, r])
    ).values()
  );

  function entrantLabel(r: RegisteredPlayer) {
    if (!r.teamId) return r.pubgIgn;
    const teammates = registrations.filter((m) => m.teamId === r.teamId);
    return teammates.length > 1
      ? `${r.pubgIgn} (Squad of ${teammates.length})`
      : r.pubgIgn;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);

    const placements = Object.entries(placementPicks)
      .filter(([, playerId]) => playerId)
      .map(([placement, playerId]) => ({ placement: Number(placement), playerId }));

    const killEntries = registrations
      .map((r) => ({ playerId: r.playerId, kills: Number(kills[r.playerId] ?? 0) }))
      .filter((k) => k.kills > 0);

    const res = await fetch(`/api/matches/${matchId}/submission`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scorecardProofUrl: scorecardProofUrl || undefined,
        placements,
        kills: killEntries,
      }),
    });
    const data = await res.json();
    setPending(false);

    if (!res.ok) {
      toast.error(data.error ?? "Submission failed");
      return;
    }
    toast.success("Results submitted for admin review");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label>Placements</Label>
        {sortedPlacements.map((slot) => (
          <div key={slot.placement} className="grid grid-cols-[3rem_1fr_5rem] items-center gap-2">
            <span className="text-sm text-muted-foreground">#{slot.placement}</span>
            <Select
              value={placementPicks[slot.placement] ?? ""}
              onValueChange={(value) =>
                setPlacementPicks((prev) => ({ ...prev, [slot.placement]: value ?? "" }))
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select player/squad">
                  {(value: string) => {
                    const entrant = distinctEntrants.find((e) => e.playerId === value);
                    return entrant ? entrantLabel(entrant) : "Select player/squad";
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {distinctEntrants.map((r) => (
                  <SelectItem key={r.playerId} value={r.playerId}>
                    {entrantLabel(r)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-right text-xs text-gold">Rs {slot.amount}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <Label>Kill count per player</Label>
        {registrations.map((r) => (
          <div key={r.playerId} className="grid grid-cols-[1fr_5rem] items-center gap-2">
            <span className="text-sm">{r.pubgIgn}</span>
            <Input
              type="number"
              min={0}
              placeholder="0"
              value={kills[r.playerId] ?? ""}
              onChange={(e) => setKills((prev) => ({ ...prev, [r.playerId]: e.target.value }))}
            />
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="proofUrl">Scorecard proof URL (screenshot/video link)</Label>
        <Input
          id="proofUrl"
          placeholder="https://..."
          value={scorecardProofUrl}
          onChange={(e) => setScorecardProofUrl(e.target.value)}
        />
      </div>

      <Button type="submit" disabled={pending} className="bg-win text-black hover:bg-win/90">
        {pending ? "Submitting..." : "Submit results for review"}
      </Button>
    </form>
  );
}
