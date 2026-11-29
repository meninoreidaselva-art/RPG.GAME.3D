import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(
      new URL("./sw.js", import.meta.env.BASE_URL),
    );
  });
}

createRoot(document.getElementById("root")!).render(<App />);
