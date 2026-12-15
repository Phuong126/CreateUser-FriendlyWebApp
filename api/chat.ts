// POST /api/chat — hàm serverless của Vercel: chuyển câu hỏi của người dùng tới Gemini.
// Chạy thử trên máy: `pnpm dev` trong thư mục server/ (server/dev.ts gọi file này).
//
// Bảo mật:
// - Khóa GEMINI_API_KEY chỉ nằm trên server (biến môi trường), không bao giờ gửi về trình duyệt.
// - Chỉ nhận yêu cầu từ chính web NutriMate (cùng địa chỉ), các origin trong ALLOWED_ORIGIN và localhost.
// - Giới hạn số lần gọi theo IP; kiểm tra kích thước và kiểu dữ liệu đầu vào.
// - Không lưu, không ghi log nội dung câu hỏi hay hồ sơ sức khỏe.

type Turn = { role: 'user' | 'model'; text: string }
type ChatBody = {
  messages: Turn[]
  context?: { allergies?: string[]; conditions?: string[]; dayKcal?: number; targetKcal?: number; dayProtein?: number; targetProtein?: number; bmi?: number; dishes?: string[] }
}

const MAX_MESSAGES = 12
const GEMINI_BASE = process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com/v1beta'

/** Câu hỏi dinh dưỡng ngắn không cần suy luận sâu: giảm mức "suy nghĩ" để trả lời nhanh. */
function fastThinking(model: string) {
  if (/^gemini-2\.5-flash/.test(model)) return { thinkingBudget: 0 }
  if (/^gemini-2\.5-pro/.test(model)) return { thinkingBudget: 128 }
  return { thinkingLevel: 'LOW' } // Gemini 3 trở lên
}
const MAX_TEXT = 1000
const RATE_LIMIT = { windowMs: 60_000, max: 10 }

const SYSTEM_PROMPT = `Bạn là Nutri, trợ lý dinh dưỡng của web NutriMate (Việt Nam).
- Trả lời bằng tiếng Việt, ngắn gọn (tối đa khoảng 120 từ), thân thiện. Không tự giới thiệu, không chào lại ở mỗi câu trả lời.
- Định dạng: câu ngắn, gạch đầu dòng bằng "- ", in đậm bằng **…** thật ít. Không dùng tiêu đề, bảng hay emoji.
- Chỉ tư vấn về dinh dưỡng, thực đơn, món ăn Việt Nam và thói quen ăn uống.
- Luôn tôn trọng dị ứng và bệnh lý người dùng cung cấp; không gợi ý món có thành phần dị ứng.
- Không chẩn đoán bệnh, không kê đơn hay đổi liều thuốc. Với triệu chứng bất thường hoặc câu hỏi về thuốc, khuyên hỏi bác sĩ.
- Nếu câu hỏi ngoài phạm vi dinh dưỡng, lịch sự từ chối và quay lại chủ đề.`

/** Luật gợi ý món: chỉ lấy từ CSDL của app, đánh dấu bằng mã để web hiện thẻ món kéo thả được. */
const DISH_RULES = `
Khi gợi ý món ăn cụ thể:
- CHỈ chọn món trong DANH SÁCH MÓN bên dưới (đã lọc theo hồ sơ sức khỏe của người dùng). Không bịa món ngoài danh sách.
- Viết tên món rồi ghi mã trong ngoặc vuông kép ngay sau, ví dụ: Cháo gà [[M004]]. Tối đa 4 món mỗi câu trả lời.
- Món đánh dấu "lưu ý" chỉ gợi ý khi thật phù hợp, và nói ngắn gọn điều cần lưu ý.
- Có thể nêu nguyên tắc chung (VD: ưu tiên rau, đạm nạc), nhưng ví dụ món phải lấy từ danh sách.
DANH SÁCH MÓN (mã | tên | kcal/phần | đạm g | trạng thái):`

// ---------- Kiểm tra dữ liệu đầu vào ----------
const isStr = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max
const isStrList = (v: unknown) => Array.isArray(v) && v.length <= 30 && v.every((x) => isStr(x, 80))
const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 10000

