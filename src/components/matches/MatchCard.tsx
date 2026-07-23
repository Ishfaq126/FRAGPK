import Link from "next/link";
import { AngledCard } from "@/components/shared/AngledCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CountdownTimer } from "./CountdownTimer";
import { formatPKR } from "@/lib/money";
import { cn } from "@/lib/utils";

const MODE_COLOR: Record<string, string> = {
  SOLO: "border-pubg-yellow/40 text-pubg-yellow",
  DUO: "border-gold/40 text-gold",
  SQUAD: "border-win/40 text-win",
};

const STATUS_COLOR: Record<string, string> = {
  UNCLAIMED: "border-white/20 text-muted-foreground",
  CLAIMED: "border-white/20 text-muted-foreground",
  CREDENTIALS_SET: "border-gold/40 text-gold",
  LIVE: "border-win/40 text-win animate-pulse",
  PENDING_REVIEW: "border-white/20 text-muted-foreground",
  COMPLETED: "border-white/20 text-muted-foreground",
  CANCELLED: "border-loss/40 text-loss",
};

export function MatchCard({
  match,
}: {
  match: {
    id: string;
    title: string;
    mode: string;
    status: string;
    entryFeePerPlayer: number;
    prizePool: number;
    startTime: Date;
  };
}) {
  const started = new Date() >= match.startTime;

  return (
    <AngledCard hoverGlow className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <Badge variant="outline" className={cn(MODE_COLOR[match.mode])}>
          {match.mode}
        </Badge>
        <Badge variant="outline" className={cn(STATUS_COLOR[match.status])}>
          {match.status.replace("_", " ")}
        </Badge>
      </div>

      <h3 className="text-lg font-semibold">{match.title}</h3>

      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">
          Entry <span className="text-gold">{formatPKR(match.entryFeePerPlayer)}</span>
        </span>
        <span className="text-muted-foreground">
          Prize <span className="text-win">{formatPKR(match.prizePool)}</span>
        </span>
      </div>

      <div className="flex items-center justify-between">
        {started ? (
          <span className="text-xs text-muted-foreground">Started</span>
        ) : (
          <span className="font-mono text-sm text-foreground">
            <CountdownTimer target={match.startTime} />
          </span>
        )}
        <Button size="sm" render={<Link href={`/app/matches/${match.id}`}>View</Link>} nativeButton={false} />
      </div>
    </AngledCard>
  );
}
