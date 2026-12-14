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

export const dishes = foodsJson as Dish[]
export const ingredients = ingredientsJson as Ingredient[]
export const allergens = allergensJson as Allergen[]
export const conditions = conditionsJson as Condition[]
export const drugs = drugsJson as Drug[]
export const rules = rulesJson as Rule[]

export const ingredientByCode = new Map(ingredients.map((i) => [i.code, i]))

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
