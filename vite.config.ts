import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  optimizeDeps: {
    include: ["motion/react"],
  },
  server: {
    port: 1420,
    strictPort: true,
  },
});
