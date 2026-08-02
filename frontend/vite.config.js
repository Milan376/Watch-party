import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // sockjs-client expects Node's `global` to exist. The browser doesn't have
  // it, so without this line the app crashes on load with a blank white
  // page and a "global is not defined" error in the console.
  define: {
    global: 'window',
  },
  server: {
    port: 5173
  }
})
