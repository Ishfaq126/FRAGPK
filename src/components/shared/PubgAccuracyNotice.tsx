import { TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/** Consistent policy wording, shown wherever a player enters or relies on their PUBG UID/IGN/level/rank. */
export function PubgAccuracyNotice({ className }: { className?: string }) {
  return (
    <p className={cn("flex items-start gap-1.5 text-xs text-muted-foreground", className)}>
      <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-gold" />
      <span>
        Your PUBG UID, IGN, level, and rank must match your actual in-game profile. A mismatch
        found in the room gets you kicked, and any reward you&apos;d have earned is withheld.
      </span>
    </p>
  );
}
