"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/** Glass card with a cut top-left/bottom-right corner for the HUD look. */
export function AngledCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className={cn(
        "relative border border-white/10 bg-white/5 backdrop-blur-md p-4",
        "[clip-path:polygon(14px_0,100%_0,100%_calc(100%-14px),calc(100%-14px)_100%,0_100%,0_14px)]",
        className
      )}
    >
      {children}
    </motion.div>
  );
}
