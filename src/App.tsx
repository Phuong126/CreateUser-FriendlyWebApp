import { DragEvent, FocusEvent, FormEvent, MouseEvent, ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { allergens as allergenList, conditions as conditionList, dishes, drugCodesFromText, ingredientByCode, type Dish } from './data'
import { ACTIVITY_LEVELS, MIN_KCAL, ageFrom, bmiAsian, bmr, isValidHeight, isValidWeight, palOf, planGoal, tdee, type GoalType, type Sex } from './logic/nutrition'
import { SHARE_PARAM, decodeShare, printShoppingList, shareUrl, shoppingList, type SharedMenu } from './logic/menu'
import { checkDish, type HealthProfile, type SafetyLevel, type Warning } from './logic/ruleEngine'
import { askNutri, chatAvailable, type ChatTurn } from './api/chat'
import type { Interpret, Interpretation } from './logic/assistant'

type IconProps = { name: string; size?: number }

function Icon({ name, size = 20 }: IconProps) {
  const paths: Record<string, ReactNode> = {
    leaf: <><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 19 2 19 2c1 7-2.5 13-8 13"/><path d="M2 21c0-3 1.85-5.36 5.08-6.94C9.5 12.88 12.67 12 17 12"/></>,
    home: <><path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10M9 20v-6h6v6"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></>,
    chart: <><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V21h-4v-.08A1.7 1.7 0 0 0 9 19.37a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.63 15 1.7 1.7 0 0 0 3.08 14H3v-4h.08A1.7 1.7 0 0 0 4.63 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.63h.02A1.7 1.7 0 0 0 10 3.08V3h4v.08A1.7 1.7 0 0 0 15 4.63a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.37 9v.02A1.7 1.7 0 0 0 20.92 10H21v4h-.08A1.7 1.7 0 0 0 19.4 15Z"/></>,
    chevron: <path d="m9 18 6-6-6-6"/>,
    plus: <path d="M12 5v14M5 12h14"/>,
    send: <><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></>,
    spark: <><path d="m12 3-1.2 3.8L7 8l3.8 1.2L12 13l1.2-3.8L17 8l-3.8-1.2Z"/><path d="m5 14-.7 2.3L2 17l2.3.7L5 20l.7-2.3L8 17l-2.3-.7Z"/><path d="m19 14-.7 2.3L16 17l2.3.7.7 2.3.7-2.3L22 17l-2.3-.7Z"/></>,
    share: <><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/></>,
    download: <><path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/></>,
    flame: <path d="M12 22c4 0 7-3 7-7 0-3-1.5-5.5-4.5-8 .2 2-1 3.4-2 4-1-4-3.5-6.5-3.5-6.5C9 9 5 11 5 15c0 4 3 7 7 7Z"/>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    warn: <><path d="M10.3 3.7 2.2 18a2 2 0 0 0 1.8 3h16a2 2 0 0 0 1.8-3L13.7 3.7a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/></>,
    dots: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
    bowl: <><path d="M3 11h18c0 5-4 9-9 9s-9-4-9-9Z"/><path d="M7 7c1-1 1-2 0-3M12 7c1-1 1-2 0-3M17 7c1-1 1-2 0-3"/></>,
    close: <path d="m6 6 12 12M18 6 6 18"/>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    wand: <><path d="m15 4 5 5L7 22l-5-5Z"/><path d="m13 6 5 5M6 3v3M4.5 4.5h3M19 16v4M17 18h4"/></>,
    shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></>,
    pill: <><path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/></>,
    target: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
    body: <><circle cx="12" cy="4.5" r="2"/><path d="M5 8.5h14M12 8.5V14m0 0-3 7m3-7 3 7"/></>,
    drop: <path d="M12 2.7S6 9 6 14a6 6 0 0 0 12 0c0-5-6-11.3-6-11.3Z"/>,
    heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.7-7.5 1.1-1.1a5.5 5.5 0 0 0 0-7.8Z"/>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function PageHero({ eyebrow, title, subtitle, children }: { eyebrow: string; title: string; subtitle: string; children?: ReactNode }) {
  return (
    <section className="hero-head">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="hero-sub">{subtitle}</p>
      </div>
      {children && <div className="hero-actions">{children}</div>}
    </section>
  )
}

// BMI theo chuẩn châu Á (IDI & WPRO); vị trí kim trên thang 15 → 35
const bmiInfo = (height: string, weight: string) => {
  const result = bmiAsian(parseFloat(height.replace(',', '.')), parseFloat(weight.replace(',', '.')))
  const bmi = result?.value ?? 0
  const stops: [number, number][] = [[15, 0], [18.5, 20], [23, 55], [25, 80], [35, 100]]
  let pos = 0
  for (let i = 1; i < stops.length; i++) {
    const [b0, p0] = stops[i - 1]
    const [b1, p1] = stops[i]
    if (bmi <= b1) { pos = p0 + ((Math.max(bmi, b0) - b0) / (b1 - b0)) * (p1 - p0); break }
    pos = 100
  }
  return { value: bmi ? bmi.toFixed(1).replace('.', ',') : '—', label: result?.label ?? 'Chưa hợp lệ', pos }
}

const days = [
  { label: 'Th 2', date: 16 }, { label: 'Th 3', date: 17 }, { label: 'Th 4', date: 18 },
  { label: 'Th 5', date: 19 }, { label: 'Th 6', date: 20 }, { label: 'Th 7', date: 21 }, { label: 'CN', date: 22 },
]

const mealImage = 'https://images.unsplash.com/photo-1555243896-c709bfa0b564?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=85&w=800'
const bowlImage = 'https://images.unsplash.com/photo-1636044992119-be0892f9de94?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=85&w=800'

// Ảnh minh họa theo nhóm món (file CSDL chưa có link_anh)
const CATEGORY_IMAGES: [string, string][] = [
  ['Cá & hải sản', mealImage],
  ['Trái cây', 'https://images.unsplash.com/photo-1631215060641-b9e8e55859a8?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=85&w=600'],
  ['Rau củ', 'https://images.unsplash.com/photo-1604259597308-5321e8e4789c?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=85&w=600'],
  ['Ngũ cốc', 'https://images.unsplash.com/photo-1604259596863-57153177d40b?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=85&w=600'],
]
const imageFor = (dish: Dish) => dish.image || CATEGORY_IMAGES.find(([category]) => dish.categories.includes(category))?.[1] || bowlImage

const COOKING_LABELS: Record<string, string> = { nuong: 'Nướng', chien_ran: 'Chiên rán', cay: 'Cay', song_tai: 'Sống/tái', len_men: 'Lên men', co_con: 'Có cồn' }

const mealOf = (dish: Dish) => ({
  code: dish.code,
  name: dish.name,
  tags: [...dish.categories.filter((c) => ['Giàu đạm', 'Ít calo', 'Thuần chay'].includes(c)), ...dish.tags.filter((t) => t in COOKING_LABELS).map((t) => COOKING_LABELS[t])],
  ingredients: dish.categories,
  detail: dish.recipe.map((r) => ingredientByCode.get(r.ingredient)?.name).filter(Boolean).join(', '),
  kcal: dish.nutrition.kcal,
  protein: Math.round(dish.nutrition.protein_g),
  carb: Math.round(dish.nutrition.carb_g),
  fat: Math.round(dish.nutrition.fat_g),
  time: dish.cookMinutes ?? 0,
  image: imageFor(dish),
})
type Meal = ReturnType<typeof mealOf>

const libraryMeals = dishes.map(mealOf)
const mealByCode = new Map(libraryMeals.map((meal) => [meal.code, meal]))

// Thực đơn mặc định của ngày (món lấy từ CSDL)
const baseMeals = [
  { ...mealByCode.get('M079')!, type: 'Bữa sáng', slotTime: '07:30' },
  { ...mealByCode.get('M038')!, type: 'Bữa trưa', slotTime: '12:00' },
  { ...mealByCode.get('M054')!, type: 'Bữa tối', slotTime: '18:30' },
]

type Safety = { level: SafetyLevel; warnings: Warning[]; safe: boolean }

const dishByCode = new Map(dishes.map((dish) => [dish.code, dish]))
const toNumber = (value: string) => parseFloat(String(value).replace(',', '.'))
const fmt = (value: number) => Math.round(value).toLocaleString('vi-VN')
/** Ngày theo giờ máy (không dùng toISOString vì lệch múi giờ UTC+7) */
const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function loadJson<T>(key: string): T | null {
  try { return JSON.parse(localStorage.getItem(key) || 'null') as T | null } catch { return null }
}
function saveJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* bộ nhớ không khả dụng */ }
}

const defaultProfile = {
  name: 'Ngọc Anh', birth: '1997-08-18', gender: 'Nữ', phone: '0912 345 678',
  height: '162', weight: '62.4', activity: 'Vận động vừa', goal: 'Giảm cân',
  targetWeight: '59', goalDays: '90', medicine: 'Không sử dụng', allergyNote: '', pregnancy: 'Không áp dụng', pregnancyTime: '20',
}
type ProfileData = typeof defaultProfile
type SavedProfile = Partial<ProfileData> & { conditions?: string[]; allergies?: string[] }
const savedProfile = loadJson<SavedProfile>('nutrimate-profile')

/** Tin nhắn trong khung chat: `local` = trả lời ngay trên máy (nlp.js), không qua Gemini. */
type UiTurn = ChatTurn & { local?: boolean; action?: 'pdf' | 'goal' }

// NLP offline: tải và huấn luyện nlp.js một lần, khi người dùng hỏi lần đầu
let interpreter: Promise<Interpret> | null = null
const getInterpreter = () => (interpreter ??= import('./logic/assistant').then((m) => m.createAssistant(dishes)))
type Food = { code: string; name: string; image: string; detail: string; kcal: number; protein: number; carb: number; fat: number; time?: number; meta?: string } & Safety

const LEVEL_LABEL: Record<SafetyLevel, string> = { 1: 'Không phù hợp', 2: 'Cần lưu ý', 3: 'An toàn' }
const badgeClass = (level: SafetyLevel) => (level === 1 ? 'warn-badge danger' : 'warn-badge')

type HoverState = { food: Food; rect: DOMRect } | null

// Hàng rộng (bữa ăn trong lịch): neo thẻ chi tiết cạnh phần tên món thay vì mép phải của cả hàng
const anchorRect = (element: HTMLElement) => {
  const rect = element.getBoundingClientRect()
  return rect.width > 440 ? new DOMRect(rect.left, rect.top, 400, rect.height) : rect
}

