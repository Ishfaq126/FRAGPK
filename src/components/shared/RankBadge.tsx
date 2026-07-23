import { cn } from "@/lib/utils";

const MEDAL: Record<number, string> = {
  0: "bg-gold/20 text-gold border-gold/40",
  1: "bg-white/15 text-white border-white/30",
  2: "bg-[#cd7f32]/20 text-[#cd7f32] border-[#cd7f32]/40",
};

/** Gold/silver/bronze circle for the top 3 positions, plain numbered circle otherwise. `position` is 0-indexed. */
export function RankBadge({ position }: { position: number }) {
  return (
    <span
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
        MEDAL[position] ?? "border-white/10 text-muted-foreground"
      )}
    >
      {position + 1}
    </span>
  );
}
