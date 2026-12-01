import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The API runs on :4000 (server/). Proxying /api keeps the browser on one origin in development.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:4000' },
  },
})
