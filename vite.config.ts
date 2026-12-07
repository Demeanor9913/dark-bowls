import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { serviceWorker } from './sw/plugin';

export default defineConfig({
  // The app is served from https://<user>.github.io/dark-bowls/
  base: '/dark-bowls/',
  plugins: [react(), serviceWorker()],
  test: {
    environment: 'node',
  },
});
