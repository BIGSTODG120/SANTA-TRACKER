/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves this project site under the repo folder name, for example
// /SANTA-TRACKER/. The deploy workflow sets BASE_PATH to /<repo name>/.
// Local preview and the browser tests use /santa-tracker/.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/santa-tracker/',
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: false,
    // Known lazy chunks: the 3D vendor code (three plus the R3F helpers),
    // the city index (1.3 MB raw, 514 kB gzip) and the map library. Each one
    // loads only when the show or the map needs it. The limit sits above those
    // known chunks so a real regression in the main bundle still warns.
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!/[\\/]node_modules[\\/]/.test(id)) return undefined;
          if (/[\\/]node_modules[\\/]three[\\/]/.test(id) || /[\\/]node_modules[\\/]three-stdlib[\\/]/.test(id)) return 'three-core';
          if (/[\\/]node_modules[\\/]@react-three[\\/]/.test(id) || /[\\/]node_modules[\\/]postprocessing[\\/]/.test(id)) return 'three-react';
          if (/[\\/]node_modules[\\/]leaflet[\\/]/.test(id)) return 'leaflet';
          return 'vendor';
        },
      },
    },
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
