import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { exportLocalStorageBackup } from "./services/backupService";
import App from "./App";
import "./index.css";

declare global {
  interface Window {
    __stratiifyExportBackup?: typeof exportLocalStorageBackup;
  }
}

window.__stratiifyExportBackup = exportLocalStorageBackup;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
