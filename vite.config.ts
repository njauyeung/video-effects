import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

// The editor is served at /editor/ next to the effects library (at /).
export default defineConfig({
  root: 'editor',
  base: '/editor/',
  plugins: [react()],
  build: {outDir: '../dist/editor', emptyOutDir: true, chunkSizeWarningLimit: 4000},
});
