"use client";

import { useEffect, useState } from "react";

function format(ms: number) {
  if (ms <= 0) return "00:00:00";
  const totalSeconds = Math.floor(ms / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

export function CountdownTimer({
  target,
  onComplete,
  className,
}: {
  target: Date | string;
  onComplete?: () => void;
  className?: string;
}) {
  const targetMs = new Date(target).getTime();
  // Start `null` (not `Date.now()`) so server render and first client paint
  // match exactly — real value is computed client-side only, after mount.
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    // Deliberate: shows the real value right after mount instead of a second later.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRemaining(targetMs - Date.now());
    const interval = setInterval(() => {
      const next = targetMs - Date.now();
      setRemaining(next);
      if (next <= 0) {
        clearInterval(interval);
        onComplete?.();
      }
    }, 1000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetMs]);

  return <span className={className}>{remaining === null ? "--:--:--" : format(remaining)}</span>;
}
