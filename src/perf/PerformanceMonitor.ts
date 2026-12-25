/**
 * Development-only performance monitoring (Section 5).
 *
 * Measures:
 *  - Frame duration + dropped frames (rAF sampling, native scheduling)
 *  - 50th / 95th / 99th percentile frame time
 *  - Estimated display refresh rate (never assumes 120 Hz)
 *  - Long main-thread tasks (PerformanceObserver 'longtask')
 *  - Search latency
 *  - Credential-list scrolling
 *  - Application startup time
 *  - Memory usage (when exposed by the browser)
 *
 * Nothing here runs in the animation hot path; sampling is rAF + reads of
 * performance.now() only. No layout reads, no forced synchronous reflow.
 */

export interface FrameSample {
  /** ms since last frame */
  duration: number;
  timestamp: number;
}

export interface Percentiles {
  p50: number;
  p95: number;
  p99: number;
  max: number;
  mean: number;
  count: number;
}

export interface MemoryInfo {
  usedJSHeapSize: number | null;
  totalJSHeapSize: number | null;
  jsHeapSizeLimit: number | null;
  /** navigator.deviceMemory (GiB), coarse, may be null */
  deviceMemoryGB: number | null;
  /** performance.measureUserAgentSpecificMemory() total, may be null */
  userAgentSpecificTotal: number | null;
}

export interface FrameStats {
  /** measured estimate; null until enough samples */
  estimatedRefreshHz: number | null;
  /** expected frame duration ms from measured refresh rate */
  expectedFrameMs: number;
  totalFrames: number;
  droppedFrames: number;
  /** dropped / total */
  droppedRatio: number;
  /** effective FPS over the sampled window */
  fps: number;
  frameTime: Percentiles;
  /** p95 interaction frame time, Section 5 */
  p95InteractionFrameMs: number;
  /** current target budget in ms for measured refresh rate */
  frameBudgetMs: number;
  /** whether p95 fits inside the measured budget — measured, not claimed */
  meetingBudget: boolean;
}

export interface LongTaskEntry {
  name: string;
  startTime: number;
  duration: number;
}

export interface StartupInfo {
  /** navigation start -> app ready (performance.mark('sv:app-ready')) */
  appReadyMs: number | null;
  /** navigation start -> first contentful paint */
  firstContentfulPaintMs: number | null;
  /** DOMContentLoaded */
  domContentLoadedMs: number | null;
  /** navigation start -> load event */
  loadMs: number | null;
  /** timeOrigin */
  timeOrigin: number;
}

export interface PerfSnapshot {
  startup: StartupInfo;
  frames: FrameStats;
  searchLatency: Percentiles;
  scroll: {
    /** frame times captured while scrolling the credential list */
    frameTime: Percentiles;
    scrollEvents: number;
    /** number of scroll events that coincided with a dropped frame */
    droppedDuringScroll: number;
  };
  longTasks: LongTaskEntry[];
  memory: MemoryInfo;
  /** React render stats collected via React.Profiler */
  reactRenders: ReactRenderStats;
}

export interface ReactRenderStats {
  commits: number;
  totalActualDurationMs: number;
  /** slowest single commit per profiler id */
  slowestById: Record<string, number>;
  /** rolling p95 actual duration across commits */
  p95ActualDurationMs: number;
  /** most recent commits per id */
  lastById: Record<string, number>;
}

const RING_SIZE = 1024;
const CALIBRATION_FRAMES = 120;

