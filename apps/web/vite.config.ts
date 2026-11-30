import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import path from "node:path"
import { networkInterfaces } from "node:os"

export default defineConfig({
  define: {
    "process.env": {},
  },
  plugins: [react(), {
    name: 'office-network-links',
    configureServer(server) {
      server.middlewares.use('/__office/instance', (_req, res) => {
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', 'no-store')
        res.end(JSON.stringify({ service: 'oppera-vite', pid: process.pid }))
      })
      server.middlewares.use('/__office/links', (_req, res) => {
        const port = server.config.server.port || 3003
        const origins = Object.values(networkInterfaces()).flat().filter(n=>n && n.family==='IPv4' && !n.internal).map(n=>`http://${n!.address}:${port}`)
        res.setHeader('Content-Type','application/json')
        res.setHeader('Cache-Control','no-store')
        res.end(JSON.stringify({origins}))
      })
    },
  }],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    host: "0.0.0.0",
    port: Number(process.env.WEB_PORT || 3003),
    strictPort: true,
    proxy: {
      "/api": {
        target: `http://127.0.0.1:${process.env.API_PORT || 3004}`,
      },
      "/ws": {
        target: `http://127.0.0.1:${process.env.API_PORT || 3004}`,
        ws: true,
      },
    },
  },
})
