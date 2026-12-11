import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { createApi } from './server/api'

function apiPlugin(): Plugin {
  const api = createApi()
  return {
    name: 'donsordo-api',
    configureServer(server) {
      server.middlewares.use(api)
    },
  }
}

const hostRules = { allowedHosts: true }

export default defineConfig({
  plugins: [apiPlugin(), react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    ...hostRules,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    ...hostRules,
  },
})
