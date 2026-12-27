import { DragEvent, FocusEvent, FormEvent, MouseEvent, PointerEvent, ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { COOKING_TAGS, DISH_CATEGORIES, allergens as allergenList, autoCategories, conditions as conditionList, deriveDish, dishes, drugCodesFromText, ingredientByCode, isUserDish, setUserCatalog, type Dish, type Ingredient } from './data'
import { ACTIVITY_LEVELS, MIN_KCAL, ageFrom, bmiAsian, bmr, isValidHeight, isValidWeight, palOf, planGoal, tdee, type GoalType, type Sex } from './logic/nutrition'
import { SHARE_PARAM, decodeShare, printShoppingList, shareUrl, shoppingList, type SharedMenu } from './logic/menu'
import { checkDish, type HealthProfile, type SafetyLevel, type Warning } from './logic/ruleEngine'
import { askNutri, chatAvailable, type ChatTurn } from './api/chat'
import type { Interpret, Interpretation } from './logic/assistant'
import { Icon } from './components/Icon'
import { foldVi, matchesSearch, searchScore } from './logic/text'
import { DIETS, LUNAR_PLANS, dietWarnings, dishSources, isLunarFastDay, type DietKey } from './logic/diet'
import { toLunar } from './logic/lunar'
import { profileCode, profileFile, readProfile, type ProfilePacket } from './logic/profileTransfer'
import { MEAL_SHARE, buildCombo, dessertFrom, roleOf, type ComboItem } from './logic/combo'
import { DishEditor, type DishSaveResult } from './components/DishEditor'
import { clearUserData, compressImage, exportBackup, importBackup, loadUserData, saveHidden, saveImage, write } from './storage/userData'

function PageHero({ eyebrow, title, subtitle, children }: { eyebrow: string; title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <section className="hero-head">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {subtitle && <p className="hero-sub">{subtitle}</p>}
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
  return { value: bmi ? bmi.toFixed(1).replace('.', ',') : '—', label: result?.label ?? (height && weight ? 'Chưa hợp lệ' : 'Chưa nhập'), pos: bmi ? pos : -100 }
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
/** Màu nền ảnh bìa hồ sơ (khi chưa tải ảnh riêng). */
const COVER_COLORS = [
  { key: 'xanh-la', label: 'Xanh lá', css: 'linear-gradient(120deg,#2f7d58 0%,#5fae84 55%,#b9dfc8 100%)' },
  { key: 'xanh-bien', label: 'Xanh biển', css: 'linear-gradient(120deg,#1f5f8b 0%,#3d8fc4 55%,#bfe0f2 100%)' },
  { key: 'cam-dao', label: 'Cam đào', css: 'linear-gradient(120deg,#d9693b 0%,#f0a26a 55%,#fbe0c4 100%)' },
  { key: 'tim', label: 'Tím oải hương', css: 'linear-gradient(120deg,#5b4a9e 0%,#8f7fd0 55%,#ddd6f5 100%)' },
  { key: 'hong', label: 'Hồng', css: 'linear-gradient(120deg,#b8456b 0%,#e27c9c 55%,#f8d6e2 100%)' },
  { key: 'than', label: 'Xám than', css: 'linear-gradient(120deg,#26312b 0%,#4b5a52 55%,#a9b5ae 100%)' },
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

let libraryMeals = dishes.map(mealOf)
const mealByCode = new Map(libraryMeals.map((meal) => [meal.code, meal]))

// Thực đơn mặc định của ngày (món lấy từ CSDL)
const baseMeals = [
  { ...mealByCode.get('M079')!, type: 'Bữa sáng', slotTime: '07:30' },
  { ...mealByCode.get('M038')!, type: 'Bữa trưa', slotTime: '12:00' },
  { ...mealByCode.get('M054')!, type: 'Bữa tối', slotTime: '18:30' },
]

type Safety = { level: SafetyLevel; warnings: Warning[]; safe: boolean }

let dishByCode = new Map(dishes.map((dish) => [dish.code, dish]))

// ---------- Dữ liệu riêng của người dùng (IndexedDB) gộp vào danh mục ----------
const originalImage = new Map(dishes.map((dish) => [dish.code, dish.image]))
let objectUrls: string[] = []
/** Nạp món / nguyên liệu / ảnh của người dùng vào danh mục chung. Trả về ảnh bìa (nếu có). */
async function applyUserData() {
  const data = await loadUserData()
  setUserCatalog(data.dishes, data.ingredients)
  objectUrls.forEach((url) => URL.revokeObjectURL(url))
  objectUrls = []
  let cover: string | null = null
  const urlOf = (blob: Blob) => { const url = URL.createObjectURL(blob); objectUrls.push(url); return url }
  for (const dish of dishes) dish.image = data.images.has(dish.code) ? urlOf(data.images.get(dish.code)!) : (originalImage.get(dish.code) ?? null)
  if (data.images.has('cover')) cover = urlOf(data.images.get('cover')!)
  libraryMeals = dishes.map(mealOf)
  dishByCode = new Map(dishes.map((dish) => [dish.code, dish]))
  return { hidden: data.hidden, cover }
}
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

// Hồ sơ trống: người dùng tự nhập lần đầu
const defaultProfile = {
  name: '', birth: '', gender: '', phone: '',
  height: '', weight: '', activity: 'Vận động nhẹ', goal: 'Giữ cân',
  targetWeight: '', goalDays: '90', medicine: '', allergyNote: '', pregnancy: 'Không áp dụng', pregnancyTime: '',
  diets: '', lunarPlan: '2', // chế độ ăn / tôn giáo (mã cách nhau bằng dấu phẩy), số ngày chay âm lịch mỗi tháng
}
type ProfileData = typeof defaultProfile
type SavedProfile = Partial<ProfileData> & { conditions?: string[]; allergies?: string[] }
const savedProfile = loadJson<SavedProfile>('nutrimate-profile')
const initialsOf = (name: string) => name.trim().split(/\s+/).filter(Boolean).slice(-2).map((w) => w[0]!.toUpperCase()).join('')

/** Nhật ký cân nặng người dùng tự ghi (lưu trên máy). */
type WeightEntry = { date: string; kg: number }

/** Tin nhắn trong khung chat: `local` = trả lời ngay trên máy (nlp.js), không qua Gemini. */
type UiTurn = ChatTurn & { local?: boolean; action?: 'pdf' | 'goal' | 'applyDay' | 'applyMeal'; plan?: { dayKey: string; names: string[] }; mealPlan?: { dayKey: string; index: number; names: string[]; label: string }; dishes?: string[] }

/** Mã món Gemini chèn vào câu trả lời, VD "Cháo gà [[M004]]". */
const DISH_TOKEN = /\s*\[\[(M\d{1,4})\]\]/g

// NLP offline: tải và huấn luyện nlp.js một lần, khi người dùng hỏi lần đầu
let interpreter: Promise<Interpret> | null = null
const getInterpreter = () => (interpreter ??= import('./logic/assistant').then((m) => m.createAssistant(dishes)).catch((error) => {
  interpreter = null // lần sau thử tải lại (VD khi có mạng trở lại)
  throw error
}))

// Dự phòng khi chưa tải được nlp.js: nhận các câu thường gặp bằng từ khóa
const QUICK_INTENTS: [RegExp, Interpretation['intent']][] = [
  [/^(tro giup|giup|help|huong dan|ban lam duoc gi)/, 'help'],
  [/^(xin )?chao|^hello|^hi\b/, 'greet'],
  [/^(nho |giup toi |hay )?(tao|lam) (giup (toi )?)?(mon|cong thuc)\b/, 'dish.create'],
  [/di cho|pdf|mua sam/, 'menu.pdf'],
  [/chia se/, 'menu.share'],
  [/thuc don|^(hom nay|ngay mai|toi nay) an gi|ca ngay/, 'suggest.day'],
  [/dam|protein/, 'suggest.protein'],
  [/it calo|giam can|it beo/, 'suggest.lowcal'],
  [/chay/, 'suggest.vegan'],
  [/bmi|bmr|tdee/, 'info.bmi'],
  [/calo|kcal/, 'info.kcal'],
  [/\bcombo\b|trang mieng|mam com/, 'suggest.combo'],
  [/goi y/, 'suggest.safe'],
]
/** Lệnh thao tác trên app: luôn chạy tại máy, kể cả khi có mạng. */
const APP_ACTIONS = new Set<NonNullable<Interpretation['intent']>>([
  'help', 'nav.overview', 'nav.menu', 'nav.catalog', 'nav.progress', 'nav.profile', 'nav.settings',
  'view.week', 'view.day', 'day.next', 'day.prev', 'week.next', 'week.prev',
  'menu.share', 'menu.pdf', 'goal.open', 'dish.add', 'dish.remove', 'dish.create',
])
/** Câu ra lệnh cho app: "thêm phở vào bữa sáng", "xem cả tuần", "ngày mai", "xuất PDF"… Câu hỏi ("nên…", "gì", "?") thì không. */
const isAppCommand = (text: string) => {
  const t = foldVi(text).trim().replace(/[.!]+$/, '').replace(/^(hay|lam on|giup (toi|minh|t)|cho (toi|minh|t)|(toi|minh|t) muon|nutri oi|oi)\s+/, '')
  if (/\?|\bnen\b|\bgi\b|\bsao\b|co duoc|co nen|the nao|bao nhieu|tai sao|vi sao|khong\s*$/.test(t)) return false
  return /^(them|xep|bo|xoa|doi|thay|mo|chuyen|sang|qua|xem|quay lai|ve|xuat|in|tai|chia se|gui|tao|lap|dat|tro giup|help|huong dan)\b/.test(t)
    || /^(ngay mai|hom qua|tuan sau|tuan truoc|tuan toi|ca tuan|tung ngay|tong quan|thuc don|mon an|ho so|tien do|cai dat|lo trinh|danh sach mon)$/.test(t)
}
const MAX_EXTRA = 6 // món thêm tối đa trong một bữa chính (ngoài món đầu)
/** Ô đang chọn món: "snack-0", "main-1@0" (đổi món thứ 0 của bữa trưa), "main-1@+" (thêm món vào bữa trưa). */
const parseTarget = (target: string): { kind: 'snack'; index: number } | { kind: 'main'; index: number; pos: number | 'add' } => {
  const [slot, pos = '0'] = target.split('@')
  const index = Number(slot.split('-')[1]) || 0
  return slot.startsWith('snack') ? { kind: 'snack', index } : { kind: 'main', index, pos: pos === '+' ? 'add' : Number(pos) || 0 }
}
const withNote = <T extends { text: string }>(answer: T, note: string): T => (note ? { ...answer, text: `${note}\n${answer.text}` } : answer)
const quickInterpret = (text: string): Interpretation | null => {
  const t = foldVi(text)
  // Câu tư vấn (bệnh, "nên…", "có được…", "tại sao…") để dành cho trợ lý AI
  if (/\bnen\b|co duoc|tai sao|vi sao|benh|\bbi\b|mang thai|cho con bu/.test(t)) return null
  const hit = QUICK_INTENTS.find(([pattern]) => pattern.test(t))
  return hit ? { intent: hit[1], score: 0.8 } : null
}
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
        {/^https?:/.test(food.image) && <p className="food-popover-credit">Ảnh: {food.image.includes('commons.wikimedia.org') ? 'Wikimedia Commons' : new URL(food.image).hostname.replace(/^www\./, '')}</p>}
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
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update) }
  }, [])
  const [toast, setToast] = useState('')
  const [showGoal, setShowGoal] = useState(false)
  const [showLibrary, setShowLibrary] = useState(false)
  const [foodQuery, setFoodQuery] = useState('')
  const [foodCategory, setFoodCategory] = useState('Tất cả')
  const [addedMeals, setAddedMeals] = useState<string[]>([])
  // Bảng Thêm món mở từ ô "+ Bữa phụ" → món chọn vào đúng ô đó; mở từ "Thêm món" → vào bữa phụ còn trống
  const [libraryTarget, setLibraryTarget] = useState<string | null>(null)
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
  const [profileEditing, setProfileEditing] = useState(!savedProfile)
  const [conditions, setConditions] = useState<string[]>(savedProfile?.conditions ?? [])
  const [allergies, setAllergies] = useState<string[]>(savedProfile?.allergies ?? [])
  const [weightLog, setWeightLog] = useState<WeightEntry[]>(() => loadJson<WeightEntry[]>('nutrimate-weights') ?? [])
  const [weightInput, setWeightInput] = useState({ date: dateKey(new Date()), kg: '' })
  const [profileData, setProfileData] = useState<ProfileData>(() => {
    const { conditions: _c, allergies: _a, ...rest } = savedProfile ?? {}
    return { ...defaultProfile, ...rest }
  })
  const [catalogQuery, setCatalogQuery] = useState('')
  const [catalogCategory, setCatalogCategory] = useState('Tất cả')
  // Món / nguyên liệu / ảnh của người dùng (IndexedDB): catalogRev tăng mỗi lần nạp lại
  const [catalogRev, setCatalogRev] = useState(0)
  const [hiddenCodes, setHiddenCodes] = useState<string[]>([])
  const [coverUrl, setCoverUrl] = useState<string | null>(null)
  const [coverColor, setCoverColor] = useState<string>(() => loadJson<string>('nutrimate-cover-color') ?? 'xanh-la')
  const [coverPicker, setCoverPicker] = useState(false)
  const [profileCodeInput, setProfileCodeInput] = useState('')
  const profileFilePicker = useRef<HTMLInputElement>(null)
  const [dishEditor, setDishEditor] = useState<{ dish?: Dish; aiRequest?: string } | null>(null)
  const [cardMenu, setCardMenu] = useState<string | null>(null)
  const imagePicker = useRef<HTMLInputElement>(null)
  const imageTarget = useRef('')
  const backupPicker = useRef<HTMLInputElement>(null)
  const [catalogSort, setCatalogSort] = useState('Phù hợp nhất')
  const [favoriteFoods, setFavoriteFoods] = useState<string[]>([])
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
  // Chế độ ăn chay / tôn giáo: luật theo ngày (chay âm lịch, thứ Sáu) tính cho ngày đang xem trong thực đơn
  const dietKeys = useMemo(() => profileData.diets.split(',').filter((k): k is DietKey => DIETS.some((d) => d.key === k)), [profileData.diets])
  const dietProfile = useMemo(() => ({ diets: dietKeys, lunarPlan: profileData.lunarPlan || '2' }), [dietKeys, profileData.lunarPlan])
  const activeDate = useMemo(() => { const [y, m, d] = dayKey.split('-').map(Number); return new Date(y, m - 1, d) }, [dayKey])
  const dayDietNote = (() => {
    const label = `${days[activeDay].label} ${dm(days[activeDay])}`
    if (dietKeys.includes('chay_am_lich') && !dietKeys.includes('thuan_chay') && !dietKeys.includes('chay_trung_sua') && isLunarFastDay(activeDate, dietProfile.lunarPlan)) {
      const l = toLunar(activeDate)
      return `${label} là ngày ${l.day}/${l.month} âm lịch, ngày chay của bạn: món có thịt, cá, hải sản, trứng, nước mắm bị chặn.`
    }
    if (dietKeys.includes('kieng_thit_thu_sau') && activeDate.getDay() === 5) return `${label}: bạn kiêng thịt ngày thứ Sáu, món có thịt bị chặn (được ăn cá).`
    return ''
  })()
  const safetyOf = (dish: Dish): Safety => {
    const checked = checkDish(dish, healthProfile)
    const diet = dietKeys.length ? dietWarnings(dishSources(dish, (code) => ingredientByCode.get(code)), dietProfile, activeDate) : []
    const result = { level: Math.min(checked.level, ...diet.map((w) => w.level)) as SafetyLevel, warnings: [...diet, ...checked.warnings].sort((a, b) => a.level - b.level) }
    const hit = dish.recipe.map((r) => ingredientByCode.get(r.ingredient)?.name).find((n) => n && customAllergyTerms.some((t) => n.toLowerCase().includes(t)))
    const warnings: Warning[] = hit ? [{ rule: 'TU_KHAI', level: 1, reason: `Món có ${hit.toLowerCase()} — bạn đã khai báo dị ứng.` }, ...result.warnings] : result.warnings
    const level: SafetyLevel = hit ? 1 : result.level
    return { level, warnings, safe: level === 3 }
  }
  const safetyByCode = useMemo(() => new Map(dishes.map((dish) => [dish.code, safetyOf(dish)])), [healthProfile, customAllergyTerms, catalogRev, dietProfile, activeDate]) // eslint-disable-line react-hooks/exhaustive-deps
  const withSafety = <T extends Meal>(meal: T): T & Safety => ({ ...meal, ...safetyByCode.get(meal.code)! })
  const library = useMemo(() => libraryMeals.map(withSafety), [safetyByCode])
  // Danh sách để chọn / gợi ý: bỏ món gốc người dùng đã ẩn (món đã xếp trong thực đơn vẫn hiện bình thường)
  const shownLibrary = useMemo(() => library.filter((meal) => !hiddenCodes.includes(meal.code)), [library, hiddenCodes])
  const planMeals = useMemo(() => baseMeals.map(withSafety), [safetyByCode])

  const foodFromBase = (meal: (typeof planMeals)[number]): Food => ({ ...meal, meta: `${meal.type} · ${meal.slotTime}` })
  const foodByName = (name: string): Food | undefined => {
    const item = library.find((meal) => meal.name === name)
    if (item) return { ...item, meta: item.tags.join(' · ') }
    const base = planMeals.find((meal) => meal.name === name)
    return base && foodFromBase(base)
  }

  /** Tên các món của bữa chính `index` (một bữa có nhiều món): món đầu ở "<ngày>-main-i", món thêm ở "<ngày>-main-i-x1…".
   *  main === '' nghĩa là người dùng đã bỏ món đầu (không dùng lại món mặc định). */
  const mealNames = (drops: Record<string, string>, key: string, index: number) => {
    const main = drops[`${key}-main-${index}`]
    const extras = Array.from({ length: MAX_EXTRA }, (_, n) => drops[`${key}-main-${index}-x${n + 1}`]).filter((name): name is string => Boolean(name))
    return [...(main === '' ? [] : [main || planMeals[index].name]), ...extras]
  }
  const mealFood = (name: string, index: number) => foodByName(name) ?? (name === planMeals[index].name ? foodFromBase(planMeals[index]) : undefined)
  /** Ghi lại toàn bộ món của một bữa chính (thứ tự giữ nguyên, món đầu là món chính của bữa). */
  const withMeal = (drops: Record<string, string>, key: string, index: number, names: string[]) => {
    const next = { ...drops, [`${key}-main-${index}`]: names[0] ?? '' }
    for (let n = 1; n <= MAX_EXTRA; n += 1) delete next[`${key}-main-${index}-x${n}`]
    names.slice(1, MAX_EXTRA + 1).forEach((name, n) => { next[`${key}-main-${index}-x${n + 1}`] = name })
    return next
  }
  const setMeal = (key: string, index: number, update: (names: string[]) => string[]) =>
    setScheduledDrops((current) => withMeal(current, key, index, update(mealNames(current, key, index))))

  // Các món của một ngày theo thứ tự ô: sáng (nhiều món), phụ, trưa, phụ, tối
  const mealsOfDay = (key: string) => planMeals.flatMap((meal, index) => {
    const snack = scheduledDrops[`${key}-snack-${index}`]
    const foods = mealNames(scheduledDrops, key, index).map((name) => mealFood(name, index)).filter((food): food is Food => Boolean(food))
    const items: { slot: string; food: Food | undefined }[] = foods.length ? foods.map((food) => ({ slot: meal.type, food })) : [{ slot: meal.type, food: undefined }]
    if (index < planMeals.length - 1) items.push({ slot: 'Bữa phụ', food: snack ? foodByName(snack) : undefined })
    return items
  })
  const sumFoods = (foods: Food[]) => foods.reduce((a, m) => ({
    kcal: a.kcal + m.kcal, protein: a.protein + m.protein, carb: a.carb + m.carb, fat: a.fat + m.fat,
  }), { kcal: 0, protein: 0, carb: 0, fat: 0 })
  const foodsOf = (key: string) => mealsOfDay(key).map((m) => m.food).filter((food): food is Food => Boolean(food))
  const totals = sumFoods(foodsOf(dayKey))
  const dayFoodsCount = foodsOf(dayKey).length

  // Lộ trình: BMR (Mifflin-St Jeor) → TDEE theo mức vận động → calo mục tiêu theo Goal Setter
  const sex: Sex = profileData.gender === 'Nam' ? 'Nam' : 'Nữ'
  const bodyWeight = toNumber(profileData.weight)
  const bodyHeight = toNumber(profileData.height)
  const age = ageFrom(profileData.birth)
  const metricsValid = Boolean(profileData.gender) && isValidWeight(bodyWeight) && isValidHeight(bodyHeight) && age !== null && age >= 10 && age <= 110
  const bmrValue = metricsValid ? bmr(sex, bodyWeight, bodyHeight, age) : 0
  const tdeeValue = metricsValid ? tdee(bmrValue, palOf(profileData.activity)) : 0
  const goalKg = Math.abs(bodyWeight - toNumber(profileData.targetWeight)) || 0
  const goalType = (profileData.goal || 'Giữ cân') as GoalType
  const plan = metricsValid ? planGoal(goalType, tdeeValue, sex, goalType === 'Giữ cân' || !profileData.targetWeight ? 0 : goalKg, Number(profileData.goalDays) || 90) : null
  // Chưa đủ hồ sơ → dùng mức tham khảo 2.000 kcal cho thanh tiến trình, và nhắc người dùng nhập hồ sơ
  const targetsReady = Boolean(plan)
  const dailyKcal = plan ? Math.max(plan.dailyKcal, MIN_KCAL[sex]) : 2000
  // Chia macro: đạm 20%, tinh bột 50%, chất béo 30% năng lượng
  const targets = { kcal: dailyKcal, protein: Math.round((dailyKcal * 0.2) / 4), carb: Math.round((dailyKcal * 0.5) / 4), fat: Math.round((dailyKcal * 0.3) / 9) }
  const draftPlan = metricsValid ? planGoal(goalDraft.goal, tdeeValue, sex, goalDraft.goal === 'Giữ cân' ? 0 : goalDraft.kg, goalDraft.weeks * 7) : null

  const pct = (value: number, target: number) => `${Math.min((value / target) * 100, 100)}%`
  const tgt = (value: number, unit: string) => (targetsReady ? `${fmt(value)}${unit}` : `— ${unit.trim()}`.trim())
  const displayName = profileData.name.trim()
  const hour = new Date().getHours()
  const greeting = hour < 11 ? 'Chào buổi sáng' : hour < 14 ? 'Chào buổi trưa' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'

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
    // Chỉ chuột mới mở thẻ chi tiết khi rê; trên iPhone chạm không mở (thẻ che danh sách)
    onPointerEnter: (event: PointerEvent<HTMLElement>) => {
      if (draggedMeal || event.pointerType !== 'mouse') return
      const target = event.currentTarget
      window.clearTimeout(hoverTimer.current)
      hoverTimer.current = window.setTimeout(() => setHover({ food, rect: anchorRect(target) }), 180)
    },
    onPointerLeave: closeHover,
    onFocus: (event: FocusEvent<HTMLElement>) => { if (event.currentTarget.matches(':focus-visible')) setHover({ food, rect: anchorRect(event.currentTarget) }) },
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
  // ---------- Hiển thị câu trả lời: markdown tối giản + thẻ món kéo thả được ----------
  const inlineMd = (text: string, keyBase: string) => text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={`${keyBase}-${i}`}>{part.slice(2, -2)}</strong> : <span key={`${keyBase}-${i}`}>{part}</span>)

  const parseReply = (raw: string) => {
    const codes: string[] = []
    const text = raw
      .replace(/\s*\[\[[^\]]*$/, '') // mã món đang stream dở
      .replace(DISH_TOKEN, (match, code: string, offset: number, whole: string) => {
        const dish = dishByCode.get(code)
        if (!dish) return ''
        if (!codes.includes(code)) codes.push(code)
        // Gemini thường đã viết tên món ngay trước mã; nếu chưa thì chèn tên
        return whole.slice(Math.max(0, offset - dish.name.length - 3), offset).toLowerCase().includes(dish.name.toLowerCase()) ? '' : ` ${dish.name}`
      })
    return { text, codes }
  }

  const dishChip = (code: string) => {
    const meal = library.find((m) => m.code === code)
    if (!meal) return null
    const blocked = meal.level === 1
    return (
      <article
        key={code}
        className={`chat-dish ${draggedMeal === meal.name ? 'dragging' : ''} ${blocked ? 'blocked' : ''}`}
        draggable={!blocked}
        onDragStart={(event) => { closeHover(); event.dataTransfer.setData('text/plain', meal.name); event.dataTransfer.effectAllowed = 'copy'; setDraggedMeal(meal.name) }}
        onDragEnd={() => { setDraggedMeal(''); setDropTarget('') }}
        {...foodHover(foodByName(meal.name))}
      >
        <img src={meal.image} alt="" />
        <span><strong>{meal.name}</strong><small>{meal.kcal} kcal · đạm {meal.protein}g{!meal.safe && <b className={blocked ? 'danger' : ''}> · {LEVEL_LABEL[meal.level]}</b>}</small></span>
        {!blocked && <button onClick={() => { closeHover(); quickScheduleMeal(meal.name) }} aria-label={`Thêm ${meal.name} vào thực đơn`} title="Thêm vào thực đơn"><Icon name="plus" size={14} /></button>}
      </article>
    )
  }

  const renderReply = (turn: UiTurn) => {
    const { text, codes } = parseReply(turn.text)
    const allCodes = [...new Set([...(turn.dishes ?? []), ...codes])]
    const blocks: ReactNode[] = []
    let list: ReactNode[] = []
    const flush = () => { if (list.length) { blocks.push(<ul key={`ul-${blocks.length}`}>{list}</ul>); list = [] } }
    text.split('\n').forEach((line, i) => {
      const bullet = /^\s*(?:[-*•]|\d+\.)\s+(.*)$/.exec(line)
      if (bullet) { list.push(<li key={i}>{inlineMd(bullet[1], `l${i}`)}</li>); return }
      flush()
      const clean = line.replace(/^#+\s*/, '').trim()
      if (clean) blocks.push(<p key={i}>{inlineMd(clean, `p${i}`)}</p>)
    })
    flush()
    return (
      <>
        <div className="chat-md">{blocks}</div>
        {allCodes.length > 0 && <div className="chat-dishes">{allCodes.slice(0, 6).map(dishChip)}</div>}
      </>
    )
  }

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
    const picks = shownLibrary.filter((m) => m.level === 3 && filter(m)).sort(sort).slice(0, 4)
    if (!picks.length) return { text: `Chưa tìm thấy ${title} phù hợp với hồ sơ của bạn trong CSDL.` }
    return { text: `${title[0].toUpperCase()}${title.slice(1)} an toàn với hồ sơ của bạn. Kéo món vào lịch hoặc bấm + để thêm:`, dishes: picks.map((m) => m.code) }
  }

  // Gợi ý thực đơn cả ngày ngay trên máy: chọn món an toàn gần với calo từng bữa (sáng 25%, trưa 40%, tối 35%)
  /** Bữa được hỏi: theo câu ("bữa trưa"), không thì bữa sắp tới của hôm nay, mặc định bữa trưa. */
  const mealIndexFor = (slot?: string) => {
    if (slot?.startsWith('main')) return Number(slot.split('-')[1]) as 0 | 1 | 2
    if (dayKey === dateKey(new Date())) { const h = new Date().getHours(); return (h < 10 ? 0 : h < 15 ? 1 : 2) as 0 | 1 | 2 }
    return 1 as const
  }
  const suggestCombo = (r: Interpretation, question: string): Omit<UiTurn, 'role'> => {
    const index = mealIndexFor(r.slot)
    const mealLabel = planMeals[index].type.toLowerCase()
    const dessert = dessertFrom(foldVi(question)) ?? 'any'
    const pool: ComboItem[] = shownLibrary.map((m) => {
      const dish = dishByCode.get(m.code)
      return { code: m.code, name: m.name, kcal: m.kcal, protein: m.protein, level: m.level, role: dish ? roleOf(dish) : 'other' }
    })
    // Tránh lặp món đã có ở các bữa khác trong ngày
    const exclude = new Set(planMeals.flatMap((_, i) => (i === index ? [] : mealNames(scheduledDrops, dayKey, i))).map((name) => library.find((m) => m.name === name)?.code ?? ''))
    const budget = Math.round((targetsReady ? targets.kcal : 1800) * MEAL_SHARE[index])
    const combo = buildCombo({ pool, meal: index, budget, dessert, exclude })
    if (!combo) return { text: `Chưa ghép được combo ${mealLabel} an toàn với hồ sơ của bạn. Bạn thử chọn món trong danh sách nhé.` }
    const dessertNote = dessert === 'fruit' ? 'tráng miệng trái cây' : dessert === 'yogurt' ? 'tráng miệng sữa chua' : 'kèm tráng miệng'
    const lines = combo.items.map((m) => `• ${m.name} — ${m.kcal} kcal, đạm ${m.protein}g${m.level === 2 ? ' (cần lưu ý)' : ''}`)
    return {
      text: `Combo ${mealLabel} ngày ${dm(days[activeDay])}, ${dessertNote} (${fmt(combo.kcal)} kcal, đạm ${combo.protein}g${targetsReady ? `; mục tiêu bữa này khoảng ${fmt(budget)} kcal` : ''}):\n${lines.join('\n')}\nGõ lại để xem combo khác.`,
      action: 'applyMeal',
      dishes: combo.items.map((m) => m.code),
      mealPlan: { dayKey, index, names: combo.items.map((m) => m.name), label: mealLabel },
    }
  }
  const suggestDay = (): Omit<UiTurn, 'role'> => {
    const budget = targetsReady ? targets.kcal : 1800
    const shares = [0.25, 0.4, 0.35]
    const safe = shownLibrary.filter((m) => m.level === 3 && m.kcal >= 150)
    const used = new Set<string>()
    const seed = Number(dayKey.replace(/-/g, '')) // mỗi ngày gợi ý khác nhau một chút
    const picks = shares.map((share, i) => {
      const goal = budget * share
      const ranked = safe.filter((m) => !used.has(m.code)).sort((a, b) => Math.abs(a.kcal - goal) - Math.abs(b.kcal - goal)).slice(0, 4)
      const pick = ranked[(seed + i) % Math.max(ranked.length, 1)]
      if (pick) used.add(pick.code)
      return pick
    })
    if (picks.some((m) => !m)) return { text: 'Chưa đủ món an toàn với hồ sơ của bạn trong CSDL để lập thực đơn cả ngày.' }
    const total = picks.reduce((sum, m) => sum + m!.kcal, 0)
    const lines = picks.map((m, i) => `• ${planMeals[i].type}: ${m!.name} — ${m!.kcal} kcal, đạm ${m!.protein}g`)
    return {
      text: `Gợi ý thực đơn ngày ${dm(days[activeDay])} (${fmt(total)}${targetsReady ? ` / ${fmt(targets.kcal)}` : ''} kcal, đều an toàn với hồ sơ):\n${lines.join('\n')}`,
      action: 'applyDay',
      dishes: picks.map((m) => m!.code),
      plan: { dayKey, names: picks.map((m) => m!.name) },
    }
  }
  const applyDayPlan = (plan: NonNullable<UiTurn['plan']>) => {
    setScheduledDrops((current) => plan.names.reduce((acc, name, i) => withMeal(acc, plan.dayKey, i, [name]), current))
    setActiveNav('Thực đơn')
    notify('Đã áp dụng thực đơn gợi ý')
  }
  const applyMealPlan = (plan: NonNullable<UiTurn['mealPlan']>) => {
    const blocked = plan.names.map((name) => [name, blockedReason(name)] as const).filter(([, reason]) => reason)
    const names = plan.names.filter((name) => !blockedReason(name))
    if (!names.length) { notify(`Không thể xếp: ${blocked[0]?.[1] ?? 'không có món phù hợp'}`); return }
    setScheduledDrops((current) => withMeal(current, plan.dayKey, plan.index, names))
    setActiveNav('Thực đơn')
    notify(`Đã xếp ${names.length} món vào ${planMeals[plan.index].type.toLowerCase()}${blocked.length ? ` (bỏ ${blocked.map(([n]) => n).join(', ')} vì không hợp hồ sơ)` : ''}`)
  }

  const runLocal = (r: Interpretation, question = ''): Omit<UiTurn, 'role'> => {
    const intent = r.intent!
    const day = days[activeDay]
    if (NAV[intent]) { setActiveNav(NAV[intent]!); return { text: `Đã mở trang ${NAV[intent]}.` } }
    switch (intent) {
      case 'greet': return { text: `Chào ${displayName || 'bạn'}! Mình có thể xếp món, tra calo, gợi ý món an toàn hoặc trả lời câu hỏi dinh dưỡng.` }
      case 'help': return { text: 'Bạn có thể nói, ví dụ:\n• "thêm phở bò vào bữa sáng"\n• "bún chả bao nhiêu calo"\n• "gợi ý món giàu đạm"\n• "hôm nay bao nhiêu calo", "BMI của tôi"\n• "xem cả tuần", "tuần sau", "xuất danh sách đi chợ", "chia sẻ thực đơn"\n• "gợi ý combo bữa trưa có tráng miệng trái cây", "combo bữa tối kèm sữa chua"\n• "thêm sữa chua vào bữa sáng" (một bữa có thể nhiều món)\n• "tạo món gỏi cuốn tôm thịt" (Gemini tạo công thức)\nCâu hỏi tư vấn sâu hơn sẽ được chuyển cho trợ lý AI.' }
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
        if (!targetsReady) return { text: `Ngày ${dm(day)}: ${fmt(totals.kcal)} kcal. Nhập giới tính, ngày sinh, chiều cao, cân nặng trong Hồ sơ để mình so với mục tiêu calo của bạn.` }
        const left = targets.kcal - totals.kcal
        return { text: `Ngày ${dm(day)}: ${fmt(totals.kcal)} / ${fmt(targets.kcal)} kcal. ${left >= 0 ? `Còn ${fmt(left)} kcal.` : `Đã vượt ${fmt(-left)} kcal.`}` }
      }
      case 'info.protein':
        if (!targetsReady) return { text: `Ngày ${dm(day)}: đạm ${totals.protein}g · tinh bột ${totals.carb}g · béo ${totals.fat}g. Nhập hồ sơ để có mục tiêu riêng.` }
        return { text: `Ngày ${dm(day)}: đạm ${totals.protein}/${targets.protein}g · tinh bột ${totals.carb}/${targets.carb}g · béo ${totals.fat}/${targets.fat}g.${targets.protein - totals.protein > 5 ? ` Còn thiếu khoảng ${targets.protein - totals.protein}g đạm.` : ''}` }
      case 'info.bmi': {
        const b = bmiInfo(profileData.height, profileData.weight)
        return { text: metricsValid ? `BMI ${b.value} (${b.label}, chuẩn châu Á). BMR ${fmt(bmrValue)} kcal, TDEE ${fmt(tdeeValue)} kcal. Mục tiêu hiện tại: ${fmt(targets.kcal)} kcal/ngày.` : 'Hồ sơ chưa có chiều cao, cân nặng hoặc ngày sinh hợp lệ.' }
      }
      case 'dish.info':
        return r.dish ? { text: describeDish(r.dish.code), dishes: [r.dish.code] } : { text: 'Bạn muốn hỏi món nào? Ví dụ: "phở bò bao nhiêu calo".' }
      case 'dish.add': {
        if (!r.dish) return { text: 'Bạn muốn thêm món nào? Ví dụ: "thêm cháo gà vào bữa tối".' }
        const reason = blockedReason(r.dish.name)
        if (reason) return { text: `Không thể thêm ${r.dish.name}: ${reason}` }
        const slot = r.slot ?? (['snack-0', 'snack-1'].find((s) => !scheduledDrops[`${dayKey}-${s}`]) || 'snack-0')
        // Bữa chính có thể nhiều món: "thêm X vào bữa trưa" thêm X vào bữa đó, không thay món đang có
        if (slot.startsWith('main')) setMeal(dayKey, Number(slot.split('-')[1]), (names) => (names.includes(r.dish!.name) ? names : [...names, r.dish!.name]))
        else setScheduledDrops((current) => ({ ...current, [`${dayKey}-${slot}`]: r.dish!.name }))
        setActiveNav('Thực đơn')
        const meal = library.find((m) => m.code === r.dish!.code)
        return { text: `Đã xếp ${r.dish.name} vào ${SLOT_LABEL[slot]} ngày ${dm(day)} (${meal?.kcal ?? r.dish.nutrition.kcal} kcal).${meal && meal.level === 2 ? ` Lưu ý: ${meal.warnings[0].reason}` : ''}` }
      }
      case 'dish.remove': {
        const slots = r.slot ? [r.slot] : ['snack-0', 'snack-1']
        // "bỏ phở khỏi bữa trưa": chỉ bỏ món đó; "bỏ bữa trưa": bỏ cả bữa (ghi '' để không hiện lại món mặc định)
        const dishName = r.dish?.name
        if (dishName && slots[0].startsWith('main') && mealNames(scheduledDrops, dayKey, Number(slots[0].split('-')[1])).includes(dishName)) {
          setMeal(dayKey, Number(slots[0].split('-')[1]), (names) => names.filter((n) => n !== dishName))
          return { text: `Đã bỏ ${dishName} khỏi ${SLOT_LABEL[slots[0]]} ngày ${dm(day)}.` }
        }
        setScheduledDrops((current) => slots.reduce((next, s) => {
          if (s.startsWith('main')) return withMeal(next, dayKey, Number(s.split('-')[1]), [])
          const copy = { ...next }; delete copy[`${dayKey}-${s}`]; return copy
        }, current))
        return { text: `Đã bỏ ${slots.length > 1 ? 'các bữa phụ' : SLOT_LABEL[slots[0]]} ngày ${dm(day)}.` }
      }
      case 'suggest.protein': return suggest((m) => m.protein >= 20, (a, b) => b.protein - a.protein, 'món giàu đạm')
      case 'suggest.lowcal': return suggest((m) => m.kcal <= 300, (a, b) => a.kcal - b.kcal, 'món ít calo')
      case 'suggest.vegan': return suggest((m) => m.ingredients.includes('Thuần chay'), (a, b) => b.protein - a.protein, 'món thuần chay')
      case 'suggest.day': return suggestDay()
      case 'suggest.combo': return suggestCombo(r, question)
      case 'dish.create': {
        // Lấy phần mô tả sau "tạo món …"; còn lại để Gemini tạo công thức trong form
        const request = question.replace(/^\s*(nhờ|giúp tôi|hãy)?\s*(tạo|làm)\s+(giúp\s+(tôi\s+)?)?(món( ăn)?( mới)?|công thức( món)?)\s*/i, '').trim()
        setActiveNav('Món ăn')
        setDishEditor(request ? { aiRequest: request } : {})
        return { text: request ? `Mình đã mở form tạo món "${request}"${navigator.onLine && chatAvailable() ? ' và nhờ Gemini điền công thức' : ''}. Bạn kiểm tra rồi bấm Lưu món nhé.` : 'Mình đã mở form tạo món. Bạn có thể gõ mô tả để Gemini tạo giúp, hoặc tự chọn nguyên liệu.' }
      }
      case 'suggest.safe': return suggest((m) => (dishByCode.get(m.code)?.nutrition.natri_mg ?? 0) < 800 && m.kcal >= 200, (a, b) => b.protein - a.protein, 'món ít natri')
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
    // Hiểu câu tại máy (nlp.js; chưa tải được thì nhận bằng từ khóa)
    const interpretLocal = async () => {
      try { return await (await getInterpreter())(question) } catch { return quickInterpret(question) }
    }
    const answerLocal = (local: Interpretation | null, note = '') => {
      if (local?.intent) setChat([...history, { role: 'model', local: true, ...withNote(runLocal(local, question), note) }])
      else setChat([...history, { role: 'model', local: true, text: note || 'Mình chưa hiểu, bạn nói rõ hơn nhé. Gõ "trợ giúp" để xem ví dụ.' }])
    }
    try {
      const online = navigator.onLine && chatAvailable()
      const local = await interpretLocal()
      // Có mạng: mọi câu đều hỏi Gemini, trừ câu ra LỆNH rõ ràng cho app (bắt đầu bằng động từ thao tác, không phải câu hỏi).
      // NLP đoán sai loại câu (vd "ngày mai nên ăn gì" → chuyển ngày) thì câu vẫn tới Gemini.
      if (local?.intent && (!online || (APP_ACTIONS.has(local.intent) && isAppCommand(question)))) {
        answerLocal(local)
        return
      }
      if (!online) {
        answerLocal(null, navigator.onLine
          ? 'Câu này cần trợ lý AI nhưng máy chủ chưa được kết nối. Mình vẫn làm được ngay trên máy: xếp món, tra calo, gợi ý món an toàn, xem BMI… Gõ "trợ giúp" để xem ví dụ.'
          : 'Bạn đang offline nên chưa hỏi được trợ lý AI. Mình vẫn làm được ngay trên máy: xếp món, tra calo, gợi ý món, gợi ý thực đơn cả ngày… Gõ "trợ giúp" để xem ví dụ.')
        return
      }
      // Có mạng: hỏi Gemini trước. Danh sách món chỉ gồm món không bị chặn theo hồ sơ (Rule Engine đã lọc)
      const dishCatalog = shownLibrary.filter((m) => m.level !== 1).map((m) => `${m.code}|${m.name.replace(/\|/g, '/').slice(0, 80)}|${Math.round(m.kcal)}|${Math.round(m.protein)}|${m.level === 2 ? 'lưu ý' : 'an toàn'}`)
      const bmi = metricsValid ? Number(bmiInfo(profileData.height, profileData.weight).value) : NaN
      const dietContext = DIETS.filter((d) => dietKeys.includes(d.key)).map((d) => `${d.label} (${d.hint})`).concat(dayDietNote ? [dayDietNote] : [])
      try {
        const reply = await askNutri(history, {
          allergies, conditions, diets: dietContext, dayKcal: totals.kcal, dayProtein: totals.protein, dishes: dishCatalog,
          targetKcal: targetsReady ? targets.kcal : undefined, targetProtein: targetsReady ? targets.protein : undefined,
          bmi: Number.isFinite(bmi) ? bmi : undefined,
        }, (soFar) => setChat([...history, { role: 'model', text: soFar }]))
        // Hỏi combo một bữa và Gemini gợi ý ≥ 2 món → nút xếp cả combo vào bữa đó
        const codes = [...reply.matchAll(DISH_TOKEN)].map((m) => m[1]).filter((code, i, all) => all.indexOf(code) === i && dishByCode.has(code))
        if (local?.intent === 'suggest.combo' && codes.length >= 2) {
          const index = mealIndexFor(local.slot)
          setChat([...history, { role: 'model', text: reply, action: 'applyMeal', mealPlan: { dayKey, index, names: codes.slice(0, MAX_EXTRA + 1).map((code) => dishByCode.get(code)!.name), label: planMeals[index].type.toLowerCase() } }])
        } else setChat([...history, { role: 'model', text: reply }])
      } catch (error) {
        // Gemini lỗi (quá tải, mất mạng giữa chừng…): trả lời tại máy nếu hiểu được câu
        const reason = error instanceof Error ? error.message : 'Không kết nối được trợ lý AI.'
        if (local?.intent) answerLocal(local, `${reason} Mình trả lời tạm bằng xử lý trên máy:`)
        else setChat([...history, { role: 'model', text: reason }])
      }
    } finally {
      setChatBusy(false)
    }
  }


  const sendMessage = (event?: FormEvent) => {
    event?.preventDefault()
    void ask(message)
  }


  /** Độ khớp tìm kiếm (0 khi ô tìm trống): món trùng tên đứng trước món chỉ trùng nguyên liệu. */
  const byRelevance = (query: string, meal: { name: string; detail: string; ingredients: string[] }) => (query.trim() ? searchScore(query, meal.name, meal.detail, meal.ingredients.join(' ')) : 0)
  const filteredMeals = shownLibrary.filter((meal) => {
    const matchesQuery = matchesSearch(foodQuery, meal.name, meal.detail, meal.ingredients.join(' '))
    const matchesCategory = foodCategory === 'Tất cả' || meal.ingredients.includes(foodCategory)
    return matchesQuery && matchesCategory
  }).sort((a, b) => byRelevance(foodQuery, b) - byRelevance(foodQuery, a))

  const pickerTarget = libraryTarget ? parseTarget(libraryTarget) : null
  const pickerMealNames = pickerTarget?.kind === 'main' ? mealNames(scheduledDrops, dayKey, pickerTarget.index) : []
  const pickerTitle = !pickerTarget ? 'Thêm món'
    : pickerTarget.kind === 'snack' ? 'Chọn bữa phụ'
    : pickerTarget.pos === 'add' ? `Thêm món vào ${planMeals[pickerTarget.index].type.toLowerCase()}`
    : pickerMealNames.length > pickerTarget.pos ? `Đổi ${pickerMealNames[pickerTarget.pos]}` : `Chọn ${planMeals[pickerTarget.index].type.toLowerCase()}`
  const addMeal = (name: string) => {
    const reason = blockedReason(name)
    if (reason) { notify(`Không thể thêm ${name}: ${reason}`); return }
    if (libraryTarget) {
      const target = parseTarget(libraryTarget)
      if (target.kind === 'snack') {
        setScheduledDrops((current) => ({ ...current, [`${dayKey}-snack-${target.index}`]: name }))
        notify(`Đã thêm ${name} vào bữa phụ`)
      } else {
        const label = planMeals[target.index].type.toLowerCase()
        if (target.pos === 'add') {
          // Thêm nhiều món vào một bữa: bảng chọn vẫn mở để chọn tiếp
          if (mealNames(scheduledDrops, dayKey, target.index).length > MAX_EXTRA) { notify(`Một bữa có tối đa ${MAX_EXTRA + 1} món`); return }
          setMeal(dayKey, target.index, (names) => (names.includes(name) ? names : [...names, name]))
          notify(`Đã thêm ${name} vào ${label}`)
          return
        }
        const pos = target.pos
        setMeal(dayKey, target.index, (names) => {
          const next = [...names]
          if (pos < next.length) next[pos] = name; else next.push(name)
          return next.filter((n, i) => next.indexOf(n) === i)
        })
        notify(`Đã chọn ${name} cho ${label}`)
      }
      setShowLibrary(false)
      setLibraryTarget(null)
      return
    }
    setAddedMeals((items) => [...items, name])
    quickScheduleMeal(name)
  }

  const draggableMeals = shownLibrary.filter((meal) => {
    const matchesQuery = matchesSearch(dragQuery, meal.name, meal.detail, meal.ingredients.join(' '))
    return matchesQuery && (dragFilter === 'Tất cả' || meal.ingredients.includes(dragFilter))
  }).sort((a, b) => byRelevance(dragQuery, b) - byRelevance(dragQuery, a))

  const catalogMeals = library
    .filter((meal) => {
      const matchesQuery = matchesSearch(catalogQuery, meal.name, meal.detail, meal.ingredients.join(' '))
      const hidden = hiddenCodes.includes(meal.code)
      if (catalogCategory === 'Đã ẩn') return hidden && matchesQuery
      if (hidden) return false
      if (catalogCategory === 'Món của bạn') return isUserDish(meal.code) && matchesQuery
      return matchesQuery && (catalogCategory === 'Tất cả' || meal.ingredients.includes(catalogCategory) || meal.tags.includes(catalogCategory))
    })
    .sort((a, b) => catalogSort === 'Calo thấp nhất' ? a.kcal - b.kcal : catalogSort === 'Nhanh nhất' ? a.time - b.time : (byRelevance(catalogQuery, b) - byRelevance(catalogQuery, a)) || b.level - a.level)

  // ---------- Món / nguyên liệu / ảnh của người dùng ----------
  const refreshUserData = async () => {
    const { hidden, cover } = await applyUserData()
    setHiddenCodes(hidden)
    setCoverUrl(cover)
    setCatalogRev((rev) => rev + 1)
  }
  useEffect(() => {
    refreshUserData().catch(() => notify('Trình duyệt không cho lưu dữ liệu riêng (món tự tạo, ảnh). Các tính năng khác vẫn dùng được.'))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /** Đổi tên món trong thực đơn đã xếp và danh sách yêu thích (thực đơn lưu theo tên món). */
  const renameEverywhere = (from: string, to: string | null) => {
    setScheduledDrops((current) => Object.fromEntries(Object.entries(current).flatMap(([k, v]) => (v !== from ? [[k, v]] : to ? [[k, to]] : []))))
    setFavoriteFoods((items) => (to ? items.map((n) => (n === from ? to : n)) : items.filter((n) => n !== from)))
  }

  const saveDish = async ({ dish, image, ingredients: changed }: DishSaveResult) => {
    // Món khác của người dùng dùng nguyên liệu vừa sửa → tính lại dinh dưỡng, dị ứng
    const changedCodes = new Set(changed.map((i) => i.code))
    const lookup = (code: string): Ingredient | undefined => changed.find((i) => i.code === code) ?? ingredientByCode.get(code)
    const affected = dishes.filter((d) => isUserDish(d.code) && d.code !== dish.code && d.recipe.some((r) => changedCodes.has(r.ingredient))).map((d) => {
      const derived = deriveDish(d.recipe, d.tags.filter((t) => t in COOKING_TAGS), lookup)
      return { ...d, image: null, categories: [...d.categories.filter((c) => DISH_CATEGORIES.includes(c)), ...autoCategories(derived.nutrition)], portionG: derived.portionG, nutrition: derived.nutrition, allergens: derived.allergens, tags: derived.tags }
    })
    await write([
      ...changed.map((put) => ({ store: 'ingredients' as const, put })),
      ...[dish, ...affected].map((put) => ({ store: 'dishes' as const, put })),
      ...(image === undefined ? [] : [image ? { store: 'images' as const, key: dish.code, put: image } : { store: 'images' as const, del: dish.code }]),
    ])
    const previous = dishEditor?.dish
    if (previous && previous.name !== dish.name) renameEverywhere(previous.name, dish.name)
    await refreshUserData()
    setDishEditor(null)
    setCatalogCategory('Tất cả')
    notify(previous ? `Đã lưu thay đổi món ${dish.name}` : `Đã tạo món ${dish.name}${affected.length ? ` và cập nhật ${affected.length} món dùng chung nguyên liệu` : ''}`)
  }

  const deleteDish = async (dish: Dish) => {
    const scheduled = Object.values(scheduledDrops).filter((name) => name === dish.name).length
    if (!window.confirm(`Xóa món "${dish.name}"?${scheduled ? ` Món đang có trong ${scheduled} bữa của thực đơn và sẽ bị bỏ khỏi đó.` : ''} Không thể hoàn tác.`)) return
    await write([{ store: 'dishes', del: dish.code }, { store: 'images', del: dish.code }])
    renameEverywhere(dish.name, null)
    await refreshUserData()
    notify(`Đã xóa món ${dish.name}`)
  }

  const toggleHidden = async (code: string) => {
    const hide = !hiddenCodes.includes(code)
    const next = hide ? [...hiddenCodes, code] : hiddenCodes.filter((c) => c !== code)
    await saveHidden(next)
    setHiddenCodes(next)
    notify(hide ? `Đã ẩn ${dishByCode.get(code)?.name}. Xem lại trong mục "Đã ẩn".` : `Đã hiện lại ${dishByCode.get(code)?.name}`)
  }

  /** Chọn ảnh cho món (mã món) hoặc ảnh bìa ('cover'). */
  const pickImageFor = (key: string) => { imageTarget.current = key; imagePicker.current?.click() }
  const onImagePicked = async (file: File | undefined) => {
    const key = imageTarget.current
    if (!file || !key) return
    try {
      await saveImage(key, await compressImage(file, key === 'cover' ? 1600 : 800))
      await refreshUserData()
      notify(key === 'cover' ? 'Đã đổi ảnh bìa' : `Đã đổi ảnh món ${dishByCode.get(key)?.name}`)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Không lưu được ảnh')
    }
  }
  const removeImage = async (key: string) => {
    await saveImage(key, null)
    await refreshUserData()
    notify(key === 'cover' ? 'Đã dùng lại ảnh bìa mặc định' : 'Đã bỏ ảnh món')
  }

  const handleMealDrop = (event: DragEvent, slot: string, label: string) => {
    event.preventDefault()
    const mealName = event.dataTransfer.getData('text/plain') || draggedMeal
    if (!mealName) return
    const reason = blockedReason(mealName)
    if (reason) { setDraggedMeal(''); setDropTarget(''); notify(`Không thể xếp ${mealName}: ${reason}`); return }
    // Thả vào bữa chính: thêm món vào bữa đó (một bữa có nhiều món); thả vào bữa phụ: thay món
    if (slot.startsWith('main')) setMeal(dayKey, Number(slot.split('-')[1]), (names) => (names.includes(mealName) ? names : [...names, mealName].slice(0, MAX_EXTRA + 1)))
    else setScheduledDrops((current) => ({ ...current, [`${dayKey}-${slot}`]: mealName }))
    setDraggedMeal('')
    setDropTarget('')
    notify(`Đã xếp ${mealName} vào ${label}`)
  }

  const quickScheduleMeal = (mealName: string) => {
    const reason = blockedReason(mealName)
    if (reason) { notify(`Không thể thêm ${mealName}: ${reason}`); return }
    // Ưu tiên bữa chính người dùng đã để trống, rồi tới bữa phụ còn trống
    const emptyMain = planMeals.findIndex((_, i) => mealNames(scheduledDrops, dayKey, i).length === 0)
    const firstEmptySnack = ['snack-0', 'snack-1'].find((slot) => !scheduledDrops[`${dayKey}-${slot}`])
    const slot = emptyMain >= 0 ? `main-${emptyMain}` : firstEmptySnack || 'snack-0'
    if (emptyMain >= 0) setMeal(dayKey, emptyMain, () => [mealName])
    else setScheduledDrops((current) => ({ ...current, [`${dayKey}-${slot}`]: mealName }))
    notify(`Đã thêm nhanh ${mealName} vào ${emptyMain >= 0 ? planMeals[emptyMain].type.toLowerCase() : 'bữa phụ'}`)
  }

  const persistProfile = (data: ProfileData) => saveJson('nutrimate-profile', { ...data, conditions, allergies })

  const saveProfile = () => {
    if (profileData.height && !isValidHeight(bodyHeight)) { notify('Chiều cao phải từ 50 đến 250 cm'); return }
    if (profileData.weight && !isValidWeight(bodyWeight)) { notify('Cân nặng phải từ 20 đến 250 kg'); return }
    if (profileData.targetWeight && !isValidWeight(toNumber(profileData.targetWeight))) { notify('Cân nặng mục tiêu phải từ 20 đến 250 kg'); return }
    if (profileData.birth && (age === null || age < 10 || age > 110)) { notify('Ngày sinh chưa hợp lệ'); return }
    if (plan?.status === 'block') { notify(plan.message); return }
    persistProfile(profileData)
    setProfileEditing(false)
    setProfileBackup(null)
    notify(metricsValid ? 'Đã lưu hồ sơ trên thiết bị này' : 'Đã lưu. Nhập đủ giới tính, ngày sinh, chiều cao, cân nặng để tính calo mục tiêu')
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
  useEffect(() => { saveJson('nutrimate-weights', weightLog) }, [weightLog])

  // ---------- Tiến độ: chỉ dùng dữ liệu người dùng tự nhập ----------
  const addWeight = (event: FormEvent) => {
    event.preventDefault()
    const kg = toNumber(weightInput.kg)
    if (!isValidWeight(kg)) { notify('Cân nặng phải từ 20 đến 250 kg'); return }
    if (!weightInput.date || weightInput.date > dateKey(new Date())) { notify('Chọn ngày cân (không quá hôm nay)'); return }
    const next = [...weightLog.filter((e) => e.date !== weightInput.date), { date: weightInput.date, kg: Math.round(kg * 10) / 10 }].sort((a, b) => a.date.localeCompare(b.date))
    setWeightLog(next)
    setWeightInput({ ...weightInput, kg: '' })
    // Lần cân mới nhất cũng là cân nặng hiện tại trong hồ sơ (dùng để tính BMR)
    const latest = next[next.length - 1]
    if (latest.date === weightInput.date) {
      const updated = { ...profileData, weight: String(latest.kg) }
      setProfileData(updated)
      persistProfile(updated)
    }
    notify(`Đã ghi ${String(Math.round(kg * 10) / 10).replace('.', ',')} kg ngày ${weightInput.date.split('-').reverse().slice(0, 2).join('/')}`)
  }
  const removeWeight = (date: string) => setWeightLog((log) => log.filter((e) => e.date !== date))

  const rangeDays = progressRange === '7 ngày' ? 7 : progressRange === '90 ngày' ? 90 : 30
  const rangeKeys = useMemo(() => {
    const now = new Date()
    return Array.from({ length: rangeDays }, (_, i) => dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (rangeDays - 1 - i))))
  }, [rangeDays])
  const shortDate = (key: string) => key.split('-').reverse().slice(0, 2).join('/')
  // Chỉ tính ngày người dùng tự xếp món (bỏ qua 3 món mặc định của lịch chưa chỉnh)
  const userPlannedKeys = new Set(Object.keys(scheduledDrops).map((k) => k.slice(0, 10)))
  const dayStats = rangeKeys.map((key) => (userPlannedKeys.has(key) ? { key, ...sumFoods(foodsOf(key)) } : { key, kcal: 0, protein: 0, carb: 0, fat: 0 }))
  const plannedDays = dayStats.filter((d) => d.kcal > 0)
  const avgOf = (k: 'kcal' | 'protein' | 'carb' | 'fat') => (plannedDays.length ? plannedDays.reduce((sum, d) => sum + d[k], 0) / plannedDays.length : 0)
  // 90 ngày: gộp theo tuần cho dễ đọc
  const calorieBars = rangeDays <= 30
    ? dayStats.map((d) => ({ label: shortDate(d.key), kcal: d.kcal }))
    : Array.from({ length: Math.ceil(rangeDays / 7) }, (_, w) => {
        const chunk = dayStats.slice(w * 7, w * 7 + 7).filter((d) => d.kcal > 0)
        return { label: `Từ ${shortDate(dayStats[w * 7].key)}`, kcal: chunk.length ? chunk.reduce((sum, d) => sum + d.kcal, 0) / chunk.length : 0 }
      })
  const barMax = Math.max(targetsReady ? targets.kcal * 1.2 : 0, ...calorieBars.map((b) => b.kcal), 1)
  const weightsInRange = weightLog.filter((e) => e.date >= rangeKeys[0])
  const latestWeight = weightLog.length ? weightLog[weightLog.length - 1].kg : isValidWeight(bodyWeight) ? bodyWeight : null
  const weightChange = weightsInRange.length >= 2 ? weightsInRange[weightsInRange.length - 1].kg - weightsInRange[0].kg : null
  const targetWeightNum = profileData.goal !== 'Giữ cân' && profileData.targetWeight ? toNumber(profileData.targetWeight) : null
  const toGoal = latestWeight !== null && targetWeightNum && isValidWeight(targetWeightNum) ? Math.abs(latestWeight - targetWeightNum) : null
  const kgText = (v: number) => (Math.round(v * 10) / 10).toLocaleString('vi-VN')

  // Biểu đồ cân nặng: trục x theo ngày trong khoảng đang xem
  const weightChart = (() => {
    if (!weightsInRange.length) return null
    const values = weightsInRange.map((e) => e.kg).concat(targetWeightNum && isValidWeight(targetWeightNum) ? [targetWeightNum] : [])
    const lo = Math.floor(Math.min(...values) - 1), hi = Math.ceil(Math.max(...values) + 1)
    const x = (date: string) => 20 + (rangeKeys.indexOf(date) / Math.max(rangeDays - 1, 1)) * 660
    const y = (kg: number) => 15 + (1 - (kg - lo) / (hi - lo)) * 190
    const pts = weightsInRange.map((e) => ({ ...e, cx: x(e.date), cy: y(e.kg) }))
    return { lo, hi, pts, y, path: pts.map((p, i) => `${i ? 'L' : 'M'}${p.cx.toFixed(1)} ${p.cy.toFixed(1)}`).join(' ') }
  })()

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
  const weekMenu = (): SharedMenu => {
    // Mỗi ô (sáng, phụ, trưa, phụ, tối) một mục; bữa nhiều món nối mã bằng "+"
    const menuDays = days.map((day) => ({
      label: `${day.label} ${dm(day)}`,
      dishes: planMeals.flatMap((_, index) => {
        const main = mealNames(scheduledDrops, day.key, index).map((name) => mealFood(name, index)?.code).filter(Boolean).join('+')
        const snack = scheduledDrops[`${day.key}-snack-${index}`]
        return index < planMeals.length - 1 ? [main, (snack && foodByName(snack)?.code) || ''] : [main]
      }),
    }))
    // Món tự tạo: gửi kèm thông tin món (không kèm ảnh, công thức) để người nhận xem được
    const custom = [...new Set(menuDays.flatMap((d) => d.dishes.flatMap((e) => e.split('+'))).filter(isUserDish))].map((code) => dishByCode.get(code)).filter((d): d is Dish => Boolean(d))
      .map(({ code, name, categories, portionG, nutrition, allergens, tags }) => ({ code, name, categories, portionG, nutrition, allergens, tags }))
    return { title: `Thực đơn tuần ${dm(days[0])}–${dm(days[6])}`, days: menuDays, ...(custom.length ? { custom } : {}) }
  }
  /** Món trong thực đơn được chia sẻ: món tự tạo của người gửi ưu tiên thông tin gửi kèm. */
  const sharedDish = (code: string): Dish | undefined => {
    const c = sharedMenu?.custom?.find((d) => d.code === code)
    return c ? { ...c, cookMinutes: null, image: null, recipe: [] } : dishByCode.get(code)
  }
  const sharedMeal = (code: string) => {
    const dish = sharedDish(code)
    return dish ? { ...mealOf(dish), ...safetyOf(dish) } : undefined
  }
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
  const useSharedMenu = async () => {
    if (!sharedMenu) return
    // Món tự tạo của người gửi: dùng món cùng tên trên máy này nếu có, không thì lưu thành món của bạn
    const nameOf = new Map<string, string>()
    const imported: Dish[] = []
    const used = dishes.map((d) => d.code)
    for (const c of sharedMenu.custom ?? []) {
      const same = dishes.find((d) => d.name.toLowerCase() === c.name.toLowerCase())
      if (same) { nameOf.set(c.code, same.name); continue }
      const code = `M${Math.max(9000, ...[...used, ...imported.map((d) => d.code)].filter(isUserDish).map((x) => Number(x.slice(1)))) + 1}`
      imported.push({ ...c, code, cookMinutes: null, image: null, recipe: [] })
      nameOf.set(c.code, c.name)
    }
    if (imported.length) {
      try { await write(imported.map((put) => ({ store: 'dishes' as const, put }))); await refreshUserData() } catch { notify('Không lưu được món tự tạo trong thực đơn này') }
    }
    const slots = ['main-0', 'snack-0', 'main-1', 'snack-1', 'main-2']
    let next = { ...scheduledDrops }
    sharedMenu.days.forEach((day, index) => {
      const key = days[index]?.key
      if (!key) return
      day.dishes.forEach((entry, i) => {
        const slot = slots[i]
        if (!slot) return
        const names = entry.split('+').map((code) => nameOf.get(code) ?? dishByCode.get(code)?.name).filter((n): n is string => Boolean(n))
        if (slot.startsWith('main')) next = withMeal(next, key, Number(slot.split('-')[1]), names)
        else if (names[0]) next[`${key}-${slot}`] = names[0]
        else delete next[`${key}-${slot}`]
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

  // Sao lưu: hồ sơ, thực đơn, cân nặng, cài đặt + món / nguyên liệu / ảnh tự tạo → một file .json
  const exportLocalData = async () => {
    try {
      const backup = await exportBackup({ profile: { ...profileData, conditions, allergies }, coverColor, menu: scheduledDrops, weights: weightLog, favorites: favoriteFoods, settings: appSettings })
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `nutrimate-sao-luu-${new Date().toISOString().slice(0, 10)}.json`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      notify('Đã xuất bản sao lưu NutriMate')
    } catch {
      notify('Không xuất được dữ liệu')
    }
  }
  const importLocalData = async (file: File | undefined) => {
    if (!file) return
    try {
      if (file.size > 50 * 1024 * 1024) throw new Error('File quá lớn.')
      const raw = JSON.parse(await file.text()) as Record<string, unknown>
      const count = await importBackup(raw)
      const profile = raw.profile as (ProfileData & { conditions?: string[]; allergies?: string[] }) | undefined
      if (profile && typeof profile === 'object' && window.confirm('File có hồ sơ, thực đơn và nhật ký cân nặng. Thay dữ liệu hiện tại trên máy này bằng dữ liệu trong file?')) {
        const { conditions: c = [], allergies: a = [], ...data } = profile
        const next = { ...defaultProfile, ...data }
        setProfileData(next); setConditions(c); setAllergies(a)
        saveJson('nutrimate-profile', { ...next, conditions: c, allergies: a })
        if (raw.menu && typeof raw.menu === 'object') setScheduledDrops(raw.menu as Record<string, string>)
        if (Array.isArray(raw.weights)) setWeightLog(raw.weights as WeightEntry[])
        if (Array.isArray(raw.favorites)) setFavoriteFoods(raw.favorites as string[])
        if (typeof raw.coverColor === 'string' && COVER_COLORS.some((c) => c.key === raw.coverColor)) { setCoverColor(raw.coverColor); saveJson('nutrimate-cover-color', raw.coverColor) }
        setProfileEditing(false)
      }
      await refreshUserData()
      notify(`Đã nhập bản sao lưu (${count} món tự tạo)`)
    } catch (error) {
      notify(error instanceof Error && error.message.includes('NutriMate') ? error.message : 'File sao lưu không hợp lệ')
    }
  }

  // ---------- Chuyển hồ sơ sang máy khác (file .json hoặc mã dán) ----------
  const profilePacket = async (withImage: boolean): Promise<ProfilePacket> => {
    let coverImage: string | undefined
    if (withImage && coverUrl) {
      const blob = (await loadUserData()).images.get('cover')
      if (blob) coverImage = await new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = reject; r.readAsDataURL(blob) })
    }
    return { profile: { ...profileData }, conditions, allergies, coverColor, coverImage }
  }
  const profileFileBlob = async () => new File([JSON.stringify(profileFile(await profilePacket(true)))], `nutrimate-ho-so-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' })
  const downloadProfile = async () => {
    const file = await profileFileBlob()
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url; link.download = file.name; link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    notify('Đã tải file hồ sơ. Mở file này ở máy khác: Hồ sơ → Quyền riêng tư → Nhập hồ sơ')
  }
  const canShareFile = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File(['{}'], 'a.json', { type: 'application/json' })] })
  const shareProfile = async () => {
    try { await navigator.share({ files: [await profileFileBlob()], title: 'Hồ sơ NutriMate' }) } catch (error) { if ((error as Error)?.name !== 'AbortError') notify('Không gửi được file, hãy dùng nút tải file') }
  }
  const copyProfileCode = async () => {
    const code = profileCode(await profilePacket(false))
    try { await navigator.clipboard.writeText(code); notify('Đã sao chép mã hồ sơ. Dán mã này ở máy khác để nhập') } catch { window.prompt('Sao chép mã hồ sơ:', code) }
  }
  const applyProfile = async (input: unknown) => {
    const packet = readProfile(input, defaultProfile, { conditions: conditionList.map((c) => c.name), allergies: allergenList.map((a) => a.name), covers: COVER_COLORS.map((c) => c.key) })
    if (!packet) { notify('File hoặc mã hồ sơ không hợp lệ'); return false }
    if (!window.confirm(`Thay hồ sơ trên máy này bằng hồ sơ${packet.profile.name ? ` của ${packet.profile.name}` : ''} trong file/mã? Thực đơn và món tự tạo không bị đổi.`)) return false
    const next = { ...defaultProfile, ...packet.profile }
    setProfileData(next); setConditions(packet.conditions); setAllergies(packet.allergies)
    saveJson('nutrimate-profile', { ...next, conditions: packet.conditions, allergies: packet.allergies })
    if (packet.coverColor) { setCoverColor(packet.coverColor); saveJson('nutrimate-cover-color', packet.coverColor) }
    if (packet.coverImage) { try { await saveImage('cover', await (await fetch(packet.coverImage)).blob()); await refreshUserData() } catch { /* bỏ qua ảnh bìa lỗi */ } }
    setProfileEditing(false); setProfileBackup(null)
    notify('Đã nhập hồ sơ')
    return true
  }
  const importProfileFile = async (file: File | undefined) => {
    if (!file) return
    if (file.size > 8 * 1024 * 1024) { notify('File quá lớn'); return }
    try { await applyProfile(JSON.parse(await file.text())) } catch { notify('File hồ sơ không hợp lệ') }
  }

  const quickAsk = (text: string) => { void ask(text) }


  return (
    <main className="app-shell">
      {!online && <div className="offline-banner" role="status"><Icon name="warn" size={15} /><span><strong>Bạn đang offline.</strong> Mọi tính năng vẫn dùng được, trừ câu hỏi cần trợ lý AI.</span></div>}
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark"><Icon name="leaf" size={22} /></span>
          <span style={{ fontFamily: "'CC-StardewValley VN', sans-serif" }}>Nutri<span>Mate</span></span>
        </div>
        <nav className="main-nav" aria-label="Điều hướng chính">
          {([['Tổng quan', 'home'], ['Thực đơn', 'calendar'], ['Món ăn', 'bowl'], ['Tiến độ', 'chart'], ['Hồ sơ', 'user']] as const).map(([label, icon]) => (
            <button className={activeNav === label ? 'nav-link active' : 'nav-link'} aria-current={activeNav === label ? 'page' : undefined} onClick={() => setActiveNav(label)} key={label}>
              <Icon name={icon} size={21} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="top-actions">
          <button className={activeNav === 'Cài đặt' ? 'icon-button active' : 'icon-button'} onClick={() => setActiveNav('Cài đặt')} aria-label="Cài đặt" title="Cài đặt"><Icon name="settings" size={19} /></button>
          <button className="avatar" onClick={() => setActiveNav('Hồ sơ')} aria-label="Hồ sơ" title={displayName || 'Hồ sơ'}>{initialsOf(displayName) || <Icon name="user" size={17} />}</button>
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
            <button className="secondary-button" onClick={exportShopping} aria-label="Đi chợ: xuất danh sách nguyên liệu (PDF)"><Icon name="download" size={16} /> Đi chợ</button>
          </PageHero>
          <section className="menu-targets">
            <article className="goal-card">
              <div className="macro-top"><span><i className="target-icon kcal"><Icon name="flame" size={15} /></i>Calo hôm nay</span><strong>{fmt(totals.kcal)} <small>/ {tgt(targets.kcal, ' kcal')}</small></strong></div>
              <div className="mini-track kcal"><span style={{ width: pct(totals.kcal, targets.kcal) }} /></div>
            </article>
            <article className="macro-card protein"><div className="macro-top"><span><i className="target-icon protein"><Icon name="target" size={15} /></i>Đạm</span><strong>{totals.protein}g <small>/ {tgt(targets.protein, 'g')}</small></strong></div><div className="mini-track"><span style={{ width: pct(totals.protein, targets.protein) }} /></div></article>
            <article className="macro-card carbs"><div className="macro-top"><span><i className="target-icon carbs"><Icon name="bowl" size={15} /></i>Tinh bột</span><strong>{totals.carb}g <small>/ {tgt(targets.carb, 'g')}</small></strong></div><div className="mini-track"><span style={{ width: pct(totals.carb, targets.carb) }} /></div></article>
            <article className="macro-card fat"><div className="macro-top"><span><i className="target-icon fat"><Icon name="drop" size={15} /></i>Chất béo</span><strong>{totals.fat}g <small>/ {tgt(targets.fat, 'g')}</small></strong></div><div className="mini-track"><span style={{ width: pct(totals.fat, targets.fat) }} /></div></article>
          </section>

          <section className="menu-layout">
            <aside className="meal-assistant">
              <div className="meal-assistant-head">
                <div className="bot-avatar"><Icon name="spark" size={18} /></div>
                <strong>Trợ lý Nutri</strong>
              </div>
              <div className="meal-assistant-chat">
                <div className="assistant-bubble">
                  <p>Thực đơn ngày <strong>{dm(days[activeDay])}</strong> có <strong>{fmt(totals.kcal)}{targetsReady ? ` / ${fmt(targets.kcal)}` : ''} kcal</strong>.{' '}
                    {!targetsReady ? 'Nhập hồ sơ để mình tính mục tiêu calo cho bạn.' : targets.protein - totals.protein > 5 ? <>Bạn còn thiếu khoảng <strong>{targets.protein - totals.protein}g đạm</strong> — muốn mình gợi ý món bổ sung không?</> : 'Lượng đạm đã đủ cho hôm nay.'}</p>
                </div>
                {chat.map((turn, index) => turn.role === 'user'
                  ? <div className="meal-user-bubble" key={index}>{turn.text}</div>
                  : <div className="assistant-bubble short" key={index}>{renderReply(turn)}{turn.action === 'pdf' && <button className="chat-action" onClick={exportShopping}><Icon name="download" size={14} /> Mở danh sách đi chợ</button>}{turn.action === 'goal' && <button className="chat-action" onClick={openGoal}><Icon name="target" size={14} /> Mở Lộ trình</button>}{turn.action === 'applyDay' && turn.plan && <button className="chat-action" onClick={() => applyDayPlan(turn.plan!)}><Icon name="check" size={14} /> Áp dụng vào thực đơn</button>}{turn.action === 'applyMeal' && turn.mealPlan && <button className="chat-action" onClick={() => applyMealPlan(turn.mealPlan!)}><Icon name="check" size={14} /> Xếp combo vào {turn.mealPlan.label}</button>}{turn.local && <small className="chat-source">Xử lý trên máy</small>}</div>)}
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
              {dayDietNote && <p className="diet-day-note"><Icon name="leaf" size={15} /> {dayDietNote}</p>}
              {mealView === 'day' ? (
                <div className="day-plan" style={{ paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 }}>
                  {planMeals.map((meal, index) => {
                    const names = mealNames(scheduledDrops, dayKey, index)
                    const foods = names.map((name) => mealFood(name, index)).filter((f): f is Food => Boolean(f))
                    const mealLabel = meal.type.toLowerCase()
                    const snackName = scheduledDrops[`${dayKey}-snack-${index}`]
                    const snack = snackName ? foodByName(snackName) : undefined
                    const dropProps = {
                      onDragOver: (event: DragEvent) => event.preventDefault(),
                      onDragEnter: () => setDropTarget(`main-${index}`),
                      onDragLeave: (event: DragEvent) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTarget('') },
                      onDrop: (event: DragEvent) => handleMealDrop(event, `main-${index}`, mealLabel),
                    }
                    const openPicker = (target: string) => { closeHover(); setLibraryTarget(target); setShowLibrary(true) }
                    const mealKcal = foods.reduce((sum, f) => sum + f.kcal, 0)
                    return (
                      <div className="meal-slot-group" key={meal.type}>
                        {foods.length ? (
                          <article className={`meal-block ${foods.some((f) => !f.safe) ? 'warn' : ''} ${dropTarget === `main-${index}` ? 'drag-over' : ''}`} {...dropProps} aria-label={`${meal.type}: ${foods.map((f) => f.name).join(', ')}`}>
                            <div className="plan-time"><strong>{meal.slotTime}</strong><span>{meal.type}</span>{foods.length > 1 && <small>{fmt(mealKcal)} kcal</small>}</div>
                            <div className="meal-dishes">
                              {foods.map((food, pos) => (
                                <div className={`meal-dish ${pos === 0 ? 'first' : ''}`} key={`${food.name}-${pos}`} {...foodHover(food)}>
                                  <img src={food.image} alt="" />
                                  <div className="meal-dish-text">
                                    <h3>{food.name}</h3>
                                    <p>{food.kcal} kcal · đạm {food.protein}g{!food.safe && <span className={badgeClass(food.level)}>{LEVEL_LABEL[food.level]}</span>}</p>
                                  </div>
                                  <div className="plan-meal-actions">
                                    <button aria-label={`Đổi ${food.name} trong ${mealLabel}`} title="Đổi món" onClick={(event) => { event.stopPropagation(); openPicker(`main-${index}@${pos}`) }}><Icon name="edit" size={16} /></button>
                                    <button aria-label={`Bỏ ${food.name} khỏi ${mealLabel}`} title="Bỏ món" onClick={(event) => { event.stopPropagation(); closeHover(); setMeal(dayKey, index, (list) => list.filter((_, i) => i !== pos)); notify(`Đã bỏ ${food.name} khỏi ${mealLabel}`) }}><Icon name="close" size={16} /></button>
                                  </div>
                                </div>
                              ))}
                              {foods.length <= MAX_EXTRA && <button className="meal-add-dish" onClick={() => openPicker(`main-${index}@+`)}><Icon name="plus" size={15} /> Thêm món vào {mealLabel}</button>}
                            </div>
                            {dropTarget === `main-${index}` && <div className="drop-hint">Thả để thêm vào {mealLabel}</div>}
                          </article>
                        ) : (
                          <button className={`plan-meal empty ${dropTarget === `main-${index}` ? 'drag-over' : ''}`} {...dropProps} onClick={() => openPicker(`main-${index}@0`)}>
                            <div className="plan-time"><strong>{meal.slotTime}</strong><span>{meal.type}</span></div>
                            <span className="plan-empty"><Icon name="plus" size={18} /> Thêm món {mealLabel}</span>
                          </button>
                        )}
                        {index < planMeals.length - 1 && (
                          <div
                            className={`snack-dropzone ${snack ? 'filled' : ''} ${dropTarget === `snack-${index}` ? 'drag-over' : ''}`}
                            onDragOver={(event) => event.preventDefault()}
                            onDragEnter={() => setDropTarget(`snack-${index}`)}
                            onDragLeave={() => setDropTarget('')}
                            onDrop={(event) => handleMealDrop(event, `snack-${index}`, 'bữa phụ')}
                            onClick={() => { if (!snack) { setLibraryTarget(`snack-${index}`); setShowLibrary(true) } }}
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
                      <button onClick={(event) => { event.stopPropagation(); setActiveDay(dayIndex); setLibraryTarget(null); setShowLibrary(true) }}><Icon name="plus" size={14} /> Thêm món</button>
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
          <PageHero eyebrow="THƯ VIỆN DINH DƯỠNG" title="Danh sách món ăn">
            <button className="primary-button" onClick={() => setDishEditor({})}><Icon name="plus" size={16} /> Tạo món</button>
          </PageHero>

          <div className="catalog-toolbar">
            <label className="catalog-search"><Icon name="search" size={18} /><input value={catalogQuery} onChange={(event) => setCatalogQuery(event.target.value)} placeholder="Tìm món hoặc nguyên liệu…" aria-label="Tìm món ăn" /></label>
            <select className="catalog-sort" value={catalogSort} onChange={(event) => setCatalogSort(event.target.value)} aria-label="Sắp xếp"><option>Phù hợp nhất</option><option>Calo thấp nhất</option><option>Nhanh nhất</option></select>
          </div>

          <div className="catalog-chips" role="group" aria-label="Phân loại">
            {['Tất cả', ...(dishes.some((d) => isUserDish(d.code)) ? ['Món của bạn'] : []), 'Thịt heo', 'Thịt bò', 'Thịt gà', 'Thịt vịt', 'Cá & hải sản', 'Trứng & sữa', 'Rau củ', 'Ngũ cốc', 'Trái cây', 'Giàu đạm', 'Ít calo', 'Thuần chay', ...(hiddenCodes.length ? [`Đã ẩn`] : [])].map((item) => (
              <button className={catalogCategory === item ? 'active' : ''} aria-pressed={catalogCategory === item} onClick={() => setCatalogCategory(item)} key={item}>{item}</button>
            ))}
          </div>

          <p className="catalog-count">{catalogMeals.length} món</p>
          <div className="catalog-grid">
            {catalogMeals.map((meal) => {
              const favorite = favoriteFoods.includes(meal.name)
              const own = isUserDish(meal.code)
              const dish = dishByCode.get(meal.code)
              const customImage = Boolean(dish?.image?.startsWith('blob:'))
              const hidden = hiddenCodes.includes(meal.code)
              return <article className="catalog-card" key={meal.name} {...foodHover(foodByName(meal.name))}>
                <div className="catalog-photo">
                  <img src={meal.image} alt="" loading="lazy" />
                  {own && <span className="own-badge">Của bạn</span>}
                  <button className="card-menu-button" aria-label={`Tùy chọn ${meal.name}`} aria-expanded={cardMenu === meal.code} onClick={(e) => { e.stopPropagation(); closeHover(); setCardMenu(cardMenu === meal.code ? null : meal.code) }}><Icon name="dots" size={16} /></button>
                  {cardMenu === meal.code && dish && (
                    <div className="card-menu" role="menu" onMouseLeave={() => setCardMenu(null)}>
                      {own && <button role="menuitem" onClick={() => { setCardMenu(null); closeHover(); setDishEditor({ dish }) }}><Icon name="edit" size={15} /> Sửa món</button>}
                      <button role="menuitem" onClick={() => { setCardMenu(null); pickImageFor(meal.code) }}><Icon name="image" size={15} /> {customImage ? 'Đổi ảnh' : 'Thêm ảnh'}</button>
                      {customImage && <button role="menuitem" onClick={() => { setCardMenu(null); void removeImage(meal.code) }}><Icon name="close" size={15} /> Bỏ ảnh</button>}
                      {own
                        ? <button role="menuitem" className="danger" onClick={() => { setCardMenu(null); closeHover(); void deleteDish(dish) }}><Icon name="trash" size={15} /> Xóa món</button>
                        : <button role="menuitem" onClick={() => { setCardMenu(null); closeHover(); void toggleHidden(meal.code) }}><Icon name={hidden ? 'eye' : 'eyeOff'} size={15} /> {hidden ? 'Hiện lại' : 'Ẩn khỏi danh sách'}</button>}
                    </div>
                  )}
                  <button className={favorite ? 'favorite' : ''} aria-pressed={favorite} onClick={() => setFavoriteFoods((items) => favorite ? items.filter((item) => item !== meal.name) : [...items, meal.name])} aria-label={`Yêu thích ${meal.name}`}><Icon name="heart" size={16} /></button>
                  {!meal.safe && <span className={badgeClass(meal.level)}>{LEVEL_LABEL[meal.level]}</span>}
                </div>
                <div className="catalog-card-body">
                  <h3>{meal.name}</h3>
                  <button onClick={() => { closeHover(); quickScheduleMeal(meal.name); setActiveNav('Thực đơn') }} aria-label={`Thêm ${meal.name} vào thực đơn`}><Icon name="plus" size={16} /></button>
                </div>
              </article>
            })}
            {catalogMeals.length === 0 && <div className="catalog-empty"><h3>Không tìm thấy món phù hợp</h3><button onClick={() => { setCatalogQuery(''); setCatalogCategory('Tất cả') }}>Xem tất cả</button>{catalogQuery.trim() && <button onClick={() => setDishEditor({ aiRequest: catalogQuery.trim() })}>Tạo món "{catalogQuery.trim()}"</button>}</div>}
          </div>
          <p className="image-credits">Ảnh món phần lớn lấy từ Wikimedia Commons theo giấy phép Creative Commons, một số từ trang web khác (ghi rõ nguồn). <a href="https://github.com/Phuong126/CreateUser-FriendlyWebApp/blob/main/docs/nguon-anh.md" target="_blank" rel="noreferrer">Xem nguồn từng ảnh</a></p>
        </div>
      )}

      {activeNav === 'Tiến độ' && (
        <div className="progress-page">
          <section className="progress-page-head">
            <div>
              <p className="eyebrow">HÀNH TRÌNH CỦA BẠN</p>
              <h1>Tiến độ & sức khỏe</h1>
              <p>Cân nặng bạn tự ghi và calo theo thực đơn đã xếp. Dữ liệu chỉ lưu trên thiết bị này.</p>
            </div>
            <div className="progress-actions">
              <div className="range-switch">
                {['7 ngày', '30 ngày', '90 ngày'].map((range) => <button className={progressRange === range ? 'active' : ''} aria-pressed={progressRange === range} onClick={() => setProgressRange(range)} key={range}>{range}</button>)}
              </div>
              <button className="secondary-button" onClick={() => window.print()}><Icon name="download" size={16} /> Xuất</button>
            </div>
          </section>

          <section className="progress-stats">
            <article>
              <span className="stat-icon weight"><Icon name="chart" size={20} /></span>
              <div><small>CÂN NẶNG HIỆN TẠI</small><strong>{latestWeight !== null ? <>{kgText(latestWeight)} <em>kg</em></> : '—'}</strong><p>{weightChange !== null ? <b>{weightChange <= 0 ? '↓' : '↑'} {kgText(Math.abs(weightChange))} kg trong {progressRange}</b> : 'Ghi cân nặng để xem thay đổi'}</p></div>
            </article>
            <article>
              <span className="stat-icon calorie"><Icon name="flame" size={20} /></span>
              <div><small>CALO TB / NGÀY</small><strong>{plannedDays.length ? <>{fmt(avgOf('kcal'))} <em>kcal</em></> : '—'}</strong><p>{plannedDays.length ? (targetsReady ? <><b>{Math.round((avgOf('kcal') / targets.kcal) * 100)}%</b> mục tiêu {fmt(targets.kcal)} kcal</> : 'Nhập hồ sơ để so với mục tiêu') : 'Theo thực đơn đã xếp'}</p></div>
            </article>
            <article>
              <span className="stat-icon streak"><Icon name="calendar" size={20} /></span>
              <div><small>NGÀY CÓ THỰC ĐƠN</small><strong>{plannedDays.length} <em>/ {rangeDays} ngày</em></strong><p>{plannedDays.length ? `Gần nhất: ${shortDate(plannedDays[plannedDays.length - 1].key)}` : 'Chưa xếp món ngày nào'}</p></div>
            </article>
            <article>
              <span className="stat-icon score"><Icon name="target" size={20} /></span>
              <div><small>CÒN TỚI MỤC TIÊU</small><strong>{toGoal !== null ? <>{kgText(toGoal)} <em>kg</em></> : '—'}</strong><p>{targetWeightNum ? `Mục tiêu ${kgText(targetWeightNum)} kg` : 'Đặt cân nặng mục tiêu trong Hồ sơ'}</p></div>
            </article>
          </section>

          <section className="progress-grid">
            <article className="progress-card weight-card">
              <header className="card-heading">
                <div><h2>Cân nặng</h2><p>{weightsInRange.length ? `${weightsInRange.length} lần ghi trong ${progressRange}` : `Chưa có lần ghi nào trong ${progressRange}`}</p></div>
              </header>
              <form className="weight-form" onSubmit={addWeight}>
                <label>Ngày<input type="date" value={weightInput.date} max={dateKey(new Date())} onChange={(e) => setWeightInput({ ...weightInput, date: e.target.value })} /></label>
                <label>Cân nặng<div className="unit-input"><input inputMode="decimal" placeholder="VD: 55,2" value={weightInput.kg} onChange={(e) => setWeightInput({ ...weightInput, kg: e.target.value })} /><span>kg</span></div></label>
                <button className="primary-button" disabled={!weightInput.kg.trim()}><Icon name="plus" size={16} /> Ghi</button>
              </form>
              {weightChart ? (
                <div className="wchart">
                  <svg viewBox="0 0 700 230" role="img" aria-label={`Biểu đồ cân nặng ${progressRange}, từ ${kgText(weightsInRange[0].kg)} đến ${kgText(weightsInRange[weightsInRange.length - 1].kg)} kg`}>
                    {[0, 0.5, 1].map((t) => { const kg = weightChart.lo + (weightChart.hi - weightChart.lo) * t; const yy = weightChart.y(kg); return <g key={t}><line x1="20" x2="680" y1={yy} y2={yy} className="wchart-grid" /><text x="0" y={yy + 4} className="wchart-axis">{Math.round(kg)}</text></g> })}
                    {targetWeightNum && isValidWeight(targetWeightNum) && <g><line x1="20" x2="680" y1={weightChart.y(targetWeightNum)} y2={weightChart.y(targetWeightNum)} className="wchart-goal" /><text x="680" y={weightChart.y(targetWeightNum) - 6} textAnchor="end" className="wchart-goal-label">Mục tiêu {kgText(targetWeightNum)} kg</text></g>}
                    {weightChart.pts.length > 1 && <path d={weightChart.path} className="wchart-line" />}
                    {weightChart.pts.map((pt) => <circle key={pt.date} cx={pt.cx} cy={pt.cy} r="5" className="wchart-dot"><title>{`${shortDate(pt.date)}: ${kgText(pt.kg)} kg`}</title></circle>)}
                  </svg>
                  <div className="wchart-x"><span>{shortDate(rangeKeys[0])}</span><span>Hôm nay</span></div>
                </div>
              ) : <div className="empty-state compact"><Icon name="chart" size={24} /><strong>Chưa có dữ liệu cân nặng</strong><span>Ghi cân nặng mỗi tuần một lần, cùng giờ trong ngày, để theo dõi xu hướng.</span></div>}
              {weightsInRange.length > 0 && (
                <ul className="weight-log">
                  {[...weightsInRange].reverse().slice(0, 5).map((e) => <li key={e.date}><span>{shortDate(e.date)}</span><strong>{kgText(e.kg)} kg</strong><button aria-label={`Xóa lần ghi ${shortDate(e.date)}`} onClick={() => removeWeight(e.date)}><Icon name="close" size={14} /></button></li>)}
                </ul>
              )}
            </article>

            <article className="progress-card calorie-card">
              <header className="card-heading"><div><h2>Calo theo thực đơn</h2><p>{targetsReady ? `Mục tiêu ${fmt(targets.kcal)} kcal/ngày` : 'Chưa có mục tiêu (cần hồ sơ)'}{rangeDays > 30 ? ' · trung bình mỗi tuần' : ''}</p></div></header>
              {plannedDays.length ? (
                <>
                  <div className={`kcal-bars ${calorieBars.length > 14 ? 'dense' : ''}`}>
                    {targetsReady && <i className="kcal-target" style={{ bottom: `${(targets.kcal / barMax) * 100}%` }} />}
                    {calorieBars.map((b, i) => (
                      <div key={i} title={`${b.label}: ${b.kcal ? `${fmt(b.kcal)} kcal` : 'chưa xếp món'}`}>
                        <span className={targetsReady && b.kcal > targets.kcal * 1.05 ? 'over' : ''} style={{ height: `${(b.kcal / barMax) * 100}%` }} />
                        <small>{calorieBars.length <= 14 || i % 5 === 0 ? b.label : ''}</small>
                      </div>
                    ))}
                  </div>
                  <div className="bar-legend"><span><i /> Trong mục tiêu</span><span><i /> Vượt trên 5%</span></div>
                </>
              ) : <div className="empty-state compact"><Icon name="flame" size={24} /><strong>Chưa xếp món ngày nào</strong><span>Calo được tính từ những ngày bạn tự xếp món trong trang Thực đơn.</span><button className="secondary-button" onClick={() => setActiveNav('Thực đơn')}>Lập thực đơn</button></div>}
            </article>

            <article className="progress-card macro-progress wide">
              <header className="card-heading"><div><h2>Dinh dưỡng trung bình</h2><p>{plannedDays.length ? `${plannedDays.length} ngày có thực đơn trong ${progressRange}` : `Chưa có dữ liệu trong ${progressRange}`}</p></div></header>
              {plannedDays.length ? (
                <div className="macro-list">
                  {([['Đạm', 'protein', 'dot-protein'], ['Tinh bột', 'carb', 'dot-carb'], ['Chất béo', 'fat', 'dot-fat']] as const).map(([label, k, dot]) => (
                    <div key={k}><span><i className={dot} />{label}</span><strong>{Math.round(avgOf(k))}g{targetsReady && <small> / {targets[k]}g</small>}</strong><em><b style={{ width: targetsReady ? pct(avgOf(k), targets[k]) : '0%' }} /></em></div>
                  ))}
                </div>
              ) : <p className="empty-line">Xếp món vào thực đơn để xem lượng đạm, tinh bột, chất béo trung bình mỗi ngày.</p>}
            </article>
          </section>
        </div>
      )}

      {activeNav === 'Hồ sơ' && (
        <div className="profile-page">
          <PageHero eyebrow="HỒ SƠ CÁ NHÂN" title="Thông tin của bạn" subtitle="Giúp NutriMate gợi ý món ăn an toàn và phù hợp hơn với bạn.">
            {profileEditing
              ? <><button className="secondary-button" onClick={cancelEditProfile}>Hủy</button><button className="primary-button" onClick={saveProfile}><Icon name="check" size={16} /> Lưu</button></>
              : <><button className="secondary-button" onClick={() => { setProfileTab('Quyền riêng tư'); setTimeout(() => document.getElementById('profile-transfer')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50) }}><Icon name="upload" size={16} /> Xuất / nhập hồ sơ</button><button className="secondary-button" onClick={startEditProfile}>Chỉnh sửa</button></>}
          </PageHero>

          <section className="profile-card">
            <div className="profile-cover" style={{ background: (COVER_COLORS.find((c) => c.key === coverColor) ?? COVER_COLORS[0]).css }}>
              {coverUrl && <img src={coverUrl} alt="" />}
              <div className="cover-actions">
                <button onClick={() => setCoverPicker((v) => !v)} aria-expanded={coverPicker}><Icon name="image" size={15} /> Đổi ảnh bìa</button>
              </div>
              {coverPicker && (
                <div className="cover-picker" role="dialog" aria-label="Chọn ảnh bìa">
                  <span>Màu nền</span>
                  <div className="cover-swatches">
                    {COVER_COLORS.map((c) => (
                      <button key={c.key} style={{ background: c.css }} aria-label={c.label} title={c.label} aria-pressed={!coverUrl && coverColor === c.key}
                        onClick={() => { setCoverColor(c.key); saveJson('nutrimate-cover-color', c.key); if (coverUrl) void removeImage('cover'); setCoverPicker(false) }} />
                    ))}
                  </div>
                  <button className="cover-upload" onClick={() => { setCoverPicker(false); pickImageFor('cover') }}><Icon name="upload" size={15} /> Tải ảnh từ máy</button>
                </div>
              )}
            </div>
            <div className="profile-card-body">
              <div className="large-avatar" aria-hidden="true">{initialsOf(displayName) || <Icon name="user" size={30} />}</div>
              <div className="profile-name"><h2>{displayName || 'Chưa có tên'}</h2><p>{[profileData.gender, age !== null && profileData.birth ? `${age} tuổi` : ''].filter(Boolean).join(' · ') || 'Hồ sơ chỉ lưu trên thiết bị này'}</p></div>
              <ul className="profile-chips">
                {targetsReady && <li><Icon name="target" size={15} />{goalType}</li>}
                {targetsReady && <li><Icon name="flame" size={15} />{fmt(targets.kcal)} kcal/ngày</li>}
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
                  <div className="profile-fields two basic-fields">
                    <label>Giới tính<select disabled={!profileEditing} value={profileData.gender} onChange={(e) => setProfileData({ ...profileData, gender: e.target.value, pregnancy: e.target.value === 'Nữ' ? profileData.pregnancy : 'Không áp dụng' })}><option value="">Chọn giới tính</option><option>Nữ</option><option>Nam</option></select></label>
                    <label>Ngày sinh<input type="date" disabled={!profileEditing} value={profileData.birth} max={dateKey(new Date())} onChange={(e) => setProfileData({ ...profileData, birth: e.target.value })} /></label>
                  </div>
                  <div className="body-metrics">
                    <label>Chiều cao<div className="unit-input"><input inputMode="decimal" placeholder="VD: 160" disabled={!profileEditing} value={profileData.height} onChange={(e) => setProfileData({ ...profileData, height: e.target.value })} /><span>cm</span></div></label>
                    <label>Cân nặng<div className="unit-input"><input inputMode="decimal" placeholder="VD: 55" disabled={!profileEditing} value={profileData.weight} onChange={(e) => setProfileData({ ...profileData, weight: e.target.value })} /><span>kg</span></div></label>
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
                    <label>Cân nặng mục tiêu<div className="unit-input"><input inputMode="decimal" placeholder={profileData.goal === 'Giữ cân' ? 'Không cần' : 'VD: 52'} disabled={!profileEditing || profileData.goal === 'Giữ cân'} value={profileData.targetWeight} onChange={(e) => setProfileData({ ...profileData, targetWeight: e.target.value })} /><span>kg</span></div></label>
                    <label>Mức vận động<select disabled={!profileEditing} value={profileData.activity} onChange={(e) => setProfileData({ ...profileData, activity: e.target.value })}>{ACTIVITY_LEVELS.map((a) => <option key={a.label} value={a.label}>{a.label} ({a.pal})</option>)}</select></label>
                  </div>
                  <p className="calorie-recommend">Calo đề xuất <strong>{tgt(targets.kcal, ' kcal/ngày')}</strong>{metricsValid && <> · BMR {fmt(bmrValue)} · TDEE {fmt(tdeeValue)} kcal</>}</p>
                  {plan
                    ? <p className={`plan-note ${plan.status}`}>{plan.message}{Number(profileData.goalDays) > 0 && profileData.goal !== 'Giữ cân' && <> Lộ trình {profileData.goalDays} ngày.</>} <button className="link-button" onClick={openGoal}>Điều chỉnh lộ trình</button></p>
                    : <p className="plan-note block">Nhập giới tính, ngày sinh, chiều cao (50–250 cm) và cân nặng (20–250 kg) để tính calo mục tiêu.</p>}
                </article>

                <article className="panel profile-section">
                  <h2 className="titled"><span className="title-icon rose"><Icon name="heart" size={17} /></span>Sức khỏe & dị ứng</h2>
                  <div className="health-group"><strong>Bệnh lý nền</strong><div className="health-options">{conditionList.map((c) => c.name).map((item) => <button disabled={!profileEditing} aria-pressed={conditions.includes(item)} className={conditions.includes(item) ? 'selected' : ''} onClick={() => toggleHealthItem(item, 'condition')} key={item}>{item}</button>)}</div></div>
                  <div className="health-group"><strong>Dị ứng thực phẩm</strong><div className="health-options">{allergenList.map((a) => a.name).map((item) => <button disabled={!profileEditing} aria-pressed={allergies.includes(item)} className={allergies.includes(item) ? 'selected' : ''} onClick={() => toggleHealthItem(item, 'allergy')} key={item}>{item}</button>)}</div>
                    <label className="medicine-field"><span className="field-label"><Icon name="warn" size={14} /> Dị ứng khác</span><input disabled={!profileEditing} value={profileData.allergyNote} onChange={(e) => setProfileData({ ...profileData, allergyNote: e.target.value })} placeholder="Tên nguyên liệu, cách nhau bằng dấu phẩy. VD: dứa, nấm" /></label></div>
                  {profileData.gender === 'Nữ' && <div className="health-group">
                    <strong>Thai kỳ</strong>
                    <div className="health-options">{['Không áp dụng', 'Đang mang thai', 'Sau sinh / Cho con bú'].map((item) => <button disabled={!profileEditing} aria-pressed={profileData.pregnancy === item} className={profileData.pregnancy === item ? 'selected' : ''} onClick={() => setProfileData({ ...profileData, pregnancy: item })} key={item}>{item}</button>)}</div>
                    {profileData.pregnancy !== 'Không áp dụng' && <label className="pregnancy-detail">{profileData.pregnancy === 'Đang mang thai' ? 'Tuần thai' : 'Thời gian sau sinh'}<div className="unit-input"><input type="number" min="1" max={profileData.pregnancy === 'Đang mang thai' ? '42' : '36'} disabled={!profileEditing} value={profileData.pregnancyTime} onChange={(e) => setProfileData({ ...profileData, pregnancyTime: e.target.value })} /><span>{profileData.pregnancy === 'Đang mang thai' ? 'tuần' : 'tháng'}</span></div></label>}
                  </div>}
                  <label className="medicine-field"><span className="field-label"><Icon name="pill" size={14} /> Thuốc đang dùng</span><input disabled={!profileEditing} value={profileData.medicine} onChange={(e) => setProfileData({ ...profileData, medicine: e.target.value })} placeholder="VD: Metformin, Warfarin. Bỏ trống nếu không dùng" /></label>
                </article>
                <article className="panel profile-section">
                  <h2 className="titled"><span className="title-icon green"><Icon name="leaf" size={17} /></span>Chế độ ăn & tôn giáo</h2>
                  <p className="field-note">Chọn nếu bạn ăn chay hoặc theo luật ăn uống của tôn giáo. Món không hợp sẽ bị chặn hoặc có lưu ý, giống dị ứng.</p>
                  <div className="health-options diet-options">{DIETS.map((d) => {
                    const on = dietKeys.includes(d.key)
                    return <button disabled={!profileEditing} aria-pressed={on} className={on ? 'selected' : ''} title={d.hint} onClick={() => {
                      let next = on ? dietKeys.filter((k) => k !== d.key) : [...dietKeys, d.key]
                      // Thuần chay và chay có trứng sữa loại trừ nhau
                      if (!on && d.key === 'thuan_chay') next = next.filter((k) => k !== 'chay_trung_sua')
                      if (!on && d.key === 'chay_trung_sua') next = next.filter((k) => k !== 'thuan_chay')
                      setProfileData({ ...profileData, diets: next.join(',') })
                    }} key={d.key}>{d.label}</button>
                  })}</div>
                  {dietKeys.length > 0 && <ul className="diet-hints">{DIETS.filter((d) => dietKeys.includes(d.key)).map((d) => <li key={d.key}><strong>{d.label}:</strong> {d.hint}.</li>)}</ul>}
                  {dietKeys.includes('chay_am_lich') && <label className="diet-lunar">Ngày chay mỗi tháng âm lịch<select disabled={!profileEditing} value={profileData.lunarPlan || '2'} onChange={(e) => setProfileData({ ...profileData, lunarPlan: e.target.value })}>{Object.entries(LUNAR_PLANS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
                    <small>Hôm nay {(() => { const l = toLunar(new Date()); return `${l.day}/${l.month}${l.leap ? ' (nhuận)' : ''}` })()} âm lịch{isLunarFastDay(new Date(), profileData.lunarPlan || '2') ? ' — là ngày chay' : ''}.</small>
                  </label>}
                </article>
              </div>

              <aside className="panel profile-aside">
                <h2 className="titled"><span className="title-icon green"><Icon name="shield" size={17} /></span>Đang áp dụng</h2>
                <dl>
                  <div><dt>Calo mỗi ngày</dt><dd>{tgt(targets.kcal, ' kcal')}</dd></div>
                  <div><dt>Bệnh lý</dt><dd>{conditions.length ? conditions.join(', ') : 'Không'}</dd></div>
                  <div><dt>Chế độ ăn</dt><dd>{dietKeys.length ? DIETS.filter((d) => dietKeys.includes(d.key)).map((d) => d.label).join(', ') : 'Không'}</dd></div>
                  <div><dt>Dị ứng</dt><dd>{[...allergies, ...customAllergyTerms].length ? [...allergies, ...customAllergyTerms].join(', ') : 'Không'}</dd></div>
                  {profileData.pregnancy !== 'Không áp dụng' && <div><dt>Thai kỳ</dt><dd>{profileData.pregnancy} · {profileData.pregnancyTime} {profileData.pregnancy === 'Đang mang thai' ? 'tuần' : 'tháng'}</dd></div>}
                </dl>
                <p>Món không phù hợp sẽ tự bị loại khỏi gợi ý.</p>
              </aside>
            </section>
          )}

          {profileTab === 'Thông tin cá nhân' && <section className="panel profile-section personal-panel"><div className="profile-fields two"><label>Họ và tên<input disabled={!profileEditing} placeholder="Tên hiển thị trong app" value={profileData.name} onChange={(e) => setProfileData({ ...profileData, name: e.target.value })} /></label><label>Số điện thoại (không bắt buộc)<input type="tel" disabled={!profileEditing} placeholder="Chỉ lưu trên máy" value={profileData.phone} onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })} /></label></div><p className="field-note">Giới tính và ngày sinh nằm ở tab Sức khỏe vì cần để tính calo.</p></section>}

          {profileTab === 'Quyền riêng tư' && <section className="panel profile-section profile-transfer" id="profile-transfer">
            <h2 className="titled"><span className="title-icon green"><Icon name="upload" size={17} /></span>Chuyển hồ sơ sang máy khác</h2>
            <p className="field-note">Gồm thông tin cá nhân, chỉ số cơ thể, mục tiêu, bệnh lý, dị ứng, thuốc, thai kỳ, chế độ ăn và ảnh bìa. Không qua máy chủ: bạn tự gửi file hoặc mã sang máy kia. Thực đơn, cân nặng và món tự tạo nằm trong bản sao lưu đầy đủ ở Cài đặt.</p>
            <p className="transfer-warn"><Icon name="warn" size={14} /> File và mã có thông tin sức khỏe của bạn. Chỉ gửi sang thiết bị của chính bạn.</p>
            <div className="transfer-grid">
              <div className="transfer-card">
                <strong>Xuất từ máy này</strong>
                <button className="primary-button" onClick={() => void downloadProfile()}><Icon name="download" size={16} /> Tải file hồ sơ (.json)</button>
                {canShareFile && <button className="secondary-button" onClick={() => void shareProfile()}><Icon name="share" size={16} /> Gửi file (AirDrop, Zalo…)</button>}
                <button className="secondary-button" onClick={() => void copyProfileCode()}><Icon name="copy" size={16} /> Sao chép mã hồ sơ</button>
                <small>Mã hồ sơ không kèm ảnh bìa tự tải lên.</small>
              </div>
              <div className="transfer-card">
                <strong>Nhập vào máy này</strong>
                <button className="secondary-button" onClick={() => profileFilePicker.current?.click()}><Icon name="upload" size={16} /> Mở file hồ sơ</button>
                <textarea value={profileCodeInput} onChange={(e) => setProfileCodeInput(e.target.value)} placeholder="Hoặc dán mã hồ sơ (bắt đầu bằng NMHS1.)" rows={3} aria-label="Mã hồ sơ" />
                <button className="secondary-button" disabled={!profileCodeInput.trim()} onClick={() => void applyProfile(profileCodeInput).then((ok) => { if (ok) setProfileCodeInput('') })}>Nhập mã</button>
                <small>Nhận cả file sao lưu đầy đủ (chỉ lấy phần hồ sơ).</small>
              </div>
            </div>
            <input ref={profileFilePicker} type="file" accept="application/json,.json" hidden onChange={(e) => { void importProfileFile(e.target.files?.[0]); e.target.value = '' }} />
          </section>}
          {profileTab === 'Quyền riêng tư' && <section className="panel profile-section privacy-panel"><span className="privacy-badge"><Icon name="shield" size={26} /></span><h2>Dữ liệu chỉ nằm trên thiết bị này</h2><p>Hồ sơ sức khỏe và dị ứng được lưu và xử lý ngay trong trình duyệt, không gửi lên máy chủ.</p><button className="danger-button" onClick={() => { if (window.confirm('Xóa toàn bộ hồ sơ trên thiết bị này? Không thể hoàn tác.')) { ['nutrimate-profile', 'nutrimate-menu', 'nutrimate-weights'].forEach((k) => localStorage.removeItem(k)); setScheduledDrops({}); setWeightLog([]); setProfileData(defaultProfile); setConditions([]); setAllergies([]); setProfileEditing(true); notify('Đã xóa hồ sơ, thực đơn và nhật ký cân nặng trên thiết bị') } }}>Xóa dữ liệu hồ sơ</button></section>}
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
                <div><strong>Sao lưu</strong><small>Tải về một tệp .json gồm hồ sơ, thực đơn, món và ảnh tự tạo</small></div>
                <button className="secondary-button" onClick={() => void exportLocalData()}><Icon name="download" size={16} /> Xuất</button>
              </div>
              <div className="setting-row">
                <div><strong>Khôi phục</strong><small>Mở tệp sao lưu, VD khi đổi máy hoặc trình duyệt</small></div>
                <button className="secondary-button" onClick={() => backupPicker.current?.click()}><Icon name="upload" size={16} /> Nhập</button>
                <input ref={backupPicker} type="file" accept="application/json,.json" hidden onChange={(e) => { void importLocalData(e.target.files?.[0]); e.target.value = '' }} />
              </div>
              <div className="setting-row">
                <div><strong>Xóa toàn bộ dữ liệu</strong><small>Không thể hoàn tác</small></div>
                <button className="danger-button" onClick={() => { if (window.confirm('Xóa toàn bộ dữ liệu NutriMate trên thiết bị này (cả món, nguyên liệu và ảnh tự tạo)? Không thể hoàn tác.')) { localStorage.clear(); void clearUserData().then(refreshUserData).finally(() => window.location.reload()) } }}>Xóa</button>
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
          <h1>{greeting}{displayName ? `, ${displayName.split(/\s+/).pop()}` : ''}</h1>
          <p>{dayFoodsCount ? `Hôm nay có ${dayFoodsCount} món · ${fmt(totals.kcal)} kcal.` : 'Hôm nay chưa có món nào. Bắt đầu lập thực đơn nhé.'}</p>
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
              <p>Chào {displayName || 'bạn'}! Mình có thể xếp món, tra calo, gợi ý món an toàn theo hồ sơ hoặc trả lời câu hỏi dinh dưỡng.</p>
              {targetsReady && dayFoodsCount > 0 && <div className="insight"><Icon name="check" size={16} /><span><strong>{fmt(totals.kcal)} / {fmt(targets.kcal)} kcal hôm nay</strong><small>Đạm {totals.protein}/{targets.protein}g · tinh bột {totals.carb}/{targets.carb}g · béo {totals.fat}/{targets.fat}g</small></span></div>}
            </div>
            {chat.map((turn, index) => turn.role === 'user'
              ? <div className="user-message" key={index}>{turn.text}</div>
              : <div className="bot-message" key={index}>{renderReply(turn)}{turn.action === 'pdf' && <button className="chat-action" onClick={exportShopping}><Icon name="download" size={14} /> Mở danh sách đi chợ</button>}{turn.action === 'goal' && <button className="chat-action" onClick={openGoal}><Icon name="target" size={14} /> Mở Lộ trình</button>}{turn.action === 'applyDay' && turn.plan && <button className="chat-action" onClick={() => applyDayPlan(turn.plan!)}><Icon name="check" size={14} /> Áp dụng vào thực đơn</button>}{turn.action === 'applyMeal' && turn.mealPlan && <button className="chat-action" onClick={() => applyMealPlan(turn.mealPlan!)}><Icon name="check" size={14} /> Xếp combo vào {turn.mealPlan.label}</button>}{turn.local && <small className="chat-source">Xử lý trên máy</small>}</div>)}
            {chatBusy && chat[chat.length - 1]?.role === 'user' && <div className="bot-message"><p>Nutri đang trả lời…</p></div>}
            <div className="quick-actions">
              <button onClick={() => quickAsk('Gợi ý món phù hợp hồ sơ')}><Icon name="spark" size={15} /> Gợi ý món phù hợp</button>
              <button onClick={() => quickAsk('Hôm nay bao nhiêu calo')}><Icon name="chart" size={15} /> Calo hôm nay</button>
            </div>
          </div>
          <form className="chat-input" onSubmit={sendMessage}>
            <input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Hỏi Nutri về dinh dưỡng..." aria-label="Tin nhắn cho trợ lý" />
            <button className="send-button" aria-label="Gửi tin nhắn" disabled={!message.trim() || chatBusy}><Icon name="send" size={17} /></button>
          </form>
        </aside>

        <div className="planner-panel">
          <div className="planner-head">
            <h2>{dm(days[0])} – {dm(days[6])}</h2>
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
            <span>{dayFoodsCount} món · {fmt(totals.kcal)} kcal</span>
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
              <h2>{pickerTitle} · {days[activeDay].label}, {dm(days[activeDay])}</h2>
              <button className="modal-close" onClick={() => setShowLibrary(false)} aria-label="Đóng"><Icon name="close" /></button>
            </header>
            <div className="library-tools">
              <label className="food-search"><Icon name="search" size={18} /><input autoFocus={!window.matchMedia('(pointer: coarse)').matches} enterKeyHint="search" value={foodQuery} onChange={(e) => setFoodQuery(e.target.value)} placeholder="Tìm món…" aria-label="Tìm món ăn" /></label>
            </div>
            <div className="category-pills">
              {['Tất cả', 'Thịt heo', 'Thịt bò', 'Thịt gà', 'Thịt vịt', 'Cá & hải sản', 'Trứng & sữa', 'Rau củ', 'Ngũ cốc', 'Trái cây'].map((category) => (
                <button className={foodCategory === category ? 'active' : ''} onClick={() => setFoodCategory(category)} key={category}>{category}</button>
              ))}
            </div>
            <div className="food-grid">
              {filteredMeals.map((meal) => {
                const isAdded = pickerTarget?.kind === 'main' && pickerTarget.pos === 'add' ? pickerMealNames.includes(meal.name) : !libraryTarget && addedMeals.includes(meal.name)
                return (
                  <article className="food-card" key={meal.name} {...foodHover(foodByName(meal.name))}>
                    <div className="food-photo">
                      <img src={meal.image} alt="" loading="lazy" />
                      {!meal.safe && <span className={badgeClass(meal.level)}>{LEVEL_LABEL[meal.level]}</span>}
                    </div>
                    <div className="food-info">
                      <div className="food-info-text">
                        <h3>{meal.name}</h3>
                        <p className="food-info-meta">
                          <span>{meal.kcal} kcal · {meal.protein} g đạm</span>
                          {!meal.safe && <span className={`food-info-level level-${meal.level}`}>{LEVEL_LABEL[meal.level]}</span>}
                        </p>
                      </div>
                      <button disabled={isAdded} className={isAdded ? 'added-button' : 'add-food-button'} onClick={() => addMeal(meal.name)}>
                        {isAdded ? 'Đã thêm' : libraryTarget && !(pickerTarget?.kind === 'main' && pickerTarget.pos === 'add') ? 'Chọn' : 'Thêm'}
                      </button>
                    </div>
                  </article>
                )
              })}
              {filteredMeals.length === 0 && <div className="empty-food"><Icon name="bowl" size={30} /><strong>Không tìm thấy món phù hợp</strong><span>Thử từ khóa hoặc nhóm bữa ăn khác.</span></div>}
            </div>
            {pickerTarget?.kind === 'main' && pickerTarget.pos === 'add' && <footer className="library-foot">
              <span>{planMeals[pickerTarget.index].type}: {pickerMealNames.length} món · {fmt(sumFoods(pickerMealNames.map((n) => mealFood(n, pickerTarget.index)).filter((f): f is Food => Boolean(f))).kcal)} kcal</span>
              <button className="primary-button" onClick={() => { setShowLibrary(false); setLibraryTarget(null) }}>Xong</button>
            </footer>}
            {!libraryTarget && <footer className="library-foot">
              <span>{addedMeals.length} món đã chọn</span>
              <button className="primary-button" onClick={() => { setShowLibrary(false); notify(`Đã cập nhật thực đơn với ${addedMeals.length} món mới`) }}>Hoàn tất</button>
            </footer>}
          </section>
        </div>
      )}

      <input ref={imagePicker} type="file" accept="image/*" hidden onChange={(e) => { void onImagePicked(e.target.files?.[0]); e.target.value = '' }} />
      {dishEditor && (
        <DishEditor
          key={dishEditor.dish?.code ?? `new-${dishEditor.aiRequest ?? ''}`}
          initial={dishEditor.dish}
          initialImage={dishEditor.dish?.image?.startsWith('blob:') ? dishEditor.dish.image : null}
          aiRequest={dishEditor.aiRequest}
          takenNames={new Set(dishes.filter((d) => d.code !== dishEditor.dish?.code).map((d) => d.name.toLowerCase().normalize('NFC').trim()))}
          check={safetyOf}
          usedDishCodes={dishes.map((d) => d.code)}
          online={online}
          aiAvailable={chatAvailable()}
          onSave={saveDish}
          onClose={() => setDishEditor(null)}
        />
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
                const foods = day.dishes.flatMap((entry) => entry.split('+')).map((code) => (code ? sharedMeal(code) : undefined)).filter((m): m is NonNullable<typeof m> => Boolean(m))
                return (
                  <article key={day.label}>
                    <header><strong>{day.label}</strong><span>{fmt(foods.reduce((sum, f) => sum + f.kcal, 0))} kcal</span></header>
                    <ul>{foods.map((f, i) => <li key={i}>{f.name}{!f.safe && <span className={badgeClass(f.level)}>{LEVEL_LABEL[f.level]}</span>}</li>)}</ul>
                  </article>
                )
              })}
            </div>
            <button className="primary-button full" onClick={() => void useSharedMenu()}>Dùng thực đơn này cho tuần hiện tại</button>
          </section>
        </div>
      )}
      {hover && <FoodPopover hover={hover} />}
      {toast && <div className="toast"><Icon name="check" size={17} /> {toast}</div>}
    </main>
  )
}

export default App
