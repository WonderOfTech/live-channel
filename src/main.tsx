import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "@fontsource/be-vietnam-pro/latin-400.css";
import "@fontsource/be-vietnam-pro/vietnamese-400.css";
import "@fontsource/be-vietnam-pro/latin-600.css";
import "@fontsource/be-vietnam-pro/vietnamese-600.css";
import "@fontsource/baloo-2/latin-700.css";
import "@fontsource/baloo-2/vietnamese-700.css";
import "./styles/global.css";
import { applyTheme, loadTheme, resolveTokens, systemPrefersDark } from "./lib/theme";

applyTheme(resolveTokens(loadTheme(), systemPrefersDark()));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
