"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/** Glass card with a cut top-left/bottom-right corner for the HUD look. */
export function AngledCard({
  children,
  className,
  hoverGlow = false,
}: {
  children: React.ReactNode;
  className?: string;
  /** Lift + gold glow on hover — for cards that sit inside a Link or are otherwise interactive. */
  hoverGlow?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      whileHover={
        hoverGlow
          ? { y: -3, boxShadow: "0 8px 28px rgba(255,184,0,0.16)", borderColor: "rgba(255,184,0,0.35)" }
          : undefined
      }
      className={cn(
        "relative border border-white/10 bg-white/5 backdrop-blur-md p-4",
        "[clip-path:polygon(14px_0,100%_0,100%_calc(100%-14px),calc(100%-14px)_100%,0_100%,0_14px)]",
        hoverGlow && "cursor-pointer transition-colors",
        className
      )}
    >
      {children}
    </motion.div>
  );
}
