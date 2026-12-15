// Cơ sở dữ liệu của app (đã chuyển sẵn từ file CSDL Excel của nhóm).
// Thêm / sửa món, nguyên liệu, quy tắc trực tiếp trong các file .json ở thư mục này.
// Lưu ý: `nutrition` của món = tổng các nguyên liệu trong `recipe` (per100g × grams / 100).

import foodsJson from './foods.json'
import ingredientsJson from './ingredients.json'
import allergensJson from './allergens.json'
import conditionsJson from './conditions.json'
import drugsJson from './drugs.json'
import rulesJson from './rules.json'

export type Metric = 'kcal' | 'protein_g' | 'carb_g' | 'fat_g' | 'chat_xo_g' | 'duong_g' | 'natri_mg' | 'kali_mg'

export type Dish = {
  code: string
  name: string
  categories: string[]
  portionG: number
  nutrition: Record<Metric, number>
  cookMinutes: number | null
  allergens: string[]
  tags: string[]
  image: string | null
  recipe: { ingredient: string; grams: number }[]
}

export type Ingredient = {
  code: string
  name: string
  marketGroup: string
  allergens: string[]
  tags: string[]
  per100g: Record<Metric, number>
  gramsPerUnit: number | null
  buyUnit: string | null
}

export type Rule = {
  code: string
  targetType: 'benh' | 'thuoc' | 'di_ung' | 'thai_san' | 'cho_con_bu'
  target: string
  when:
    | { kind: 'metric'; metric: Metric; op: '>' | '>=' | '<' | '<='; value: number }
    | { kind: 'tag' | 'allergen'; value: string }
  level: 1 | 2
  reason: string
  source: string
}

export type Allergen = { code: string; name: string; examples: string }
export type Condition = { code: string; name: string; group: string }
export type Drug = { code: string; name: string; ingredients: string; group: string }

/** Món và nguyên liệu: CSDL gốc + của người dùng (nạp từ máy bằng setUserCatalog). */
export const dishes: Dish[] = [...(foodsJson as Dish[])]
export const ingredients: Ingredient[] = [...(ingredientsJson as Ingredient[])]
const BUILTIN_DISHES = dishes.length
const BUILTIN_INGREDIENTS = ingredients.length
export const allergens = allergensJson as Allergen[]
export const conditions = conditionsJson as Condition[]
export const drugs = drugsJson as Drug[]
export const rules = rulesJson as Rule[]

export const ingredientByCode = new Map(ingredients.map((i) => [i.code, i]))

// ---------- Món / nguyên liệu do người dùng tạo ----------

export const METRICS: Metric[] = ['kcal', 'protein_g', 'carb_g', 'fat_g', 'chat_xo_g', 'duong_g', 'natri_mg', 'kali_mg']
export const METRIC_LABEL: Record<Metric, string> = { kcal: 'Calo (kcal)', protein_g: 'Đạm (g)', carb_g: 'Tinh bột (g)', fat_g: 'Béo (g)', chat_xo_g: 'Chất xơ (g)', duong_g: 'Đường (g)', natri_mg: 'Natri (mg)', kali_mg: 'Kali (mg)' }
/** Giới hạn hợp lý cho 100 g nguyên liệu (dùng để kiểm tra số người dùng hoặc Gemini nhập). */
export const METRIC_MAX: Record<Metric, number> = { kcal: 900, protein_g: 100, carb_g: 100, fat_g: 100, chat_xo_g: 100, duong_g: 100, natri_mg: 40000, kali_mg: 10000 }
export const DISH_CATEGORIES = ['Thịt heo', 'Thịt bò', 'Thịt gà', 'Thịt vịt', 'Chim & gia cầm khác', 'Cá & hải sản', 'Trứng & sữa', 'Rau củ', 'Ngũ cốc', 'Trái cây', 'Thuần chay']
export const MARKET_GROUPS = ['Thịt cá', 'Rau củ', 'Trái cây', 'Ngũ cốc', 'Trứng sữa', 'Đậu hạt', 'Gia vị', 'Đồ uống']
/** Nhãn của nguyên liệu mà Rule Engine dùng (bệnh lý, thuốc, thai sản). */
export const INGREDIENT_TAGS: Record<string, string> = {
  thit_do: 'Thịt đỏ', noi_tang: 'Nội tạng', nhieu_purin: 'Nhiều purin', nhieu_natri: 'Nhiều natri (mặn)', nhieu_duong: 'Nhiều đường',
  giau_kali: 'Giàu kali', giau_oxalat: 'Giàu oxalat', giau_vitamin_k: 'Giàu vitamin K', giau_lactose: 'Có lactose', giau_histamin: 'Giàu histamin',
  len_men: 'Lên men', cay: 'Cay', buoi: 'Bưởi', rau_ngot: 'Rau ngót', nhieu_fodmap: 'Nhiều FODMAP', omega3: 'Giàu omega-3', ngu_coc_nguyen_hat: 'Ngũ cốc nguyên hạt',
}
/** Cách chế biến cả món (không suy ra từ nguyên liệu được). */
export const COOKING_TAGS: Record<string, string> = { nuong: 'Nướng', chien_ran: 'Chiên rán', song_tai: 'Sống / tái', co_con: 'Có rượu bia' }

