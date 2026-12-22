import { createRoot } from "react-dom/client";

import App from "./App.tsx";
import "./index.css";
import "./lib/firebase";

let appMounted = false;

function showBootFallback(reason: string): void {
  if (appMounted) {
    // React already rendered — never hide it behind the static preview.
    console.warn("[veloz-boot] Ignoring post-mount error:", reason);
    return;
  }
  document.body.classList.remove("veloz-app-ready");
  document.body.classList.add("veloz-app-failed");
  console.warn("[veloz-boot] Falling back to static preview", reason);
}

window.addEventListener("error", (event: ErrorEvent) => {
  if (appMounted) return;
  if (!event.error && !event.message) return;
  showBootFallback(event.message || "runtime-error");
});

window.addEventListener("unhandledrejection", (event: PromiseRejectionEvent) => {
  if (appMounted) return;
  const reason = event.reason instanceof Error ? event.reason.message : String(event.reason ?? "unhandled-rejection");
  showBootFallback(reason);
});

try {
  const root = document.getElementById("root");
  if (!root) {
    showBootFallback("missing-root");
  } else {
    createRoot(root).render(<App />);
    window.requestAnimationFrame(() => {
      appMounted = true;
      document.body.classList.remove("veloz-app-failed");
      document.body.classList.add("veloz-app-ready");
    });
  }
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  showBootFallback(message);
}
