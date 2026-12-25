# Performance (Sections 1–5)

Target **120 FPS on 120 Hz**, smooth on 60/90 Hz. **No 120 FPS claim without
measured evidence** — see `docs/BENCHMARK.md`. Everything below is engineering
+ measurement, not a guarantee; hardware limitations apply.

## Frame budgets (targets, checked against *measured* values)

| Display | Budget | Source |
|---|---|---|
| 120 Hz | 8.33 ms | `FRAME_BUDGET_MS.hz120`, measured refresh |
| 90 Hz | 11.11 ms | measured refresh |
| 60 Hz | 16.67 ms | `FRAME_BUDGET_MS.hz60`, measured refresh |

The monitor **measures** refresh rate (median of first 60 rAF deltas, snapped
to common rates) and uses the *measured* budget; it does not assume 120 Hz.

## Animation engine

Framer Motion (complex) + CSS (simple). **transform + opacity only.** Native
scheduling. No continuous width/height/top/left/box-shadow/blur. One-shot
contained grid transition for sidebar/detail (180 ms). `will-change` only on
virtualized rows (transform) and transiently. CSS containment
(`contain`) on panels + scroll region. No excessive glassmorphism /
`backdrop-filter`. Reduced motion (OS + app) → near-zero durations.
Timings in `src/motion/tokens.ts` (spec-exact) mirrored in `tokens.css`.

## React

memoized rows; `useMemo`/`useCallback`; `useDeferredValue`; split Zustand
stores; TanStack Virtual; lazy + Suspense; code splitting; expensive work
outside render + in a worker.

## Virtualization

TanStack Virtual; ~56px rows; overscan 8; only visible rows render; keyed by
id; reposition via `transform: translateY`; no `layout` animation on rows;
`contain: strict` scroll region. Scroll instrumented (passive).

## Search

In-memory index; pre-lowercased; AND terms; field weighting; favorites;
combined with virtualization; `useDeferredValue`; debounce-free (deferred);
latency measured with `performance.now()`; responsive at 10k (measured in
`docs/BENCHMARK.md`); crypto/DB not involved at query time.

## Non-blocking

AES-GCM + PBKDF2 in Web Worker; IndexedDB async; no synchronous heavy work in
render; no long main-thread tasks (measured `longtask`; target none).

## Memory

`performance.memory`, `measureUserAgentSpecificMemory`, `navigator.deviceMemory`
(when exposed); plaintext cleared on lock; virtualized DOM; no leaks.

## Dev-only monitoring

`perfEnabled()` = `import.meta.env.DEV` or `?bench=1`. `PerformanceMonitor`
(rAF + longtask + performance entries + React render + search + scroll +
startup + memory; percentiles p50/p95/p99; dropped-frame detection;
**p95 interaction frame time**; **meetingBudget vs measured budget**).
`PerfProfiler`. Lazy `PerfOverlay`. `renderMarkdownReport`. Not in prod path;
does not affect crypto. **Monitoring itself is measured overhead-light**;
exact React.Profiler in dev, render→commit proxy in production-bench.

## Benchmark

`npm run benchmark`. Release build. Real Windows hardware + Chrome. 10k
encrypted records. Scripted session. `docs/BENCHMARK.md` +
`docs/benchmark-results.json`. Honest env + **hardware limitations**. Manual
`HEADLESS=false` on a real 120 Hz display recommended to verify 120 FPS;
headless CI cannot prove 120 Hz.
