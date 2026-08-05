import { createRoot } from "react-dom/client";
import { RebootClientProvider } from "@reboot-dev/reboot-react";
import { SeatMapApp } from "./App";
// Reuse the web app's Tailwind theme so the in-chat widget looks
// identical to the standalone site, not a re-implementation.
import "@/index.css";

// No <StrictMode>: confirmed live (in this same app's standalone
// web/src/main.tsx) that its dev-only mount -> unmount -> remount
// cycle aborts the generated Reboot client's WebSocket handshake for
// a freshly-connecting client mid-connect, hanging every mutation and
// reader forever. The chat-app skill's stock template includes
// StrictMode; this widget deliberately drops it for the same reason.
createRoot(document.getElementById("root")!).render(
  <RebootClientProvider>
    <SeatMapApp />
  </RebootClientProvider>
);
