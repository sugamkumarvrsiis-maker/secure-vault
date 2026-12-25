import { AnimatePresence, motion } from "framer-motion";
import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useState } from "react";
import { CredentialList } from "../components/CredentialList";
import { DetailPanel } from "../components/DetailPanel";
import { Sidebar } from "../components/Sidebar";
import { pageVariants } from "../motion/variants";
import { perf, perfEnabled } from "../perf/PerformanceMonitor";
import { PerfProfiler } from "../perf/ReactProfiler";
import { searchIndex } from "../state/vaultStore";
import { useUiStore } from "../state/uiStore";
import { useVaultStore } from "../state/vaultStore";
import { Titlebar } from "../features/Titlebar";
import { UnlockScreen } from "../features/UnlockScreen";
import { TmsTable } from "../features/TmsTable";
import type { TmsColumnKey } from "../features/TmsColumns";
import { useTheme } from "../motion/useTheme";

// Lazy-load nonessential modules; split bundles (Section 3).
const SettingsModal = lazy(() => import("../features/SettingsModal").then((m) => ({ default: m.SettingsModal })));
const NewCredentialModal = lazy(() => import("../features/NewCredentialModal").then((m) => ({ default: m.NewCredentialModal })));
const TmsSiteModal = lazy(() => import("../features/TmsSiteModal").then((m) => ({ default: m.TmsSiteModal })));
const PerfOverlay = lazy(() => import("../perf/PerfOverlay").then((m) => ({ default: m.PerfOverlay })));

