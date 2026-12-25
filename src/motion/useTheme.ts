import { useEffect, useState } from "react";
import { effectiveTheme, systemPrefersDark, useThemeStore } from "../state/themeStore";

const MQ = "(prefers-color-scheme: dark)";

/**
 * Applies `data-theme` to <html>, tracks OS `prefers-color-scheme`,
 * honors app theme mode (system/light/dark). Color transitions are not
 * animated to avoid jank; theme swap is instant.
 */
export function useTheme(): "light" | "dark" {
  const mode = useThemeStore((s) => s.mode);
  const [systemDark, setSystemDark] = useState<boolean>(systemPrefersDark);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mql = window.matchMedia(MQ);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mql.addEventListener("change", onChange);
    setSystemDark(mql.matches);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const resolved = effectiveTheme(mode, systemDark);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", resolved);
    // Keep UA form controls / scrollbars matching (color-scheme set in CSS too).
    document.documentElement.style.colorScheme = resolved;
  }, [resolved]);

  return resolved;
}
