"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { AngledCard } from "@/components/shared/AngledCard";
import { Badge } from "@/components/ui/badge";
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
import { formatPKR } from "@/lib/money";
import { TDM_PLATFORM_FEE_RATE } from "@/lib/pricing";
import { TdmCredentialsCard } from "./TdmCredentialsCard";
import type { TdmCredentialsResult } from "@/lib/tdm";

const SIZE_LABEL: Record<string, string> = {
  ONE_V_ONE: "1v1",
  TWO_V_TWO: "2v2",
  FOUR_V_FOUR: "4v4",
};

const REQUIRED_SIZE: Record<string, number> = { ONE_V_ONE: 1, TWO_V_TWO: 2, FOUR_V_FOUR: 4 };

type MyTeam = { id: string; members: { user: { pubgIgn: string } }[] };

export type ChallengeCardData = {
  id: string;
  teamSize: string;
  wagerAmount: number;
  status: string;
  creatorTeamId: string;
  acceptedByTeamId: string | null;
  winnerTeamId: string | null;
  creatorName: string;
  opponentName: string | null;
  credentials: TdmCredentialsResult | null;
};

export function ChallengeCard({
  challenge,
  myTeamId,
}: {
  challenge: ChallengeCardData;
  myTeamId: string | null;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");
  const [teams, setTeams] = useState<MyTeam[] | null>(null);
  const [acceptTeamId, setAcceptTeamId] = useState("");

  const isCreator = myTeamId === challenge.creatorTeamId;
  const isParticipant = myTeamId === challenge.creatorTeamId || myTeamId === challenge.acceptedByTeamId;
  const needsSquad = REQUIRED_SIZE[challenge.teamSize] > 1;
  const eligibleTeams = (teams ?? []).filter((t) => t.members.length === REQUIRED_SIZE[challenge.teamSize]);

  function loadTeamsIfNeeded() {
    if (!needsSquad || teams !== null) return;
    fetch("/api/teams")
      .then((r) => r.json())
      .then((data) => setTeams(data.teams ?? []));
  }

  async function accept() {
    if (needsSquad && !acceptTeamId) {
      toast.error("Select a squad first");
      return;
    }
    setPending(true);
    const res = await fetch(`/api/tdm/${challenge.id}/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teamId: needsSquad ? acceptTeamId : undefined }),
    });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      toast.error(data.error ?? "Failed to accept challenge");
      router.refresh();
      return;
    }
    toast.success(`Challenge accepted — ${formatPKR(challenge.wagerAmount)} escrowed`);
    router.refresh();
  }

  async function del() {
    setPending(true);
    const res = await fetch(`/api/tdm/${challenge.id}/delete`, { method: "POST" });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      toast.error(data.error ?? "Failed to delete challenge");
      return;
    }
    toast.success("Challenge deleted — wager refunded");
    router.refresh();
  }

  async function dispute() {
    setPending(true);
    const res = await fetch(`/api/tdm/${challenge.id}/dispute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: disputeReason }),
    });
    const data = await res.json();
    setPending(false);
    if (!res.ok) {
      toast.error(data.error ?? "Failed to raise dispute");
      return;
    }
    toast.success("Dispute raised — an admin will review it");
    router.refresh();
  }

  return (
    <AngledCard hoverGlow className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <Badge variant="outline">{SIZE_LABEL[challenge.teamSize]}</Badge>
        <Badge
          variant="outline"
          className={
            challenge.status === "DISPUTED"
              ? "border-loss/40 text-loss"
              : challenge.status === "COMPLETED"
                ? "border-win/40 text-win"
                : ""
          }
        >
          {challenge.status.replace("_", " ")}
        </Badge>
      </div>

      <div className="text-sm">
        <span className="text-muted-foreground">{challenge.creatorName}</span>
        {challenge.opponentName && (
          <>
            <span className="text-muted-foreground"> vs </span>
            <span className="text-muted-foreground">{challenge.opponentName}</span>
          </>
        )}
      </div>

      <p className="text-lg font-semibold text-loss">{formatPKR(challenge.wagerAmount)} wager</p>

      {challenge.status === "OPEN" && !isCreator && (
        <AlertDialog onOpenChange={(o) => o && loadTeamsIfNeeded()}>
          <AlertDialogTrigger render={<Button disabled={pending} className="bg-gold text-black hover:bg-gold/90" />}>
            Accept
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Accept this challenge?</AlertDialogTitle>
              <AlertDialogDescription>
                {formatPKR(challenge.wagerAmount)} will be escrowed{needsSquad ? ", split across your squad," : ""}{" "}
                immediately. Win and {needsSquad ? "your squad will" : "you'll"} receive{" "}
                {formatPKR(Math.floor(challenge.wagerAmount * 2 * (1 - TDM_PLATFORM_FEE_RATE)))} (platform
                keeps {Math.round(TDM_PLATFORM_FEE_RATE * 100)}%).
              </AlertDialogDescription>
            </AlertDialogHeader>

            {needsSquad && (
              <div className="flex flex-col gap-1.5">
                <Label>Your squad ({REQUIRED_SIZE[challenge.teamSize]} players)</Label>
                {eligibleTeams.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    You don&apos;t have a squad of exactly {REQUIRED_SIZE[challenge.teamSize]} yet.{" "}
                    <Link href="/app/squads" className="text-gold hover:underline">
                      Form one
                    </Link>{" "}
                    or fill an LFG post first.
                  </p>
                ) : (
                  <Select value={acceptTeamId} onValueChange={(v) => setAcceptTeamId(v ?? "")}>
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

            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={accept}
                disabled={needsSquad && (eligibleTeams.length === 0 || !acceptTeamId)}
              >
                Accept & Escrow
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {challenge.status === "OPEN" && isCreator && (
        <Button variant="destructive" disabled={pending} onClick={del}>
          Delete (full refund)
        </Button>
      )}

      {challenge.status === "ACCEPTED" && isParticipant && (
        <p className="text-xs text-muted-foreground">Waiting for a freelancer to set up the room...</p>
      )}

      {["ROOM_SET", "PENDING_REVIEW"].includes(challenge.status) && isParticipant && challenge.credentials && (
        <>
          <TdmCredentialsCard challengeId={challenge.id} initial={challenge.credentials} />
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="outline" size="sm" disabled={pending} />}>
              Raise a dispute
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Raise a dispute</AlertDialogTitle>
                <AlertDialogDescription>
                  Explain the issue — an admin will review and decide the outcome.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <Input
                placeholder="What happened?"
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
              />
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={dispute} disabled={disputeReason.trim().length < 3}>
                  Submit
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}

      {challenge.status === "DISPUTED" && (
        <p className="text-sm text-loss">Under admin review.</p>
      )}

      {challenge.status === "COMPLETED" && challenge.winnerTeamId && (
        <p className="text-sm text-win">
          Winner: {challenge.winnerTeamId === challenge.creatorTeamId ? challenge.creatorName : challenge.opponentName}
        </p>
      )}
    </AngledCard>
  );
}
