import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./design/tokens.css";
import "./app.css";
import "./fontbox.css";
import App from "./App";

if (
  typeof navigator !== "undefined" &&
  (/Mac|iPod|iPhone|iPad/i.test(navigator.platform) || /Macintosh/i.test(navigator.userAgent))
) {
  document.documentElement.dataset.platform = "macos";
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