export function percentiles(values: number[]): Percentiles {
  if (values.length === 0) {
    return { p50: 0, p95: 0, p99: 0, max: 0, mean: 0, count: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const pick = (p: number) => {
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
    return sorted[idx];
  };
  let sum = 0;
  for (const v of sorted) sum += v;
  return {
    p50: pick(0.5),
    p95: pick(0.95),
    p99: pick(0.99),
    max: sorted[sorted.length - 1],
    mean: sum / sorted.length,
    count: sorted.length,
  };
}

/** Common refresh rates; measured value snaps to nearest if within 2%. */
const COMMON_HZ = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 240];

function snapRefreshHz(hz: number): number {
  for (const common of COMMON_HZ) {
    if (Math.abs(hz - common) / common < 0.02) return common;
  }
  return hz;
}

export class PerformanceMonitor {
  private frameDurations: number[] = [];
  private scrollFrameDurations: number[] = [];
  private searchLatencies: number[] = [];
  private longTasks: LongTaskEntry[] = [];

  private totalFrames = 0;
  private droppedFrames = 0;
  private totalScrollEvents = 0;
  private droppedDuringScroll = 0;
  private scrolling = false;

  private rafId: number | null = null;
  private lastFrameTs: number | null = null;
  private running = false;

  /** measured refresh-rate estimation window */
  private calibration: number[] = [];
  private calibrated = false;
  private expectedFrameMs = 1000 / 60; // conservative default until measured
  private estimatedRefreshHz: number | null = null;

  /** window for fps calculation */
  private windowStartTs = 0;
  private windowFrames = 0;
  private fps = 0;

  private longTaskObserver: PerformanceObserver | null = null;

  // React render metrics
  private reactCommits = 0;
  private reactTotalDuration = 0;
  private reactDurations: number[] = [];
  private reactSlowest: Record<string, number> = {};
  private reactLast: Record<string, number> = {};

  private appReadyMs: number | null = null;

  start(): void {
    if (this.running) return;
    this.running = true;
    this.windowStartTs = performance.now();
    if (typeof PerformanceObserver !== "undefined") {
      try {
        this.longTaskObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            this.longTasks.push({
              name: entry.name,
              startTime: entry.startTime,
              duration: entry.duration,
            });
            if (this.longTasks.length > RING_SIZE) this.longTasks.shift();
          }
        });
        this.longTaskObserver.observe({ entryTypes: ["longtask"] });
      } catch {
        // 'longtask' unsupported in this browser; continue without it.
      }
    }
    const loop = (ts: number) => {
      if (!this.running) return;
      this.onFrame(ts);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.longTaskObserver?.disconnect();
    this.longTaskObserver = null;
  }

  private onFrame(ts: number): void {
    if (this.lastFrameTs !== null) {
      const duration = ts - this.lastFrameTs;
      // Ignore absurd deltas (tab was hidden); they are not render stalls.
      if (duration < 1000 && duration > 0) {
        // Calibration: collect first N clean frames to estimate refresh rate.
        if (!this.calibrated) {
          this.calibration.push(duration);
          if (this.calibration.length >= CALIBRATION_FRAMES) {
            this.calibrate();
          }
        }

        this.totalFrames += 1;
        this.frameDurations.push(duration);
        if (this.frameDurations.length > RING_SIZE) this.frameDurations.shift();

        // A dropped frame = missed at least one vsync (allow 50% slop).
        const dropped = duration >= this.expectedFrameMs * 1.5;
        if (dropped) this.droppedFrames += 1;

        if (this.scrolling) {
          this.scrollFrameDurations.push(duration);
          if (this.scrollFrameDurations.length > RING_SIZE) this.scrollFrameDurations.shift();
          if (dropped) this.droppedDuringScroll += 1;
        }

        // fps over a 500ms sliding window
        this.windowFrames += 1;
        const windowElapsed = ts - this.windowStartTs;
        if (windowElapsed >= 500) {
          this.fps = (this.windowFrames * 1000) / windowElapsed;
          this.windowStartTs = ts;
          this.windowFrames = 0;
        }
      }
    }
    this.lastFrameTs = ts;
  }

  private calibrate(): void {
    // Median of clean frames; robust against startup + dropped outliers.
    const sorted = [...this.calibration].sort((a, b) => a - b);
    const baseline = sorted[Math.floor(sorted.length / 2)];
    if (baseline > 0) {
      const hz = snapRefreshHz(1000 / baseline);
      this.estimatedRefreshHz = hz;
      this.expectedFrameMs = 1000 / hz;
    }
    this.calibrated = true;
    this.calibration = [];
}

  // ---- scrolling instrumentation ----
  scrollStart(): void {
    this.scrolling = true;
  }
  scrollEnd(): void {
    this.scrolling = false;
  }
  noteScrollEvent(): void {
    this.totalScrollEvents += 1;
  }

  // ---- search latency ----
  recordSearchLatency(ms: number): void {
    this.searchLatencies.push(ms);
    if (this.searchLatencies.length > RING_SIZE) this.searchLatencies.shift();
  }

  // ---- React render performance (React.Profiler onRender) ----
  recordReactRender(id: string, actualDuration: number): void {
    this.reactCommits += 1;
    this.reactTotalDuration += actualDuration;
    this.reactDurations.push(actualDuration);
    if (this.reactDurations.length > RING_SIZE) this.reactDurations.shift();
    if ((this.reactSlowest[id] ?? 0) < actualDuration) this.reactSlowest[id] = actualDuration;
    this.reactLast[id] = actualDuration;
  }

  // ---- startup ----
  markAppReady(): void {
    if (this.appReadyMs !== null) return;
    try {
      performance.mark("sv:app-ready");
      const mark = performance.getEntriesByName("sv:app-ready")[0];
      this.appReadyMs = mark ? mark.startTime : performance.now();
    } catch {
      this.appReadyMs = performance.now();
    }
  }

  private startupInfo(): StartupInfo {
    let firstContentfulPaintMs: number | null = null;
    let domContentLoadedMs: number | null = null;
    let loadMs: number | null = null;
    try {
      const fcp = performance.getEntriesByName("first-contentful-paint")[0];
      if (fcp) firstContentfulPaintMs = fcp.startTime;
      const nav = performance.getEntriesByType("navigation")[0] as
        | PerformanceNavigationTiming
        | undefined;
      if (nav) {
        domContentLoadedMs = nav.domContentLoadedEventEnd;
        loadMs = nav.loadEventEnd || null;
      }
    } catch {
      // timing APIs unavailable
    }
    return {
      appReadyMs: this.appReadyMs,
      firstContentfulPaintMs,
      domContentLoadedMs,
      loadMs,
      timeOrigin: performance.timeOrigin,
    };
  }

  private async memoryInfo(): Promise<MemoryInfo> {
    const perfAny = performance as unknown as {
      memory?: { usedJSHeapSize: number; totalJSHeapSize: number; jsHeapSizeLimit: number };
      measureUserAgentSpecificMemory?: () => Promise<{ total: number }>;
    };
    const navAny = navigator as unknown as { deviceMemory?: number };
    let userAgentSpecificTotal: number | null = null;
    if (typeof perfAny.measureUserAgentSpecificMemory === "function") {
      try {
        const result = await perfAny.measureUserAgentSpecificMemory();
        userAgentSpecificTotal = result.total;
      } catch {
        // requires cross-origin isolation; ignore
      }
    }
    return {
      usedJSHeapSize: perfAny.memory?.usedJSHeapSize ?? null,
      totalJSHeapSize: perfAny.memory?.totalJSHeapSize ?? null,
      jsHeapSizeLimit: perfAny.memory?.jsHeapSizeLimit ?? null,
      deviceMemoryGB: navAny.deviceMemory ?? null,
      userAgentSpecificTotal,
    };
  }

  async snapshot(): Promise<PerfSnapshot> {
    const frameTime = percentiles(this.frameDurations);
    const frameBudgetMs = this.expectedFrameMs;
    return {
      startup: this.startupInfo(),
      frames: {
        estimatedRefreshHz: this.estimatedRefreshHz,
        expectedFrameMs: this.expectedFrameMs,
        totalFrames: this.totalFrames,
        droppedFrames: this.droppedFrames,
        droppedRatio: this.totalFrames > 0 ? this.droppedFrames / this.totalFrames : 0,
        fps: this.fps,
        frameTime,
        p95InteractionFrameMs: frameTime.p95,
        frameBudgetMs,
        meetingBudget: frameTime.p95 <= frameBudgetMs,
      },
      searchLatency: percentiles(this.searchLatencies),
      scroll: {
        frameTime: percentiles(this.scrollFrameDurations),
        scrollEvents: this.totalScrollEvents,
        droppedDuringScroll: this.droppedDuringScroll,
      },
      longTasks: [...this.longTasks],
      memory: await this.memoryInfo(),
      reactRenders: {
        commits: this.reactCommits,
        totalActualDurationMs: this.reactTotalDuration,
        slowestById: { ...this.reactSlowest },
        p95ActualDurationMs: percentiles(this.reactDurations).p95,
        lastById: { ...this.reactLast },
      },
    };
  }

  reset(): void {
    this.calibrated = false;
    this.calibration = [];
    this.estimatedRefreshHz = null;
    this.expectedFrameMs = 1000 / 60;
    this.frameDurations = [];
    this.scrollFrameDurations = [];
    this.searchLatencies = [];
    this.longTasks = [];
    this.totalFrames = 0;
    this.droppedFrames = 0;
    this.totalScrollEvents = 0;
    this.droppedDuringScroll = 0;
    this.reactCommits = 0;
    this.reactTotalDuration = 0;
    this.reactDurations = [];
    this.reactSlowest = {};
    this.reactLast = {};
  }
}

/** Singleton. In production, methods are no-ops via `perfEnabled`. */
export const perf = new PerformanceMonitor();

/** Development-only gating (Section 5). Benchmark mode exposes it too. */
export function perfEnabled(): boolean {
  if (typeof import.meta !== "undefined" && import.meta.env) {
    if (import.meta.env.DEV) return true;
  }
  if (typeof window !== "undefined") {
    return new URLSearchParams(window.location.search).has("bench");
  }
  return false;
}
