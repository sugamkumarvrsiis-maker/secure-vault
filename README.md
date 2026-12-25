# SecureVault

Premium, 1Password-inspired credential manager with a high-performance animation
system targeting **120 FPS on 120 Hz displays** (and smooth 60/90 Hz), built on
React 19 + TypeScript + Vite, Framer Motion, Zustand, TanStack Virtual, and
Web Crypto (AES-256-GCM + PBKDF2) with **all encryption off the UI thread**.

> **No 120 FPS claim is made without measured evidence.** See
> [`docs/BENCHMARK.md`](docs/BENCHMARK.md) for a frame-time benchmark report
> generated from a real release-build run, including measured refresh rate,
> p50/p95/p99 frame time, dropped frames, and **hardware limitations**.
> Re-run on your hardware: `npm run benchmark`.

---

## Quick start

```bash
npm install
npm run dev          # development server (perf overlay enabled)
npm run build        # type-check + production release build
npm run preview      # serve the release build
npm run benchmark    # release build + scripted frame-time benchmark -> docs/BENCHMARK.md
npm run lint
```

## Performance benchmark

`npm run benchmark`:

1. builds a production release,
2. serves it and drives **real Chrome on this Windows hardware** (Playwright),
3. seeds a **10,000-record encrypted** vault,
4. runs a scripted session (virtualized scroll sweep, sidebar/detail/modal
   transitions, search typing),
5. samples `requestAnimationFrame` deltas, `PerformanceObserver('longtask')`,
   `performance` timing, React render metrics, search latency, memory,
6. writes `docs/BENCHMARK.md` + `docs/benchmark-results.json`.

Measured, not claimed. **120 FPS requires a ≥120 Hz display**; measured refresh
rate and hardware limitations are reported. Env knobs: `HEADLESS=false`,
`CPU_THROTTLE=4`, `RECORDS=10000`, `CHROME_PATH=...`.

### Dev-only performance monitoring (Section 5)

Active in development and in benchmark mode (`?bench=1`); **not** a production
feature. Lazily loaded. Measures frame duration, dropped frames, p50/p95/p99,
**p95 interaction frame time**, estimated refresh rate, frame budget
(8.33 ms @120 Hz / 16.67 ms @60 Hz — *targets*, checked against *measured*
values), long tasks, React render perf, search latency, credential-list
scrolling, startup time, memory. Dev overlay + JSON/Markdown export. See
[`docs/PERFORMANCE.md`](docs/PERFORMANCE.md).

---

## Architecture

```
src/
  main.tsx                 entry; styles; startup timing
  app/                     App, providers (MotionProvider)
  motion/                  MOTION tokens (spec), easings, variants, reduced-motion
  components/              Button, Modal(focus-trap), CredentialList(virtualized),
                           DetailPanel, Sidebar, CopyButton, icons
  features/                Titlebar, UnlockScreen, SettingsModal, NewCredentialModal
  state/                   Zustand uiStore + vaultStore (no crypto/DB in render)
  crypto/                  Web Crypto AES-GCM + PBKDF2; vaultCrypto.worker; client
  db/                      IndexedDB encrypted persistence (no plaintext)
  search/                  in-memory SearchIndex (10k-responsive, measured)
  perf/                    dev-only PerformanceMonitor, ReactProfiler, PerfOverlay, report
scripts/benchmark.mjs      Playwright release-build benchmark -> docs/BENCHMARK.md
```

## Animation engine (Sections 1–2, 4, 6)

- **Framer Motion** complex transitions (modal/page/detail); **CSS** simple
  hover/press; **transform + opacity only**; native `requestAnimationFrame`
  scheduling; **no layout-triggering** animation (one-shot 180 ms grid
  transition for sidebar/detail, contained); `will-change` only where justified;
  CSS containment on scroll regions & panels; **no** animated box-shadow/blur;
  no excessive glassmorphism / `backdrop-filter`.
- **Timings (single source `src/motion/tokens.ts` + `tokens.css`):**
  sidebar 180ms · detail 180ms · modal 150ms · page 200ms · hover 100ms ·
  press 80ms · search 120ms. Smooth easing, no excessive bounce.
- **Reduced motion (Section 6):** respects Windows
  `prefers-reduced-motion`, plus app-level toggle (Settings), Framer
  `MotionConfig`, and CSS fallbacks. Security state is always icon+text, never
  animation-only.

## React performance (Section 3)

`React.memo` on rows/panels; `useMemo`/`useCallback` where beneficial;
`useDeferredValue` for search; **Zustand** separate UI vs vault stores;
**TanStack Virtual**; lazy `import()` + `Suspense`; route/feature code
splitting; **all encryption + IndexedDB outside render and off the UI thread**
(crypto Web Worker).

## Security (never compromised for performance)

AES-256-GCM, 96-bit random IV per record, random 256-bit vault key wrapped
with a key-encryption-key derived from the master password via
**PBKDF2-SHA256, 600,000 iterations**; key material only inside the worker,
non-extractable, zeroized on `lock`; plaintext kept in memory only while
unlocked; encrypted-at-rest; no plaintext persisted. See
[`docs/SECURITY.md`](docs/SECURITY.md).

## Accessibility (Section 6)

Reduced motion, keyboard nav, focus trap + restore, `role="dialog"`/`aria-modal`,
`aria-live`, visible `:focus-visible`, ARIA labels, `aria-pressed/current`,
non-animation security indication. See [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md).
