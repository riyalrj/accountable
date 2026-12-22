import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "@/app";
import { followDevice } from "@/lib/theme";

followDevice();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
