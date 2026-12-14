// Gọi backend chatbot (thư mục server/). Bản publish trên figma.site chỉ là web tĩnh,
// nên backend được deploy riêng và địa chỉ của nó đặt ở CHAT_API_URL bên dưới.

/**
 * Địa chỉ backend chat. Sau khi deploy server/ (ví dụ lên Vercel), dán địa chỉ vào đây,
 * ví dụ 'https://nutrimate-server.vercel.app/api/chat'.
 * Có thể ghi đè bằng biến môi trường VITE_CHAT_API_URL khi chạy trên máy.
 */
const CHAT_API_URL: string = import.meta.env.VITE_CHAT_API_URL || ''

export type ChatTurn = { role: 'user' | 'model'; text: string }

/** Chỉ gửi những gì trợ lý cần — không kèm tên, tuổi, số điện thoại. */
export type ChatContext = { allergies?: string[]; conditions?: string[]; dayKcal?: number; targetKcal?: number }

export const chatAvailable = () => Boolean(CHAT_API_URL)

export async function askNutri(history: ChatTurn[], context: ChatContext): Promise<string> {
  if (!CHAT_API_URL) throw new Error('Trợ lý chưa được kết nối với máy chủ.')
  const res = await fetch(CHAT_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: history.slice(-12).map((t) => ({ role: t.role, text: t.text.slice(0, 1000) })), context }),
  })
  const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string }
  if (!res.ok || !data.reply) throw new Error(data.error || 'Không kết nối được trợ lý, thử lại sau nhé.')
  return data.reply
}
