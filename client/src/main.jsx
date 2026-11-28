import ReactDOM from "react-dom/client";
import { Toaster } from "react-hot-toast";
import { SkeletonTheme } from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";
import "./index.css";
import App from "./App";

ReactDOM.createRoot(document.getElementById("root")).render(
  // Dark colors for every loading skeleton in the app.
  <SkeletonTheme baseColor="#111" highlightColor="#1a1a2e">
    <Toaster
      position="top-right"
      toastOptions={{
        style: { background: "#111827", color: "#fff", border: "1px solid rgba(255,255,255,0.1)" },
      }}
    />
    <App />
  </SkeletonTheme>
);
