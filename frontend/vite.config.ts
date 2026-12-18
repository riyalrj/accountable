/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const port = Number(process.env.ACCOUNTABLE_FRONTEND_PORT ?? 5173);
const backendPort = Number(process.env.ACCOUNTABLE_BACKEND_PORT ?? 8000);

// `npm run dev` is how the app is used, so it runs React's production version. The development one
// takes 0.2 to 0.5 seconds to redraw a board of 500 cards, against about 0.05.
// Set ACCOUNTABLE_REACT=development to get React's warnings and updates without a reload.
if (!process.env.VITEST && process.env.ACCOUNTABLE_REACT !== "development") {
  process.env.NODE_ENV = "production";
}

export default defineConfig({
  // Vite allows one server for each cache folder. With one for each port, the end-to-end tests
  // can run while the app is open.
  cacheDir: fileURLToPath(new URL(`../node_modules/.vite/${port}`, import.meta.url)),
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    host: "localhost",
    port,
    // Stop with a message if the port is taken, so the address is always the documented one.
    strictPort: true,
    // Vite changes the Host header unless told not to, and the backend checks it against the Origin.
    proxy: { "/api": { target: `http://127.0.0.1:${backendPort}`, changeOrigin: false } },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["src/test-setup.ts"],
    restoreMocks: true,
    unstubGlobals: true,
    // Somewhere the clocks change, so the date tests mean the same on every computer
    env: { TZ: "America/New_York" },
  },
});