export const isUserDish = (code: string) => /^M9\d{3}$/.test(code)
export const isUserIngredient = (code: string) => /^NL9\d{3}$/.test(code)
export const nextCode = (prefix: 'M' | 'NL', used: string[]) => {
  const max = Math.max(9000, ...used.filter((c) => c.startsWith(`${prefix}9`)).map((c) => Number(c.slice(prefix.length))))
  if (max >= 9999) throw new Error('Đã đạt giới hạn 999 mục tự tạo.')
  return `${prefix}${max + 1}`
}

/** Dinh dưỡng, dị ứng, nhãn của món = tổng hợp từ nguyên liệu (giống cách tính món gốc). */
export function deriveDish(recipe: Dish['recipe'], cookingTags: string[], lookup: (code: string) => Ingredient | undefined = (c) => ingredientByCode.get(c)) {
  const nutrition = Object.fromEntries(METRICS.map((m) => [m, 0])) as Record<Metric, number>
  const allergenSet = new Set<string>()
  const tagSet = new Set<string>(cookingTags)
  let portionG = 0
  for (const { ingredient, grams } of recipe) {
    const ing = lookup(ingredient)
    if (!ing) continue
    portionG += grams
    for (const m of METRICS) nutrition[m] += (ing.per100g[m] ?? 0) * grams / 100
    ing.allergens.forEach((a) => allergenSet.add(a))
    ing.tags.forEach((t) => tagSet.add(t))
  }
  for (const m of METRICS) nutrition[m] = m === 'kcal' || m.endsWith('_mg') ? Math.round(nutrition[m]) : Math.round(nutrition[m] * 10) / 10
  return { nutrition, allergens: [...allergenSet], tags: [...tagSet], portionG }
}

/** Nhóm tự động như món gốc: "Giàu đạm" từ 20 g đạm/phần, "Ít calo" từ 250 kcal/phần trở xuống. */
export const autoCategories = (n: Record<Metric, number>) => [...(n.protein_g >= 20 ? ['Giàu đạm'] : []), ...(n.kcal <= 250 ? ['Ít calo'] : [])]

/** Gộp món / nguyên liệu của người dùng vào danh sách chung (thay bản trước đó). */
export function setUserCatalog(userDishes: Dish[], userIngredients: Ingredient[]) {
  ingredients.splice(BUILTIN_INGREDIENTS, ingredients.length - BUILTIN_INGREDIENTS, ...userIngredients)
  ingredientByCode.clear()
  ingredients.forEach((i) => ingredientByCode.set(i.code, i))
  dishes.splice(BUILTIN_DISHES, dishes.length - BUILTIN_DISHES, ...userDishes)
}

/** Tìm mã thuốc từ chữ người dùng gõ tự do (VD "đang uống warfarin, metformin"). */
export function drugCodesFromText(text: string) {
  const t = text.toLowerCase()
  if (!t.trim()) return []
  return drugs
    .filter((d) => [d.code, d.name, ...d.ingredients.split(',')].some((k) => {
      const key = k.trim().toLowerCase()
      return key.length >= 3 && t.includes(key)
    }))
    .map((d) => d.code)
}
