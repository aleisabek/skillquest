import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One offline HTML file, like the vanilla build: JS, CSS and fonts are all inlined, nothing is fetched at run time.
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  // the legacy content and fonts live one folder up, in ../src
  server: { fs: { allow: ['..'] } },
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022' },
});