function FoodPopover({ hover }: { hover: NonNullable<HoverState> }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ left: -9999, top: 0 })
  const { food, rect } = hover

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const gap = 12
    const { width, height } = el.getBoundingClientRect()
    const fitsRight = rect.right + gap + width <= window.innerWidth - gap
    const fitsLeft = rect.left - gap - width >= gap
    let left: number
    let top: number
    if (fitsRight || fitsLeft) {
      left = fitsRight ? rect.right + gap : rect.left - gap - width
      top = rect.top + rect.height / 2 - height / 2
    } else {
      left = rect.left + rect.width / 2 - width / 2
      top = rect.bottom + gap + height <= window.innerHeight ? rect.bottom + gap : rect.top - gap - height
    }
    setPos({
      left: Math.min(Math.max(gap, left), window.innerWidth - width - gap),
      top: Math.min(Math.max(gap, top), window.innerHeight - height - gap),
    })
  }, [rect, food])

  const macroTotal = food.protein + food.carb + food.fat || 1
  return (
    <div className="food-popover" ref={ref} style={{ left: pos.left, top: pos.top }} role="tooltip">
      <img src={food.image} alt="" />
      <div className="food-popover-body">
        <div className="food-popover-title">
          <h4>{food.name}</h4>
          {!food.safe && <span className={badgeClass(food.level)}>{LEVEL_LABEL[food.level]}</span>}
        </div>
        <p className="food-popover-meta">{[food.meta, food.time && `${food.time} phút`].filter(Boolean).join(' · ')}</p>
        <div className="food-popover-kcal"><strong>{food.kcal}</strong> kcal</div>
        <div className="food-popover-bar" aria-hidden="true">
          <span className="dot-protein" style={{ width: `${(food.protein / macroTotal) * 100}%` }} />
          <span className="dot-carb" style={{ width: `${(food.carb / macroTotal) * 100}%` }} />
          <span className="dot-fat" style={{ width: `${(food.fat / macroTotal) * 100}%` }} />
        </div>
        <dl className="food-popover-macros">
          <div><dt><i className="dot-protein" />Đạm</dt><dd>{food.protein}g</dd></div>
          <div><dt><i className="dot-carb" />Tinh bột</dt><dd>{food.carb}g</dd></div>
          <div><dt><i className="dot-fat" />Chất béo</dt><dd>{food.fat}g</dd></div>
        </dl>
        <div className="food-popover-ingredients"><span>Nguyên liệu</span><p>{food.detail}</p></div>
        {food.warnings.length > 0 && (
          <ul className={food.level === 1 ? 'food-popover-warn danger' : 'food-popover-warn'}>
            {food.warnings.slice(0, 3).map((w) => <li key={w.rule}>{w.reason}</li>)}
            {food.warnings.length > 3 && <li>…và {food.warnings.length - 3} lưu ý khác</li>}
          </ul>
        )}
      </div>
    </div>
  )
}

