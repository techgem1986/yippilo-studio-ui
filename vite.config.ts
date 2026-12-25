import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Compile-time transport mode: guarantees VITE_API_MODE is inlined regardless of Vite's env rules.
  const apiMode = env.VITE_API_MODE === 'http' ? 'http' : 'mock';

  return {
    define: { __YIPPILO_API_MODE__: JSON.stringify(apiMode) },
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 3000,
      strictPort: true,
      proxy: {
        // Reserved for future backend integration; the current API client is mock-only.
        '/api': {
          target: env.VITE_BACKEND_URL || 'http://localhost:8080',
          changeOrigin: true,
        },
      },
    },
    preview: { port: 3000, strictPort: true },
  };
});
