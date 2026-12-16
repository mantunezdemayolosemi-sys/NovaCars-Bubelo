import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// El primer entregable es el dominio de la demo. El sitio se integrará tras aprobar el diseño.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    lib: {
      entry: "src/services/index.ts",
      formats: ["es"],
      fileName: "bubelo",
    },
  },
});
