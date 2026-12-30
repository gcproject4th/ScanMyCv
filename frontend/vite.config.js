import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from "path";
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.js"],
    clearMocks: true,
  },
  build: {
    target: "esnext",
    cssCodeSplit: true,
    chunkSizeWarningLimit: 1000,
    modulePreload: {
      resolveDependencies: (_filename, deps) =>
        deps.filter((d) => !d.includes("vendor-charts") && !d.includes("vendor-pdf")),
    },
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "vendor-react",
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 30,
            },
            {
              name: "vendor-utils",
              test: /node_modules[\\/](clsx|tailwind-merge|class-variance-authority)[\\/]/,
              priority: 25,
            },
            {
              name: "vendor-pdf",
              test: /node_modules[\\/]@react-pdf/,
              priority: 20,
            },
            {
              name: "vendor-charts",
              test: /node_modules[\\/](recharts|d3-|victory)/,
              priority: 20,
            },
            {
              name: "vendor-motion",
              test: /node_modules[\\/]framer-motion/,
              priority: 15,
            },
            {
              name: "vendor-router",
              test: /node_modules[\\/]react-router/,
              priority: 15,
            },
            {
              name: "vendor-query",
              test: /node_modules[\\/]@tanstack/,
              priority: 15,
            },
            {
              name: "vendor-icons",
              test: /node_modules[\\/]lucide-react/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
})
