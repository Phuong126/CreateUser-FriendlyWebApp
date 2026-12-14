// Các công thức dinh dưỡng theo bản đặc tả của nhóm.

export type Sex = 'Nam' | 'Nữ'
export type GoalType = 'Giảm cân' | 'Tăng cân' | 'Giữ cân'

/** Hệ số vận động (PAL) */
export const ACTIVITY_LEVELS = [
  { label: 'Ít vận động', pal: 1.2 },
  { label: 'Vận động nhẹ', pal: 1.375 },
  { label: 'Vận động vừa', pal: 1.55 },
  { label: 'Vận động nhiều', pal: 1.725 },
  { label: 'Vận động rất nhiều', pal: 1.9 },
] as const

export const palOf = (label: string) => ACTIVITY_LEVELS.find((a) => a.label === label)?.pal ?? 1.2

export const WEIGHT_RANGE = { min: 20, max: 250 } // kg
export const HEIGHT_RANGE = { min: 50, max: 250 } // cm

export const isValidWeight = (kg: number) => kg >= WEIGHT_RANGE.min && kg <= WEIGHT_RANGE.max
export const isValidHeight = (cm: number) => cm >= HEIGHT_RANGE.min && cm <= HEIGHT_RANGE.max

/** BMI và phân loại theo chuẩn châu Á (IDI & WPRO). */
export function bmiAsian(heightCm: number, weightKg: number) {
  if (!isValidHeight(heightCm) || !isValidWeight(weightKg)) return null
  const value = weightKg / (heightCm / 100) ** 2
  const label =
    value < 18.5 ? 'Thiếu cân' : value < 23 ? 'Bình thường' : value < 25 ? 'Thừa cân' : value < 30 ? 'Béo phì độ I' : 'Béo phì độ II'
  return { value, label }
}

export function ageFrom(birthIso: string, today = new Date()) {
  const birth = new Date(birthIso)
  if (Number.isNaN(birth.getTime())) return null
  let age = today.getFullYear() - birth.getFullYear()
  const m = today.getMonth() - birth.getMonth()
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--
  return age
}

/** BMR theo Mifflin-St Jeor (kcal/ngày). */
export function bmr(sex: Sex, weightKg: number, heightCm: number, age: number) {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'Nam' ? 5 : -161)
}

/** Tổng năng lượng tiêu hao mỗi ngày. */
export const tdee = (bmrValue: number, pal: number) => bmrValue * pal

export const KCAL_PER_KG = 7700
export const MIN_KCAL = { Nữ: 1200, Nam: 1500 } as const

const vn = (n: number, digits = 0) => n.toLocaleString('vi-VN', { minimumFractionDigits: digits, maximumFractionDigits: digits })

export type GoalPlan = {
  dailyKcal: number
  kgPerWeek: number
  /** 'block' = không cho lưu lộ trình; 'warn' = cảnh báo; 'ok' = hợp lý */
  status: 'ok' | 'warn' | 'block'
  message: string
}

/**
 * Module Lộ trình (Goal Setter).
 * @param kg  số kg muốn thay đổi (X), luôn dương
 * @param days số ngày thực hiện (Y)
 */
export function planGoal(goal: GoalType, tdeeValue: number, sex: Sex, kg: number, days: number): GoalPlan {
  if (goal === 'Giữ cân' || kg <= 0) {
    return { dailyKcal: Math.round(tdeeValue), kgPerWeek: 0, status: 'ok', message: `Giữ quanh ${vn(tdeeValue * 0.95)}–${vn(tdeeValue * 1.05)} kcal/ngày.` }
  }
  if (days <= 0) return { dailyKcal: Math.round(tdeeValue), kgPerWeek: 0, status: 'block', message: 'Số ngày thực hiện phải lớn hơn 0.' }

  const delta = (kg * KCAL_PER_KG) / days
  const kgPerWeek = (kg / days) * 7

  if (goal === 'Giảm cân') {
    const dailyKcal = Math.round(tdeeValue - delta)
    if (dailyKcal < MIN_KCAL[sex]) {
      return { dailyKcal, kgPerWeek, status: 'block', message: `Mức ${vn(dailyKcal)} kcal/ngày thấp hơn ngưỡng an toàn ${vn(MIN_KCAL[sex])} kcal. Hãy kéo dài thời gian hoặc giảm số kg.` }
    }
    if (kgPerWeek > 1) {
      return { dailyKcal, kgPerWeek, status: 'warn', message: `Giảm ${vn(kgPerWeek, 1)} kg/tuần là quá nhanh (khuyến nghị ≤ 1 kg/tuần). Nên điều chỉnh lại lộ trình.` }
    }
    return { dailyKcal, kgPerWeek, status: 'ok', message: `Nạp khoảng ${vn(dailyKcal)} kcal/ngày để giảm ${vn(kgPerWeek, 2)} kg/tuần.` }
  }

  const dailyKcal = Math.round(tdeeValue + delta)
  if (kgPerWeek > 0.5) {
    return { dailyKcal, kgPerWeek, status: 'warn', message: `Tăng ${vn(kgPerWeek, 1)} kg/tuần là quá nhanh, dễ tích mỡ và quá tải tiêu hóa. Khuyến nghị 0,25–0,5 kg/tuần.` }
  }
  return { dailyKcal, kgPerWeek, status: 'ok', message: `Nạp khoảng ${vn(dailyKcal)} kcal/ngày để tăng ${vn(kgPerWeek, 2)} kg/tuần.` }
}
