"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TDM_MIN_WAGER, TDM_PLATFORM_FEE_RATE } from "@/lib/pricing";
import { formatPKR } from "@/lib/money";
import { PubgAccuracyNotice } from "@/components/shared/PubgAccuracyNotice";

type TeamSize = "ONE_V_ONE" | "TWO_V_TWO" | "FOUR_V_FOUR";
const REQUIRED_SIZE: Record<TeamSize, number> = { ONE_V_ONE: 1, TWO_V_TWO: 2, FOUR_V_FOUR: 4 };

type MyTeam = { id: string; members: { user: { pubgIgn: string } }[] };

export function CreateChallengeDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [teamSize, setTeamSize] = useState<TeamSize>("ONE_V_ONE");
  const [wagerAmount, setWagerAmount] = useState("");
  const [teams, setTeams] = useState<MyTeam[] | null>(null);
  const [teamId, setTeamId] = useState("");

  useEffect(() => {
    if (!open || teams !== null) return;
    fetch("/api/teams")
      .then((r) => r.json())
      .then((data) => setTeams(data.teams ?? []));
  }, [open, teams]);

  const needsSquad = REQUIRED_SIZE[teamSize] > 1;
  const eligibleTeams = (teams ?? []).filter((t) => t.members.length === REQUIRED_SIZE[teamSize]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (needsSquad && !teamId) {
      toast.error("Select a squad first");
      return;
    }
    setPending(true);

    const res = await fetch("/api/tdm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        teamSize,
        wagerAmount: Number(wagerAmount),
        teamId: needsSquad ? teamId : undefined,
      }),
    });
    const data = await res.json();
    setPending(false);

    if (!res.ok) {
      toast.error(data.error ?? "Failed to create challenge");
      return;
    }

    toast.success("Challenge posted");
    setOpen(false);
    setWagerAmount("");
    setTeamId("");
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="bg-gold text-black hover:bg-gold/90">Post Challenge</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Post a TDM Challenge</DialogTitle>
          <DialogDescription>
            Your wager is escrowed immediately. 100% refunded if nobody accepts and you delete it.
            The platform keeps {Math.round(TDM_PLATFORM_FEE_RATE * 100)}% of the combined pot if the
            challenge is played out — the winner gets the rest.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label>Team size</Label>
            <Select
              value={teamSize}
              onValueChange={(v) => {
                setTeamSize((v as TeamSize) ?? "ONE_V_ONE");
                setTeamId("");
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {(value: TeamSize) =>
                    ({ ONE_V_ONE: "1v1", TWO_V_TWO: "2v2", FOUR_V_FOUR: "4v4" })[value]
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ONE_V_ONE">1v1</SelectItem>
                <SelectItem value="TWO_V_TWO">2v2</SelectItem>
                <SelectItem value="FOUR_V_FOUR">4v4</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {needsSquad && (
            <div className="flex flex-col gap-1.5">
              <Label>Your squad ({REQUIRED_SIZE[teamSize]} players)</Label>
              {eligibleTeams.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  You don&apos;t have a squad of exactly {REQUIRED_SIZE[teamSize]} yet.{" "}
                  <Link href="/app/squads" className="text-gold hover:underline">
                    Form one
                  </Link>{" "}
                  or fill an LFG post first.
                </p>
              ) : (
                <Select value={teamId} onValueChange={(v) => setTeamId(v ?? "")}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select your squad">
                      {(value: string) => {
                        const team = eligibleTeams.find((t) => t.id === value);
                        return team ? team.members.map((m) => m.user.pubgIgn).join(", ") : "Select your squad";
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {eligibleTeams.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.members.map((m) => m.user.pubgIgn).join(", ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="wagerAmount">
              Wager (Rs, min {TDM_MIN_WAGER}) — {needsSquad ? "split evenly across the squad" : "per player"}
            </Label>
            <Input
              id="wagerAmount"
              type="number"
              min={TDM_MIN_WAGER}
              required
              value={wagerAmount}
              onChange={(e) => setWagerAmount(e.target.value)}
            />
            {Number(wagerAmount) >= TDM_MIN_WAGER && (
              <p className="text-xs text-muted-foreground">
                Win and your squad will split{" "}
                <span className="text-win">
                  {formatPKR(Math.floor(Number(wagerAmount) * 2 * (1 - TDM_PLATFORM_FEE_RATE)))}
                </span>
              </p>
            )}
          </div>

          <PubgAccuracyNotice />

          <DialogFooter>
            <Button
              type="submit"
              disabled={pending || (needsSquad && eligibleTeams.length === 0)}
              className="bg-gold text-black hover:bg-gold/90"
            >
              {pending ? "Posting..." : "Post & Escrow"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
