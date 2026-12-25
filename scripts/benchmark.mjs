/**
 * SecureVault release-build frame-time benchmark (Section 5).
 *
 * Runs a scripted interaction session against a PRODUCTION build on real
 * hardware (Windows + Chrome), samples rAF frame timing via the app's
 * dev/bench performance monitor, and writes docs/BENCHMARK.md +
 * docs/benchmark-results.json.
 *
 * Honesty: numbers are MEASURED for THIS machine + display + browser.
 * Nothing here asserts 120 FPS. 120 FPS additionally requires a ≥120 Hz
 * display; the measured refresh rate is reported.
 *
 * Usage: npm run benchmark
 * Env:   HEADLESS=false   run visible window on real display (recommended)
 *        CPU_THROTTLE=4   CDP CPU slowdown multiplier
 *        RECORDS=10000    seed count
 *        CHROME_PATH=...  explicit chrome.exe
 */
import { spawn } from "node:child_process";
import { cpus, totalmem, platform, release } from "node:os";
import { writeFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const PORT = 4173;
const BASE = `http://localhost:${PORT}`;
const RECORDS = Number(process.env.RECORDS ?? 10000);
const HEADLESS = process.env.HEADLESS !== "false";
const CPU_THROTTLE = Number(process.env.CPU_THROTTLE ?? 1);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await sleep(200);
  }
  throw new Error(`server did not start at ${url}`);
}

