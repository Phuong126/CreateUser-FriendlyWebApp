// Gọi backend chatbot. Khi web deploy trên Vercel, API nằm cùng địa chỉ tại /api/chat
// (file api/chat.ts ở thư mục gốc, code trong server/api/chat.ts).

/**
 * Địa chỉ backend chat:
 * - Mặc định '/api/chat' (cùng địa chỉ với web trên Vercel).
 * - Bản xem trước / publish trong Figma Make không có backend → báo "chưa kết nối".
 * - Chạy trên máy: đặt VITE_CHAT_API_URL=http://localhost:8787/api/chat trong .env.local.
 */
const onFigma = typeof window !== 'undefined' && /(^|\.)figma\.(site|com)$|figmaiframepreview/.test(window.location.hostname)
const CHAT_API_URL: string = import.meta.env.VITE_CHAT_API_URL || (onFigma ? '' : '/api/chat')

export type ChatTurn = { role: 'user' | 'model'; text: string }

/** Chỉ gửi những gì trợ lý cần — không kèm tên, tuổi, số điện thoại. */
/** dishes: món trong CSDL đã lọc theo hồ sơ, dạng "M001|Phở bò|455|34|an toàn" — Gemini chỉ gợi ý từ đây. */
export type ChatContext = { allergies?: string[]; conditions?: string[]; dayKcal?: number; targetKcal?: number; dayProtein?: number; targetProtein?: number; bmi?: number; dishes?: string[]; diets?: string[] }

export const chatAvailable = () => Boolean(CHAT_API_URL)

/** Gửi câu hỏi và nhận câu trả lời dần dần: `onText` được gọi với toàn bộ chữ đã nhận tới lúc đó. */
export async function askNutri(history: ChatTurn[], context: ChatContext, onText?: (soFar: string) => void): Promise<string> {
  if (!CHAT_API_URL) throw new Error('Trợ lý chưa được kết nối với máy chủ.')
  const res = await fetch(CHAT_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: history.slice(-12).map((t) => ({ role: t.role, text: t.text.slice(0, 1000) })), context }),
  })
  if (!res.ok || !res.body || !(res.headers.get('content-type') ?? '').startsWith('text/plain')) {
    const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string }
    if (res.ok && data.reply) return data.reply
    throw new Error(data.error || 'Không kết nối được trợ lý, thử lại sau nhé.')
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let text = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    text += value
    onText?.(text)
  }
  return text.trim()
}

// ---------- Nhờ Gemini điền nguyên liệu / tạo món ----------

export type AiIngredient = { name: string; marketGroup: string; per100g: Record<string, number>; allergens: string[]; tags: string[] }
export type AiDish = { name: string; categories: string[]; cookMinutes: number; cooking: string[]; recipe: { code: string; name: string; grams: number }[]; newIngredients: AiIngredient[] }

async function askTask<T>(payload: object): Promise<T> {
  if (!CHAT_API_URL) throw new Error('Trợ lý AI chưa được kết nối với máy chủ.')
  if (!navigator.onLine) throw new Error('Bạn đang offline. Cần có mạng để nhờ Gemini.')
  const res = await fetch(CHAT_API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
  const data = (await res.json().catch(() => ({}))) as T & { error?: string }
  if (!res.ok) throw new Error(data.error || 'Không kết nối được trợ lý, thử lại sau nhé.')
  return data
}

/** Gemini điền dinh dưỡng / 100 g, nhóm dị ứng và nhãn cho một nguyên liệu. */
export const aiIngredient = (name: string) => askTask<{ ingredient: AiIngredient }>({ task: 'ingredient', name: name.slice(0, 80) }).then((d) => d.ingredient)

/** Gemini tạo công thức một phần ăn; ưu tiên nguyên liệu có sẵn (danh sách "mã|tên"). */
export const aiDish = (request: string, ingredients: string[]) => askTask<{ dish: AiDish }>({ task: 'dish', request: request.slice(0, 300), ingredients }).then((d) => d.dish)
