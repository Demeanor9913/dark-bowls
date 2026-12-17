import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serviceWorker } from './sw/plugin';

// Optional painted portraits. If public/art/<name>.webp exists when the app is
// built, it is shown in place of the drawing (see src/components/art.ts).
const hasArt = (name: string) =>
  existsSync(fileURLToPath(new URL(`./public/art/${name}.webp`, import.meta.url)));

export default defineConfig({
  // The app is served from https://<user>.github.io/dark-bowls/
  base: '/dark-bowls/',
  plugins: [react(), serviceWorker()],
  define: {
    __ART__: JSON.stringify({ bearer: hasArt('bearer'), ealdred: hasArt('ealdred') }),
  },
  test: {
    environment: 'node',
    // The Worker has its own tests, run in worker/.
    exclude: [...configDefaults.exclude, 'worker/**'],
  },
});
