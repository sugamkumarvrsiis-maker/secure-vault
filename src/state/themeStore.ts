import { create } from "zustand";

export type ThemeMode = "system" | "light" | "dark";

const KEY = "sv.theme";

interface ThemeState {
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
}

function read(): ThemeMode {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "light" || v === "dark" || v === "system") return v;
  } catch {
    /* ignore */
  }
  return "system";
}

export const useThemeStore = create<ThemeState>((set) => ({
  mode: read(),
  setMode: (m) => {
    try {
      localStorage.setItem(KEY, m);
    } catch {
      /* ignore */
    }
    set({ mode: m });
  },
}));

export function systemPrefersDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
    : true;
}

/** Resolve effective theme. */
export function effectiveTheme(mode: ThemeMode, systemDark: boolean): "light" | "dark" {
  if (mode === "light") return "light";
  if (mode === "dark") return "dark";
  return systemDark ? "dark" : "light";
}
