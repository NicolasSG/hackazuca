import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "./index.css";
import App from "./components/App";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    {/* Page changes apply at once, together with the state set in the same handler. With React
        transitions (the router's default) "Sair" on /favoritos would show that page without a
        user for a moment, and ProtectedRoute would open the signin popup. */}
    <BrowserRouter useTransitions={false}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
