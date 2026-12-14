// Chuyển file CSDL Excel của nhóm thành các file JSON trong src/data/.
//
// Cách chạy:  pnpm data:build "đường/dẫn/CSDL Trợ lý thực đơn dinh dưỡng.xlsx"
//
// Dinh dưỡng của món được TÍNH LẠI từ bảng cong_thuc × nguyen_lieu (không đọc
// cột công thức của Excel), nên file vẫn đúng khi mở bằng Google Sheets / LibreOffice.

import ExcelJS from 'exceljs'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const input = process.argv[2]
if (!input) {
  console.error('Thiếu đường dẫn file .xlsx.\nVí dụ: pnpm data:build "CSDL Trợ lý thực đơn dinh dưỡng.xlsx"')
  process.exit(1)
}

const outDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/data')
const NUTRIENTS = ['kcal', 'protein_g', 'carb_g', 'fat_g', 'chat_xo_g', 'duong_g', 'natri_mg', 'kali_mg']

const wb = new ExcelJS.Workbook()
await wb.xlsx.readFile(input)

/** Đọc một sheet thành mảng object theo dòng tiêu đề. Bỏ dòng trống. */
function readSheet(name) {
  const ws = wb.getWorksheet(name)
  if (!ws) throw new Error(`Không thấy sheet "${name}" trong file.`)
  const rows = []
  let header = []
  ws.eachRow({ includeEmpty: false }, (row, index) => {
    const values = row.values.slice(1).map(cellValue)
    if (index === 1) { header = values.map((v) => String(v ?? '').trim()); return }
    if (values.every((v) => v === null || v === '')) return
    rows.push(Object.fromEntries(header.map((key, i) => [key, values[i] ?? null])))
  })
  return rows
}

function cellValue(v) {
  if (v === undefined || v === null) return null
  if (typeof v === 'object') {
    if ('result' in v) return v.result ?? null // ô công thức: lấy kết quả đã lưu
    if ('richText' in v) return v.richText.map((t) => t.text).join('')
    if ('text' in v) return v.text
    if (v instanceof Date) return v.toISOString()
  }
  return typeof v === 'string' ? v.trim() : v
}

const list = (v) => (v ? String(v).split(',').map((s) => s.trim()).filter(Boolean) : [])
const num = (v) => (v === null || v === '' || Number.isNaN(Number(v)) ? 0 : Number(v))
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d

// ---- Danh mục ----
const allergens = readSheet('di_ung').map((r) => ({ code: r.ma, name: r.ten, examples: r.vi_du ?? '' }))
const conditions = readSheet('benh_ly').map((r) => ({ code: r['-'] ?? r.ma, name: r.ten, group: r.nhom ?? '' }))
const drugs = readSheet('thuoc').map((r) => ({ code: r.ma, name: r.ten, ingredients: r.hoat_chat ?? '', group: r.nhom ?? '' }))

// ---- Nguyên liệu ----
const ingredients = readSheet('nguyen_lieu').map((r) => ({
  code: r.ma_nl,
  name: r.ten,
  marketGroup: r.nhom_cho ?? '',
  allergens: list(r.ma_di_ung),
  tags: list(r.tags),
  per100g: Object.fromEntries(NUTRIENTS.map((n) => [n, num(r[`${n}_100g`])])),
  gramsPerUnit: r.g_moi_don_vi ? num(r.g_moi_don_vi) : null,
  buyUnit: r.don_vi_mua ?? null,
}))
const ingredientByCode = new Map(ingredients.map((i) => [i.code, i]))

// ---- Công thức → dinh dưỡng từng món ----
const recipeRows = readSheet('cong_thuc')
const problems = []
const recipesByDish = new Map()
for (const r of recipeRows) {
  if (!r.ma_mon || !r.ma_nl) continue
  if (!ingredientByCode.has(r.ma_nl)) problems.push(`cong_thuc: ${r.ma_mon} dùng nguyên liệu không tồn tại ${r.ma_nl}`)
  const items = recipesByDish.get(r.ma_mon) ?? []
  items.push({ ingredient: r.ma_nl, grams: num(r.so_luong_g) })
  recipesByDish.set(r.ma_mon, items)
}

