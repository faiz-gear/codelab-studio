import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    setupFiles: ["./src/__tests__/setup.ts"],
    css: {
      include: [/tokens\.css/],
    },
    poolOptions: {
      forks: {
        execArgv: ["--disable-warning=ExperimentalWarning"],
      },
    },
  },
});
