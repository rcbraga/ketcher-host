import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' => assets relativos, funciona sob https://<user>.github.io/<repo>/
export default defineConfig({
  base: './',
  plugins: [react()],
  define: {
    // ketcher-react/CRA referenciam process.env.* — polyfill mínimo p/ Vite.
    'process.env': {},
    // o glue emscripten (cairo/Indigo wasm) referencia o global `global` do Node.
    global: 'globalThis'
  },
  worker: {
    // ketcher-standalone usa Web Worker (Indigo wasm); formato ES p/ bundling correto.
    format: 'es'
  },
  build: {
    // build em docs/ => GitHub Pages servido a partir de main /docs
    outDir: 'docs',
    emptyOutDir: true,
    target: 'es2020',
    chunkSizeWarningLimit: 8000
  },
  optimizeDeps: {
    // o worker/wasm do standalone não deve ser pré-otimizado pelo esbuild dev.
    exclude: ['ketcher-standalone']
  }
});
