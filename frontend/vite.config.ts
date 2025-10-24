import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true
  },
  define: {
    // Polyfills for WebRTC and other browser APIs
    global: 'globalThis',
  },
  optimizeDeps: {
    include: [
      'libp2p',
      '@libp2p/webrtc',
      '@libp2p/kad-dht',
      '@chainsafe/libp2p-gossipsub',
      '@libp2p/mplex'
    ]
  },
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          'libp2p': ['libp2p'],
          'signal': ['@privacyresearch/libsignal-protocol-typescript']
        }
      }
    }
  }
})
