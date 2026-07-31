import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RebootClientProvider } from "@reboot-dev/reboot-react";
import { SeatMapApp } from "./App";
// Reuse the web app's Tailwind theme so the in-chat widget looks
// identical to the standalone site, not a re-implementation.
import "@/index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RebootClientProvider>
      <SeatMapApp />
    </RebootClientProvider>
  </StrictMode>
);
