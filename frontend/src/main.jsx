import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import { initPwa } from "./pwa";
import { startI18n } from "./i18n";

initPwa();
startI18n();

createRoot(document.getElementById("root")).render(<React.StrictMode><App /></React.StrictMode>);