function App() {
  const [activeDay, setActiveDay] = useState(() => (new Date().getDay() + 6) % 7)
  const [activeNav, setActiveNav] = useState('Thực đơn')
  const [message, setMessage] = useState('')
  const [chat, setChat] = useState<UiTurn[]>([])
  const [chatBusy, setChatBusy] = useState(false)
  const [toast, setToast] = useState('')
  const [showGoal, setShowGoal] = useState(false)
  const [showLibrary, setShowLibrary] = useState(false)
  const [foodQuery, setFoodQuery] = useState('')
  const [foodCategory, setFoodCategory] = useState('Tất cả')
  const [addedMeals, setAddedMeals] = useState<string[]>([])
  const [goalDraft, setGoalDraft] = useState({ goal: 'Giảm cân' as GoalType, kg: 3, weeks: 12 })
  const [sharedMenu, setSharedMenu] = useState<SharedMenu | null>(() => {
    const code = new URLSearchParams(window.location.search).get(SHARE_PARAM)
    return code ? decodeShare(code, new Set(dishByCode.keys())) : null
  })
  const [profileBackup, setProfileBackup] = useState<{ profileData: ProfileData; conditions: string[]; allergies: string[] } | null>(null)
  const [mealView, setMealView] = useState<'day' | 'week'>('day')
  const [weekOffset, setWeekOffset] = useState(0)
  const [dragQuery, setDragQuery] = useState('')
  const [dragFilter, setDragFilter] = useState('Tất cả')
  const [draggedMeal, setDraggedMeal] = useState('')
  const [dropTarget, setDropTarget] = useState('')
  // Thực đơn đã xếp: khóa `${ngày}-${ô}` → tên món. Lưu trên máy.
  const [scheduledDrops, setScheduledDrops] = useState<Record<string, string>>(() => loadJson<Record<string, string>>('nutrimate-menu') ?? {})
  const [progressRange, setProgressRange] = useState('30 ngày')
  const [profileTab, setProfileTab] = useState('Sức khỏe')
  const [profileEditing, setProfileEditing] = useState(false)
  const [conditions, setConditions] = useState<string[]>(savedProfile?.conditions ?? ['Tăng huyết áp'])
  const [allergies, setAllergies] = useState<string[]>(savedProfile?.allergies ?? ['Đậu phộng', 'Động vật giáp xác'])
  const [profileData, setProfileData] = useState<ProfileData>(() => {
    const { conditions: _c, allergies: _a, ...rest } = savedProfile ?? {}
    return { ...defaultProfile, ...rest }
  })
  const [catalogQuery, setCatalogQuery] = useState('')
  const [catalogCategory, setCatalogCategory] = useState('Tất cả')
  const [catalogSort, setCatalogSort] = useState('Phù hợp nhất')
  const [favoriteFoods, setFavoriteFoods] = useState<string[]>(['Cá hồi áp chảo'])
  const [appSettings, setAppSettings] = useState(() => {
    const defaults = { mealReminder: true, waterReminder: true }
    try {
      return { ...defaults, ...(JSON.parse(localStorage.getItem('nutrimate-settings') || '{}') as Partial<typeof defaults>) }
    } catch {
      return defaults
    }
  })

  const days = useMemo(() => {
    const today = new Date()
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7) + weekOffset * 7)
    return Array.from({ length: 7 }, (_, index) => {
      const value = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index)
      return {
        label: index === 6 ? 'CN' : `Th ${index + 2}`,
        date: value.getDate(),
        month: value.getMonth() + 1,
        year: value.getFullYear(),
        key: dateKey(value),
        isToday: dateKey(value) === dateKey(today),
      }
    })
  }, [weekOffset])
  const dm = (day: { date: number; month: number }) => `${day.date}/${String(day.month).padStart(2, '0')}`
  const dayKey = days[activeDay].key

  // Hồ sơ sức khỏe → mã để đối chiếu với Rule Engine (chạy trên máy, không gửi đi)
  const healthProfile = useMemo<HealthProfile>(() => {
    const time = Number(profileData.pregnancyTime)
    return {
      conditions: conditionList.filter((c) => conditions.includes(c.name)).map((c) => c.code),
      allergens: allergenList.filter((a) => allergies.includes(a.name)).map((a) => a.code),
      drugs: drugCodesFromText(profileData.medicine),
      pregnancyWeek: profileData.pregnancy === 'Đang mang thai' ? time : undefined,
      postpartumMonth: profileData.pregnancy === 'Sau sinh / Cho con bú' ? time : undefined,
    }
  }, [conditions, allergies, profileData.medicine, profileData.pregnancy, profileData.pregnancyTime])

  // Dị ứng ghi tự do (VD "dứa, nấm"): món có nguyên liệu trùng tên bị chặn như Cấp 1
  const customAllergyTerms = useMemo(() => profileData.allergyNote.split(',').map((t) => t.trim().toLowerCase()).filter((t) => t.length >= 2), [profileData.allergyNote])
  const safetyByCode = useMemo(() => new Map(dishes.map((dish) => {
    const result = checkDish(dish, healthProfile)
    const hit = dish.recipe.map((r) => ingredientByCode.get(r.ingredient)?.name).find((n) => n && customAllergyTerms.some((t) => n.toLowerCase().includes(t)))
    const warnings: Warning[] = hit ? [{ rule: 'TU_KHAI', level: 1, reason: `Món có ${hit.toLowerCase()} — bạn đã khai báo dị ứng.` }, ...result.warnings] : result.warnings
    const level: SafetyLevel = hit ? 1 : result.level
    return [dish.code, { level, warnings, safe: level === 3 }]
  })), [healthProfile, customAllergyTerms])
  const withSafety = <T extends Meal>(meal: T): T & Safety => ({ ...meal, ...safetyByCode.get(meal.code)! })
  const library = useMemo(() => libraryMeals.map(withSafety), [safetyByCode])
  const planMeals = useMemo(() => baseMeals.map(withSafety), [safetyByCode])

  const foodFromBase = (meal: (typeof planMeals)[number]): Food => ({ ...meal, meta: `${meal.type} · ${meal.slotTime}` })
  const foodByName = (name: string): Food | undefined => {
    const item = library.find((meal) => meal.name === name)
    if (item) return { ...item, meta: item.tags.join(' · ') }
    const base = planMeals.find((meal) => meal.name === name)
    return base && foodFromBase(base)
  }

  // Các món của một ngày theo thứ tự ô: sáng, phụ, trưa, phụ, tối
  const mealsOfDay = (key: string) => planMeals.flatMap((meal, index) => {
    const main = scheduledDrops[`${key}-main-${index}`]
    const snack = scheduledDrops[`${key}-snack-${index}`]
    const items: { slot: string; food: Food | undefined }[] = [{ slot: meal.type, food: (main && foodByName(main)) || foodFromBase(meal) }]
    if (index < planMeals.length - 1) items.push({ slot: 'Bữa phụ', food: snack ? foodByName(snack) : undefined })
    return items
  })
  const sumFoods = (foods: Food[]) => foods.reduce((a, m) => ({
    kcal: a.kcal + m.kcal, protein: a.protein + m.protein, carb: a.carb + m.carb, fat: a.fat + m.fat,
  }), { kcal: 0, protein: 0, carb: 0, fat: 0 })
  const foodsOf = (key: string) => mealsOfDay(key).map((m) => m.food).filter((food): food is Food => Boolean(food))
  const totals = sumFoods(foodsOf(dayKey))

  // Lộ trình: BMR (Mifflin-St Jeor) → TDEE theo mức vận động → calo mục tiêu theo Goal Setter
  const sex: Sex = profileData.gender === 'Nam' ? 'Nam' : 'Nữ'
  const bodyWeight = toNumber(profileData.weight)
  const bodyHeight = toNumber(profileData.height)
  const age = ageFrom(profileData.birth)
  const metricsValid = isValidWeight(bodyWeight) && isValidHeight(bodyHeight) && age !== null && age >= 10 && age <= 110
  const bmrValue = metricsValid ? bmr(sex, bodyWeight, bodyHeight, age) : 0
  const tdeeValue = metricsValid ? tdee(bmrValue, palOf(profileData.activity)) : 0
  const goalKg = Math.abs(bodyWeight - toNumber(profileData.targetWeight)) || 0
  const plan = metricsValid ? planGoal(profileData.goal as GoalType, tdeeValue, sex, goalKg, Number(profileData.goalDays) || 90) : null
  const dailyKcal = plan ? Math.max(plan.dailyKcal, MIN_KCAL[sex]) : 1850
  // Chia macro: đạm 20%, tinh bột 50%, chất béo 30% năng lượng
  const targets = { kcal: dailyKcal, protein: Math.round((dailyKcal * 0.2) / 4), carb: Math.round((dailyKcal * 0.5) / 4), fat: Math.round((dailyKcal * 0.3) / 9) }
  const draftPlan = metricsValid ? planGoal(goalDraft.goal, tdeeValue, sex, goalDraft.goal === 'Giữ cân' ? 0 : goalDraft.kg, goalDraft.weeks * 7) : null

  const pct = (value: number, target: number) => `${Math.min((value / target) * 100, 100)}%`

  /** Cảnh báo Cấp 1 (Đỏ) chặn thao tác thêm món. */
  const blockedReason = (name: string) => {
    const food = foodByName(name)
    return food?.level === 1 ? food.warnings[0].reason : null
  }

  const [hover, setHover] = useState<HoverState>(null)
  const hoverTimer = useRef<number>(undefined)

  const closeHover = () => {
    window.clearTimeout(hoverTimer.current)
    setHover(null)
  }

  // Hiện thẻ chi tiết khi rê chuột / focus bàn phím vào một món ăn
  const foodHover = (food: Food | undefined) => food ? {
    onMouseEnter: (event: MouseEvent<HTMLElement>) => {
      if (draggedMeal) return
      const target = event.currentTarget
      window.clearTimeout(hoverTimer.current)
      hoverTimer.current = window.setTimeout(() => setHover({ food, rect: anchorRect(target) }), 180)
    },
    onMouseLeave: closeHover,
    onFocus: (event: FocusEvent<HTMLElement>) => setHover({ food, rect: anchorRect(event.currentTarget) }),
    onBlur: closeHover,
    tabIndex: 0,
  } : {}

  useEffect(() => {
    if (!hover) return
    const close = () => closeHover()
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => { window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close) }
  }, [hover])

  useEffect(() => { closeHover() }, [activeNav, activeDay, draggedMeal])

  const notify = (text: string) => {
    setToast(text)
    window.setTimeout(() => setToast(''), 2600)
  }

  // Gửi câu hỏi tới trợ lý. Chỉ kèm dị ứng, bệnh lý và calo — không gửi tên, tuổi, số điện thoại.
  // ---------- Trợ lý: NLP lai ----------
  // 1) nlp.js trên máy hiểu lệnh thao tác / tra cứu nhanh → làm ngay, không gửi gì đi.
  // 2) Câu tư vấn chuyên sâu hoặc không chắc chắn → gửi Gemini qua backend
  //    (chỉ kèm dị ứng, bệnh lý và calo — không gửi tên, tuổi, số điện thoại).
  const NAV: Partial<Record<NonNullable<Interpretation['intent']>, string>> = {
    'nav.overview': 'Tổng quan', 'nav.menu': 'Thực đơn', 'nav.catalog': 'Món ăn', 'nav.progress': 'Tiến độ', 'nav.profile': 'Hồ sơ', 'nav.settings': 'Cài đặt',
  }
  const SLOT_LABEL: Record<string, string> = { 'main-0': 'bữa sáng', 'snack-0': 'bữa phụ sáng', 'main-1': 'bữa trưa', 'snack-1': 'bữa phụ chiều', 'main-2': 'bữa tối' }

  const describeDish = (code: string) => {
    const meal = library.find((m) => m.code === code)
    if (!meal) return ''
    const head = `${meal.name}: ${meal.kcal} kcal · đạm ${meal.protein}g · tinh bột ${meal.carb}g · béo ${meal.fat}g.`
    if (meal.level === 3) return `${head} Phù hợp với hồ sơ của bạn.`
    return `${head} ${meal.level === 1 ? 'Không phù hợp' : 'Cần lưu ý'}: ${meal.warnings.slice(0, 2).map((w) => w.reason).join(' ')}`
  }

  const suggest = (filter: (m: (typeof library)[number]) => boolean, sort: (a: (typeof library)[number], b: (typeof library)[number]) => number, title: string) => {
    const picks = library.filter((m) => m.level === 3 && filter(m)).sort(sort).slice(0, 4)
    if (!picks.length) return `Chưa tìm thấy ${title} phù hợp với hồ sơ của bạn trong CSDL.`
    return `${title[0].toUpperCase()}${title.slice(1)} an toàn với hồ sơ của bạn:\n${picks.map((m) => `• ${m.name} — ${m.kcal} kcal, đạm ${m.protein}g`).join('\n')}\nNói "thêm ${picks[0].name} vào bữa phụ" để xếp vào thực đơn.`
  }

  const runLocal = (r: Interpretation): Omit<UiTurn, 'role'> => {
    const intent = r.intent!
    const day = days[activeDay]
    if (NAV[intent]) { setActiveNav(NAV[intent]!); return { text: `Đã mở trang ${NAV[intent]}.` } }
    switch (intent) {
      case 'greet': return { text: `Chào ${profileData.name}! Mình có thể xếp món, tra calo, gợi ý món an toàn hoặc trả lời câu hỏi dinh dưỡng.` }
      case 'help': return { text: 'Bạn có thể nói, ví dụ:\n• "thêm phở bò vào bữa sáng"\n• "bún chả bao nhiêu calo"\n• "gợi ý món giàu đạm"\n• "hôm nay bao nhiêu calo", "BMI của tôi"\n• "xem cả tuần", "tuần sau", "xuất danh sách đi chợ", "chia sẻ thực đơn"\nCâu hỏi tư vấn sâu hơn sẽ được chuyển cho trợ lý AI.' }
      case 'view.week': case 'view.day':
        setActiveNav('Thực đơn'); setMealView(intent === 'view.week' ? 'week' : 'day')
        return { text: intent === 'view.week' ? 'Đã chuyển sang xem cả tuần.' : 'Đã chuyển sang xem theo ngày.' }
      case 'day.next': case 'day.prev': {
        const next = activeDay + (intent === 'day.next' ? 1 : -1)
        if (next > 6) { setWeekOffset((w) => w + 1); setActiveDay(0) } else if (next < 0) { setWeekOffset((w) => w - 1); setActiveDay(6) } else setActiveDay(next)
        setActiveNav('Thực đơn')
        return { text: intent === 'day.next' ? 'Đã chuyển sang ngày tiếp theo.' : 'Đã quay lại ngày trước.' }
      }
      case 'week.next': case 'week.prev':
        setWeekOffset((w) => w + (intent === 'week.next' ? 1 : -1)); setActiveNav('Thực đơn')
        return { text: intent === 'week.next' ? 'Đã chuyển sang tuần sau.' : 'Đã quay lại tuần trước.' }
      case 'menu.share': void shareMenu(); return { text: 'Đã tạo liên kết thực đơn tuần (chỉ chứa tên món, không kèm hồ sơ sức khỏe).' }
      case 'menu.pdf': return { text: 'Danh sách đi chợ 7 ngày đã sẵn sàng, bấm nút bên dưới để mở và lưu PDF.', action: 'pdf' }
      case 'goal.open': openGoal(); return { text: 'Mình đã mở cửa sổ Lộ trình. Chọn số kg và số tuần, mình sẽ tính mức calo an toàn.', action: 'goal' }
      case 'info.kcal': {
        const left = targets.kcal - totals.kcal
        return { text: `Ngày ${dm(day)}: ${fmt(totals.kcal)} / ${fmt(targets.kcal)} kcal. ${left >= 0 ? `Còn ${fmt(left)} kcal.` : `Đã vượt ${fmt(-left)} kcal.`}` }
      }
      case 'info.protein':
        return { text: `Ngày ${dm(day)}: đạm ${totals.protein}/${targets.protein}g · tinh bột ${totals.carb}/${targets.carb}g · béo ${totals.fat}/${targets.fat}g.${targets.protein - totals.protein > 5 ? ` Còn thiếu khoảng ${targets.protein - totals.protein}g đạm.` : ''}` }
      case 'info.bmi': {
        const b = bmiInfo(profileData.height, profileData.weight)
        return { text: metricsValid ? `BMI ${b.value} (${b.label}, chuẩn châu Á). BMR ${fmt(bmrValue)} kcal, TDEE ${fmt(tdeeValue)} kcal. Mục tiêu hiện tại: ${fmt(targets.kcal)} kcal/ngày.` : 'Hồ sơ chưa có chiều cao, cân nặng hoặc ngày sinh hợp lệ.' }
      }
      case 'dish.info':
        return { text: r.dish ? describeDish(r.dish.code) : 'Bạn muốn hỏi món nào? Ví dụ: "phở bò bao nhiêu calo".' }
      case 'dish.add': {
        if (!r.dish) return { text: 'Bạn muốn thêm món nào? Ví dụ: "thêm cháo gà vào bữa tối".' }
        const reason = blockedReason(r.dish.name)
        if (reason) return { text: `Không thể thêm ${r.dish.name}: ${reason}` }
        const slot = r.slot ?? (['snack-0', 'snack-1'].find((s) => !scheduledDrops[`${dayKey}-${s}`]) || 'snack-0')
        setScheduledDrops((current) => ({ ...current, [`${dayKey}-${slot}`]: r.dish!.name }))
        setActiveNav('Thực đơn')
        const meal = library.find((m) => m.code === r.dish!.code)
        return { text: `Đã xếp ${r.dish.name} vào ${SLOT_LABEL[slot]} ngày ${dm(day)} (${meal?.kcal ?? r.dish.nutrition.kcal} kcal).${meal && meal.level === 2 ? ` Lưu ý: ${meal.warnings[0].reason}` : ''}` }
      }
      case 'dish.remove': {
        const slots = r.slot?.startsWith('snack') ? [r.slot] : ['snack-0', 'snack-1']
        setScheduledDrops((current) => { const next = { ...current }; slots.forEach((s) => delete next[`${dayKey}-${s}`]); return next })
        return { text: `Đã bỏ ${slots.length > 1 ? 'các bữa phụ' : SLOT_LABEL[slots[0]]} ngày ${dm(day)}.` }
      }
      case 'suggest.protein': return { text: suggest((m) => m.protein >= 20, (a, b) => b.protein - a.protein, 'món giàu đạm') }
      case 'suggest.lowcal': return { text: suggest((m) => m.kcal <= 300, (a, b) => a.kcal - b.kcal, 'món ít calo') }
      case 'suggest.vegan': return { text: suggest((m) => m.ingredients.includes('Thuần chay'), (a, b) => b.protein - a.protein, 'món thuần chay') }
      case 'suggest.safe': return { text: suggest((m) => (dishByCode.get(m.code)?.nutrition.natri_mg ?? 0) < 800 && m.kcal >= 200, (a, b) => b.protein - a.protein, 'món ít natri') }
      default: return { text: 'Mình chưa hiểu, bạn nói rõ hơn nhé.' }
    }
  }

  const ask = async (text: string) => {
    const question = text.trim().slice(0, 1000)
    if (!question || chatBusy) return
    const history: UiTurn[] = [...chat, { role: 'user', text: question }]
    setChat(history)
    setMessage('')
    setChatBusy(true)
    try {
      // Bước 1: hiểu câu tại máy
      let local: Interpretation | null = null
      try { local = await (await getInterpreter())(question) } catch { local = null }
      if (local?.intent) {
        setChat([...history, { role: 'model', local: true, ...runLocal(local) }])
        return
      }
      // Bước 2: câu tư vấn → Gemini
      if (!chatAvailable()) {
        setChat([...history, { role: 'model', local: true, text: 'Câu này cần trợ lý AI nhưng máy chủ chưa được kết nối. Mình vẫn làm được ngay trên máy: xếp món, tra calo, gợi ý món an toàn, xem BMI… Gõ "trợ giúp" để xem ví dụ.' }])
        return
      }
      const reply = await askNutri(history, { allergies, conditions, dayKcal: totals.kcal, targetKcal: targets.kcal }, (soFar) => {
        setChat([...history, { role: 'model', text: soFar }])
      })
      setChat([...history, { role: 'model', text: reply }])
    } catch (error) {
      setChat([...history, { role: 'model', text: error instanceof Error ? error.message : 'Không kết nối được trợ lý.' }])
    } finally {
      setChatBusy(false)
    }
  }


  const sendMessage = (event?: FormEvent) => {
    event?.preventDefault()
    void ask(message)
  }


  const filteredMeals = library.filter((meal) => {
    const matchesQuery = meal.name.toLowerCase().includes(foodQuery.toLowerCase())
    const matchesCategory = foodCategory === 'Tất cả' || meal.ingredients.includes(foodCategory)
    return matchesQuery && matchesCategory
  })

  const addMeal = (name: string) => {
    const reason = blockedReason(name)
    if (reason) { notify(`Không thể thêm ${name}: ${reason}`); return }
    setAddedMeals((items) => [...items, name])
    quickScheduleMeal(name)
  }

  const draggableMeals = library.filter((meal) => {
    const matchesQuery = meal.name.toLowerCase().includes(dragQuery.toLowerCase())
    return matchesQuery && (dragFilter === 'Tất cả' || meal.ingredients.includes(dragFilter))
  })

  const catalogMeals = library
    .filter((meal) => {
      const query = catalogQuery.toLowerCase()
      const matchesQuery = meal.name.toLowerCase().includes(query) || meal.ingredients.some((ingredient) => ingredient.toLowerCase().includes(query))
      return matchesQuery && (catalogCategory === 'Tất cả' || meal.ingredients.includes(catalogCategory) || meal.tags.includes(catalogCategory))
    })
    .sort((a, b) => catalogSort === 'Calo thấp nhất' ? a.kcal - b.kcal : catalogSort === 'Nhanh nhất' ? a.time - b.time : b.level - a.level)

  const handleMealDrop = (event: DragEvent, slot: string, label: string) => {
    event.preventDefault()
    const mealName = event.dataTransfer.getData('text/plain') || draggedMeal
    if (!mealName) return
    const reason = blockedReason(mealName)
    if (reason) { setDraggedMeal(''); setDropTarget(''); notify(`Không thể xếp ${mealName}: ${reason}`); return }
    setScheduledDrops((current) => ({ ...current, [`${dayKey}-${slot}`]: mealName }))
    setDraggedMeal('')
    setDropTarget('')
    notify(`Đã xếp ${mealName} vào ${label}`)
  }

  const quickScheduleMeal = (mealName: string) => {
    const reason = blockedReason(mealName)
    if (reason) { notify(`Không thể thêm ${mealName}: ${reason}`); return }
    const firstEmptySnack = ['snack-0', 'snack-1'].find((slot) => !scheduledDrops[`${dayKey}-${slot}`])
    const slot = firstEmptySnack || 'snack-0'
    setScheduledDrops((current) => ({ ...current, [`${dayKey}-${slot}`]: mealName }))
    notify(`Đã thêm nhanh ${mealName} vào bữa phụ`)
  }

  const persistProfile = (data: ProfileData) => saveJson('nutrimate-profile', { ...data, conditions, allergies })

  const saveProfile = () => {
    if (!isValidHeight(bodyHeight)) { notify('Chiều cao phải từ 50 đến 250 cm'); return }
    if (!isValidWeight(bodyWeight)) { notify('Cân nặng phải từ 20 đến 250 kg'); return }
    if (!isValidWeight(toNumber(profileData.targetWeight))) { notify('Cân nặng mục tiêu phải từ 20 đến 250 kg'); return }
    if (age === null || age < 10 || age > 110) { notify('Ngày sinh chưa hợp lệ'); return }
    if (plan?.status === 'block') { notify(plan.message); return }
    persistProfile(profileData)
    setProfileEditing(false)
    setProfileBackup(null)
    notify('Đã lưu hồ sơ an toàn trên thiết bị')
  }

  const startEditProfile = () => {
    setProfileBackup({ profileData, conditions, allergies })
    setProfileEditing(true)
  }
  const cancelEditProfile = () => {
    if (profileBackup) {
      setProfileData(profileBackup.profileData)
      setConditions(profileBackup.conditions)
      setAllergies(profileBackup.allergies)
    }
    setProfileBackup(null)
    setProfileEditing(false)
  }

  useEffect(() => { saveJson('nutrimate-menu', scheduledDrops) }, [scheduledDrops])

  // ---------- Lộ trình ----------
  const openGoal = () => {
    const weeks = Math.min(52, Math.max(1, Math.round((Number(profileData.goalDays) || 84) / 7)))
    setGoalDraft({ goal: profileData.goal as GoalType, kg: Math.min(20, Math.max(0.5, Math.round(goalKg * 2) / 2 || 3)), weeks })
    setShowGoal(true)
  }
  const saveGoal = () => {
    if (!draftPlan || draftPlan.status === 'block') return
    const target = goalDraft.goal === 'Giảm cân' ? bodyWeight - goalDraft.kg : goalDraft.goal === 'Tăng cân' ? bodyWeight + goalDraft.kg : bodyWeight
    const next = { ...profileData, goal: goalDraft.goal, targetWeight: String(Math.round(target * 10) / 10), goalDays: String(goalDraft.weeks * 7) }
    setProfileData(next)
    persistProfile(next)
    setShowGoal(false)
    notify(`Đã lưu lộ trình: ${fmt(Math.max(draftPlan.dailyKcal, MIN_KCAL[sex]))} kcal/ngày`)
  }

  // ---------- Chia sẻ & đi chợ ----------
  const weekMenu = (): SharedMenu => ({
    title: `Thực đơn tuần ${dm(days[0])}–${dm(days[6])}`,
    days: days.map((day) => ({ label: `${day.label} ${dm(day)}`, dishes: mealsOfDay(day.key).map((m) => m.food?.code ?? '') })),
  })
  const shareMenu = async () => {
    const url = shareUrl(weekMenu())
    try {
      await navigator.clipboard.writeText(url)
      notify('Đã sao chép liên kết thực đơn tuần (không kèm hồ sơ sức khỏe)')
    } catch {
      window.prompt('Sao chép liên kết thực đơn:', url)
    }
  }
  const exportShopping = () => {
    const printable = days.map((day) => ({
      label: `${day.label} ${dm(day)}`,
      meals: mealsOfDay(day.key).filter((m) => m.food).map((m) => ({ slot: m.slot, name: m.food!.name, kcal: m.food!.kcal })),
    }))
    const menuDishes = days.flatMap((day) => foodsOf(day.key)).map((f) => dishByCode.get(f.code)).filter((d): d is NonNullable<typeof d> => Boolean(d))
    if (!printShoppingList(weekMenu().title, printable, shoppingList(menuDishes))) notify('Trình duyệt đã chặn cửa sổ mới. Hãy cho phép pop-up để xuất PDF.')
  }
  const closeShared = () => {
    setSharedMenu(null)
    const url = new URL(window.location.href)
    url.searchParams.delete(SHARE_PARAM)
    window.history.replaceState(null, '', url.toString())
  }
  const useSharedMenu = () => {
    if (!sharedMenu) return
    const slots = ['main-0', 'snack-0', 'main-1', 'snack-1', 'main-2']
    const next = { ...scheduledDrops }
    sharedMenu.days.forEach((day, index) => {
      const key = days[index]?.key
      if (!key) return
      day.dishes.forEach((code, i) => {
        const name = dishByCode.get(code)?.name
        if (name && slots[i]) next[`${key}-${slots[i]}`] = name
        else if (slots[i]) delete next[`${key}-${slots[i]}`]
      })
    })
    setScheduledDrops(next)
    closeShared()
    setActiveNav('Thực đơn')
    notify('Đã áp dụng thực đơn được chia sẻ cho tuần này')
  }

  const toggleHealthItem = (item: string, type: 'condition' | 'allergy') => {
    const values = type === 'condition' ? conditions : allergies
    const setter = type === 'condition' ? setConditions : setAllergies
    setter(values.includes(item) ? values.filter((value) => value !== item) : [...values, item])
  }

  // Cài đặt tự lưu trên thiết bị mỗi khi thay đổi
  useEffect(() => {
    try { localStorage.setItem('nutrimate-settings', JSON.stringify(appSettings)) } catch { /* bộ nhớ không khả dụng */ }
  }, [appSettings])

  const exportLocalData = () => {
    const data = JSON.stringify({ profile: profileData, conditions, allergies, settings: appSettings }, null, 2)
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'nutrimate-data.json'
    link.click()
    URL.revokeObjectURL(url)
    notify('Đã xuất dữ liệu NutriMate')
  }

  const quickAsk = (text: string) => { void ask(text) }


  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark"><Icon name="leaf" size={22} /></span>
          <span style={{ fontFamily: "'CC-StardewValley VN', sans-serif" }}>Nutri<span>Mate</span></span>
        </div>
        <nav className="main-nav" aria-label="Điều hướng chính">
          {['Tổng quan', 'Thực đơn', 'Món ăn', 'Tiến độ', 'Hồ sơ'].map((label) => (
            <button className={activeNav === label ? 'nav-link active' : 'nav-link'} aria-current={activeNav === label ? 'page' : undefined} onClick={() => setActiveNav(label)} key={label}>
              {label}
            </button>
          ))}
        </nav>
        <div className="top-actions">
          <button className={activeNav === 'Cài đặt' ? 'icon-button active' : 'icon-button'} onClick={() => setActiveNav('Cài đặt')} aria-label="Cài đặt" title="Cài đặt"><Icon name="settings" size={19} /></button>
          <button className="avatar" onClick={() => setActiveNav('Hồ sơ')} aria-label="Hồ sơ của Ngọc Anh" title="Ngọc Anh">NA</button>
        </div>
      </header>

      {activeNav === 'Thực đơn' && (
        <div className="menu-page">
          <PageHero eyebrow="KẾ HOẠCH BỮA ĂN" title="Thực đơn tuần" subtitle="Kéo món từ danh sách vào lịch để sắp xếp từng bữa trong ngày.">
            <div className="range-switch" role="group" aria-label="Chế độ xem">
              <button className={mealView === 'day' ? 'active' : ''} aria-pressed={mealView === 'day'} onClick={() => setMealView('day')}>Ngày</button>
              <button className={mealView === 'week' ? 'active' : ''} aria-pressed={mealView === 'week'} onClick={() => setMealView('week')}>Tuần</button>
            </div>
            <button className="secondary-button" onClick={openGoal}><Icon name="target" size={16} /> Lộ trình</button>
            <button className="secondary-button" onClick={shareMenu}><Icon name="share" size={16} /> Chia sẻ</button>
            <button className="secondary-button" onClick={exportShopping}><Icon name="download" size={16} /> Đi chợ (PDF)</button>
          </PageHero>
          <section className="menu-targets">
            <article className="goal-card">
              <div className="macro-top"><span><i className="target-icon kcal"><Icon name="flame" size={15} /></i>Calo hôm nay</span><strong>{totals.kcal.toLocaleString('vi-VN')} <small>/ {targets.kcal.toLocaleString('vi-VN')} kcal</small></strong></div>
              <div className="mini-track kcal"><span style={{ width: pct(totals.kcal, targets.kcal) }} /></div>
            </article>
            <article className="macro-card protein"><div className="macro-top"><span><i className="target-icon protein"><Icon name="target" size={15} /></i>Đạm</span><strong>{totals.protein}g <small>/ {targets.protein}g</small></strong></div><div className="mini-track"><span style={{ width: pct(totals.protein, targets.protein) }} /></div></article>
            <article className="macro-card carbs"><div className="macro-top"><span><i className="target-icon carbs"><Icon name="bowl" size={15} /></i>Tinh bột</span><strong>{totals.carb}g <small>/ {targets.carb}g</small></strong></div><div className="mini-track"><span style={{ width: pct(totals.carb, targets.carb) }} /></div></article>
            <article className="macro-card fat"><div className="macro-top"><span><i className="target-icon fat"><Icon name="drop" size={15} /></i>Chất béo</span><strong>{totals.fat}g <small>/ {targets.fat}g</small></strong></div><div className="mini-track"><span style={{ width: pct(totals.fat, targets.fat) }} /></div></article>
          </section>

          <section className="menu-layout">
            <aside className="meal-assistant">
              <div className="meal-assistant-head">
                <div className="bot-avatar"><Icon name="spark" size={18} /></div>
                <strong>Trợ lý Nutri</strong>
              </div>
              <div className="meal-assistant-chat">
                <div className="assistant-bubble">
                  <p>Thực đơn ngày <strong>{dm(days[activeDay])}</strong> có <strong>{fmt(totals.kcal)} / {fmt(targets.kcal)} kcal</strong>.{' '}
                    {targets.protein - totals.protein > 5 ? <>Bạn còn thiếu khoảng <strong>{targets.protein - totals.protein}g đạm</strong> — muốn mình gợi ý món bổ sung không?</> : 'Lượng đạm đã đủ cho hôm nay.'}</p>
                </div>
                {chat.map((turn, index) => turn.role === 'user'
                  ? <div className="meal-user-bubble" key={index}>{turn.text}</div>
                  : <div className="assistant-bubble short" key={index}><p style={{ whiteSpace: 'pre-line' }}>{turn.text}</p>{turn.action === 'pdf' && <button className="chat-action" onClick={exportShopping}><Icon name="download" size={14} /> Mở danh sách đi chợ</button>}{turn.action === 'goal' && <button className="chat-action" onClick={openGoal}><Icon name="target" size={14} /> Mở Lộ trình</button>}{turn.local && <small className="chat-source">Xử lý trên máy</small>}</div>)}
                {chatBusy && chat[chat.length - 1]?.role === 'user' && <div className="assistant-bubble short"><p>Nutri đang trả lời…</p></div>}
                {chat.length === 0 && (
                  <div className="meal-quick-prompts">
                    {['Gợi ý món giàu đạm', 'Đổi bữa tối ít natri'].map((text) => <button key={text} onClick={() => quickAsk(text)}>{text}</button>)}
                  </div>
                )}
              </div>
              <form className="meal-assistant-input" onSubmit={sendMessage}>
                <input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Hỏi Nutri…" aria-label="Tin nhắn cho Nutri" />
                <button aria-label="Gửi tin nhắn" disabled={!message.trim() || chatBusy}><Icon name="send" size={15} /></button>
              </form>
            </aside>

            <div className="menu-content">
              <div className="week-picker">
                <button onClick={() => setWeekOffset((current) => current - 1)} aria-label="Tuần trước"><Icon name="chevron" size={15} /></button>
                <div className="menu-day-strip">
                  {days.map((day, index) => <button key={day.key} className={activeDay === index ? 'active' : ''} onClick={() => setActiveDay(index)}><span>{day.label}</span><strong>{day.date}</strong></button>)}
                </div>
                <button onClick={() => setWeekOffset((current) => current + 1)} aria-label="Tuần sau"><Icon name="chevron" size={15} /></button>
              </div>
              {mealView === 'day' ? (
                <div className="day-plan" style={{ paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 }}>
                  {planMeals.map((meal, index) => {
                    const dropped = scheduledDrops[`${dayKey}-main-${index}`]
                    const food = (dropped && foodByName(dropped)) || foodFromBase(meal)
                    const snackName = scheduledDrops[`${dayKey}-snack-${index}`]
                    const snack = snackName ? foodByName(snackName) : undefined
                    return (
                      <div className="meal-slot-group" key={meal.type}>
                        <article
                          className={`plan-meal ${food.safe ? '' : 'warn'} ${dropTarget === `main-${index}` ? 'drag-over' : ''}`}
                          onDragOver={(event) => event.preventDefault()}
                          onDragEnter={() => setDropTarget(`main-${index}`)}
                          onDragLeave={() => setDropTarget('')}
                          onDrop={(event) => handleMealDrop(event, `main-${index}`, meal.type)}
                          {...foodHover(food)}
                        >
                          <div className="plan-time"><strong>{meal.slotTime}</strong><span>{meal.type}</span></div>
                          <img src={food.image} alt="" />
                          <h3>{food.name}</h3>
                          {!food.safe && <span className={badgeClass(food.level)}>{LEVEL_LABEL[food.level]}</span>}
                          {dropTarget === `main-${index}` && <div className="drop-hint">Thả để thay món</div>}
                        </article>
                        {index < planMeals.length - 1 && (
                          <div
                            className={`snack-dropzone ${snack ? 'filled' : ''} ${dropTarget === `snack-${index}` ? 'drag-over' : ''}`}
                            onDragOver={(event) => event.preventDefault()}
                            onDragEnter={() => setDropTarget(`snack-${index}`)}
                            onDragLeave={() => setDropTarget('')}
                            onDrop={(event) => handleMealDrop(event, `snack-${index}`, 'bữa phụ')}
                            onClick={() => !snack && setShowLibrary(true)}
                            {...foodHover(snack)}
                          >
                            {snack ? (
                              <><img src={snack.image} alt="" /><strong>{snack.name}</strong><button aria-label={`Bỏ ${snack.name}`} onClick={(event) => { event.stopPropagation(); closeHover(); setScheduledDrops((current) => { const next = { ...current }; delete next[`${dayKey}-snack-${index}`]; return next }) }}><Icon name="close" size={14} /></button></>
                            ) : (
                              <><Icon name="plus" size={14} /> Bữa phụ</>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="week-plan">
                  {days.map((day, dayIndex) => (
                    <article className={dayIndex === activeDay ? 'active' : ''} key={day.date} onClick={() => setActiveDay(dayIndex)}>
                      <header><div><span>{day.label}</span><strong>{dm(day)}</strong></div><b>{fmt(sumFoods(foodsOf(day.key)).kcal)} kcal</b></header>
                      {mealsOfDay(day.key).filter((m) => m.food).map(({ slot, food }, mealIndex) => <div className="week-meal" key={mealIndex} {...foodHover(food)}><img src={food!.image} alt="" /><span><strong>{food!.name}</strong><small>{slot} · {food!.kcal} kcal</small></span>{food!.safe ? <Icon name="check" size={14} /> : <Icon name="warn" size={14} />}</div>)}
                      <button onClick={(event) => { event.stopPropagation(); setActiveDay(dayIndex); setShowLibrary(true) }}><Icon name="plus" size={14} /> Thêm món</button>
                    </article>
                  ))}
                </div>
              )}
            </div>

            <aside className="drag-food-panel">
              <h2 className="panel-title">Món ăn</h2>
              <div className="drag-tools">
                <label className="drag-search"><Icon name="search" size={15} /><input value={dragQuery} onChange={(event) => setDragQuery(event.target.value)} placeholder="Tìm món…" aria-label="Tìm món ăn" /></label>
                <select className="drag-select" value={dragFilter} onChange={(event) => setDragFilter(event.target.value)} aria-label="Lọc theo nhóm">
                  {['Tất cả', 'Thịt heo', 'Thịt bò', 'Thịt gà', 'Thịt vịt', 'Cá & hải sản', 'Trứng & sữa', 'Rau củ', 'Ngũ cốc', 'Trái cây'].map((filter) => <option value={filter} key={filter}>{filter}</option>)}
                </select>
              </div>
              <div className="draggable-foods">
                {draggableMeals.map((meal) => (
                  <article
                    key={meal.name}
                    draggable
                    className={draggedMeal === meal.name ? 'dragging' : ''}
                    onDragStart={(event) => { closeHover(); event.dataTransfer.setData('text/plain', meal.name); event.dataTransfer.effectAllowed = 'copy'; setDraggedMeal(meal.name) }}
                    onDragEnd={() => { setDraggedMeal(''); setDropTarget('') }}
                    {...foodHover(foodByName(meal.name))}
                  >
                    <img src={meal.image} alt="" />
                    <strong>{meal.name}</strong>
                    {!meal.safe && <i className={meal.level === 1 ? 'caution-dot danger' : 'caution-dot'} aria-label={LEVEL_LABEL[meal.level]} />}
                    <button onClick={() => { closeHover(); quickScheduleMeal(meal.name) }} aria-label={`Thêm ${meal.name} vào bữa phụ`}><Icon name="plus" size={14} /></button>
                  </article>
                ))}
                {draggableMeals.length === 0 && <p className="drag-empty">Không có món phù hợp.</p>}
              </div>
              <p className="drag-hint">Kéo món vào lịch để xếp bữa</p>
            </aside>
          </section>
        </div>
      )}

      {activeNav === 'Món ăn' && (
        <div className="catalog-page">
          <PageHero eyebrow="THƯ VIỆN DINH DƯỠNG" title="Danh sách món ăn" subtitle="Rê chuột vào món để xem calo, dinh dưỡng và nguyên liệu.">
            <button className="primary-button" onClick={() => notify('Tính năng tạo món cá nhân đã sẵn sàng')}><Icon name="plus" size={16} /> Tạo món</button>
          </PageHero>

          <div className="catalog-toolbar">
            <label className="catalog-search"><Icon name="search" size={18} /><input value={catalogQuery} onChange={(event) => setCatalogQuery(event.target.value)} placeholder="Tìm món hoặc nguyên liệu…" aria-label="Tìm món ăn" /></label>
            <select className="catalog-sort" value={catalogSort} onChange={(event) => setCatalogSort(event.target.value)} aria-label="Sắp xếp"><option>Phù hợp nhất</option><option>Calo thấp nhất</option><option>Nhanh nhất</option></select>
          </div>

          <div className="catalog-chips" role="group" aria-label="Phân loại">
            {['Tất cả', 'Thịt heo', 'Thịt bò', 'Thịt gà', 'Thịt vịt', 'Cá & hải sản', 'Trứng & sữa', 'Rau củ', 'Ngũ cốc', 'Trái cây', 'Giàu đạm', 'Ít calo', 'Thuần chay'].map((item) => (
              <button className={catalogCategory === item ? 'active' : ''} aria-pressed={catalogCategory === item} onClick={() => setCatalogCategory(item)} key={item}>{item}</button>
            ))}
          </div>

          <p className="catalog-count">{catalogMeals.length} món</p>
          <div className="catalog-grid">
            {catalogMeals.map((meal) => {
              const favorite = favoriteFoods.includes(meal.name)
              return <article className="catalog-card" key={meal.name} {...foodHover(foodByName(meal.name))}>
                <div className="catalog-photo">
                  <img src={meal.image} alt="" loading="lazy" />
                  <button className={favorite ? 'favorite' : ''} aria-pressed={favorite} onClick={() => setFavoriteFoods((items) => favorite ? items.filter((item) => item !== meal.name) : [...items, meal.name])} aria-label={`Yêu thích ${meal.name}`}><Icon name="heart" size={16} /></button>
                  {!meal.safe && <span className={badgeClass(meal.level)}>{LEVEL_LABEL[meal.level]}</span>}
                </div>
                <div className="catalog-card-body">
                  <h3>{meal.name}</h3>
                  <button onClick={() => { closeHover(); quickScheduleMeal(meal.name); setActiveNav('Thực đơn') }} aria-label={`Thêm ${meal.name} vào thực đơn`}><Icon name="plus" size={16} /></button>
                </div>
              </article>
            })}
            {catalogMeals.length === 0 && <div className="catalog-empty"><h3>Không tìm thấy món phù hợp</h3><button onClick={() => { setCatalogQuery(''); setCatalogCategory('Tất cả') }}>Xem tất cả</button></div>}
          </div>
        </div>
      )}

      {activeNav === 'Tiến độ' && (
        <div className="progress-page">
          <section className="progress-page-head">
            <div>
              <p className="eyebrow">HÀNH TRÌNH CỦA BẠN</p>
              <h1>Tiến độ & sức khỏe</h1>
              <p>Cân nặng, calo và dinh dưỡng của bạn.</p>
            </div>
            <div className="progress-actions">
              <div className="range-switch">
                {['7 ngày', '30 ngày', '90 ngày'].map((range) => <button className={progressRange === range ? 'active' : ''} onClick={() => setProgressRange(range)} key={range}>{range}</button>)}
              </div>
              <button className="secondary-button" onClick={() => window.print()}><Icon name="download" size={16} /> Xuất</button>
            </div>
          </section>

          <section className="progress-stats">
            <article>
              <span className="stat-icon weight"><Icon name="chart" size={20} /></span>
              <div><small>CÂN NẶNG</small><strong>62,4 <em>kg</em></strong><p><b>↓ 1,8 kg</b></p></div>
              <div className="tiny-spark"><i /><i /><i /><i /><i /><i /><i /></div>
            </article>
            <article>
              <span className="stat-icon calorie"><Icon name="flame" size={20} /></span>
              <div><small>CALO / NGÀY</small><strong>1.764 <em>kcal</em></strong><p><b>95%</b> mục tiêu</p></div>
              <div className="stat-ring"><span>95</span></div>
            </article>
            <article>
              <span className="stat-icon streak"><Icon name="spark" size={20} /></span>
              <div><small>CHUỖI NGÀY</small><strong>12 <em>ngày</em></strong><p><b>Kỷ lục mới</b></p></div>
              <div className="streak-days"><i /><i /><i /><i /><i /><i /><i /></div>
            </article>
            <article>
              <span className="stat-icon score"><Icon name="check" size={20} /></span>
              <div><small>BÁM KẾ HOẠCH</small><strong>91<em>%</em></strong><p><b>+6%</b> kỳ trước</p></div>
              <div className="score-badge">A</div>
            </article>
          </section>

          <section className="progress-grid">
            <article className="progress-card weight-card">
              <header className="card-heading">
                <div><h2>Cân nặng</h2><p>Còn 3,4 kg · dự kiến 28/07</p></div>
                <span className="trend-positive">↓ 2,8%</span>
              </header>
              <div className="weight-chart">
                <div className="chart-y"><span>65</span><span>64</span><span>63</span><span>62</span><span>61</span></div>
                <div className="line-chart">
                  <div className="goal-line"><span>59 kg</span></div>
                  <svg viewBox="0 0 700 220" preserveAspectRatio="none" aria-label="Biểu đồ cân nặng giảm dần">
                    <defs><linearGradient id="weightArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4b9a72" stopOpacity=".24"/><stop offset="100%" stopColor="#4b9a72" stopOpacity="0"/></linearGradient></defs>
                    <path d="M10 35 C80 45 95 55 150 60 S245 82 300 93 S390 120 440 125 S525 145 580 157 S650 175 690 180 L690 220 L10 220 Z" fill="url(#weightArea)" />
                    <path d="M10 35 C80 45 95 55 150 60 S245 82 300 93 S390 120 440 125 S525 145 580 157 S650 175 690 180" fill="none" stroke="#3c8e65" strokeWidth="4" strokeLinecap="round" />
                    {[['10','35'],['150','60'],['300','93'],['440','125'],['580','157'],['690','180']].map(([cx,cy], index) => <circle key={cx} cx={cx} cy={cy} r={index === 5 ? 7 : 4} fill="white" stroke="#3c8e65" strokeWidth="3" />)}
                  </svg>
                  <div className="chart-x"><span>20/05</span><span>27/05</span><span>03/06</span><span>10/06</span><span>16/06</span></div>
                  <div className="current-weight">62,4 kg</div>
                </div>
              </div>
            </article>

            <article className="progress-card calorie-card">
              <header className="card-heading"><div><h2>Calo</h2><p>Mục tiêu {fmt(targets.kcal)} kcal</p></div></header>
              <div className="calorie-bars">
                {[82,96,89,102,91,87,95].map((value,index) => <div key={index} title={`${fmt(targets.kcal * value / 100)} kcal`}><span className={value > 100 ? 'over' : ''} style={{ height: `${value}%` }} /><small>{days[index].label}</small></div>)}
                <i className="calorie-target" />
              </div>
              <div className="bar-legend"><span><i /> Đạt</span><span><i /> Vượt</span></div>
            </article>

            <article className="progress-card macro-progress wide">
              <header className="card-heading"><div><h2>Dinh dưỡng</h2><p>Trung bình {progressRange}</p></div></header>
              <div className="macro-progress-body">
                <div className="macro-donut"><div><strong>92</strong><span>điểm</span></div></div>
                <div className="macro-list">
                  <div><span><i className="dot-protein" />Đạm</span><strong>108g <small>/ 120g</small></strong><em><b style={{ width: '90%' }} /></em></div>
                  <div><span><i className="dot-carb" />Tinh bột</span><strong>187g <small>/ 210g</small></strong><em><b style={{ width: '89%' }} /></em></div>
                  <div><span><i className="dot-fat" />Chất béo</span><strong>53g <small>/ 62g</small></strong><em><b style={{ width: '85%' }} /></em></div>
                </div>
              </div>
            </article>

          </section>
        </div>
      )}

      {activeNav === 'Hồ sơ' && (
        <div className="profile-page">
          <PageHero eyebrow="HỒ SƠ CÁ NHÂN" title="Thông tin của bạn" subtitle="Giúp NutriMate gợi ý món ăn an toàn và phù hợp hơn với bạn.">
            {profileEditing
              ? <><button className="secondary-button" onClick={cancelEditProfile}>Hủy</button><button className="primary-button" onClick={saveProfile}><Icon name="check" size={16} /> Lưu</button></>
              : <button className="secondary-button" onClick={startEditProfile}>Chỉnh sửa</button>}
          </PageHero>

          <section className="profile-card">
            <div className="profile-cover"><img src={bowlImage} alt="" /></div>
            <div className="profile-card-body">
              <div className="large-avatar" aria-hidden="true">NA</div>
              <div className="profile-name"><h2>{profileData.name}</h2><p>{profileData.gender} · Thành viên từ 5/2025</p></div>
              <ul className="profile-chips">
                <li><Icon name="target" size={15} />{profileData.goal}</li>
                <li><Icon name="flame" size={15} />{fmt(targets.kcal)} kcal/ngày</li>
                {conditions.map((item) => <li className="tone-health" key={item}><Icon name="heart" size={15} />{item}</li>)}
                {allergies.length + customAllergyTerms.length > 0 && <li className="tone-allergy"><Icon name="warn" size={15} />{allergies.length + customAllergyTerms.length} dị ứng</li>}
              </ul>
            </div>
          </section>

          <div className="profile-tabs" role="tablist">{[['Sức khỏe', 'heart'], ['Thông tin cá nhân', 'user'], ['Quyền riêng tư', 'shield']].map(([tab, icon]) => <button role="tab" aria-selected={profileTab === tab} className={profileTab === tab ? 'active' : ''} onClick={() => setProfileTab(tab)} key={tab}><Icon name={icon} size={16} />{tab}</button>)}</div>

          {profileTab === 'Sức khỏe' && (
            <section className="profile-layout">
              <div className="profile-main">
                <article className="panel profile-section">
                  <h2 className="titled"><span className="title-icon green"><Icon name="body" size={17} /></span>Chỉ số cơ thể</h2>
                  <div className="body-metrics">
                    <label>Chiều cao<div className="unit-input"><input inputMode="decimal" disabled={!profileEditing} value={profileData.height} onChange={(e) => setProfileData({ ...profileData, height: e.target.value })} /><span>cm</span></div></label>
                    <label>Cân nặng<div className="unit-input"><input inputMode="decimal" disabled={!profileEditing} value={profileData.weight} onChange={(e) => setProfileData({ ...profileData, weight: e.target.value })} /><span>kg</span></div></label>
                    <div className="bmi-result"><span>BMI</span><strong>{bmiInfo(profileData.height, profileData.weight).value}</strong><b>{bmiInfo(profileData.height, profileData.weight).label}</b></div>
                  </div>
                  <div className="bmi-scale" role="img" aria-label={`BMI ${bmiInfo(profileData.height, profileData.weight).value}, ${bmiInfo(profileData.height, profileData.weight).label}`}>
                    <span className="bmi-pointer" style={{ left: `${bmiInfo(profileData.height, profileData.weight).pos}%` }} />
                    <div><i /><i /><i /><i /></div>
                    <p><span>&lt; 18,5</span><span>18,5–22,9</span><span>23–24,9</span><span>≥ 25</span></p>
                  </div>
                </article>

                <article className="panel profile-section">
                  <h2 className="titled"><span className="title-icon orange"><Icon name="target" size={17} /></span>Mục tiêu</h2>
                  <div className="profile-fields three">
                    <label>Mục tiêu<select disabled={!profileEditing} value={profileData.goal} onChange={(e) => setProfileData({ ...profileData, goal: e.target.value })}><option>Giảm cân</option><option>Giữ cân</option><option>Tăng cân</option></select></label>
                    <label>Cân nặng mục tiêu<div className="unit-input"><input inputMode="decimal" disabled={!profileEditing} value={profileData.targetWeight} onChange={(e) => setProfileData({ ...profileData, targetWeight: e.target.value })} /><span>kg</span></div></label>
                    <label>Mức vận động<select disabled={!profileEditing} value={profileData.activity} onChange={(e) => setProfileData({ ...profileData, activity: e.target.value })}>{ACTIVITY_LEVELS.map((a) => <option key={a.label} value={a.label}>{a.label} ({a.pal})</option>)}</select></label>
                  </div>
                  <p className="calorie-recommend">Calo đề xuất <strong>{fmt(targets.kcal)} kcal/ngày</strong>{metricsValid && <> · BMR {fmt(bmrValue)} · TDEE {fmt(tdeeValue)} kcal</>}</p>
                  {plan
                    ? <p className={`plan-note ${plan.status}`}>{plan.message}{Number(profileData.goalDays) > 0 && profileData.goal !== 'Giữ cân' && <> Lộ trình {profileData.goalDays} ngày.</>} <button className="link-button" onClick={openGoal}>Điều chỉnh lộ trình</button></p>
                    : <p className="plan-note block">Nhập chiều cao (50–250 cm), cân nặng (20–250 kg) và ngày sinh hợp lệ để tính calo.</p>}
                </article>

                <article className="panel profile-section">
                  <h2 className="titled"><span className="title-icon rose"><Icon name="heart" size={17} /></span>Sức khỏe & dị ứng</h2>
                  <div className="health-group"><strong>Bệnh lý nền</strong><div className="health-options">{conditionList.map((c) => c.name).map((item) => <button disabled={!profileEditing} aria-pressed={conditions.includes(item)} className={conditions.includes(item) ? 'selected' : ''} onClick={() => toggleHealthItem(item, 'condition')} key={item}>{item}</button>)}</div></div>
                  <div className="health-group"><strong>Dị ứng thực phẩm</strong><div className="health-options">{allergenList.map((a) => a.name).map((item) => <button disabled={!profileEditing} aria-pressed={allergies.includes(item)} className={allergies.includes(item) ? 'selected' : ''} onClick={() => toggleHealthItem(item, 'allergy')} key={item}>{item}</button>)}</div>
                    <label className="medicine-field"><span className="field-label"><Icon name="warn" size={14} /> Dị ứng khác</span><input disabled={!profileEditing} value={profileData.allergyNote} onChange={(e) => setProfileData({ ...profileData, allergyNote: e.target.value })} placeholder="Tên nguyên liệu, cách nhau bằng dấu phẩy. VD: dứa, nấm" /></label></div>
                  <div className="health-group">
                    <strong>Thai kỳ</strong>
                    <div className="health-options">{['Không áp dụng', 'Đang mang thai', 'Sau sinh / Cho con bú'].map((item) => <button disabled={!profileEditing} aria-pressed={profileData.pregnancy === item} className={profileData.pregnancy === item ? 'selected' : ''} onClick={() => setProfileData({ ...profileData, pregnancy: item })} key={item}>{item}</button>)}</div>
                    {profileData.pregnancy !== 'Không áp dụng' && <label className="pregnancy-detail">{profileData.pregnancy === 'Đang mang thai' ? 'Tuần thai' : 'Thời gian sau sinh'}<div className="unit-input"><input type="number" min="1" max={profileData.pregnancy === 'Đang mang thai' ? '42' : '36'} disabled={!profileEditing} value={profileData.pregnancyTime} onChange={(e) => setProfileData({ ...profileData, pregnancyTime: e.target.value })} /><span>{profileData.pregnancy === 'Đang mang thai' ? 'tuần' : 'tháng'}</span></div></label>}
                  </div>
                  <label className="medicine-field"><span className="field-label"><Icon name="pill" size={14} /> Thuốc đang dùng</span><input disabled={!profileEditing} value={profileData.medicine} onChange={(e) => setProfileData({ ...profileData, medicine: e.target.value })} placeholder="Ví dụ: Metformin" /></label>
                </article>
              </div>

              <aside className="panel profile-aside">
                <h2 className="titled"><span className="title-icon green"><Icon name="shield" size={17} /></span>Đang áp dụng</h2>
                <dl>
                  <div><dt>Calo mỗi ngày</dt><dd>{fmt(targets.kcal)} kcal</dd></div>
                  <div><dt>Bệnh lý</dt><dd>{conditions.length ? conditions.join(', ') : 'Không'}</dd></div>
                  <div><dt>Dị ứng</dt><dd>{[...allergies, ...customAllergyTerms].length ? [...allergies, ...customAllergyTerms].join(', ') : 'Không'}</dd></div>
                  {profileData.pregnancy !== 'Không áp dụng' && <div><dt>Thai kỳ</dt><dd>{profileData.pregnancy} · {profileData.pregnancyTime} {profileData.pregnancy === 'Đang mang thai' ? 'tuần' : 'tháng'}</dd></div>}
                </dl>
                <p>Món không phù hợp sẽ tự bị loại khỏi gợi ý.</p>
              </aside>
            </section>
          )}

          {profileTab === 'Thông tin cá nhân' && <section className="panel profile-section personal-panel"><div className="profile-fields two"><label>Họ và tên<input disabled={!profileEditing} value={profileData.name} onChange={(e) => setProfileData({ ...profileData, name: e.target.value })} /></label><label>Ngày sinh<input type="date" disabled={!profileEditing} value={profileData.birth} onChange={(e) => setProfileData({ ...profileData, birth: e.target.value })} /></label><label>Giới tính<select disabled={!profileEditing} value={profileData.gender} onChange={(e) => setProfileData({ ...profileData, gender: e.target.value })}><option>Nữ</option><option>Nam</option><option>Khác</option></select></label><label>Số điện thoại<input type="tel" disabled={!profileEditing} value={profileData.phone} onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })} /></label></div></section>}

          {profileTab === 'Quyền riêng tư' && <section className="panel profile-section privacy-panel"><span className="privacy-badge"><Icon name="shield" size={26} /></span><h2>Dữ liệu chỉ nằm trên thiết bị này</h2><p>Hồ sơ sức khỏe và dị ứng được lưu và xử lý ngay trong trình duyệt, không gửi lên máy chủ.</p><button className="danger-button" onClick={() => { if (window.confirm('Xóa toàn bộ hồ sơ trên thiết bị này? Không thể hoàn tác.')) { localStorage.removeItem('nutrimate-profile'); localStorage.removeItem('nutrimate-menu'); setScheduledDrops({}); notify('Đã xóa hồ sơ và thực đơn trên thiết bị') } }}>Xóa dữ liệu hồ sơ</button></section>}
        </div>
      )}

      {activeNav === 'Cài đặt' && (
        <div className="settings-page">
          <PageHero eyebrow="TÙY CHỈNH" title="Cài đặt" subtitle="Thay đổi được lưu tự động trên thiết bị này." />

          <div className="settings-stack">
            <article className="panel">
              <h2 className="titled"><span className="title-icon orange"><Icon name="clock" size={17} /></span>Nhắc nhở</h2>
              {([['mealReminder', 'Nhắc giờ ăn', 'Trước mỗi bữa đã lên lịch'], ['waterReminder', 'Nhắc uống nước', 'Mỗi 2 giờ trong ngày']] as const).map(([key, title, detail]) => (
                <div className="setting-row" key={key}>
                  <div><strong>{title}</strong><small>{detail}</small></div>
                  <button role="switch" aria-checked={appSettings[key]} aria-label={title} className={appSettings[key] ? 'switch on' : 'switch'} onClick={() => setAppSettings({ ...appSettings, [key]: !appSettings[key] })}><i /></button>
                </div>
              ))}
            </article>

            <article className="panel">
              <h2 className="titled"><span className="title-icon rose"><Icon name="shield" size={17} /></span>Dữ liệu</h2>
              <div className="setting-row">
                <div><strong>Xuất dữ liệu</strong><small>Tải về tệp JSON</small></div>
                <button className="secondary-button" onClick={exportLocalData}><Icon name="download" size={16} /> Xuất</button>
              </div>
              <div className="setting-row">
                <div><strong>Xóa toàn bộ dữ liệu</strong><small>Không thể hoàn tác</small></div>
                <button className="danger-button" onClick={() => { if (window.confirm('Xóa toàn bộ dữ liệu NutriMate trên thiết bị này? Không thể hoàn tác.')) { localStorage.clear(); notify('Đã xóa toàn bộ dữ liệu') } }}>Xóa</button>
              </div>
            </article>

            <p className="settings-version">NutriMate v1.0</p>
          </div>
        </div>
      )}

      <div className={activeNav === 'Tổng quan' ? '' : 'route-hidden'}>
      <section className="page-head">
        <div>
          <p className="eyebrow">KẾ HOẠCH DINH DƯỠNG</p>
          <h1>Chào buổi sáng, An</h1>
          <p>Hôm nay là một ngày tuyệt vời để chăm sóc bản thân.</p>
        </div>
        <div className="head-actions">
          <button className="secondary-button" onClick={shareMenu}><Icon name="share" size={17} /> Chia sẻ</button>
          <button className="secondary-button" onClick={exportShopping}><Icon name="download" size={17} /> Đi chợ (PDF)</button>
        </div>
      </section>

      <section className="workspace">
        <aside className="assistant-panel">
          <div className="assistant-head">
            <div className="bot-avatar"><Icon name="spark" size={21} /></div>
            <div><strong>Trợ lý Nutri</strong></div>
          </div>
          <div className="chat-body">
            <div className="bot-message">
              <p>Chào Ngọc Anh! Tôi đã xem qua thực đơn hôm nay của bạn.</p>
              <div className="insight"><Icon name="check" size={16} /><span><strong>Thực đơn khá cân bằng</strong><small>Đạt 92% nhu cầu dinh dưỡng</small></span></div>
              <p>Bữa tối hơi cao natri do phần sốt. Bạn muốn tôi gợi ý một lựa chọn nhẹ nhàng hơn không?</p>
            </div>
            <span className="message-time">Nutri · 08:32</span>
            {chat.map((turn, index) => turn.role === 'user'
              ? <div className="user-message" key={index}>{turn.text}</div>
              : <div className="bot-message" key={index}><p style={{ whiteSpace: 'pre-line' }}>{turn.text}</p>{turn.action === 'pdf' && <button className="chat-action" onClick={exportShopping}><Icon name="download" size={14} /> Mở danh sách đi chợ</button>}{turn.action === 'goal' && <button className="chat-action" onClick={openGoal}><Icon name="target" size={14} /> Mở Lộ trình</button>}{turn.local && <small className="chat-source">Xử lý trên máy</small>}</div>)}
            {chatBusy && chat[chat.length - 1]?.role === 'user' && <div className="bot-message"><p>Nutri đang trả lời…</p></div>}
            <div className="quick-actions">
              <button onClick={() => quickAsk('Gợi ý món thay thế ít natri')}><Icon name="spark" size={15} /> Gợi ý món thay thế</button>
              <button onClick={() => quickAsk('Phân tích chi tiết thực đơn')}><Icon name="chart" size={15} /> Phân tích chi tiết</button>
            </div>
          </div>
          <form className="chat-input" onSubmit={sendMessage}>
            <input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Hỏi Nutri về dinh dưỡng..." aria-label="Tin nhắn cho trợ lý" />
            <button className="send-button" aria-label="Gửi tin nhắn" disabled={!message.trim() || chatBusy}><Icon name="send" size={17} /></button>
          </form>
        </aside>

        <div className="planner-panel">
          <div className="planner-head">
            <h2>16 – 22 tháng 6</h2>
            <div className="planner-actions">
              <button className="primary-button" onClick={() => setActiveNav('Thực đơn')}>Lập thực đơn</button>
            </div>
          </div>
          <div className="day-tabs">
            {days.map((day, index) => (
              <button key={day.date} className={activeDay === index ? 'day active' : 'day'} onClick={() => setActiveDay(index)}>
                <span>{day.label}</span><strong>{day.date}</strong>
              </button>
            ))}
          </div>
          <div className="selected-summary">
            <span><Icon name="calendar" size={16} /> {days[activeDay].isToday ? 'Hôm nay' : `${days[activeDay].label}, ${dm(days[activeDay])}`}</span>
            <span>3 bữa · {totals.kcal.toLocaleString('vi-VN')} kcal</span>
          </div>
          <div className="meal-list">
            {planMeals.map((meal) => (
              <article className={`meal-card ${meal.safe ? 'safe' : 'warn'}`} key={meal.type} {...foodHover(foodFromBase(meal))}>
                <div className="meal-time"><strong>{meal.slotTime}</strong><span>{meal.type}</span></div>
                <img src={meal.image} alt="" />
                <div className="meal-copy">
                  <div className="meal-title"><h3>{meal.name}</h3>{!meal.safe && <span className={badgeClass(meal.level)}>{LEVEL_LABEL[meal.level]}</span>}</div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      </div>

      {showLibrary && (
        <div className="library-backdrop" onMouseDown={() => setShowLibrary(false)}>
          <section className="food-library" onMouseDown={(e) => e.stopPropagation()}>
            <header className="library-head">
              <h2>Thêm món · {days[activeDay].label}, {dm(days[activeDay])}</h2>
              <button className="modal-close" onClick={() => setShowLibrary(false)} aria-label="Đóng"><Icon name="close" /></button>
            </header>
            <div className="library-tools">
              <label className="food-search"><Icon name="search" size={18} /><input autoFocus value={foodQuery} onChange={(e) => setFoodQuery(e.target.value)} placeholder="Tìm món…" aria-label="Tìm món ăn" /></label>
            </div>
            <div className="category-pills">
              {['Tất cả', 'Thịt heo', 'Thịt bò', 'Thịt gà', 'Thịt vịt', 'Cá & hải sản', 'Trứng & sữa', 'Rau củ', 'Ngũ cốc', 'Trái cây'].map((category) => (
                <button className={foodCategory === category ? 'active' : ''} onClick={() => setFoodCategory(category)} key={category}>{category}</button>
              ))}
            </div>
            <div className="food-grid">
              {filteredMeals.map((meal) => {
                const isAdded = addedMeals.includes(meal.name)
                return (
                  <article className="food-card" key={meal.name} {...foodHover(foodByName(meal.name))}>
                    <div className="food-photo">
                      <img src={meal.image} alt="" loading="lazy" />
                      {!meal.safe && <span className={badgeClass(meal.level)}>{LEVEL_LABEL[meal.level]}</span>}
                    </div>
                    <div className="food-info">
                      <h3>{meal.name}</h3>
                      <button disabled={isAdded} className={isAdded ? 'added-button' : 'add-food-button'} onClick={() => addMeal(meal.name)}>
                        {isAdded ? 'Đã thêm' : 'Thêm'}
                      </button>
                    </div>
                  </article>
                )
              })}
              {filteredMeals.length === 0 && <div className="empty-food"><Icon name="bowl" size={30} /><strong>Không tìm thấy món phù hợp</strong><span>Thử từ khóa hoặc nhóm bữa ăn khác.</span></div>}
            </div>
            <footer className="library-foot">
              <span>{addedMeals.length} món đã chọn</span>
              <button className="primary-button" onClick={() => { setShowLibrary(false); notify(`Đã cập nhật thực đơn với ${addedMeals.length} món mới`) }}>Hoàn tất</button>
            </footer>
          </section>
        </div>
      )}

      {showGoal && (
        <div className="modal-backdrop" onMouseDown={() => setShowGoal(false)}>
          <section className="goal-modal" onMouseDown={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowGoal(false)} aria-label="Đóng"><Icon name="close" /></button>
            <div className="modal-icon"><Icon name="chart" size={23} /></div>
            <p className="eyebrow">LỘ TRÌNH THÔNG MINH</p>
            <h2>Điều chỉnh mục tiêu</h2>
            <p>NutriMate sẽ tính mức năng lượng an toàn dựa trên sinh trắc và thời gian của bạn.</p>
            <div className="goal-options">
              {(['Giảm cân', 'Giữ cân', 'Tăng cân'] as GoalType[]).map((item) => <button className={goalDraft.goal === item ? 'active' : ''} aria-pressed={goalDraft.goal === item} onClick={() => setGoalDraft({ ...goalDraft, goal: item })} key={item}>{item}</button>)}
            </div>
            {goalDraft.goal !== 'Giữ cân' && <>
              <label>{goalDraft.goal === 'Giảm cân' ? 'Số kg muốn giảm' : 'Số kg muốn tăng'} <strong>{String(goalDraft.kg).replace('.', ',')} kg</strong><input type="range" min="0.5" max="20" step="0.5" value={goalDraft.kg} onChange={(e) => setGoalDraft({ ...goalDraft, kg: Number(e.target.value) })} /></label>
              <label>Thời gian thực hiện <strong>{goalDraft.weeks} tuần ({goalDraft.weeks * 7} ngày)</strong><input type="range" min="1" max="52" value={goalDraft.weeks} onChange={(e) => setGoalDraft({ ...goalDraft, weeks: Number(e.target.value) })} /></label>
            </>}
            {draftPlan ? (
              <div className={`safe-target ${draftPlan.status}`}>
                <Icon name={draftPlan.status === 'ok' ? 'check' : 'warn'} size={18} />
                <span>
                  <strong>{draftPlan.status === 'ok' ? 'Lộ trình an toàn' : draftPlan.status === 'warn' ? 'Nên điều chỉnh lộ trình' : 'Không thể thiết lập'} · {fmt(draftPlan.dailyKcal)} kcal/ngày</strong>
                  <small>{draftPlan.message} (TDEE {fmt(tdeeValue)} kcal)</small>
                </span>
              </div>
            ) : <div className="safe-target block"><Icon name="warn" size={18} /><span><strong>Thiếu chỉ số cơ thể</strong><small>Cập nhật chiều cao, cân nặng và ngày sinh trong Hồ sơ trước.</small></span></div>}
            <button className="primary-button full" disabled={!draftPlan || draftPlan.status === 'block'} onClick={saveGoal}>Lưu lộ trình</button>
          </section>
        </div>
      )}
      {sharedMenu && (
        <div className="modal-backdrop" onMouseDown={closeShared}>
          <section className="goal-modal shared-menu" role="dialog" aria-label={sharedMenu.title} onMouseDown={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={closeShared} aria-label="Đóng"><Icon name="close" /></button>
            <p className="eyebrow">THỰC ĐƠN ĐƯỢC CHIA SẺ</p>
            <h2>{sharedMenu.title}</h2>
            <p>Nhãn cảnh báo được tính theo hồ sơ sức khỏe trên máy của bạn.</p>
            <div className="shared-days">
              {sharedMenu.days.map((day) => {
                const foods = day.dishes.map((code) => (code ? library.find((m) => m.code === code) : undefined)).filter((m): m is NonNullable<typeof m> => Boolean(m))
                return (
                  <article key={day.label}>
                    <header><strong>{day.label}</strong><span>{fmt(foods.reduce((sum, f) => sum + f.kcal, 0))} kcal</span></header>
                    <ul>{foods.map((f, i) => <li key={i}>{f.name}{!f.safe && <span className={badgeClass(f.level)}>{LEVEL_LABEL[f.level]}</span>}</li>)}</ul>
                  </article>
                )
              })}
            </div>
            <button className="primary-button full" onClick={useSharedMenu}>Dùng thực đơn này cho tuần hiện tại</button>
          </section>
        </div>
      )}
      {hover && <FoodPopover hover={hover} />}
      {toast && <div className="toast"><Icon name="check" size={17} /> {toast}</div>}
    </main>
  )
}

export default App
