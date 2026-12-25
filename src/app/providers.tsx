import type { ReactNode } from "react";
import { MotionProvider } from "../motion/MotionProvider";
import { useUiStore } from "../state/uiStore";

export function Providers({ children }: { children: ReactNode }) {
  const reducedMotion = useUiStore((s) => s.reducedMotion);
  return <MotionProvider reducedMotion={reducedMotion}>{children}</MotionProvider>;
}
