// Luật ăn uống theo chế độ ăn chay và tôn giáo. Chạy trên máy cùng Rule Engine.
// Nguồn gốc nguyên liệu suy ra từ TÊN nguyên liệu (áp dụng được cho cả nguyên liệu người dùng tự tạo).
import type { Dish, Ingredient } from '../data'
import type { Warning } from './ruleEngine'
import { isLastLunarDay, toLunar } from './lunar'

/** Nguồn gốc / thành phần cần biết để xét luật ăn uống. */
export type Source =
  | 'heo' | 'bo' | 'gia_cam' | 'thit_khac' | 'nuoc_dung' | 'ca_vay' | 'ca_khong_vay' | 'ca_khac'
  | 'tom_cua_so' | 'muc' | 'luon' | 'nuoc_mam' | 'trung' | 'sua' | 'mat_ong' | 'ruou' | 'ngu_vi_tan'

/** Khớp cả từ, có dấu (bỏ dấu thì "bò" lẫn "bơ", "cá" lẫn "cà"). */
const word = (alt: string) => new RegExp(`(?<![\\p{L}])(?:${alt})(?![\\p{L}])`, 'u')
const PATTERNS: [Source, RegExp][] = [
  ['heo', word('heo|lợn|chả lụa|lạp xưởng|thịt ba chỉ|xúc xích|giăm bông|jambon|thịt băm')],
  ['bo', word('bò|bê')],
  ['gia_cam', word('gà|vịt|ngan|ngỗng|chim|bồ câu|cút')],
  ['thit_khac', word('dê|cừu|thịt')],
  ['nuoc_dung', word('nước dùng|nước hầm|xương')],
  ['ca_khong_vay', word('cá (basa|tra|trê|kèo|nheo|bông lau)')],
  ['ca_vay', word('cá (lóc|quả|hồi|thu|ngừ|rô( phi)?|chép|trắm|diêu hồng|nục|cơm|chim|bạc má|song|mú|thu|rô phi)')],
  ['ca_khac', word('chả cá|cá')],
  ['tom_cua_so', word('tôm|cua|ghẹ|nghêu|ngao|sò|ốc|hến|hàu|trai|ruốc|mắm tôm|dầu hào')],
  ['muc', word('mực|bạch tuộc')],
  ['luon', word('lươn')],
  ['nuoc_mam', word('nước mắm|mắm')],
  ['trung', word('trứng')],
  ['sua', word('sữa(?! (đậu nành|hạt|dừa|gạo|yến mạch))|phô mai|bơ lạt|bơ sữa|kem|yaourt|sữa chua')],
  ['mat_ong', word('mật ong')],
  ['ruou', word('rượu|bia|mirin')],
  ['ngu_vi_tan', word('hành|tỏi|hẹ|kiệu|nén')],
]

/** Nguồn gốc của một nguyên liệu, theo tên. "Sữa đậu nành", "bơ (quả)", "dầu ăn" không tính là động vật. */
export function sourcesOf(name: string): Source[] {
  // "trứng gà", "trứng cút" là trứng, không phải thịt gia cầm
  const t = name.normalize('NFC').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/trứng\s+(gà|vịt|cút|ngỗng|chim)/gu, 'trứng')
  const found = PATTERNS.filter(([, re]) => re.test(t)).map(([s]) => s)
  // Cá có vảy / không vảy đã rõ thì bỏ nhãn "cá"; thịt đã rõ loại thì bỏ nhãn "thịt"
  return found.filter((s) => s !== 'ca_khac' || !found.some((x) => x === 'ca_vay' || x === 'ca_khong_vay'))
    .filter((s) => s !== 'thit_khac' || !found.some((x) => x === 'heo' || x === 'bo' || x === 'gia_cam'))
}

