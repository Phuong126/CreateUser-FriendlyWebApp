// Rule Engine y khoa: chạy hoàn toàn trên trình duyệt, không gửi hồ sơ đi đâu.

import type { Dish, Rule } from '../data'
import { rules as allRules } from '../data'

/** Hồ sơ đã chuyển sang mã (code) để đối chiếu với quy tắc. */
export type HealthProfile = {
  conditions: string[] // mã bệnh, VD 'CHA'
  allergens: string[] // mã dị ứng, VD 'DAU_PHONG'
  drugs: string[] // mã thuốc, VD 'WARFARIN'
  pregnancyWeek?: number // 1–40 nếu đang mang thai
  postpartumMonth?: number // 0–24 nếu sau sinh / cho con bú
}

/** 1 = Đỏ (chặn), 2 = Vàng cam (cảnh báo), 3 = Xanh (an toàn) */
export type SafetyLevel = 1 | 2 | 3

export type Warning = { rule: string; level: 1 | 2; reason: string }
export type SafetyResult = { level: SafetyLevel; warnings: Warning[] }

const inRange = (value: number | undefined, range: string) => {
  if (value === undefined) return false
  const [lo, hi] = range.split('-').map(Number)
  return value >= lo && value <= (Number.isNaN(hi) ? lo : hi)
}

function appliesTo(rule: Rule, p: HealthProfile) {
  switch (rule.targetType) {
    case 'benh': return p.conditions.includes(rule.target)
    case 'di_ung': return p.allergens.includes(rule.target)
    case 'thuoc': return p.drugs.includes(rule.target)
    case 'thai_san': return inRange(p.pregnancyWeek, rule.target)
    case 'cho_con_bu': return inRange(p.postpartumMonth, rule.target)
  }
}

function matches(rule: Rule, dish: Dish) {
  const w = rule.when
  if (w.kind !== 'metric') return w.kind === 'tag' ? dish.tags.includes(w.value) : dish.allergens.includes(w.value)
  const v = dish.nutrition[w.metric]
  switch (w.op) {
    case '>': return v > w.value
    case '>=': return v >= w.value
    case '<': return v < w.value
    case '<=': return v <= w.value
  }
}

export function checkDish(dish: Dish, profile: HealthProfile, rules: Rule[] = allRules): SafetyResult {
  const warnings: Warning[] = []
  for (const rule of rules) {
    if (appliesTo(rule, profile) && matches(rule, dish)) warnings.push({ rule: rule.code, level: rule.level, reason: rule.reason })
  }
  warnings.sort((a, b) => a.level - b.level)
  const level: SafetyLevel = warnings.length ? warnings[0].level : 3
  return { level, warnings }
}
