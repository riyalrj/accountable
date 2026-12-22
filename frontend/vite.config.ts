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

const inRepo = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));

export default defineConfig({
  // Vite allows one server for each cache folder. With one for each port, the end-to-end tests
  // can run while the app is open.
  cacheDir: inRepo(`node_modules/.vite/${port}`),
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": inRepo("frontend/src") } },
  server: {
    host: "localhost",
    port,
    // Stop with a message if the port is taken, so the address is always the documented one.
    strictPort: true,
    // Normally Vite hands out any file in the repo, your data included, and lets any page from this
    // computer read it. Here it's only the frontend's own files, and only for the app itself.
    cors: false,
    fs: { allow: [inRepo("frontend"), inRepo("node_modules")] },
    // Vite changes the Host header unless told not to, and the backend checks it against the Origin.
    proxy: Object.fromEntries(
      ["/api", "/app-settings"].map((path) => [
        path,
        { target: `http://127.0.0.1:${backendPort}`, changeOrigin: false },
      ]),
    ),
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["src/test-setup.ts"],
    restoreMocks: true,
    // Longer than the 5 seconds a test waits for something to show, so that says what was missing
    testTimeout: 10_000,
    unstubGlobals: true,
    // Somewhere the clocks change, so the date tests mean the same on every computer
    env: { TZ: "America/New_York" },
    coverage: {
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/test-*"],
      reporter: ["text"],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
