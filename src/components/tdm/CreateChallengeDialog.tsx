"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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

export function CreateChallengeDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [teamSize, setTeamSize] = useState<"ONE_V_ONE" | "TWO_V_TWO" | "FOUR_V_FOUR">("ONE_V_ONE");
  const [wagerAmount, setWagerAmount] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);

    const res = await fetch("/api/tdm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teamSize, wagerAmount: Number(wagerAmount) }),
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
            <Select value={teamSize} onValueChange={(v) => setTeamSize(v as typeof teamSize)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ONE_V_ONE">1v1</SelectItem>
                <SelectItem value="TWO_V_TWO">2v2</SelectItem>
                <SelectItem value="FOUR_V_FOUR">4v4</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="wagerAmount">Wager (Rs, min {TDM_MIN_WAGER})</Label>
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
                Win and you&apos;ll receive{" "}
                <span className="text-win">
                  {formatPKR(Math.floor(Number(wagerAmount) * 2 * (1 - TDM_PLATFORM_FEE_RATE)))}
                </span>
              </p>
            )}
          </div>

          <DialogFooter>
            <Button type="submit" disabled={pending} className="bg-gold text-black hover:bg-gold/90">
              {pending ? "Posting..." : "Post & Escrow"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