const foods = readSheet('mon_an').map((r) => {
  const recipe = recipesByDish.get(r.ma_mon) ?? []
  if (!recipe.length) problems.push(`mon_an: ${r.ma_mon} (${r.ten_mon}) chưa có công thức`)
  const totals = Object.fromEntries(NUTRIENTS.map((n) => [n, 0]))
  const allergenSet = new Set()
  const tagSet = new Set(list(r.tags_mon))
  for (const { ingredient, grams } of recipe) {
    const ing = ingredientByCode.get(ingredient)
    if (!ing) continue
    for (const n of NUTRIENTS) totals[n] += (ing.per100g[n] * grams) / 100
    ing.allergens.forEach((a) => allergenSet.add(a))
    ing.tags.forEach((t) => tagSet.add(t))
  }
  return {
    code: r.ma_mon,
    name: r.ten_mon,
    categories: list(r.phan_loai),
    portionG: Math.round(recipe.reduce((s, x) => s + x.grams, 0)),
    nutrition: Object.fromEntries(NUTRIENTS.map((n) => [n, round(totals[n], n === 'kcal' || n.endsWith('_mg') ? 0 : 1)])),
    cookMinutes: num(r.thoi_gian_nau_phut) || null,
    allergens: [...allergenSet],
    tags: [...tagSet],
    image: r.link_anh || null,
    recipe,
  }
})

// ---- Quy tắc y khoa ----
const CONDITION = /^(?:(kcal|protein_g|carb_g|fat_g|chat_xo_g|duong_g|natri_mg|kali_mg)\s*(>=|<=|>|<)\s*(-?[\d.]+)|(tag|chua_di_ung)\s*=\s*([A-Za-z0-9_]+))$/
const TARGETS = ['benh', 'thuoc', 'di_ung', 'thai_san', 'cho_con_bu']
const rules = []
for (const r of readSheet('quy_tac')) {
  if (!r.ma_quy_tac) continue
  const m = CONDITION.exec(String(r.dieu_kien ?? '').trim())
  const level = num(r.muc_do)
  if (!m) { problems.push(`quy_tac: ${r.ma_quy_tac} có điều kiện không hợp lệ "${r.dieu_kien}"`); continue }
  if (!TARGETS.includes(r.doi_tuong_loai)) { problems.push(`quy_tac: ${r.ma_quy_tac} có doi_tuong_loai lạ "${r.doi_tuong_loai}"`); continue }
  if (![1, 2].includes(level)) { problems.push(`quy_tac: ${r.ma_quy_tac} có muc_do phải là 1 hoặc 2`); continue }
  rules.push({
    code: r.ma_quy_tac,
    targetType: r.doi_tuong_loai,
    target: String(r.doi_tuong_ma),
    when: m[1] ? { kind: 'metric', metric: m[1], op: m[2], value: Number(m[3]) } : { kind: m[4] === 'tag' ? 'tag' : 'allergen', value: m[5] },
    level,
    reason: r.giai_thich ?? '',
    source: r.nguon ?? '',
  })
}

// ---- Ghi file ----
await mkdir(outDir, { recursive: true })
const files = { foods, ingredients, allergens, conditions, drugs, rules }
for (const [name, data] of Object.entries(files)) {
  await writeFile(path.join(outDir, `${name}.json`), JSON.stringify(data, null, 1) + '\n')
}
console.log(Object.entries(files).map(([k, v]) => `${k}: ${v.length}`).join(' · '))
if (problems.length) {
  console.warn(`\n${problems.length} vấn đề trong file CSDL (đã bỏ qua dòng lỗi):`)
  problems.forEach((p) => console.warn(' - ' + p))
}
