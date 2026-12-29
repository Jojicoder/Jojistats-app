import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(),tailwindcss()],
  // The channel's video list. vercel.json rewrites the same path on the deployed site.
  server: {
    proxy: {
      '/youtube-feed': {
        target: 'https://www.youtube.com',
        changeOrigin: true,
        rewrite: () => '/feeds/videos.xml?channel_id=UCfkbWIBD6vPFqguXKRlemAA',
      },
    },
  },
})
