import type { Variants } from "framer-motion";

export const fadeInUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: "easeOut" } },
};

export const glowHover = {
  whileHover: { boxShadow: "0 0 24px rgba(255,184,0,0.25)" },
  transition: { duration: 0.2 },
};

export const revealCrossfade: Variants = {
  locked: { opacity: 1, filter: "blur(6px)" },
  revealed: {
    opacity: 1,
    filter: "blur(0px)",
    transition: { duration: 0.5, ease: "easeOut" },
  },
};

export const listStagger: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.05 } },
};

export const tabIndicatorTransition = {
  type: "spring" as const,
  stiffness: 400,
  damping: 30,
};
