import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

function audioProxyPlugin(): Plugin {
  const handler = async (req: import('http').IncomingMessage, res: import('http').ServerResponse, next: () => void) => {
    if (!req.url?.startsWith('/api/audio-proxy')) {
      next()
      return
    }
    try {
      const host = req.headers.host ?? 'localhost'
      const requestUrl = new URL(req.url, `http://${host}`)
      const target = requestUrl.searchParams.get('url')
      if (!target) {
        res.statusCode = 400
        res.end('Missing url')
        return
      }
      const allowed =
        target.startsWith('https://p.scdn.co/') ||
        target.startsWith('https://audio-ak-spotify-com.akamaized.net/') ||
        target.includes('dzcdn.net') ||
        target.includes('deezer.com')
      if (!allowed) {
        res.statusCode = 403
        res.end('Host not allowed')
        return
      }
      const upstream = await fetch(target)
      if (!upstream.ok || !upstream.body) {
        res.statusCode = upstream.status
        res.end('Upstream error')
        return
      }
      res.setHeader('Content-Type', upstream.headers.get('content-type') ?? 'audio/mpeg')
      res.setHeader('Cache-Control', 'private, max-age=3600')
      const buf = Buffer.from(await upstream.arrayBuffer())
      res.end(buf)
    } catch {
      res.statusCode = 502
      res.end('Proxy failed')
    }
  }

  return {
    name: 'cadence-audio-proxy',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void handler(req, res, next)
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        void handler(req, res, next)
      })
    },
  }
}

function deezerApiProxyPlugin(): Plugin {
  const handler = async (req: import('http').IncomingMessage, res: import('http').ServerResponse, next: () => void) => {
    if (!req.url?.startsWith('/api/deezer')) {
      next()
      return
    }
    try {
      const host = req.headers.host ?? 'localhost'
      const requestUrl = new URL(req.url, `http://${host}`)
      const path = requestUrl.pathname.replace(/^\/api\/deezer/, '') || '/'
      const target = `https://api.deezer.com${path}${requestUrl.search}`
      const upstream = await fetch(target)
      const text = await upstream.text()
      res.setHeader('Content-Type', 'application/json')
      res.statusCode = upstream.status
      res.end(text)
    } catch {
      res.statusCode = 502
      res.end(JSON.stringify({ error: 'Deezer proxy failed' }))
    }
  }

  return {
    name: 'cadence-deezer-proxy',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void handler(req, res, next)
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        void handler(req, res, next)
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), audioProxyPlugin(), deezerApiProxyPlugin()],
})
