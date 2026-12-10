import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import packageJson from "./package.json" with { type: "json" }

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "subtrack-version",
      transformIndexHtml() {
        return [
          {
            tag: "meta",
            attrs: {
              name: "application-version",
              content: packageJson.version,
            },
          },
        ]
      },
    },
  ],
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
