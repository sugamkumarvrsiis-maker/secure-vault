/**
 * Motion specification (Section 2) — single source of truth.
 * Framer Motion + CSS read identical values (CSS mirrors in tokens.css).
 */
export const MOTION = {
  /** Sidebar transitions */
  sidebar: 180,
  /** Detail panel */
  detail: 180,
  /** Modal */
  modal: 150,
  /** Page transitions */
  page: 200,
  /** Hover */
  hover: 100,
  /** Button press */
  press: 80,
  /** Search results */
  search: 120,
} as const;

/** Seconds for Framer Motion. */
export const MOTION_S = {
  sidebar: MOTION.sidebar / 1000,
  detail: MOTION.detail / 1000,
  modal: MOTION.modal / 1000,
  page: MOTION.page / 1000,
  hover: MOTION.hover / 1000,
  press: MOTION.press / 1000,
  search: MOTION.search / 1000,
} as const;

/**
 * Smooth easing curves; avoid excessive bounce (Section 2).
 * Framer Motion accepts cubic-bezier arrays.
 */
export const EASE = {
  standard: [0.2, 0, 0, 1],
  out: [0.16, 1, 0.3, 1],
  inOut: [0.4, 0, 0.2, 1],
  exit: [0.4, 0, 1, 1],
} as const;

export const TRANSITION = {
  standard: { duration: MOTION_S.page, ease: EASE.standard },
  sidebar: { duration: MOTION_S.sidebar, ease: EASE.standard },
  detail: { duration: MOTION_S.detail, ease: EASE.standard },
  modal: { duration: MOTION_S.modal, ease: EASE.out },
  page: { duration: MOTION_S.page, ease: EASE.standard },
  search: { duration: MOTION_S.search, ease: EASE.out },
} as const;

/** Frame budgets in milliseconds (Section 5) — targets, not measured claims. */
export const FRAME_BUDGET_MS = {
  /** 120 Hz capable displays */
  hz120: 1000 / 120, // 8.33ms
  hz90: 1000 / 90, // 11.11ms
  hz60: 1000 / 60, // 16.67ms
  hz30: 1000 / 30, // 33.33ms
} as const;
