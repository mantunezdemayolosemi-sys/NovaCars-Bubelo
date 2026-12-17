import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: { input: { site: "index.html", admin: "admin/index.html" } },
    chunkSizeWarningLimit: 900,
  },
});