async function main() {
  // 1. Serve the release build.
  const server = spawn(
    process.execPath,
    ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"],
    { stdio: "ignore", shell: false },
  );
  try {
    await waitForServer(BASE);

    // 2. Launch real Chrome on this hardware.
    const launchOpts = {
      headless: HEADLESS,
      args: [
        "--use-angle=d3d11", // real GPU on Windows where available
        "--enable-gpu",
        "--ignore-gpu-blocklist",
        // Do NOT disable frame-rate limiting; we want real vsync timing.
      ],
    };
    if (process.env.CHROME_PATH) launchOpts.executablePath = process.env.CHROME_PATH;
    else launchOpts.channel = "chrome";

    const browser = await chromium.launch(launchOpts);
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await context.newPage();

    // GPU renderer via WebGL.
    const gpuRenderer = await page
      .evaluate(() => {
        try {
          const c = document.createElement("canvas");
          const gl = c.getContext("webgl");
          const ext = gl?.getExtension("WEBGL_debug_renderer_info");
          return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null;
        } catch {
          return null;
        }
      })
      .catch(() => null);

    if (CPU_THROTTLE > 1) {
      const cdp = await context.newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_THROTTLE });
    }

    // 3. Load release build with benchmark mode + seeded 10k encrypted vault.
    const t0 = Date.now();
    await page.goto(`${BASE}/?bench=1&seed=${RECORDS}`, { waitUntil: "domcontentloaded" });

    // Wait until app ready + N encrypted rows seeded.
    await page.waitForFunction(
      (n) => {
        const w = window;
        const ready = typeof w.__appReadyAt === "number";
        const countEl = document.querySelector(".sv-list-header__count");
        const count = countEl ? Number(countEl.textContent) : 0;
        return ready && count >= n;
      },
      RECORDS,
      { timeout: 120000 },
    );
    const wallStartupMs = Date.now() - t0;

    // 4. Reset measurement, run scripted interactions.
    await page.evaluate(() => window.__perf?.reset?.());
    await sleep(300); // idle settle: calibrate refresh on steady frames
    await page.evaluate(async () => {
      const raf = () => new Promise((r) => requestAnimationFrame(() => r(undefined)));
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

      const scrollEl = document.querySelector(".sv-list-scroll");
      // --- scrolling sweep over virtualized 10k list ---
      if (scrollEl) {
        const max = scrollEl.scrollHeight - scrollEl.clientHeight;
        const steps = 120;
        for (let i = 0; i <= steps; i++) {
          scrollEl.scrollTop = (max * i) / steps;
          await raf();
        }
        for (let i = steps; i >= 0; i--) {
          scrollEl.scrollTop = (max * i) / steps;
          await raf();
        }
        scrollEl.scrollTop = 0;
        await raf();
      }
      await sleep(100);

      // --- sidebar toggle (180ms) ---
      document.querySelector(".sv-titlebar .sv-icon-btn")?.click();
      await sleep(220);
      document.querySelector(".sv-titlebar .sv-icon-btn")?.click();
      await sleep(220);

      // --- open + close detail (180ms) ---
      const firstRow = document.querySelector(".sv-row__btn");
      firstRow?.click();
      await sleep(240);
      document.querySelector(".sv-detail .sv-icon-btn[aria-label='Close details']")?.click();
      await sleep(240);

      // --- modal open + close (150ms): settings ---
      document.querySelector(".sv-titlebar .sv-icon-btn[aria-label='Settings']")?.click();
      await sleep(200);
      document.querySelector(".sv-modal .sv-icon-btn[aria-label='Close']")?.click();
      await sleep(200);

      await sleep(150);
    });

    // --- search latency: realistic typing ---
    const search = page.locator(".sv-search input");
    await search.click();
    await search.type("atlas", { delay: 40 });
    await sleep(250);
    await search.fill("");
    await search.type("garnet 42", { delay: 30 });
    await sleep(250);
    await search.fill("zzzz-no-match");
    await sleep(200);
    await search.fill("");
    await sleep(250);

    // 5. Collect snapshot.
    const snap = await page.evaluate(async () => {
      const perfApi = window.__perf;
      return perfApi ? await perfApi.snapshot() : null;
    });

    const env = await page.evaluate(() => ({
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      devicePixelRatio: window.devicePixelRatio,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      hardwareConcurrency: navigator.hardwareConcurrency ?? null,
      deviceMemory: navigator.deviceMemory ?? null,
    }));

    await browser.close();

    if (!snap) throw new Error("performance snapshot unavailable");

    // 6. Write report.
    const { renderMarkdownReport } = await import("../src/perf/report.ts").catch(() => ({ renderMarkdownReport: null }));
    const meta = {
      generatedAt: new Date().toISOString(),
      build: "production release (vite build)",
      userAgent: env.userAgent,
      platform: `${platform()} ${release()}`,
      cpuCount: env.hardwareConcurrency ?? cpus().length,
      systemMemoryGB: Math.round((totalmem() / 1024 ** 3) * 10) / 10,
      gpuRenderer: gpuRenderer ?? null,
      viewport: env.viewport,
      devicePixelRatio: env.devicePixelRatio,
      recordCount: RECORDS,
      scenario:
        `scripted session: scroll sweep (virtualized ${RECORDS}-row list), sidebar 180ms, ` +
        `detail 180ms, modal 150ms, search typing; ${CPU_THROTTLE > 1 ? `CPU throttled ${CPU_THROTTLE}x; ` : ""}` +
        `${HEADLESS ? "headless" : "visible window"}; wallStartup=${wallStartupMs}ms`,
      headless: HEADLESS,
    };

    await mkdir("docs", { recursive: true });
    await writeFile(
      "docs/benchmark-results.json",
      JSON.stringify({ meta, snapshot: snap, wallStartupMs }, null, 2),
    );

    let md;
    if (renderMarkdownReport) {
      md = renderMarkdownReport(snap, meta);
    } else {
      md = fallbackMarkdown(snap, meta);
    }
    await writeFile("docs/BENCHMARK.md", md);

    const f = snap.frames;
    console.log("--- SecureVault benchmark (measured) ---");
    console.log(`refresh: ${f.estimatedRefreshHz?.toFixed(1) ?? "?"} Hz · budget ${f.frameBudgetMs.toFixed(2)} ms`);
    console.log(`FPS: ${f.fps.toFixed(1)} · frame p50 ${f.frameTime.p50.toFixed(2)} · p95 ${f.p95InteractionFrameMs.toFixed(2)} · p99 ${f.frameTime.p99.toFixed(2)} ms`);
    console.log(`dropped: ${f.droppedFrames}/${f.totalFrames} · p95 within budget: ${f.meetingBudget}`);
    console.log(`startup app-ready: ${snap.startup.appReadyMs?.toFixed(0) ?? "?"} ms · wall ${wallStartupMs} ms`);
    console.log(`search p95: ${snap.searchLatency.p95.toFixed(2)} ms (n=${snap.searchLatency.count})`);
    console.log(`long tasks: ${snap.longTasks.length} · heap ${snap.memory.usedJSHeapSize ? (snap.memory.usedJSHeapSize / 1048576).toFixed(0) + " MiB" : "n/a"}`);
    console.log("wrote docs/BENCHMARK.md + docs/benchmark-results.json");
  } finally {
    server.kill();
  }
}

function fallbackMarkdown(snap, meta) {
  return `# SecureVault Benchmark\n\n\`\`\`json\n${JSON.stringify({ meta, snapshot: snap }, null, 2)}\n\`\`\`\n`;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
