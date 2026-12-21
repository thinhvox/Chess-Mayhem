import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Dev: the API server runs on :3000; the dev server proxies to it so the page, the API and the
// socket share one origin (cookies stay SameSite=Lax, no CORS).
const API = process.env.API_URL ?? 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': API,
      '/socket.io': { target: API, ws: true },
    },
  },
  build: { outDir: 'dist', sourcemap: true },
});
