import { create } from "zustand";
import type { CategoryFilter } from "../search/searchEngine";

/**
 * Lightweight UI state (Section 3: Zustand).
 * Kept separate from vault data so UI toggles never re-render credential rows.
 */
interface UiState {
  sidebarOpen: boolean;
  reducedMotion: boolean;
  /** app-level reduced-motion override (persisted); combined with OS setting */
  selectedId: string | null;
  searchQuery: string;
  categoryFilter: CategoryFilter;
  /** transient: command palette */
  paletteOpen: boolean;
  /** visible TMS table columns */
  tmsColumns: string[];
  toggleTmsColumn: (k: string) => void;

  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setReducedMotion: (v: boolean) => void;
  setSelectedId: (id: string | null) => void;
  setSearchQuery: (q: string) => void;
  setCategoryFilter: (c: CategoryFilter) => void;
  setPaletteOpen: (open: boolean) => void;
}

const DEFAULT_TMS_COLUMNS = ["plazaName","projectCode","status","serverPassword","laneReportingPcPassword","ultraViewerId","ultraViewerPassword","anyDeskId","anyDeskPassword","rustDeskId","rustDeskPassword","routerFirewallIp","routerUsername","routerPassword","nvrIp","nvrUsername","nvrPassword","antivirus","remarks"];
const REDUCED_MOTION_KEY = "sv.reducedMotion";
const SIDEBAR_KEY = "sv.sidebarOpen";

function readBool(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === "true";
  } catch {
    return fallback;
  }
}
function writeBool(key: string, v: boolean): void {
  try {
    localStorage.setItem(key, String(v));
  } catch {
    /* ignore */
  }
}

export const useUiStore = create<UiState>((set) => ({
  sidebarOpen: readBool(SIDEBAR_KEY, true),
  reducedMotion: readBool(REDUCED_MOTION_KEY, false),
  selectedId: null,
  searchQuery: "",
  categoryFilter: "all",
  paletteOpen: false,
  tmsColumns: DEFAULT_TMS_COLUMNS,

  toggleSidebar: () =>
    set((s) => {
      const open = !s.sidebarOpen;
      writeBool(SIDEBAR_KEY, open);
      return { sidebarOpen: open };
    }),
  setSidebarOpen: (open) => {
    writeBool(SIDEBAR_KEY, open);
    set({ sidebarOpen: open });
  },
  setReducedMotion: (v) => {
    writeBool(REDUCED_MOTION_KEY, v);
    set({ reducedMotion: v });
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-reduced-motion", String(v));
    }
  },
  setSelectedId: (id) => set({ selectedId: id }),
  setSearchQuery: (q) => set({ searchQuery: q }),
  setCategoryFilter: (c) => set({ categoryFilter: c }),
  setPaletteOpen: (open) => set({ paletteOpen: open }),
  toggleTmsColumn: (k) => set((s) => ({ tmsColumns: s.tmsColumns.includes(k) ? s.tmsColumns.filter((x) => x !== k) : [...s.tmsColumns, k] })),
}));
