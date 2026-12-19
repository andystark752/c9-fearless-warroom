import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { loadDdragonVersion } from "./lib/ddragon";
import "./index.css";

void loadDdragonVersion();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
