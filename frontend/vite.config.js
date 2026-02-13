import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // Це критично для Docker (слухати 0.0.0.0 замість localhost)
    port: 5173, 
    strictPort: true,
    watch: {
      usePolling: true, // Це допомагає Windows бачити зміни файлів всередині Docker
    }
  }
})