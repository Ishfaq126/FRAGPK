"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export function GlowPanel({
  children,
  className,
  glow = true,
}: {
  children: React.ReactNode;
  className?: string;
  glow?: boolean;
}) {
  return (
    <motion.div
      whileHover={glow ? { boxShadow: "0 0 24px rgba(255,184,0,0.2)" } : undefined}
      transition={{ duration: 0.2 }}
      className={cn(
        "rounded-lg border border-white/10 bg-white/5 backdrop-blur-md",
        className
      )}
    >
      {children}
    </motion.div>
  );
}
