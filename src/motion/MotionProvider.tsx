import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";
import { EASE } from "./tokens";
import { useSystemReducedMotion } from "./useReducedMotion";

interface Props {
  children: ReactNode;
  /** App-level reduced-motion override (Settings). */
  reducedMotion: boolean;
}

/**
 * Framer Motion root config.
 *  - reducedMotion="user" makes Framer honor prefers-reduced-motion.
 *  - Explicit app override forces reduced motion regardless of OS.
 * CSS reduced-motion rules in motion.css mirror this for non-Framer animations.
 */
export function MotionProvider({ children, reducedMotion }: Props) {
  const systemReduced = useSystemReducedMotion();
  const reduced = reducedMotion || systemReduced;

  return (
    <MotionConfig
      reducedMotion={reduced ? "always" : "user"}
      transition={{ ease: EASE.standard }}
    >
      {children}
    </MotionConfig>
  );
}
