import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Yerel geliştirme: tarayıcı sadece http://localhost:3000 ile konuşur,
// /api ve /uploads istekleri (WebSocket dahil) backend'e proxy'lenir.
// Böylece CORS veya domain ayarı gerekmez.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.VITE_API_TARGET || 'http://82.146.63.30:8000/';
  return {
    plugins: [react()],
    server: {
      port: 3000,
      host: true,
      proxy: {
        '/api': { target, changeOrigin: true, ws: true },
        '/uploads': { target, changeOrigin: true },
      },
    },
  };
});
