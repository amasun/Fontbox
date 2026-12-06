import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./design/tokens.css";
import "./app.css";
import "./fontbox.css";
import App from "./App";
import { TrayPopover } from "./components/TrayPopover";

if (typeof navigator !== "undefined") {
  const isMac =
    /Mac|iPod|iPhone|iPad/i.test(navigator.platform) || /Macintosh/i.test(navigator.userAgent);
  const isWin = /Win/i.test(navigator.platform) || /Windows/i.test(navigator.userAgent);
  document.documentElement.dataset.platform = isMac ? "macos" : isWin ? "windows" : "linux";
}

const isTrayPopover =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("view") === "tray";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    {isTrayPopover ? <TrayPopover /> : <App />}
  </React.StrictMode>,
);
