import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/motion.css";
import "./styles/app.css";
import { App } from "./app/App";
import { Providers } from "./app/providers";

// Startup timing (Section 5).
const startedAt = performance.now();
(window as unknown as { __startupStartedAt?: number }).__startupStartedAt = startedAt;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Providers>
      <App />
    </Providers>
  </StrictMode>,
);
