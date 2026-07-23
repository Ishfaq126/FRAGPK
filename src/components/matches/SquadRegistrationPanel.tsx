"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
import { formatPKR } from "@/lib/money";

type MyTeam = {
  id: string;
  members: { userId: string; user: { pubgIgn: string } }[];
};

type SplitMode = "CAPTAIN_PAYS" | "EQUAL" | "CUSTOM";

const SPLIT_LABELS: Record<SplitMode, string> = {
  CAPTAIN_PAYS: "I pay the whole squad's entry fee",
  EQUAL: "Split equally among the squad",
  CUSTOM: "Custom amount per player",
};

export function SquadRegistrationPanel({
  matchId,
  entryFeePerPlayer,
  capacity,
}: {
  matchId: string;
  entryFeePerPlayer: number;
  capacity: number;
}) {
  const router = useRouter();
  const [teams, setTeams] = useState<MyTeam[] | null>(null);
  const [teamId, setTeamId] = useState("");
  const [splitMode, setSplitMode] = useState<SplitMode>("CAPTAIN_PAYS");
  const [customShares, setCustomShares] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  useEffect(() => {
    fetch("/api/teams")
      .then((r) => r.json())
      .then((data) => setTeams(data.teams ?? []));
  }, []);

  const eligibleTeams = (teams ?? []).filter((t) => t.members.length <= capacity);
  const selectedTeam = eligibleTeams.find((t) => t.id === teamId);
  const totalFee = selectedTeam ? entryFeePerPlayer * selectedTeam.members.length : 0;

  async function submit() {
    if (!teamId) {
      toast.error("Select a squad first");
      return;
    }
    setPending(true);
    const body: { teamId: string; splitMode: SplitMode; customShares?: Record<string, number> } = {
      teamId,
      splitMode,
    };
    if (splitMode === "CUSTOM") {
      body.customShares = Object.fromEntries(
        Object.entries(customShares).map(([userId, v]) => [userId, Number(v) || 0])
      );
    }
    const res = await fetch(`/api/matches/${matchId}/register-team`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      toast.error(data.error ?? "Squad registration failed");
      return;
    }
    toast.success("Squad registered for this match");
    router.refresh();
  }

  if (teams === null) return null;

  if (eligibleTeams.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        You don&apos;t have a squad ready for this match yet.{" "}
        <Link href="/app/squads" className="text-gold hover:underline">
          Create one
        </Link>
        .
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label>Register as a squad</Label>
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
      </div>

      {selectedTeam && (
        <>
          <div className="flex flex-col gap-1.5">
            <Label>Fee split — total {formatPKR(totalFee)}</Label>
            <Select value={splitMode} onValueChange={(v) => setSplitMode((v as SplitMode) ?? "CAPTAIN_PAYS")}>
              <SelectTrigger className="w-full">
                <SelectValue>{(value: SplitMode) => SPLIT_LABELS[value]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(Object.entries(SPLIT_LABELS) as [SplitMode, string][]).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {splitMode === "CUSTOM" && (
            <div className="flex flex-col gap-2">
              {selectedTeam.members.map((m) => (
                <div key={m.userId} className="grid grid-cols-[1fr_6rem] items-center gap-2">
                  <span className="text-sm">{m.user.pubgIgn}</span>
                  <Input
                    type="number"
                    min={0}
                    placeholder="Rs"
                    value={customShares[m.userId] ?? ""}
                    onChange={(e) =>
                      setCustomShares((prev) => ({ ...prev, [m.userId]: e.target.value }))
                    }
                  />
                </div>
              ))}
              <p className="text-xs text-muted-foreground">Must add up to {formatPKR(totalFee)}</p>
            </div>
          )}

          <Button disabled={pending} onClick={submit} className="w-full bg-gold text-black hover:bg-gold/90">
            {pending ? "Registering..." : "Register squad"}
          </Button>
        </>
      )}
    </div>
  );
}
