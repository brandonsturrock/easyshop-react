import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Dev server proxies /api and /images at the nginx edge (docker compose up -d),
 * so `npm run dev -w @easyshop/web` behaves exactly like the built bundle.
 *
 * Build output goes to dist/ — ops/nginx/Dockerfile copies it into the image.
 * Only the checkout and account routes are split out (see app/routes.tsx); the
 * first-paint bundle stays deliberately whole, per BUILD-PLAN §5.3.
 */
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": { target: "http://localhost:8080", changeOrigin: true },
      "/images": { target: "http://localhost:8080", changeOrigin: true },
    },
  },
  build: {
    outDir: "dist",
    sourcemap: true,
  },
});
