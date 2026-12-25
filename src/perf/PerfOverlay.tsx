import { useEffect, useState } from "react";
import { perf, perfEnabled, type PerfSnapshot } from "./PerformanceMonitor";
import { renderMarkdownReport } from "./report";

const POLL_MS = 250; // UI refresh of overlay only; sampling itself is rAF.

/**
 * Development-only performance overlay (Section 5).
 * Lazily loaded; never included in production builds.
 */
export function PerfOverlay() {
  const [snap, setSnap] = useState<PerfSnapshot | null>(null);

  useEffect(() => {
    if (!perfEnabled()) return;
    let cancelled = false;
    const tick = async () => {
      const s = await perf.snapshot();
      if (!cancelled) setSnap(s);
    };
    const id = window.setInterval(tick, POLL_MS);
    void tick();
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  if (!snap) return null;

  const f = snap.frames;
  return (
    <div className="sv-perf" role="region" aria-label="Performance monitor (development)">
      <h4>Perf · dev only</h4>
      <div className="sv-perf__row">
        <span>FPS</span>
        <span>{f.fps.toFixed(0)}</span>
      </div>
      <div className="sv-perf__row">
        <span>frame p95</span>
        <span>{f.p95InteractionFrameMs.toFixed(2)} ms</span>
      </div>
      <div className="sv-perf__row">
        <span>budget</span>
        <span>{f.frameBudgetMs.toFixed(2)} ms{f.meetingBudget ? " ✓" : ""}</span>
      </div>
      <div className="sv-perf__row">
        <span>refresh</span>
        <span>{f.estimatedRefreshHz === null ? "…" : `${f.estimatedRefreshHz.toFixed(0)} Hz`}</span>
      </div>
      <div className="sv-perf__row">
        <span>dropped</span>
        <span>
          {f.droppedFrames}/{f.totalFrames}
        </span>
      </div>
      <div className="sv-perf__row">
        <span>search p95</span>
        <span>{snap.searchLatency.p95.toFixed(2)} ms</span>
      </div>
      <div className="sv-perf__row">
        <span>scroll p95</span>
        <span>{snap.scroll.frameTime.p95.toFixed(2)} ms</span>
      </div>
      <div className="sv-perf__row">
        <span>render p95</span>
        <span>{snap.reactRenders.p95ActualDurationMs.toFixed(2)} ms</span>
      </div>
      <div className="sv-perf__row">
        <span>long tasks</span>
        <span>{snap.longTasks.length}</span>
      </div>
      <div className="sv-perf__row">
        <span>heap</span>
        <span>
          {snap.memory.usedJSHeapSize === null
            ? "n/a"
            : `${(snap.memory.usedJSHeapSize / 1048576).toFixed(0)} MiB`}
        </span>
      </div>
      <div className="sv-perf__row">
        <span>startup</span>
        <span>{snap.startup.appReadyMs === null ? "…" : `${snap.startup.appReadyMs.toFixed(0)} ms`}</span>
      </div>
      <div className="sv-perf__bar">
        <button
          className="sv-btn sv-btn--secondary"
          onClick={() => void downloadReport(snap)}
        >
          Report
        </button>
        <button className="sv-btn sv-btn--ghost" onClick={() => perf.reset()}>
          Reset
        </button>
      </div>
      <div className="sv-perf__note">
        Measured, not claimed. 120 FPS needs a ≥120 Hz display + holding the
        measured frame budget. Not a production feature.
      </div>
    </div>
  );
}

async function downloadReport(snap: PerfSnapshot): Promise<void> {
  const md = renderMarkdownReport(snap, {
    generatedAt: new Date().toISOString(),
    build: import.meta.env.MODE,
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    cpuCount: (navigator as unknown as { hardwareConcurrency?: number }).hardwareConcurrency ?? null,
    systemMemoryGB: (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? null,
    gpuRenderer: null,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    devicePixelRatio: window.devicePixelRatio,
    recordCount: 0,
    scenario: "interactive session",
    headless: false,
  });
  const blob = new Blob([md], { type: "text/markdown" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `securevault-benchmark-${Date.now()}.md`;
  a.click();
  URL.revokeObjectURL(url);
}
