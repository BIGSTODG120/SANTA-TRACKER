/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the project site under /santa-tracker/.
// Set BASE_PATH=/ when you host at a domain root.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/santa-tracker/',
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
