# Accessibility (Section 6)

## Reduced motion

- Respects **Windows reduced-motion** (`prefers-reduced-motion: reduce`)
  automatically; reacts to changes.
- **App-level Reduced motion** toggle (Settings), persisted, combined with OS.
- Framer Motion `MotionConfig reducedMotion` + CSS `@media` + attribute
  fallbacks; non-essential animation → ~0ms; state changes remain instant.
- **Animation is never the only indication of security state.** Locked /
  encrypted / copied / favorite / error all conveyed by icon + text + ARIA,
  independent of motion. Reduced-motion does not hide security info.

## Keyboard & focus

- All controls are real `<button>`/`<input>`; `Tab` order; `:focus-visible`
  ring; `role="listbox"`/`option`, `aria-selected`.
- Modal: `role="dialog"`, `aria-modal`, `aria-labelledby`, focus trap, `Esc`
  close, focus restored to trigger, backdrop inert.
- Sidebar `aria-current`/`aria-pressed`; search labeled; `aria-live` for copy
  feedback; `role="alert"` for errors; skip-friendly landmarks.

## Structure

Semantic landmarks (`header`, `nav`, `main`, `aside`); `aria-label`s; logical
reading order; sufficient contrast dark theme; `tabular-nums`; no motion-only
meaning. Timing targets in `docs/PERFORMANCE.md` are unaffected by reduced
motion (motion removed, not information).