function parseBody(raw: unknown): ChatBody | null {
  if (!raw || typeof raw !== 'object') return null
  const { messages, context } = raw as Record<string, unknown>
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) return null
  for (const m of messages) {
    if (!m || typeof m !== 'object') return null
    const { role, text } = m as Record<string, unknown>
    if ((role !== 'user' && role !== 'model') || !isStr(text, MAX_TEXT)) return null
  }
  if ((messages[messages.length - 1] as Turn).role !== 'user') return null
  if (context !== undefined) {
    if (!context || typeof context !== 'object') return null
    const c = context as Record<string, unknown>
    if (c.allergies !== undefined && !isStrList(c.allergies)) return null
    if (c.conditions !== undefined && !isStrList(c.conditions)) return null
    if (c.dayKcal !== undefined && !isNum(c.dayKcal)) return null
    if (c.targetKcal !== undefined && !isNum(c.targetKcal)) return null
    for (const k of ['dayProtein', 'targetProtein', 'bmi']) if (c[k] !== undefined && !isNum(c[k])) return null
    // Danh sách món: "M001|Phở bò|455|34|an toàn"
    if (c.dishes !== undefined && !(Array.isArray(c.dishes) && c.dishes.length <= 150 && c.dishes.every((d) => typeof d === 'string' && /^M\d{1,4}\|[^|\n]{1,80}\|\d{1,5}\|\d{1,4}\|(an toàn|lưu ý)$/.test(d)))) return null
  }
  return raw as ChatBody
}

// ---------- CORS ----------
function allowedOrigin(origin: string | null, requestHost: string | null) {
  if (!origin) return null
  // Web và API cùng một địa chỉ (deploy chung trên Vercel) → luôn cho phép
  try { if (requestHost && new URL(origin).host === requestHost) return origin } catch { return null }
  const list = (process.env.ALLOWED_ORIGIN ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  if (list.includes(origin)) return origin
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin
  return null
}

function corsHeaders(request: Request): Record<string, string> {
  const allowed = allowedOrigin(request.headers.get('origin'), request.headers.get('x-forwarded-host') ?? request.headers.get('host'))
  return allowed
    ? { 'Access-Control-Allow-Origin': allowed, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600', Vary: 'Origin' }
    : { Vary: 'Origin' }
}

// ---------- Giới hạn tần suất (theo từng phiên bản server; đủ để chống spam cơ bản) ----------
const hits = new Map<string, number[]>()
function rateLimited(ip: string) {
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_LIMIT.windowMs)
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) hits.clear()
  return recent.length > RATE_LIMIT.max
}

const json = (status: number, data: unknown, headers: Record<string, string>) =>
  new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })

export function OPTIONS(request: Request) {
  const headers = corsHeaders(request)
  return new Response(null, { status: headers['Access-Control-Allow-Origin'] ? 204 : 403, headers })
}

