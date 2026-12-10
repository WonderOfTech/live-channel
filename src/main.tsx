import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles/global.css";
import { applyTheme, loadTheme, resolveTokens, systemPrefersDark } from "./lib/theme";

applyTheme(resolveTokens(loadTheme(), systemPrefersDark()));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
