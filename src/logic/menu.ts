// Thực đơn tuần: danh sách đi chợ và liên kết chia sẻ (không cần đăng nhập, không có máy chủ).

import type { Dish } from '../data'
import { COOKING_TAGS, DISH_CATEGORIES, INGREDIENT_TAGS, METRICS, METRIC_MAX, allergens, ingredientByCode } from '../data'

// ---------- Danh sách đi chợ ----------

export type ShoppingItem = { name: string; grams: number; amount: string }
export type ShoppingGroup = { group: string; items: ShoppingItem[] }

/** Định dạng số lượng mua: ưu tiên đơn vị mua (quả, bó…) nếu CSDL có, không thì g / kg. */
function formatAmount(grams: number, gramsPerUnit: number | null, buyUnit: string | null) {
  if (gramsPerUnit && buyUnit) return `${Math.max(1, Math.ceil(grams / gramsPerUnit))} ${buyUnit}`
  return grams >= 1000 ? `${(grams / 1000).toFixed(1).replace('.', ',')} kg` : `${Math.ceil(grams / 10) * 10} g`
}

/** Gộp nguyên liệu của tất cả món (mỗi lần xuất hiện = 1 khẩu phần), nhóm theo quầy chợ. */
export function shoppingList(dishesInMenu: Dish[]): ShoppingGroup[] {
  const totals = new Map<string, number>()
  for (const dish of dishesInMenu) {
    for (const { ingredient, grams } of dish.recipe) totals.set(ingredient, (totals.get(ingredient) ?? 0) + grams)
  }
  const groups = new Map<string, ShoppingItem[]>()
  for (const [code, grams] of totals) {
    const ing = ingredientByCode.get(code)
    if (!ing) continue
    const group = ing.marketGroup || 'Khác'
    const items = groups.get(group) ?? []
    items.push({ name: ing.name, grams, amount: formatAmount(grams, ing.gramsPerUnit, ing.buyUnit) })
    groups.set(group, items)
  }
  return [...groups]
    .map(([group, items]) => ({ group, items: items.sort((a, b) => a.name.localeCompare(b.name, 'vi')) }))
    .sort((a, b) => a.group.localeCompare(b.group, 'vi'))
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export type PrintableDay = { label: string; meals: { slot: string; name: string; kcal: number }[] }

/** Mở trang in danh sách đi chợ; người dùng chọn "Lưu dưới dạng PDF" trong hộp thoại in. */
export function printShoppingList(title: string, days: PrintableDay[], groups: ShoppingGroup[]) {
  const win = window.open('', '_blank')
  if (!win) return false
  const menuRows = days.map((d) => `<tr><th>${escapeHtml(d.label)}</th><td>${d.meals.map((m) => `${escapeHtml(m.slot)}: ${escapeHtml(m.name)} <small>(${m.kcal} kcal)</small>`).join('<br>')}</td><td class="num">${d.meals.reduce((s, m) => s + m.kcal, 0).toLocaleString('vi-VN')} kcal</td></tr>`).join('')
  const groupHtml = groups.map((g) => `<section><h3>${escapeHtml(g.group)}</h3><ul>${g.items.map((i) => `<li><span class="box"></span>${escapeHtml(i.name)}<b>${escapeHtml(i.amount)}</b></li>`).join('')}</ul></section>`).join('')
  win.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
    body{font:14px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif;color:#1f2a24;margin:32px}
    h1{font-size:22px;margin:0 0 4px}p.sub{color:#66736b;margin:0 0 20px}
    h2{font-size:16px;margin:24px 0 8px;border-bottom:2px solid #328963;padding-bottom:4px}
    table{width:100%;border-collapse:collapse}th,td{text-align:left;vertical-align:top;padding:6px 8px;border-bottom:1px solid #e3e8e5}th{width:90px}td.num{text-align:right;white-space:nowrap}small{color:#7a857f}
    .groups{columns:2;column-gap:32px}section{break-inside:avoid;margin-bottom:14px}h3{font-size:14px;margin:0 0 6px;color:#328963}
    ul{list-style:none;margin:0;padding:0}li{display:flex;gap:8px;align-items:center;padding:3px 0;border-bottom:1px dotted #dfe5e1}li b{margin-left:auto;font-weight:600}
    .box{width:11px;height:11px;border:1.5px solid #8a968f;border-radius:2px;flex:none}
    @media print{body{margin:12mm}button{display:none}}
  </style></head><body>
    <h1>${escapeHtml(title)}</h1><p class="sub">Số lượng tính cho 1 khẩu phần mỗi bữa, làm tròn lên. NutriMate</p>
    <h2>Thực đơn</h2><table>${menuRows}</table>
    <h2>Danh sách đi chợ</h2><div class="groups">${groupHtml}</div>
    <script>window.onload=()=>setTimeout(()=>window.print(),200)</script>
  </body></html>`)
  win.document.close()
  return true
}

// ---------- Liên kết chia sẻ ----------
// Chứa mã món theo ngày (VD M001). Món tự tạo (M9xxx) gửi kèm tên, dinh dưỡng, nhóm dị ứng của món
// để người nhận xem và được cảnh báo đúng. Không chứa hồ sơ sức khỏe hay dị ứng của người gửi.

/** Món tự tạo gửi kèm liên kết (không có công thức, ảnh). */
export type SharedDish = Pick<Dish, 'code' | 'name' | 'categories' | 'portionG' | 'nutrition' | 'allergens' | 'tags'>
/** dishes: mã món theo thứ tự ô (sáng, phụ, trưa, phụ, tối); bữa nhiều món nối bằng "+"; '' = ô trống. */
export type SharedMenu = { title: string; days: { label: string; dishes: string[] }[]; custom?: SharedDish[] }

const toBase64Url = (text: string) => {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  bytes.forEach((b) => { bin += String.fromCharCode(b) })
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const fromBase64Url = (code: string) => {
  const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'))
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

export const SHARE_PARAM = 'thucdon'

export function encodeShare(menu: SharedMenu) {
  // Dạng gọn: "tiêu đề|Th 2:M001.M038.M054|Th 3:…"
  const parts = [menu.title, ...menu.days.map((d) => `${d.label}:${d.dishes.join('.')}`)]
  if (menu.custom?.length) parts.push(`~${JSON.stringify(menu.custom.map((d) => [d.code, d.name, d.categories, METRICS.map((m) => d.nutrition[m]), d.allergens, d.tags, d.portionG]))}`)
  return toBase64Url(parts.join('|'))
}

export function decodeShare(code: string, validCodes: Set<string>): SharedMenu | null {
  try {
    const [title, ...all] = fromBase64Url(code).split('|')
    const customPart = all.find((p) => p.startsWith('~'))
    const custom = customPart ? parseCustom(customPart.slice(1)) : []
    custom.forEach((d) => validCodes.add(d.code))
    const rest = all.filter((p) => !p.startsWith('~'))
    const days = rest.slice(0, 7).map((part) => {
      const [label, list = ''] = part.split(':')
      return { label: label.slice(0, 20), dishes: list.split('.').slice(0, 8).map((entry) => entry.split('+').slice(0, 8).filter((c) => validCodes.has(c)).join('+')) }
    })
    return days.length ? { title: (title || 'Thực đơn').slice(0, 80), days, ...(custom.length ? { custom } : {}) } : null
  } catch {
    return null
  }
}

const KNOWN_TAGS = new Set([...Object.keys(INGREDIENT_TAGS), ...Object.keys(COOKING_TAGS)])
const KNOWN_CATEGORIES = new Set([...DISH_CATEGORIES, 'Giàu đạm', 'Ít calo'])
/** Đọc món tự tạo trong liên kết: dữ liệu từ người khác nên lọc kỹ từng trường. */
function parseCustom(text: string): SharedDish[] {
  const raw = JSON.parse(text) as unknown
  if (!Array.isArray(raw)) return []
  const known = new Set(allergens.map((a) => a.code))
  return raw.slice(0, 35).flatMap((item) => {
    if (!Array.isArray(item)) return []
    const [code, name, cats, values, alls, tags, portion] = item as unknown[]
    if (typeof code !== 'string' || !/^M9\d{3}$/.test(code) || typeof name !== 'string' || !name.trim() || !Array.isArray(values)) return []
    const nutrition = Object.fromEntries(METRICS.map((m, i) => {
      const v = Number(values[i])
      return [m, Number.isFinite(v) ? Math.min(Math.max(v, 0), METRIC_MAX[m] * 20) : 0]
    })) as Dish['nutrition']
    const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
    return [{
      code,
      name: name.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 80),
      categories: strings(cats).filter((c) => KNOWN_CATEGORIES.has(c)),
      portionG: Math.min(Math.max(Number(portion) || 0, 0), 5000),
      nutrition,
      allergens: strings(alls).filter((a) => known.has(a)),
      tags: strings(tags).filter((t) => KNOWN_TAGS.has(t)),
    }]
  })
}

export function shareUrl(menu: SharedMenu) {
  const url = new URL(window.location.href)
  url.hash = ''
  url.search = ''
  url.searchParams.set(SHARE_PARAM, encodeShare(menu))
  return url.toString()
}