/** Nguồn gốc của cả món: từ nguyên liệu; món không có công thức (món chia sẻ) thì đoán theo tên và nhóm. */
export function dishSources(dish: Pick<Dish, 'name' | 'categories' | 'recipe' | 'tags'>, lookup: (code: string) => Ingredient | undefined) {
  const set = new Set<Source>()
  for (const r of dish.recipe) {
    const ing = lookup(r.ingredient)
    if (ing) sourcesOf(ing.name).forEach((s) => set.add(s))
  }
  if (!dish.recipe.length) {
    sourcesOf(dish.name).forEach((s) => set.add(s))
    const c = dish.categories
    if (c.includes('Thịt heo')) set.add('heo')
    if (c.includes('Thịt bò')) set.add('bo')
    if (c.includes('Thịt gà') || c.includes('Thịt vịt') || c.includes('Chim & gia cầm khác')) set.add('gia_cam')
    if (c.includes('Cá & hải sản') && ![...set].some((s) => s.startsWith('ca') || s === 'tom_cua_so' || s === 'muc' || s === 'luon')) set.add('ca_khac')
    if (c.includes('Trứng & sữa') && !set.has('trung')) set.add('sua')
  }
  if (dish.tags.includes('co_con')) set.add('ruou')
  return set
}

export type DietKey = 'thuan_chay' | 'chay_trung_sua' | 'chay_am_lich' | 'ngu_vi_tan' | 'hoi_giao' | 'do_thai' | 'hindu' | 'kieng_thit_thu_sau'
export const DIETS: { key: DietKey; label: string; hint: string }[] = [
  { key: 'thuan_chay', label: 'Thuần chay', hint: 'Không thịt, cá, hải sản, trứng, sữa, mật ong, nước mắm' },
  { key: 'chay_trung_sua', label: 'Chay có trứng sữa', hint: 'Không thịt, cá, hải sản, nước mắm; được ăn trứng, sữa' },
  { key: 'chay_am_lich', label: 'Ăn chay theo ngày âm lịch', hint: 'Phật giáo, Cao Đài: những ngày chay không thịt, cá, trứng, nước mắm' },
  { key: 'ngu_vi_tan', label: 'Kiêng ngũ vị tân', hint: 'Không hành, tỏi, hẹ, kiệu, nén (Phật giáo)' },
  { key: 'hoi_giao', label: 'Hồi giáo (Halal)', hint: 'Không thịt heo, rượu bia; thịt khác cần là thịt halal' },
  { key: 'do_thai', label: 'Do Thái giáo (Kosher)', hint: 'Không heo, tôm cua sò, mực, lươn, cá không vảy; không trộn thịt với sữa' },
  { key: 'hindu', label: 'Ấn Độ giáo', hint: 'Không thịt bò' },
  { key: 'kieng_thit_thu_sau', label: 'Kiêng thịt thứ Sáu', hint: 'Công giáo: thứ Sáu không ăn thịt, được ăn cá' },
]
/** Ngày chay âm lịch: 2 ngày (mùng 1, rằm), 4 ngày, 10 ngày. 'cuoi' = ngày cuối tháng âm (29 hoặc 30). */
export const LUNAR_PLANS: Record<string, { label: string; days: (number | 'cuoi')[] }> = {
  '2': { label: '2 ngày: mùng 1 và rằm', days: [1, 15] },
  '4': { label: '4 ngày: mùng 1, 14, rằm, cuối tháng', days: [1, 14, 15, 'cuoi'] },
  '10': { label: '10 ngày: 1, 8, 14, 15, 18, 23, 24, 28, 29, 30', days: [1, 8, 14, 15, 18, 23, 24, 28, 29, 30] },
}

export type DietProfile = { diets: DietKey[]; lunarPlan: string }
const MEAT: Source[] = ['heo', 'bo', 'gia_cam', 'thit_khac', 'nuoc_dung']
const SEA: Source[] = ['ca_vay', 'ca_khong_vay', 'ca_khac', 'tom_cua_so', 'muc', 'luon']
const LABEL: Record<Source, string> = {
  heo: 'thịt heo', bo: 'thịt bò', gia_cam: 'thịt gia cầm', thit_khac: 'thịt', nuoc_dung: 'nước dùng xương', ca_vay: 'cá', ca_khong_vay: 'cá không vảy', ca_khac: 'cá',
  tom_cua_so: 'tôm, cua, sò', muc: 'mực', luon: 'lươn', nuoc_mam: 'nước mắm', trung: 'trứng', sua: 'sữa', mat_ong: 'mật ong', ruou: 'rượu bia', ngu_vi_tan: 'hành, tỏi',
}

