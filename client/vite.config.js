import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// During development the website runs on :5173 and sends /api calls to the server on :4000.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:4000' },
  },
});
