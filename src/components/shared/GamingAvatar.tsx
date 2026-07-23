import {
  Gamepad2,
  Swords,
  Target,
  Shield,
  Crosshair,
  Skull,
  Flame,
  Rocket,
  Zap,
  Trophy,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const ICONS = [Gamepad2, Swords, Target, Shield, Crosshair, Skull, Flame, Rocket, Zap, Trophy];

const PALETTES = [
  "bg-gold/20 text-gold",
  "bg-win/20 text-win",
  "bg-loss/20 text-loss",
  "bg-pubg-yellow/20 text-pubg-yellow",
  "bg-sky-500/20 text-sky-400",
  "bg-fuchsia-500/20 text-fuchsia-400",
];

/** Deterministic (same seed -> same look every time), no image upload/external calls needed. */
function hashSeed(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/** A round, icon-based "gaming" avatar generated deterministically from a stable per-user seed (e.g. PUBG UID) — no photo upload needed. */
export function GamingAvatar({
  seed,
  size = "default",
  className,
}: {
  seed: string;
  size?: "sm" | "default" | "lg";
  className?: string;
}) {
  const hash = hashSeed(seed);
  const Icon = ICONS[hash % ICONS.length];
  const palette = PALETTES[Math.floor(hash / ICONS.length) % PALETTES.length];

  return (
    <Avatar size={size} className={cn("border border-white/10", className)}>
      <AvatarFallback className={palette}>
        <Icon className="size-1/2" />
      </AvatarFallback>
    </Avatar>
  );
}