/** Hôm nay có phải ngày chay theo lịch âm đã chọn không. */
export function isLunarFastDay(date: Date, plan: string) {
  const lunar = toLunar(date)
  const days = LUNAR_PLANS[plan]?.days ?? LUNAR_PLANS['2'].days
  return days.some((d) => (d === 'cuoi' ? isLastLunarDay(date) : d === lunar.day))
}

/** Cảnh báo theo chế độ ăn / tôn giáo cho một món, vào ngày `date` (luật theo ngày: chay âm lịch, thứ Sáu). */
export function dietWarnings(sources: Set<Source>, profile: DietProfile, date: Date): Warning[] {
  const has = (list: Source[]) => list.filter((s) => sources.has(s))
  const list = (found: Source[]) => [...new Set(found.map((s) => LABEL[s]))].join(', ')
  const out: Warning[] = []
  const block = (rule: string, found: Source[], why: string) => { if (found.length) out.push({ rule, level: 1, reason: `Món có ${list(found)} — ${why}` }) }
  const warn = (rule: string, reason: string) => out.push({ rule, level: 2, reason })
  const d = new Set(profile.diets)

  if (d.has('thuan_chay')) block('CHAY_THUAN', has([...MEAT, ...SEA, 'nuoc_mam', 'trung', 'sua', 'mat_ong']), 'không hợp chế độ thuần chay.')
  else if (d.has('chay_trung_sua')) block('CHAY_TRUNG_SUA', has([...MEAT, ...SEA, 'nuoc_mam']), 'không hợp chế độ ăn chay.')
  if (d.has('chay_am_lich') && !d.has('thuan_chay') && !d.has('chay_trung_sua') && isLunarFastDay(date, profile.lunarPlan)) {
    const l = toLunar(date)
    block('CHAY_AM_LICH', has([...MEAT, ...SEA, 'nuoc_mam', 'trung']), `hôm nay ${l.day}/${l.month} âm lịch là ngày chay của bạn.`)
  }
  if (d.has('ngu_vi_tan')) block('NGU_VI_TAN', has(['ngu_vi_tan']), 'bạn kiêng ngũ vị tân.')
  if (d.has('hoi_giao')) {
    block('HALAL', has(['heo', 'ruou']), 'không hợp luật Halal.')
    if (!sources.has('heo') && has(['bo', 'gia_cam', 'thit_khac']).length) warn('HALAL_THIT', 'Chọn thịt được giết mổ theo chuẩn Halal.')
    if (!sources.has('heo') && sources.has('nuoc_dung')) warn('HALAL_NUOC_DUNG', 'Nước dùng xương có thể nấu từ xương heo, hỏi rõ trước khi ăn.')
  }
  if (d.has('do_thai')) {
    block('KOSHER', has(['heo', 'tom_cua_so', 'muc', 'luon', 'ca_khong_vay']), 'không hợp luật Kosher.')
    const meat = has(['bo', 'gia_cam', 'thit_khac', 'nuoc_dung'])
    if (meat.length && sources.has('sua')) out.push({ rule: 'KOSHER_THIT_SUA', level: 1, reason: 'Món trộn thịt với sữa — luật Kosher không cho phép.' })
    else if (meat.length && !sources.has('heo')) warn('KOSHER_THIT', 'Chọn thịt đạt chuẩn Kosher.')
    if (sources.has('ca_khac')) warn('KOSHER_CA', 'Kiểm tra cá có vây và vảy (cá tra, basa, cá trê không được).')
  }
  if (d.has('hindu')) {
    block('HINDU', has(['bo']), 'người theo Ấn Độ giáo không ăn thịt bò.')
    if (!sources.has('bo') && sources.has('nuoc_dung')) warn('HINDU_NUOC_DUNG', 'Nước dùng xương có thể nấu từ xương bò, hỏi rõ trước khi ăn.')
  }
  if (d.has('kieng_thit_thu_sau') && date.getDay() === 5) block('THU_SAU', has(MEAT), 'hôm nay thứ Sáu, bạn kiêng thịt (được ăn cá).')
  return out
}
