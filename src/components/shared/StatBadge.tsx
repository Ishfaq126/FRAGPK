import { cn } from "@/lib/utils";
import { AngledCard } from "./AngledCard";

export function StatBadge({
  label,
  value,
  tone = "default",
  className,
}: {
  label: string;
  value: string | number;
  tone?: "default" | "gold" | "win" | "loss";
  className?: string;
}) {
  const toneClass = {
    default: "text-foreground",
    gold: "text-gold",
    win: "text-win",
    loss: "text-loss",
  }[tone];

  return (
    <AngledCard className={cn("flex flex-col gap-1", className)}>
      <span className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className={cn("text-2xl font-semibold tabular-nums", toneClass)}>
        {value}
      </span>
    </AngledCard>
  );
}
