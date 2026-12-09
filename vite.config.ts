import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "validation", test: /[\\/]node_modules[\\/]zod[\\/]/ },
            {
              name: "primitives",
              test: /[\\/]node_modules[\\/](?:@radix-ui|radix-ui)[\\/]/,
            },
          ],
        },
      },
    },
  },
})
