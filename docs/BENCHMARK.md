# SecureVault - Frame-Time Benchmark Report

> Generated: 2026-11-28T14:33:56.020Z
> **These are measured numbers from this run on this hardware. They are not a
> claim of 120 FPS.** Frame times depend on display refresh rate, GPU, CPU,
> OS compositor, browser version, and system load. See "Hardware limitations".

## Environment

| Field | Value |
|---|---|
| Build | production release (vite build) |
| Browser | Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/158.0.0.0 Safari/537.36 |
| Platform | win32 10.0.20348 |
| Logical CPUs | 32 |
| System memory | 63.5 GiB |
| GPU renderer | ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11) |
| Window size | 1440 x 900 |
| Device pixel ratio | 1 |
| Display refresh rate (measured) | 62.5 Hz |
| Credential records | 10000 |
| Scenario | scripted session: scroll sweep (virtualized 10000-row list), sidebar 180ms, detail 180ms, modal 150ms, search typing; headless; wallStartup=1738ms |

## Targets (Section 5)

| Display | Frame budget | Target |
|---|---|---|
| 120 Hz | 8.33 ms | p95 interaction frame <= budget, no long tasks |
| 90 Hz | 11.11 ms | p95 interaction frame <= budget |
| 60 Hz | 16.67 ms | p95 interaction frame <= budget |

Measured frame budget for this run: **16.00 ms**
(from measured 62.5 Hz refresh).

## Frame timing

| Metric | Value |
|---|---|
| Frames sampled | 446 |
| Effective FPS (500 ms window) | 62.3 |
| Frame duration p50 | 16.00 ms |
| Frame duration p95 (interaction) | **16.60 ms** |
| Frame duration p99 | 32.90 ms |
| Frame duration max | 193.50 ms |
| Frame duration mean | 17.05 ms |
| Dropped frames | 8 (1.79%) |
| **p95 within measured budget?** | **NO (measured)** |

### Credential-list scrolling

| Metric | Value |
|---|---|
| Scroll events | 240 |
| Scroll frame p50 | 16.00 ms |
| Scroll frame p95 | 16.60 ms |
| Scroll frame p99 | 16.70 ms |
| Dropped frames during scroll | 2 |

## Startup

| Metric | Value |
|---|---|
| Navigation -> app ready | 1687.50 ms |
| First contentful paint | 916.00 ms |
| DOMContentLoaded | 113.10 ms |
| Load event | 113.30 ms |

## Search latency (10000 encrypted records)

| Metric | Value |
|---|---|
| p50 | 4.30 ms |
| p95 | 42.10 ms |
| p99 | 42.10 ms |
| max | 42.10 ms |
| samples | 17 |

## React render performance

| Metric | Value |
|---|---|
| Profiler commits | 112 |
| Total actual duration | 221.5 ms |
| p95 actual duration | 4.60 ms |
| Slowest commit by id | credential-list: 7.40 ms; app: 7.90 ms |

## Long main-thread tasks (>50 ms)

None observed.

## Memory

| Metric | Value |
|---|---|
| JS heap used | 19.6 MiB |
| JS heap total | 48.3 MiB |
| JS heap limit | 4192.0 MiB |
| Device memory (coarse) | 32 GiB |
| measureUserAgentSpecificMemory total | n/a |

## Hardware limitations

- **120 FPS requires a 120 Hz (or faster) display.** On a 60 Hz display the
  compositor cannot present more than ~60 frames/s; a smooth 120 FPS claim is
  impossible regardless of main-thread performance. On 90 Hz, ceiling is 90 FPS.
- Measured refresh rate here is **62.5 Hz**;
  this run did not have a 120 Hz display, so 120 FPS could not be verified.
- Frame times vary with GPU driver, OS compositor (DWM on Windows), browser
  version, window occlusion, power management, thermal throttling, and other
  load. Headless CI runs under-estimate real-hardware performance.
- This run was headless; GPU acceleration and vsync may differ from a visible desktop session.
- Memory figures reflect this browser's JS heap, not total app/system memory.

## How this was measured

Dev-only monitor samples `requestAnimationFrame` deltas (native scheduling),
`PerformanceObserver('longtask')`, `performance` timing entries, React
`Profiler`, `performance.now()` around search, passive scroll listeners on
the virtualized list, and `performance.memory`. Percentiles use
nearest-rank on the sampled window. Re-run on real hardware with a release
build: `npm run benchmark`. Manual check: open with `?bench=1`, use the
dev overlay, and verify on a 60 Hz / 120 Hz display.
