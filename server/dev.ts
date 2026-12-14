// Chạy thử backend trên máy: `pnpm dev` trong thư mục server/ (cần Node 22.18+).
// Đọc biến môi trường từ server/.env, mở http://localhost:8787/api/chat
import { createServer } from 'node:http'
import { OPTIONS, POST } from '../api/chat.ts'

const port = Number(process.env.PORT ?? 8787)

createServer(async (req, res) => {
  if (req.url !== '/api/chat') { res.writeHead(404).end(); return }
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  const headers = new Headers()
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
  const request = new Request(`http://localhost:${port}${req.url}`, {
    method: req.method,
    headers,
    body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
  })
  const response = req.method === 'OPTIONS' ? OPTIONS(request) : req.method === 'POST' ? await POST(request) : new Response(null, { status: 405 })
  res.writeHead(response.status, Object.fromEntries(response.headers))
  if (response.body) for await (const chunk of response.body) res.write(chunk) // trả dần (stream)
  res.end()
}).listen(port, () => console.log(`Backend NutriMate: http://localhost:${port}/api/chat`))
