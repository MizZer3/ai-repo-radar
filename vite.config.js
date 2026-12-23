import { defineConfig } from 'vite';

// base './' — щоб працювало на https://<user>.github.io/<repo>/ без змін.
export default defineConfig({
  base: './',
  build: { target: 'es2019', outDir: 'dist', assetsInlineLimit: 0 },
});
