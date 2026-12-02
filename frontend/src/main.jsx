import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "./styles.css";
import { initPwa } from "./pwa";
import { startI18n } from "./i18n";

initPwa();
startI18n();

createRoot(document.getElementById("root")).render(<React.StrictMode><App /></React.StrictMode>);
