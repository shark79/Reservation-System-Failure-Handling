import { RebootClientProvider } from "@reboot-dev/reboot-react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

const REBOOT_URL =
  (import.meta.env.VITE_REBOOT_URL as string | undefined) ??
  window.location.origin;

// No <StrictMode>: confirmed live that its dev-only mount -> unmount
// -> remount cycle aborts the generated Reboot client's WebSocket
// handshake for a freshly-created actor mid-connect ("WebSocket is
// closed before the connection is established"), hanging the
// booking-confirm mutation forever. Removing it fixed it.
createRoot(document.getElementById("root")!).render(
  <RebootClientProvider url={REBOOT_URL}>
    <App />
  </RebootClientProvider>,
);
