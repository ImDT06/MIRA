import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Khi dev, chạy api/chat.js và api/live.js ngay trong Vite, giống Vercel Function lúc deploy.
// Đọc .env.local ở mỗi lần gọi để đổi key không cần khởi động lại.
const localKey = () => {
  try {
    return parseEnv(readFileSync('.env.local', 'utf8')).GEMINI_API_KEY
  } catch {
    return undefined
  }
}

const devApi = (): Plugin => ({
  name: 'mira-dev-api',
  configureServer(server) {
    const shellKey = process.env.GEMINI_API_KEY
    for (const path of ['/api/chat', '/api/live']) server.middlewares.use(path, async (req, res, next) => {
      if (req.method !== 'POST') return next()
      try {
        const chunks: Buffer[] = []
        for await (const chunk of req) chunks.push(chunk as Buffer)
        process.env.GEMINI_API_KEY = localKey() || shellKey || ''
        const { POST } = await server.ssrLoadModule(`${path}.js`)
        const response: Response = await POST(new Request(`http://localhost${path}`, { method: 'POST', body: Buffer.concat(chunks) }))
        res.statusCode = response.status
        res.setHeader('Content-Type', 'application/json')
        res.end(await response.text())
      } catch (error) {
        next(error)
      }
    })
  },
})

export default defineConfig({
  plugins: [react(), tailwindcss(), devApi()],
})
