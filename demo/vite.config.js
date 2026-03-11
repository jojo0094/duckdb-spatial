import { defineConfig } from 'vite';

export default defineConfig({
  optimizeDeps: {
    exclude: ['@duckdb/duckdb-wasm'],
  },
  server: {
    headers: {
      // Required for SharedArrayBuffer (used by duckdb-wasm worker)
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  plugins: [
    {
      name: 'wasm-extension-logger',
      configureServer(server) {
        // Log requests for .wasm files to help debug extension loading paths
        server.middlewares.use((req, res, next) => {
          if (req.url && req.url.includes('.duckdb_extension.wasm')) {
            console.log(`[ext-request] ${req.method} ${req.url}`);
          }
          next();
        });
      },
    },
  ],
});
