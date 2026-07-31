import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Two copies of `react` or `zod` — one from the app, one pulled
  // through the Reboot packages — break hooks and schema identity
  // checks at runtime.
  resolve: {
    dedupe: ["react", "react-dom", "zod"],
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  server: {
    // Listen on every interface, not just localhost — see
    // web-app/references/react-client.md.
    host: true,
    port: parseInt(process.env.PORT || "5173", 10),
  },
});
