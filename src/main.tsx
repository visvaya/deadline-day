import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./ui/app";
import { ErrorBoundary } from "./ui/components/error-boundary";
import { registerGameWorker } from "./ui/game-update";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element #root not found");
}

// Keeps this release for offline play (scripts/service-worker-template.js). Production builds only: the
// development server's files change under it.
if (import.meta.env.PROD && window.isSecureContext && "serviceWorker" in navigator) {
  registerGameWorker();
}

// This module runs, so the browser gets the game and its saves even if the page flagged it as old
// (index.html): the old-browser notice is left for a browser that cannot run the module.
document.documentElement.removeAttribute("data-unsupported-browser");

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
