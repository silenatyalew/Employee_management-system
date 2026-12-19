import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

// Turn on the saved theme before the first paint, so the page does not flash.
document.documentElement.classList.toggle(
  "dark",
  localStorage.getItem("app-theme") === "Dark"
);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
