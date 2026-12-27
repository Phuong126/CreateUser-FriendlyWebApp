// So khớp tiếng Việt có dấu / không dấu: "bun bo hue" tìm ra "Bún bò Huế", "ga" ra "Gà", "dau phu" ra "Đậu phụ".

/** Chữ thường, bỏ dấu thanh và dấu mũ, đ → d, gộp khoảng trắng. */
export const foldVi = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim()

const wordsOf = (s: string) => s.toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter(Boolean)

/** Mỗi từ tìm phải là đầu của một từ trong văn bản (không dấu: "ga" khớp "gà", "gạo"). */
const allPrefix = (query: string[], text: string[]) => query.every((q) => text.some((w) => w.startsWith(q)))

/**
 * Điểm khớp: 0 = không khớp; cao hơn = khớp tốt hơn.
 * Tên món khớp > chỉ nguyên liệu / nhóm khớp; gõ đúng dấu được cộng thêm điểm.
 */
export function searchScore(query: string, name: string, ...extra: (string | undefined)[]) {
  const raw = wordsOf(query)
  if (!raw.length) return 1
  const q = raw.map(foldVi)
  const nameWords = wordsOf(name)
  const nameFold = nameWords.map(foldVi)
  const extraWords = wordsOf(extra.filter(Boolean).join(' '))
  // Gõ có dấu ("gà") thì chỉ nhận chữ đúng dấu ("gà", không nhận "gạo"); gõ không dấu thì nhận mọi dấu
  if (raw.some((w, i) => w !== q[i])) {
    if (allPrefix(raw, nameWords)) return foldVi(name).startsWith(q.join(' ')) ? 15 : 13
    return allPrefix(raw, [...nameWords, ...extraWords]) ? 4 : 0
  }
  if (allPrefix(q, nameFold)) {
    return foldVi(name).startsWith(q.join(' ')) ? 12 : 10 // tên bắt đầu bằng câu tìm được xếp trước
  }
  if (allPrefix(q, [...nameFold, ...extraWords.map(foldVi)])) return 3
  return 0
}

export const matchesSearch = (query: string, name: string, ...extra: (string | undefined)[]) => searchScore(query, name, ...extra) > 0