export function App() {
  useTheme(); // apply + track light/dark/system theme
  const status = useVaultStore((s) => s.status);
  const entries = useVaultStore((s) => s.entries);
  const seedBenchmarkVault = useVaultStore((s) => s.seedBenchmarkVault);
  const seedTmsDemo = useVaultStore((s) => s.seedTmsDemo);
  const init = useVaultStore((s) => s.init);

  const sidebarOpen = useUiStore((s) => s.sidebarOpen);
  const reducedMotion = useUiStore((s) => s.reducedMotion);
  const selectedId = useUiStore((s) => s.selectedId);
  const setSelectedId = useUiStore((s) => s.setSelectedId);
  const toggleFavorite = useVaultStore((s) => s.toggleFavorite);

  const searchQuery = useUiStore((s) => s.searchQuery);
  const categoryFilter = useUiStore((s) => s.categoryFilter);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [tmsOpen, setTmsOpen] = useState(false);
  const [atmsOpen, setAtmsOpen] = useState(false);
  const tmsColumns = useUiStore((s) => s.tmsColumns);

  const deferredQuery = useDeferredValue(searchQuery); // keep input responsive
  const [appReady, setAppReady] = useState(false);

  // --- init ---
  useEffect(() => {
    void init();
  }, [init]);

  // --- reduced-motion attribute on <html> ---
  useEffect(() => {
    document.documentElement.setAttribute("data-reduced-motion", String(reducedMotion));
  }, [reducedMotion]);

  // --- TMS demo: ONLY when no existing vault exists (safety: never wipe real data) ---
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.has("tms")) return;
    useUiStore.getState().setCategoryFilter("tms-site");
    // seedTmsDemo() refuses if a vault already exists unless forced from Settings.
    void seedTmsDemo();
  }, [seedTmsDemo]);

  // --- performance monitor + benchmark mode ---
  useEffect(() => {
    if (!perfEnabled()) return;
    const w = window as unknown as { __perf?: unknown };
    w.__perf = perf;
    perf.start();
    return () => perf.stop();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.has("bench")) return;
    const count = Number(params.get("seed") ?? "10000");
    void seedBenchmarkVault(Number.isFinite(count) ? count : 10000);
  }, [seedBenchmarkVault]);

  // --- search (in-memory index; measured; never blocking crypto/DB; Sec. 3/5) ---
  // Computed OUTSIDE render in an effect; no render side-effects; results are
  // applied non-urgently. `entries` triggers recompute when index rebuilds.
  const [visible, setVisible] = useState<import("../crypto/types").CredentialEntry[]>([]);
  useEffect(() => {
    let cancelled = false;
    const t0 = performance.now();
    const results = searchIndex().search({ text: deferredQuery, category: categoryFilter });
    if (perfEnabled()) perf.recordSearchLatency(performance.now() - t0);
    if (!cancelled) setVisible(results);
    return () => {
      cancelled = true;
    };
  }, [deferredQuery, categoryFilter, entries]);

  const selectedEntry = useMemo(
    () => (selectedId ? entries.find((e) => e.id === selectedId) ?? null : null),
    [selectedId, entries],
  );

  // --- mark app ready once unlocked + first paint ---
  useEffect(() => {
    if (appReady) return;
    if (status !== "unlocked") return;
    const raf = requestAnimationFrame(() => {
      setAppReady(true);
      if (perfEnabled()) {
        perf.markAppReady();
        (window as unknown as { __appReadyAt?: number }).__appReadyAt = performance.now();
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [status, appReady]);

  const onSelect = (id: string) => setSelectedId(selectedId === id ? null : id);
  const onCloseDetail = () => setSelectedId(null);
  const onToggleFavorite = (id: string) => void toggleFavorite(id);

  if (status !== "unlocked") {
    return <UnlockScreen />;
  }

  return (
    <PerfProfiler id="app">
      <AnimatePresence mode="wait">
        <motion.div
          key="vault"
          className="sv-app"
          data-sidebar={sidebarOpen ? "open" : "collapsed"}
          data-detail={selectedEntry ? "open" : "closed"}
          variants={pageVariants}
          initial="initial"
          animate="animate"
          exit="exit"
        >
          <Titlebar onOpenSettings={() => setSettingsOpen(true)} onNew={() => setNewOpen(true)} onNewTms={() => setTmsOpen(true)} onNewAtms={() => setAtmsOpen(true)} />

          <Sidebar onOpenSettings={() => setSettingsOpen(true)} />

          <main className="sv-main sv-page">
            <PerfProfiler id="credential-list">
              <div className="sv-list-header">
                <span className="sv-list-header__title">
                  {categoryTitle(categoryFilter)}
                </span>
                <span className="sv-list-header__count">{visible.length}</span>
              </div>
              {visible.length === 0 ? (
                <div className="sv-empty">No credentials match.</div>
              ) : categoryFilter === "tms-site" || categoryFilter === "atms-site" ? (
                <TmsTable entries={visible} visible={new Set(tmsColumns as TmsColumnKey[])} selectedId={selectedId} onSelect={onSelect} />
              ) : (
                <CredentialList
                  entries={visible}
                  selectedId={selectedId}
                  onSelect={onSelect}
                  resetKey={`${deferredQuery}|${categoryFilter}`}
                />
              )}
            </PerfProfiler>
          </main>

          <DetailPanel entry={selectedEntry} onToggleFavorite={onToggleFavorite} onClose={onCloseDetail} />
        </motion.div>
      </AnimatePresence>

      <Suspense fallback={null}>
        <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      </Suspense>

      <Suspense fallback={null}>
        <NewCredentialModal open={newOpen} onClose={() => setNewOpen(false)} />
      </Suspense>

      <Suspense fallback={null}>
        <TmsSiteModal key={tmsOpen ? "tms-open" : "tms-closed"} open={tmsOpen} onClose={() => setTmsOpen(false)} kind="tms-site" />
      </Suspense>

      <Suspense fallback={null}>
        <TmsSiteModal key={atmsOpen ? "atms-open" : "atms-closed"} open={atmsOpen} onClose={() => setAtmsOpen(false)} kind="atms-site" />
      </Suspense>

      {perfEnabled() && (
        <Suspense fallback={null}>
          <PerfOverlay />
        </Suspense>
      )}
    </PerfProfiler>
  );
}

function categoryTitle(c: string): string {
  switch (c) {
    case "all":
      return "All Items";
    case "favorites":
      return "Favorites";
    case "login":
      return "Logins";
    case "secure-note":
      return "Remote Connections";
    case "card":
      return "Cards";
    case "identity":
      return "Identities";
    case "api-key":
      return "API Keys";
    case "wifi":
      return "Wi-Fi";
    case "tms-site":
      return "TMS Sites";
    case "atms-site":
      return "ATMS Sites";
    default:
      return "Items";
  }
}