export async function POST(request: Request) {
  const headers = corsHeaders(request)
  if (!headers['Access-Control-Allow-Origin']) return json(403, { error: 'Origin không được phép.' }, headers)

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local'
  if (rateLimited(ip)) return json(429, { error: 'Bạn hỏi hơi nhanh, đợi một chút rồi thử lại nhé.' }, headers)

  const key = process.env.GEMINI_API_KEY
  if (!key) return json(503, { error: 'Server chưa cấu hình GEMINI_API_KEY.' }, headers)

  if (Number(request.headers.get('content-length') ?? 0) > 40_000) return json(413, { error: 'Yêu cầu quá lớn.' }, headers)
  let body: ChatBody | null = null
  try { body = parseBody(await request.json()) } catch { body = null }
  if (!body) return json(400, { error: 'Dữ liệu gửi lên không hợp lệ.' }, headers)

  const c = body.context ?? {}
  const contextLines = [
    c.allergies?.length ? `Dị ứng: ${c.allergies.join(', ')}` : '',
    c.conditions?.length ? `Bệnh lý nền: ${c.conditions.join(', ')}` : '',
    c.dayKcal !== undefined ? `Calo thực đơn hôm nay: ${Math.round(c.dayKcal)} kcal` : '',
    c.targetKcal !== undefined ? `Mục tiêu calo: ${Math.round(c.targetKcal)} kcal/ngày` : '',
    c.dayProtein !== undefined ? `Đạm thực đơn hôm nay: ${Math.round(c.dayProtein)} g` : '',
    c.targetProtein !== undefined ? `Mục tiêu đạm: ${Math.round(c.targetProtein)} g/ngày` : '',
    c.bmi !== undefined ? `BMI (chuẩn châu Á): ${c.bmi}` : '',
  ].filter(Boolean)

  // Model chính (mặc định Flash-Lite: nhanh nhất) và các model dự phòng khi model chính quá tải / không có / hết lượt
  const models = [...new Set([process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.1-flash-lite'])]
  const callGemini = (model: string, thinking: boolean) => fetch(`${GEMINI_BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT + (contextLines.length ? `\n\nThông tin người dùng:\n${contextLines.join('\n')}` : '') + (c.dishes?.length ? `\n${DISH_RULES}\n${c.dishes.join('\n')}` : '') }] },
      contents: body.messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
      // Gemini 3 tính cả token "suy nghĩ" vào giới hạn này → để dư để câu trả lời không bị cắt
      generationConfig: { maxOutputTokens: 1500, temperature: 0.6, ...(thinking ? { thinkingConfig: fastThinking(model) } : {}) },
    }),
    signal: connect.signal,
  })
  // Giới hạn 9 giây chỉ cho lúc chờ Gemini bắt đầu trả lời; khi đã nhận được trả lời thì bỏ giới hạn này
  // (nếu không, câu trả lời dài bị cắt ngang giữa chừng)
  let connect = new AbortController()
  let connectTimer: ReturnType<typeof setTimeout> | undefined
  const startConnect = () => { connect = new AbortController(); clearTimeout(connectTimer); connectTimer = setTimeout(() => connect.abort(), 9_000) }

  let res: Response | null = null
  let lastStatus = 0
  for (const model of models) {
    try {
      startConnect()
      res = await callGemini(model, true)
      // Model không nhận cấu hình "suy nghĩ ít" → gọi lại không kèm cấu hình đó
      if (res.status === 400) { startConnect(); res = await callGemini(model, false) }
      // Quá tải tạm thời (503) → chờ chút rồi thử lại một lần trước khi đổi model
      if (res.status === 503) { await new Promise((r) => setTimeout(r, 700)); startConnect(); res = await callGemini(model, true) }
    } catch {
      clearTimeout(connectTimer)
      res = null
      lastStatus = 504
      continue
    }
    clearTimeout(connectTimer)
    if (res.ok && res.body) break
    lastStatus = res.status
    // Chỉ ghi mã lỗi và câu báo lỗi của Google, không ghi nội dung câu hỏi
    const detail = await res.json().then((d: { error?: { message?: string } }) => d.error?.message ?? '').catch(() => '')
    console.error('Gemini lỗi', res.status, model, detail.slice(0, 300))
    res = null
    if (lastStatus === 401 || lastStatus === 403) break // sai khóa: đổi model cũng không giúp
  }
  if (!res || !res.body) {
    const error =
      lastStatus === 401 || lastStatus === 403 ? 'Khóa Gemini trên máy chủ không hợp lệ. Nhóm cần kiểm tra GEMINI_API_KEY.'
      : lastStatus === 429 ? 'Trợ lý đã dùng hết lượt hỏi miễn phí trong lúc này, thử lại sau ít phút nhé.'
      : lastStatus === 504 ? 'Không kết nối được trợ lý, thử lại sau nhé.'
      : lastStatus === 503 ? 'Máy chủ Gemini đang quá tải, bạn thử lại sau ít phút nhé.'
      : `Trợ lý đang bận, thử lại sau nhé. (mã lỗi Gemini ${lastStatus || '?'})`
    return json(lastStatus === 429 ? 429 : 502, { error }, headers)
  }

  // Trả chữ về web dần dần (stream) ngay khi Gemini viết, thay vì chờ cả câu
  const upstream = res.body.pipeThrough(new TextDecoderStream()).getReader()
  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let buffer = ''
      let sent = false
      let finish = ''
      // Gemini im lặng quá 15 giây giữa chừng → dừng, báo người dùng hỏi lại
      const idle = () => new Promise<never>((_, reject) => { idleTimer = setTimeout(() => reject(new Error('idle')), 15_000) })
      let idleTimer: ReturnType<typeof setTimeout> | undefined
      try {
        for (;;) {
          const { value, done } = await Promise.race([upstream.read(), idle()]).finally(() => clearTimeout(idleTimer))
          if (done) break
          buffer += value
          const lines = buffer.split('\n')
          buffer = lines.pop() ?? ''
          for (const line of lines) {
            if (!line.startsWith('data:')) continue
            try {
              const chunk = JSON.parse(line.slice(5)) as { candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[] }
              finish = chunk.candidates?.[0]?.finishReason ?? finish
              const text = chunk.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? '').join('') ?? ''
              if (text) { controller.enqueue(encoder.encode(text)); sent = true }
            } catch { /* bỏ qua dòng hỏng */ }
          }
        }
        if (!sent) controller.enqueue(encoder.encode('Mình chưa có câu trả lời phù hợp, bạn hỏi lại theo cách khác nhé.'))
        else if (finish && finish !== 'STOP') {
          // Câu trả lời bị dừng sớm (hết giới hạn độ dài, bộ lọc an toàn…) → nói rõ thay vì để câu cụt
          console.error('Gemini dừng sớm', finish)
          controller.enqueue(encoder.encode('\n\n(Câu trả lời bị ngắt giữa chừng, bạn hỏi lại giúp mình nhé.)'))
        }
      } catch {
        upstream.cancel().catch(() => undefined)
        controller.enqueue(encoder.encode(sent ? '\n\n(Câu trả lời bị ngắt giữa chừng, bạn hỏi lại giúp mình nhé.)' : 'Trợ lý phản hồi quá lâu, thử lại sau nhé.'))
      } finally {
        controller.close()
      }
    },
  })
  return new Response(stream, { status: 200, headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })
}
