"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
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
import {
  ENTRY_FEE_TIERS,
  DEFAULT_PLACEMENT_REWARDS,
  DEFAULT_KILL_REWARD_PER_KILL,
} from "@/lib/pricing";
import { cn } from "@/lib/utils";

type PayoutRow = { placement: string; amount: string };

const DEFAULT_PAYOUTS: PayoutRow[] = DEFAULT_PLACEMENT_REWARDS.map((r) => ({
  placement: String(r.placement),
  amount: String(r.amount),
}));
const DEFAULT_PRIZE_POOL = DEFAULT_PLACEMENT_REWARDS.reduce((sum, r) => sum + r.amount, 0);

export function CreateMatchForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [mode, setMode] = useState<"SOLO" | "DUO" | "SQUAD">("SOLO");
  const [entryFeePerPlayer, setEntryFeePerPlayer] = useState(String(ENTRY_FEE_TIERS[0].entryFeePerPlayer));
  const [prizePool, setPrizePool] = useState(String(DEFAULT_PRIZE_POOL));
  const [killRewardPerKill, setKillRewardPerKill] = useState(String(DEFAULT_KILL_REWARD_PER_KILL));
  const [payouts, setPayouts] = useState<PayoutRow[]>(DEFAULT_PAYOUTS);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);

    const form = new FormData(e.currentTarget);
    const payload = {
      title: form.get("title"),
      mode,
      entryFeePerPlayer,
      prizePool,
      killRewardPerKill,
      moderatorBounty: form.get("moderatorBounty"),
      maxTeams: form.get("maxTeams"),
      startTime: form.get("startTime"),
      estimatedDurationMin: form.get("estimatedDurationMin"),
      payoutStructure: payouts.map((p) => ({ placement: Number(p.placement), amount: Number(p.amount) })),
    };

    const res = await fetch("/api/matches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setPending(false);

    if (!res.ok) {
      toast.error(data.error ?? "Failed to create match");
      return;
    }

    toast.success("Match created");
    router.push(`/admin/matches/${data.match.id}`);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="title">Title</Label>
        <Input id="title" name="title" required />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <Label>Mode</Label>
          <Select value={mode} onValueChange={(v) => setMode(v as typeof mode)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="SOLO">Solo</SelectItem>
              <SelectItem value="DUO">Duo</SelectItem>
              <SelectItem value="SQUAD">Squad</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="maxTeams">Max entrants</Label>
          <Input id="maxTeams" name="maxTeams" type="number" min={1} defaultValue={25} required />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Entry fee tier</Label>
        <div className="flex gap-2">
          {ENTRY_FEE_TIERS.map((tier) => (
            <button
              key={tier.label}
              type="button"
              onClick={() => setEntryFeePerPlayer(String(tier.entryFeePerPlayer))}
              className={cn(
                "flex-1 rounded-md border px-3 py-2 text-sm transition-colors",
                Number(entryFeePerPlayer) === tier.entryFeePerPlayer
                  ? "border-gold bg-gold/10 text-gold"
                  : "border-white/10 text-muted-foreground hover:bg-white/5"
              )}
            >
              {tier.label}
              <div className="text-xs">Rs {tier.entryFeePerPlayer}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="entryFeePerPlayer">Entry fee (Rs, max 650)</Label>
          <Input
            id="entryFeePerPlayer"
            type="number"
            min={0}
            max={650}
            value={entryFeePerPlayer}
            onChange={(e) => setEntryFeePerPlayer(e.target.value)}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="prizePool">Prize pool (Rs)</Label>
          <Input
            id="prizePool"
            type="number"
            min={0}
            value={prizePool}
            onChange={(e) => setPrizePool(e.target.value)}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="killRewardPerKill">Kill reward (Rs/kill)</Label>
          <Input
            id="killRewardPerKill"
            type="number"
            min={0}
            value={killRewardPerKill}
            onChange={(e) => setKillRewardPerKill(e.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="moderatorBounty">Moderator bounty (Rs)</Label>
        <Input id="moderatorBounty" name="moderatorBounty" type="number" min={0} defaultValue={0} className="max-w-40" />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="startTime">Start time (PKT)</Label>
          <Input id="startTime" name="startTime" type="datetime-local" required />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="estimatedDurationMin">Estimated duration (min)</Label>
          <Input id="estimatedDurationMin" name="estimatedDurationMin" type="number" min={5} defaultValue={30} />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label>Placement rewards (top 3)</Label>
        {payouts.map((p, i) => (
          <div key={i} className="grid grid-cols-[5rem_1fr_auto] gap-2">
            <Input
              type="number"
              min={1}
              placeholder="Rank"
              value={p.placement}
              onChange={(e) =>
                setPayouts((prev) => prev.map((row, idx) => (idx === i ? { ...row, placement: e.target.value } : row)))
              }
            />
            <Input
              type="number"
              min={0}
              placeholder="Amount (Rs)"
              value={p.amount}
              onChange={(e) =>
                setPayouts((prev) => prev.map((row, idx) => (idx === i ? { ...row, amount: e.target.value } : row)))
              }
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setPayouts((prev) => prev.filter((_, idx) => idx !== i))}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={() =>
            setPayouts((prev) => [...prev, { placement: String(prev.length + 1), amount: "" }])
          }
        >
          <Plus className="size-4" /> Add placement
        </Button>
      </div>

      <Button type="submit" disabled={pending} className="bg-gold text-black hover:bg-gold/90">
        {pending ? "Creating..." : "Create match"}
      </Button>
    </form>
  );
}
