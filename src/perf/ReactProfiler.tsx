import { Profiler, useLayoutEffect, type ReactNode } from "react";
import { perf, perfEnabled } from "./PerformanceMonitor";

interface Props {
  id: string;
  children: ReactNode;
}

/**
 * React render performance measurement (Section 5).
 *
 * - Development: exact `React.Profiler` `actualDuration`.
 * - Production release: React.Profiler callbacks are disabled in production
 *   React DOM, so we measure render→commit time with `useLayoutEffect`
 *   (start at render, sample after DOM mutation). Honest approximation,
 *   reported as render+commit time; labeled in the benchmark report.
 * No-op passthrough unless dev or benchmark mode (`?bench`).
 */
export function PerfProfiler({ id, children }: Props) {
  if (!perfEnabled()) return <>{children}</>;
  if (import.meta.env.DEV) {
    return (
      <Profiler id={id} onRender={handleRender}>
        {children}
      </Profiler>
    );
  }
  return <ProductionProfiled id={id}>{children}</ProductionProfiled>;
}

function ProductionProfiled({ id, children }: Props) {
  const start = performance.now();
  useLayoutEffect(() => {
    perf.recordReactRender(id, performance.now() - start);
  });
  return <>{children}</>;
}

function handleRender(id: string, _phase: string, actualDuration: number): void {
  perf.recordReactRender(id, actualDuration);
}
