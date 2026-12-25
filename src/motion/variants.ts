import type { Variants } from "framer-motion";
import { MOTION_S, EASE } from "./tokens";

/** Page transitions — 200ms, transform + opacity only (Section 2). */
export const pageVariants: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_S.page, ease: EASE.standard },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: MOTION_S.page * 0.6, ease: EASE.exit },
  },
};

/** Modal — 150ms, scale + opacity, no bounce (Section 2). */
export const modalBackdropVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: MOTION_S.modal, ease: EASE.inOut } },
  exit: { opacity: 0, transition: { duration: MOTION_S.modal, ease: EASE.exit } },
};

export const modalVariants: Variants = {
  initial: { opacity: 0, scale: 0.98, y: 6 },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: MOTION_S.modal, ease: EASE.out },
  },
  exit: {
    opacity: 0,
    scale: 0.99,
    y: 4,
    transition: { duration: MOTION_S.modal * 0.8, ease: EASE.exit },
  },
};

/** Search results — 120ms (Section 2). */
export const searchResultsVariants: Variants = {
  initial: { opacity: 0, y: 4 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_S.search, ease: EASE.out },
  },
  exit: { opacity: 0, transition: { duration: MOTION_S.search * 0.5 } },
};
