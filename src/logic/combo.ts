// Gợi ý combo cho một bữa: món chính (+ cơm, canh/rau) + tráng miệng trái cây hoặc sữa chua.
// Chạy hoàn toàn trên máy; chỉ dùng món đã qua Rule Engine (người gọi truyền vào mức an toàn).
import type { Dish } from '../data'

export type Role = 'fruit' | 'yogurt' | 'sweet' | 'drink' | 'staple' | 'soup' | 'veg' | 'onedish' | 'protein' | 'other'
export type DessertKind = 'fruit' | 'yogurt' | 'any' | null
export type ComboItem = { code: string; name: string; kcal: number; protein: number; level: 1 | 2 | 3; role: Role }
export type Combo = { items: ComboItem[]; kcal: number; protein: number; style: 'cơm' | 'một món' }

const ONE_DISH = /^(phở|bún|cơm tấm|cơm gà|cơm chiên|mì|hủ tiếu|bánh mì|bánh cuốn|xôi|cháo|miến|yến mạch|gỏi cuốn|salad)/i
const BREAKFAST = /^(phở|bún|bánh mì|bánh cuốn|xôi|cháo|miến|yến mạch|hủ tiếu|gỏi cuốn|trứng)/i

/** Vai trò của món trong một bữa, suy ra từ tên và nhóm thực phẩm. */
export function roleOf(dish: Pick<Dish, 'name' | 'categories' | 'nutrition'>): Role {
  const name = dish.name.trim()
  const lower = name.toLowerCase()
  if (lower.startsWith('sữa chua')) return 'yogurt'
  if (/^(chè|sinh tố)/.test(lower)) return 'sweet'
  if (/^(sữa|nước)/.test(lower)) return 'drink'
  if (dish.categories.includes('Trái cây')) return 'fruit'
  if (/^cơm (gạo lứt|trắng)/.test(lower)) return 'staple'
  if (lower.startsWith('canh')) return 'soup'
  if (ONE_DISH.test(lower)) return 'onedish'
  if (dish.categories.includes('Rau củ') && dish.nutrition.kcal < 200 && !/thịt|bò|gà|tôm|cá|trứng|mực/.test(lower)) return 'veg'
  if (dish.nutrition.protein_g >= 12 || dish.categories.includes('Giàu đạm')) return 'protein'
  return 'other'
}

/** Đọc loại tráng miệng từ câu (đã bỏ dấu). Không nhắc gì → null. */
export function dessertFrom(folded: string): DessertKind {
  if (/sua chua|yaourt|yogurt/.test(folded)) return 'yogurt'
  if (/trai cay|hoa qua|\bqua chin\b|\bfruit\b/.test(folded)) return 'fruit'
  if (/trang mieng|combo|mam com|day du/.test(folded)) return 'any'
  return null
}

/** Tỉ lệ calo của bữa sáng, trưa, tối trong ngày. */
export const MEAL_SHARE = [0.27, 0.38, 0.35] as const

const pickNear = <T extends { kcal: number }>(list: T[], target: number, random: () => number): T | undefined => {
  if (!list.length) return undefined
  const ranked = [...list].sort((a, b) => Math.abs(a.kcal - target) - Math.abs(b.kcal - target))
  const top = ranked.slice(0, Math.min(3, ranked.length))
  return top[Math.floor(random() * top.length)]
}

export function buildCombo(opts: {
  pool: ComboItem[]
  meal: 0 | 1 | 2
  budget: number
  dessert: DessertKind
  exclude?: Set<string>
  random?: () => number
}): Combo | null {
  const random = opts.random ?? Math.random
  const exclude = opts.exclude ?? new Set<string>()
  const usable = opts.pool.filter((d) => d.level !== 1 && !exclude.has(d.code))
  // Ưu tiên món an toàn; nhóm nào không có món an toàn mới dùng món "cần lưu ý"
  const byRole = (...roles: Role[]) => {
    const all = usable.filter((d) => roles.includes(d.role))
    const safe = all.filter((d) => d.level === 3)
    return safe.length ? safe : all
  }
  const dessertList = opts.dessert === 'fruit' ? byRole('fruit') : opts.dessert === 'yogurt' ? byRole('yogurt') : opts.dessert === 'any' ? byRole('fruit', 'yogurt') : []
  const dessert = dessertList.length ? dessertList[Math.floor(random() * dessertList.length)] : undefined
  let left = opts.budget - (dessert?.kcal ?? 0)
  const items: ComboItem[] = []
  let style: Combo['style'] = 'một món'

  if (opts.meal === 0) {
    const main = pickNear(byRole('onedish', 'protein').filter((d) => BREAKFAST.test(d.name)), left, random)
    if (!main) return null
    items.push(main)
  } else {
    style = 'cơm'
    const staples = byRole('staple') // cơm trắng, cơm gạo lứt
    const staple = staples[Math.floor(random() * staples.length)]
    const side = pickNear(byRole(random() < 0.5 ? 'soup' : 'veg'), 120, random) ?? pickNear(byRole('soup', 'veg'), 120, random)
    if (staple) { items.push(staple); left -= staple.kcal }
    if (side) left -= side.kcal
    const main = pickNear(byRole('protein').filter((d) => !ONE_DISH.test(d.name)), Math.max(left, 150), random)
    if (!main) return null
    items.push(main)
    if (side) items.push(side)
  }
  if (dessert) items.push(dessert)
  return {
    items,
    kcal: Math.round(items.reduce((s, d) => s + d.kcal, 0)),
    protein: Math.round(items.reduce((s, d) => s + d.protein, 0)),
    style,
  }
}
