import type { PerfSnapshot } from "./PerformanceMonitor";

/** Generate a Markdown frame-time benchmark report (Section 5). */
export function renderMarkdownReport(snap: PerfSnapshot, meta: ReportMeta): string {
  const f = snap.frames;
  const ms = (n: number | null) => (n === null ? "n/a" : `${n.toFixed(2)} ms`);
  const mb = (n: number | null) => (n === null ? "n/a" : `${(n / 1048576).toFixed(1)} MiB`);
  return `# SecureVault - Frame-Time Benchmark Report

> Generated: ${meta.generatedAt}
> **These are measured numbers from this run on this hardware. They are not a
> claim of 120 FPS.** Frame times depend on display refresh rate, GPU, CPU,
> OS compositor, browser version, and system load. See "Hardware limitations".

## Environment

| Field | Value |
|---|---|
| Build | ${meta.build} |
| Browser | ${meta.userAgent} |
| Platform | ${meta.platform} |
| Logical CPUs | ${meta.cpuCount ?? "n/a"} |
| System memory | ${meta.systemMemoryGB ?? "n/a"} GiB |
| GPU renderer | ${meta.gpuRenderer ?? "n/a"} |
| Window size | ${meta.viewport.width} x ${meta.viewport.height} |
| Device pixel ratio | ${meta.devicePixelRatio} |
| Display refresh rate (measured) | ${f.estimatedRefreshHz === null ? "n/a" : `${f.estimatedRefreshHz.toFixed(1)} Hz`} |
| Credential records | ${meta.recordCount} |
| Scenario | ${meta.scenario} |

## Targets (Section 5)

| Display | Frame budget | Target |
|---|---|---|
| 120 Hz | 8.33 ms | p95 interaction frame <= budget, no long tasks |
| 90 Hz | 11.11 ms | p95 interaction frame <= budget |
| 60 Hz | 16.67 ms | p95 interaction frame <= budget |

Measured frame budget for this run: **${f.frameBudgetMs.toFixed(2)} ms**
(from measured ${f.estimatedRefreshHz === null ? "60 (default, unmeasured)" : f.estimatedRefreshHz.toFixed(1)} Hz refresh).

## Frame timing

| Metric | Value |
|---|---|
| Frames sampled | ${f.totalFrames} |
| Effective FPS (500 ms window) | ${f.fps.toFixed(1)} |
| Frame duration p50 | ${ms(f.frameTime.p50)} |
| Frame duration p95 (interaction) | **${ms(f.p95InteractionFrameMs)}** |
| Frame duration p99 | ${ms(f.frameTime.p99)} |
| Frame duration max | ${ms(f.frameTime.max)} |
| Frame duration mean | ${ms(f.frameTime.mean)} |
| Dropped frames | ${f.droppedFrames} (${(f.droppedRatio * 100).toFixed(2)}%) |
| **p95 within measured budget?** | **${f.meetingBudget ? "YES (measured)" : "NO (measured)"}** |

### Credential-list scrolling

| Metric | Value |
|---|---|
| Scroll events | ${snap.scroll.scrollEvents} |
| Scroll frame p50 | ${ms(snap.scroll.frameTime.p50)} |
| Scroll frame p95 | ${ms(snap.scroll.frameTime.p95)} |
| Scroll frame p99 | ${ms(snap.scroll.frameTime.p99)} |
| Dropped frames during scroll | ${snap.scroll.droppedDuringScroll} |

## Startup

| Metric | Value |
|---|---|
| Navigation -> app ready | ${ms(snap.startup.appReadyMs)} |
| First contentful paint | ${ms(snap.startup.firstContentfulPaintMs)} |
| DOMContentLoaded | ${ms(snap.startup.domContentLoadedMs)} |
| Load event | ${ms(snap.startup.loadMs)} |

## Search latency (${meta.recordCount} encrypted records)

| Metric | Value |
|---|---|
| p50 | ${ms(snap.searchLatency.p50)} |
| p95 | ${ms(snap.searchLatency.p95)} |
| p99 | ${ms(snap.searchLatency.p99)} |
| max | ${ms(snap.searchLatency.max)} |
| samples | ${snap.searchLatency.count} |

## React render performance

| Metric | Value |
|---|---|
| Profiler commits | ${snap.reactRenders.commits} |
| Total actual duration | ${snap.reactRenders.totalActualDurationMs.toFixed(1)} ms |
| p95 actual duration | ${ms(snap.reactRenders.p95ActualDurationMs)} |
| Slowest commit by id | ${formatRecord(snap.reactRenders.slowestById)} |

## Long main-thread tasks (>50 ms)

${snap.longTasks.length === 0 ? "None observed." : `${snap.longTasks.length} observed.\n\n| start (ms) | duration (ms) |\n|---|---|\n${snap.longTasks
      .slice(0, 20)
      .map((t) => `| ${t.startTime.toFixed(0)} | ${t.duration.toFixed(1)} |`)
      .join("\n")}`}

## Memory

| Metric | Value |
|---|---|
| JS heap used | ${mb(snap.memory.usedJSHeapSize)} |
| JS heap total | ${mb(snap.memory.totalJSHeapSize)} |
| JS heap limit | ${mb(snap.memory.jsHeapSizeLimit)} |
| Device memory (coarse) | ${snap.memory.deviceMemoryGB === null ? "n/a" : `${snap.memory.deviceMemoryGB} GiB`} |
| measureUserAgentSpecificMemory total | ${mb(snap.memory.userAgentSpecificTotal)} |

## Hardware limitations

- **120 FPS requires a 120 Hz (or faster) display.** On a 60 Hz display the
  compositor cannot present more than ~60 frames/s; a smooth 120 FPS claim is
  impossible regardless of main-thread performance. On 90 Hz, ceiling is 90 FPS.
- Measured refresh rate here is **${f.estimatedRefreshHz === null ? "unknown" : f.estimatedRefreshHz.toFixed(1) + " Hz"}**;
  ${f.estimatedRefreshHz !== null && f.estimatedRefreshHz >= 120 ? "this run had a 120 Hz display." : "this run did not have a 120 Hz display, so 120 FPS could not be verified."}
- Frame times vary with GPU driver, OS compositor (DWM on Windows), browser
  version, window occlusion, power management, thermal throttling, and other
  load. Headless CI runs under-estimate real-hardware performance.
- ${meta.headless ? "This run was headless; GPU acceleration and vsync may differ from a visible desktop session." : "This run used a visible browser."}
- Memory figures reflect this browser's JS heap, not total app/system memory.

## How this was measured

Dev-only monitor samples \`requestAnimationFrame\` deltas (native scheduling),
\`PerformanceObserver('longtask')\`, \`performance\` timing entries, React
\`Profiler\`, \`performance.now()\` around search, passive scroll listeners on
the virtualized list, and \`performance.memory\`. Percentiles use
nearest-rank on the sampled window. Re-run on real hardware with a release
build: \`npm run benchmark\`. Manual check: open with \`?bench=1\`, use the
dev overlay, and verify on a 60 Hz / 120 Hz display.
`;
}

export interface ReportMeta {
  generatedAt: string;
  build: string;
  userAgent: string;
  platform: string;
  cpuCount: number | null;
  systemMemoryGB: number | null;
  gpuRenderer: string | null;
  viewport: { width: number; height: number };
  devicePixelRatio: number;
  recordCount: number;
  scenario: string;
  headless: boolean;
}

function formatRecord(rec: Record<string, number>): string {
  const entries = Object.entries(rec);
  if (entries.length === 0) return "n/a";
  return entries.map(([k, v]) => `${k}: ${v.toFixed(2)} ms`).join("; ");
}
