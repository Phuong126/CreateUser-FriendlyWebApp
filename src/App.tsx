import {
  DragEvent,
  FocusEvent,
  FormEvent,
  MouseEvent,
  ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"

type IconProps = { name: string size?: number }

function Icon({ name, size = 20 }: IconProps) {
  const paths: Record<string, ReactNode> = {
    leaf: (
      <>
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 19 2 19 2c1 7-2.5 13-8 13" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6.94C9.5 12.88 12.67 12 17 12" />
      </>
    ),
    home: (
      <>
        <path d="m3 11 9-8 9 8" />
        <path d="M5 10v10h14V10M9 20v-6h6v6" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 11h18" />
      </>
    ),
    chart: (
      <>
        <path d="M4 19V9M10 19V5M16 19v-7M22 19H2" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V21h-4v-.08A1.7 1.7 0 0 0 9 19.37a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.63 15 1.7 1.7 0 0 0 3.08 14H3v-4h.08A1.7 1.7 0 0 0 4.63 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.63h.02A1.7 1.7 0 0 0 10 3.08V3h4v.08A1.7 1.7 0 0 0 15 4.63a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.37 9v.02A1.7 1.7 0 0 0 20.92 10H21v4h-.08A1.7 1.7 0 0 0 19.4 15Z" />
      </>
    ),
    chevron: <path d="m9 18 6-6-6-6" />,
    plus: <path d="M12 5v14M5 12h14" />,
    send: (
      <>
        <path d="m22 2-7 20-4-9-9-4Z" />
        <path d="M22 2 11 13" />
      </>
    ),
    spark: (
      <>
        <path d="m12 3-1.2 3.8L7 8l3.8 1.2L12 13l1.2-3.8L17 8l-3.8-1.2Z" />
        <path d="m5 14-.7 2.3L2 17l2.3.7L5 20l.7-2.3L8 17l-2.3-.7Z" />
        <path d="m19 14-.7 2.3L16 17l2.3.7.7 2.3.7-2.3L22 17l-2.3-.7Z" />
      </>
    ),
    share: (
      <>
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4" />
      </>
    ),
    download: (
      <>
        <path d="M12 3v12M7 10l5 5 5-5" />
        <path d="M5 21h14" />
      </>
    ),
    flame: (
      <path d="M12 22c4 0 7-3 7-7 0-3-1.5-5.5-4.5-8 .2 2-1 3.4-2 4-1-4-3.5-6.5-3.5-6.5C9 9 5 11 5 15c0 4 3 7 7 7Z" />
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    warn: (
      <>
        <path d="M10.3 3.7 2.2 18a2 2 0 0 0 1.8 3h16a2 2 0 0 0 1.8-3L13.7 3.7a2 2 0 0 0-3.4 0Z" />
        <path d="M12 9v4M12 17h.01" />
      </>
    ),
    dots: (
      <>
        <circle cx="5" cy="12" r="1" />
        <circle cx="12" cy="12" r="1" />
        <circle cx="19" cy="12" r="1" />
      </>
    ),
    bowl: (
      <>
        <path d="M3 11h18c0 5-4 9-9 9s-9-4-9-9Z" />
        <path d="M7 7c1-1 1-2 0-3M12 7c1-1 1-2 0-3M17 7c1-1 1-2 0-3" />
      </>
    ),
    close: <path d="m6 6 12 12M18 6 6 18" />,
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    wand: (
      <>
        <path d="m15 4 5 5L7 22l-5-5Z" />
        <path d="m13 6 5 5M6 3v3M4.5 4.5h3M19 16v4M17 18h4" />
      </>
    ),
    heart: (
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.7-7.5 1.1-1.1a5.5 5.5 0 0 0 0-7.8Z" />
    ),
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

const days = [
  { label: "Th 2", date: 16 },
  { label: "Th 3", date: 17 },
  { label: "Th 4", date: 18 },
  { label: "Th 5", date: 19 },
  { label: "Th 6", date: 20 },
  { label: "Th 7", date: 21 },
  { label: "CN", date: 22 },
]

const mealImage =
  "https://images.unsplash.com/photo-1555243896-c709bfa0b564?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=85&w=800"
const bowlImage =
  "https://images.unsplash.com/photo-1636044992119-be0892f9de94?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=85&w=800"

const baseMeals = [
  {
    type: "Bữa sáng",
    time: "07:30",
    name: "Yến mạch chuối & hạt",
    detail: "Yến mạch, chuối, hạt chia, sữa hạnh nhân",
    kcal: 420,
    protein: 18,
    carb: 62,
    fat: 12,
    image: mealImage,
    status: "safe",
  },
  {
    type: "Bữa trưa",
    time: "12:00",
    name: "Cơm gạo lứt & cá hồi",
    detail: "Cá hồi áp chảo, gạo lứt, bông cải xanh",
    kcal: 685,
    protein: 42,
    carb: 74,
    fat: 24,
    image: bowlImage,
    status: "safe",
  },
  {
    type: "Bữa tối",
    time: "18:30",
    name: "Gà nướng rau củ",
    detail: "Ức gà, bí ngòi, cà rốt, khoai lang",
    kcal: 535,
    protein: 48,
    carb: 51,
    fat: 17,
    image: mealImage,
    status: "warn",
  },
]

const libraryMeals = [
  {
    name: "Bún gạo lứt ức gà",
    tags: ["Bữa trưa", "Giàu đạm"],
    ingredients: ["Thịt gà", "Ngũ cốc"],
    detail: "Bún gạo lứt, ức gà luộc, rau thơm, giá đỗ",
    kcal: 480,
    protein: 36,
    carb: 53,
    fat: 17,
    time: 25,
    image: bowlImage,
    safe: true,
  },
  {
    name: "Cá hồi áp chảo",
    tags: ["Bữa tối", "Omega-3"],
    ingredients: ["Cá & hải sản", "Rau củ"],
    detail: "Cá hồi, măng tây, chanh, dầu ô liu",
    kcal: 520,
    protein: 39,
    carb: 57,
    fat: 18,
    time: 30,
    image: mealImage,
    safe: true,
  },
  {
    name: "Salad quinoa bơ",
    tags: ["Bữa trưa", "Thuần chay"],
    ingredients: ["Rau củ", "Ngũ cốc"],
    detail: "Hạt quinoa, bơ, cà chua bi, dưa leo, rau mầm",
    kcal: 395,
    protein: 30,
    carb: 43,
    fat: 14,
    time: 15,
    image:
      "https://images.unsplash.com/photo-1604259597308-5321e8e4789c?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=85&w=600",
    safe: true,
  },
  {
    name: "Sữa chua trái cây",
    tags: ["Bữa phụ", "Ít calo"],
    ingredients: ["Trứng & sữa", "Trái cây"],
    detail: "Sữa chua không đường, việt quất, chuối, yến mạch",
    kcal: 210,
    protein: 16,
    carb: 23,
    fat: 7,
    time: 8,
    image:
      "https://images.unsplash.com/photo-1631215060641-b9e8e55859a8?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=85&w=600",
    safe: true,
  },
  {
    name: "Mì soba rau củ",
    tags: ["Bữa tối", "Nhiều chất xơ"],
    ingredients: ["Rau củ", "Ngũ cốc"],
    detail: "Mì soba, cải thìa, nấm, nước tương",
    kcal: 445,
    protein: 33,
    carb: 49,
    fat: 16,
    time: 20,
    image:
      "https://images.unsplash.com/photo-1604259596863-57153177d40b?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=85&w=600",
    safe: false,
  },
  {
    name: "Trứng nướng rau bina",
    tags: ["Bữa sáng", "Giàu đạm"],
    ingredients: ["Trứng & sữa", "Rau củ"],
    detail: "Trứng gà, rau bina, phô mai feta, cà chua",
    kcal: 345,
    protein: 26,
    carb: 38,
    fat: 12,
    time: 18,
    image: bowlImage,
    safe: true,
  },
]

type Food = {
  name: string
  image: string
  detail: string
  kcal: number
  protein: number
  carb: number
  fat: number
  safe: boolean
  time?: number
  meta?: string
}

const foodFromBase = ({
  name,
  image,
  detail,
  kcal,
  protein,
  carb,
  fat,
  status,
  type,
  time,
}: typeof baseMeals[number]): Food => ({
  name,
  image,
  detail,
  kcal,
  protein,
  carb,
  fat,
  safe: status === "safe",
  meta: `${type} · ${time}`,
})
const foodByName = (name: string): Food | undefined => {
  const item = libraryMeals.find((meal) => meal.name === name)
  if (item) return { ...item, meta: item.tags.join(" · ") }
  const base = baseMeals.find((meal) => meal.name === name)
  return base && foodFromBase(base)
}

type HoverState = { food: Food rect: DOMRect } | null

// Hàng rộng (bữa ăn trong lịch): neo thẻ chi tiết cạnh phần tên món thay vì mép phải của cả hàng
const anchorRect = (element: HTMLElement) => {
  const rect = element.getBoundingClientRect()
  return rect.width > 440
    ? new DOMRect(rect.left, rect.top, 400, rect.height)
    : rect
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
      top =
        rect.bottom + gap + height <= window.innerHeight
          ? rect.bottom + gap
          : rect.top - gap - height
    }
    setPos({
      left: Math.min(Math.max(gap, left), window.innerWidth - width - gap),
      top: Math.min(Math.max(gap, top), window.innerHeight - height - gap),
    })
  }, [rect, food])

  const macroTotal = food.protein + food.carb + food.fat || 1
  return (
    <div
      className="food-popover"
      ref={ref}
      style={{ left: pos.left, top: pos.top }}
      role="tooltip"
    >
      <img src={food.image} alt="" />
      <div className="food-popover-body">
        <div className="food-popover-title">
          <h4>{food.name}</h4>
          {!food.safe && <span className="warn-badge">Natri cao</span>}
        </div>
        <p className="food-popover-meta">
          {[food.meta, food.time && `${food.time} phút`]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <div className="food-popover-kcal">
          <strong>{food.kcal}</strong> kcal
        </div>
        <div className="food-popover-bar" aria-hidden="true">
          <span
            className="dot-protein"
            style={{ width: `${(food.protein / macroTotal) * 100}%` }}
          />
          <span
            className="dot-carb"
            style={{ width: `${(food.carb / macroTotal) * 100}%` }}
          />
          <span
            className="dot-fat"
            style={{ width: `${(food.fat / macroTotal) * 100}%` }}
          />
        </div>
        <dl className="food-popover-macros">
          <div>
            <dt>
              <i className="dot-protein" />
              Đạm
            </dt>
            <dd>{food.protein}g</dd>
          </div>
          <div>
            <dt>
              <i className="dot-carb" />
              Tinh bột
            </dt>
            <dd>{food.carb}g</dd>
          </div>
          <div>
            <dt>
              <i className="dot-fat" />
              Chất béo
            </dt>
            <dd>{food.fat}g</dd>
          </div>
        </dl>
        <div className="food-popover-ingredients">
          <span>Nguyên liệu</span>
          <p>{food.detail}</p>
        </div>
        {!food.safe && (
          <p className="food-popover-warn">
            Không phù hợp với hồ sơ cao huyết áp — nên giảm nước sốt.
          </p>
        )}
      </div>
    </div>
  )
}

function App() {
  const [activeDay, setActiveDay] = useState(0)
  const [activeNav, setActiveNav] = useState("Thực đơn")
  const [message, setMessage] = useState("")
  const [chat, setChat] = useState<string[]>([])
  const [toast, setToast] = useState("")
  const [showGoal, setShowGoal] = useState(false)
  const [showLibrary, setShowLibrary] = useState(false)
  const [foodQuery, setFoodQuery] = useState("")
  const [foodCategory, setFoodCategory] = useState("Tất cả")
  const [addedMeals, setAddedMeals] = useState<string[]>([])
  const [goal, setGoal] = useState("Giảm cân")
  const [mealView, setMealView] = useState<"day" | "week">("day")
  const [weekOffset, setWeekOffset] = useState(0)
  const [dragQuery, setDragQuery] = useState("")
  const [dragFilter, setDragFilter] = useState("Tất cả")
  const [draggedMeal, setDraggedMeal] = useState("")
  const [dropTarget, setDropTarget] = useState("")
  const [scheduledDrops, setScheduledDrops] = useState<Record<string, string>>(
    {},
  )
  const [progressRange, setProgressRange] = useState("30 ngày")
  const [profileTab, setProfileTab] = useState("Sức khỏe")
  const [profileEditing, setProfileEditing] = useState(false)
  const [conditions, setConditions] = useState(["Cao huyết áp"])
  const [allergies, setAllergies] = useState(["Đậu phộng", "Hải sản"])
  const [profileData, setProfileData] = useState({
    name: "Ngọc Anh",
    birth: "1997-08-18",
    gender: "Nữ",
    phone: "0912 345 678",
    height: "162",
    weight: "62.4",
    activity: "Vận động vừa",
    goal: "Giảm cân",
    targetWeight: "59",
    medicine: "Không sử dụng",
    pregnancy: "Không áp dụng",
    pregnancyTime: "20",
  })
  const [catalogQuery, setCatalogQuery] = useState("")
  const [catalogCategory, setCatalogCategory] = useState("Tất cả")
  const [catalogSort, setCatalogSort] = useState("Phù hợp nhất")
  const [favoriteFoods, setFavoriteFoods] = useState<string[]>([
    "Cá hồi áp chảo",
  ])
  const [settingsTab, setSettingsTab] = useState("Chung")
  const [appSettings, setAppSettings] = useState({
    language: "Tiếng Việt",
    energyUnit: "kcal",
    weightUnit: "kg",
    weekStart: "Thứ Hai",
    mealReminder: true,
    waterReminder: true,
    progressReminder: true,
    medicalAlerts: true,
    compact: false,
    reduceMotion: false,
  })

  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => {
        const value = new Date(2025, 5, 16 + weekOffset * 7 + index)
        return {
          label: index === 6 ? "CN" : `Th ${index + 2}`,
          date: value.getDate(),
          month: value.getMonth() + 1,
          year: value.getFullYear(),
          key: value.toISOString().slice(0, 10),
        }
      }),
    [weekOffset],
  )

  const totals = useMemo(
    () =>
      baseMeals.reduce(
        (a, m) => ({
          kcal: a.kcal + m.kcal,
          protein: a.protein + m.protein,
          carb: a.carb + m.carb,
          fat: a.fat + m.fat,
        }),
        { kcal: 0, protein: 0, carb: 0, fat: 0 },
      ),
    [],
  )

  const [hover, setHover] = useState<HoverState>(null)
  const hoverTimer = useRef<number>(undefined)

  const closeHover = () => {
    window.clearTimeout(hoverTimer.current)
    setHover(null)
  }

  // Hiện thẻ chi tiết khi rê chuột / focus bàn phím vào một món ăn
  const foodHover = (food: Food | undefined) =>
    food
      ? {
          onMouseEnter: (event: MouseEvent<HTMLElement>) => {
            if (draggedMeal) return
            const target = event.currentTarget
            window.clearTimeout(hoverTimer.current)
            hoverTimer.current = window.setTimeout(
              () => setHover({ food, rect: anchorRect(target) }),
              180,
            )
          },
          onMouseLeave: closeHover,
          onFocus: (event: FocusEvent<HTMLElement>) =>
            setHover({ food, rect: anchorRect(event.currentTarget) }),
          onBlur: closeHover,
          tabIndex: 0,
        }
      : {}

  useEffect(() => {
    if (!hover) return
    const close = () => closeHover()
    window.addEventListener("scroll", close, true)
    window.addEventListener("resize", close)
    return () => {
      window.removeEventListener("scroll", close, true)
      window.removeEventListener("resize", close)
    }
  }, [hover])

  useEffect(() => {
    closeHover()
  }, [activeNav, activeDay, draggedMeal])

  const notify = (text: string) => {
    setToast(text)
    window.setTimeout(() => setToast(""), 2600)
  }

  const sendMessage = (event?: FormEvent) => {
    event?.preventDefault()
    if (!message.trim()) return
    setChat((items) => [...items, message.trim()])
    setMessage("")
  }

  const filteredMeals = libraryMeals.filter((meal) => {
    const matchesQuery = meal.name
      .toLowerCase()
      .includes(foodQuery.toLowerCase())
    const matchesCategory =
      foodCategory === "Tất cả" || meal.ingredients.includes(foodCategory)
    return matchesQuery && matchesCategory
  })

  const addMeal = (name: string) => {
    setAddedMeals((items) => [...items, name])
    notify(`Đã thêm ${name} vào ${days[activeDay].label}`)
  }

  const draggableMeals = libraryMeals.filter((meal) => {
    const matchesQuery = meal.name
      .toLowerCase()
      .includes(dragQuery.toLowerCase())
    return (
      matchesQuery &&
      (dragFilter === "Tất cả" || meal.ingredients.includes(dragFilter))
    )
  })

  const catalogMeals = libraryMeals
    .filter((meal) => {
      const query = catalogQuery.toLowerCase()
      const matchesQuery =
        meal.name.toLowerCase().includes(query) ||
        meal.ingredients.some((ingredient) =>
          ingredient.toLowerCase().includes(query),
        )
      return (
        matchesQuery &&
        (catalogCategory === "Tất cả" ||
          meal.ingredients.includes(catalogCategory) ||
          meal.tags.includes(catalogCategory))
      )
    })
    .sort((a, b) =>
      catalogSort === "Calo thấp nhất"
        ? a.kcal - b.kcal
        : catalogSort === "Nhanh nhất"
          ? a.time - b.time
          : Number(b.safe) - Number(a.safe),
    )

  const handleMealDrop = (event: DragEvent, slot: string, label: string) => {
    event.preventDefault()
    const mealName = event.dataTransfer.getData("text/plain") || draggedMeal
    if (!mealName) return
    setScheduledDrops((current) => ({
      ...current,
      [`${activeDay}-${slot}`]: mealName,
    }))
    setDraggedMeal("")
    setDropTarget("")
    notify(`Đã xếp ${mealName} vào ${label}`)
  }

  const quickScheduleMeal = (mealName: string) => {
    const firstEmptySnack = ["snack-0", "snack-1"].find(
      (slot) => !scheduledDrops[`${activeDay}-${slot}`],
    )
    const slot = firstEmptySnack || "snack-0"
    setScheduledDrops((current) => ({
      ...current,
      [`${activeDay}-${slot}`]: mealName,
    }))
    notify(`Đã thêm nhanh ${mealName} vào bữa phụ`)
  }

  const saveProfile = () => {
    localStorage.setItem(
      "nutrimate-profile",
      JSON.stringify({ ...profileData, conditions, allergies }),
    )
    setProfileEditing(false)
    notify("Đã lưu hồ sơ an toàn trên thiết bị")
  }

  const toggleHealthItem = (item: string, type: "condition" | "allergy") => {
    const values = type === "condition" ? conditions : allergies
    const setter = type === "condition" ? setConditions : setAllergies
    setter(
      values.includes(item)
        ? values.filter((value) => value !== item)
        : [...values, item],
    )
  }

  const saveSettings = () => {
    localStorage.setItem("nutrimate-settings", JSON.stringify(appSettings))
    notify("Đã lưu cài đặt trên thiết bị")
  }

  const exportLocalData = () => {
    const data = JSON.stringify(
      { profile: profileData, conditions, allergies, settings: appSettings },
      null,
      2,
    )
    const url = URL.createObjectURL(
      new Blob([data], { type: "application/json" }),
    )
    const link = document.createElement("a")
    link.href = url
    link.download = "nutrimate-data.json"
    link.click()
    URL.revokeObjectURL(url)
    notify("Đã xuất dữ liệu NutriMate")
  }

  const quickAsk = (text: string) => {
    setMessage(text)
    window.setTimeout(() => setChat((items) => [...items, text]), 120)
    window.setTimeout(() => setMessage(""), 150)
  }

  return (
    <main
      className={`app-shell ${appSettings.compact ? "compact-ui" : ""} ${
        appSettings.reduceMotion ? "reduce-motion" : ""
      }`}
    >
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">
            <Icon name="leaf" size={22} />
          </span>
          <span style={{ fontFamily: "'CC-StardewValley VN', sans-serif" }}>
            Nutri<span>Mate</span>
          </span>
        </div>
        <nav className="main-nav" aria-label="Điều hướng chính">
          {["Tổng quan", "Thực đơn", "Món ăn", "Tiến độ", "Hồ sơ"].map(
            (label) => (
              <button
                className={activeNav === label ? "nav-link active" : "nav-link"}
                aria-current={activeNav === label ? "page" : undefined}
                onClick={() => setActiveNav(label)}
                key={label}
              >
                {label}
              </button>
            ),
          )}
        </nav>
        <div className="top-actions">
          <button
            className={
              activeNav === "Cài đặt" ? "icon-button active" : "icon-button"
            }
            onClick={() => setActiveNav("Cài đặt")}
            aria-label="Cài đặt"
            title="Cài đặt"
          >
            <Icon name="settings" size={19} />
          </button>
          <button
            className="avatar"
            onClick={() => setActiveNav("Hồ sơ")}
            aria-label="Hồ sơ của Ngọc Anh"
            title="Ngọc Anh"
          >
            NA
          </button>
        </div>
      </header>

      {activeNav === "Thực đơn" && (
        <div className="menu-page">
          <section className="menu-targets">
            <article className="goal-card">
              <div className="macro-top">
                <span>Calo hôm nay</span>
                <strong>
                  {totals.kcal.toLocaleString("vi-VN")}{" "}
                  <small>/ 1.850 kcal</small>
                </strong>
              </div>
              <div className="mini-track kcal">
                <span
                  style={{ width: `${Math.min(totals.kcal / 18.5, 100)}%` }}
                />
              </div>
            </article>
            <article className="macro-card protein">
              <div className="macro-top">
                <span>Đạm</span>
                <strong>
                  {totals.protein}g <small>/ 120g</small>
                </strong>
              </div>
              <div className="mini-track">
                <span style={{ width: "90%" }} />
              </div>
            </article>
            <article className="macro-card carbs">
              <div className="macro-top">
                <span>Tinh bột</span>
                <strong>
                  {totals.carb}g <small>/ 210g</small>
                </strong>
              </div>
              <div className="mini-track">
                <span style={{ width: "89%" }} />
              </div>
            </article>
            <article className="macro-card fat">
              <div className="macro-top">
                <span>Chất béo</span>
                <strong>
                  {totals.fat}g <small>/ 62g</small>
                </strong>
              </div>
              <div className="mini-track">
                <span style={{ width: "85%" }} />
              </div>
            </article>
          </section>

          <section className="menu-layout">
            <aside className="meal-assistant">
              <div className="meal-assistant-head">
                <div className="bot-avatar">
                  <Icon name="spark" size={18} />
                </div>
                <strong>Trợ lý Nutri</strong>
              </div>
              <div className="meal-assistant-chat">
                <div className="assistant-bubble">
                  <p>
                    Thực đơn ngày <strong>{days[activeDay].date}/06</strong> khá
                    cân bằng. Bạn còn thiếu khoảng <strong>12g đạm</strong> —
                    muốn mình gợi ý món bổ sung không?
                  </p>
                </div>
                {chat.map((item, index) => (
                  <div className="meal-user-bubble" key={`${item}-${index}`}>
                    {item}
                  </div>
                ))}
                {chat.length > 0 && (
                  <div className="assistant-bubble short">
                    <p>
                      Đã ghi nhận. Bạn có thể kéo món từ danh sách bên phải vào
                      lịch, hoặc để mình đề xuất.
                    </p>
                  </div>
                )}
                {chat.length === 0 && (
                  <div className="meal-quick-prompts">
                    {["Gợi ý món giàu đạm", "Đổi bữa tối ít natri"].map(
                      (text) => (
                        <button key={text} onClick={() => quickAsk(text)}>
                          {text}
                        </button>
                      ),
                    )}
                  </div>
                )}
              </div>
              <form className="meal-assistant-input" onSubmit={sendMessage}>
                <input
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Hỏi Nutri…"
                  aria-label="Tin nhắn cho Nutri"
                />
                <button aria-label="Gửi tin nhắn" disabled={!message.trim()}>
                  <Icon name="send" size={15} />
                </button>
              </form>
            </aside>

            <div className="menu-content">
              <div className="week-picker">
                <button
                  onClick={() => setWeekOffset((current) => current - 1)}
                  aria-label="Tuần trước"
                >
                  <Icon name="chevron" size={15} />
                </button>
                <div className="menu-day-strip">
                  {days.map((day, index) => (
                    <button
                      key={day.key}
                      className={activeDay === index ? "active" : ""}
                      onClick={() => setActiveDay(index)}
                    >
                      <span>{day.label}</span>
                      <strong>{day.date}</strong>
                      {weekOffset === 0 && index === 0 && <i />}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setWeekOffset((current) => current + 1)}
                  aria-label="Tuần sau"
                >
                  <Icon name="chevron" size={15} />
                </button>
              </div>
              {mealView === "day" ? (
                <div
                  className="day-plan"
                  style={{
                    paddingTop: 0,
                    paddingRight: 0,
                    paddingBottom: 0,
                    paddingLeft: 0,
                  }}
                >
                  {baseMeals.map((meal, index) => {
                    const dropped = scheduledDrops[`${activeDay}-main-${index}`]
                    const food =
                      (dropped && foodByName(dropped)) || foodFromBase(meal)
                    const snackName =
                      scheduledDrops[`${activeDay}-snack-${index}`]
                    const snack = snackName ? foodByName(snackName) : undefined
                    return (
                      <div className="meal-slot-group" key={meal.type}>
                        <article
                          className={`plan-meal ${food.safe ? "" : "warn"} ${
                            dropTarget === `main-${index}` ? "drag-over" : ""
                          }`}
                          onDragOver={(event) => event.preventDefault()}
                          onDragEnter={() => setDropTarget(`main-${index}`)}
                          onDragLeave={() => setDropTarget("")}
                          onDrop={(event) =>
                            handleMealDrop(event, `main-${index}`, meal.type)
                          }
                          {...foodHover(food)}
                        >
                          <div className="plan-time">
                            <strong>{meal.time}</strong>
                            <span>{meal.type}</span>
                          </div>
                          <img src={food.image} alt="" />
                          <h3>{food.name}</h3>
                          {!food.safe && (
                            <span className="warn-badge">Natri cao</span>
                          )}
                          {dropTarget === `main-${index}` && (
                            <div className="drop-hint">Thả để thay món</div>
                          )}
                        </article>
                        {index < baseMeals.length - 1 && (
                          <div
                            className={`snack-dropzone ${
                              snack ? "filled" : ""
                            } ${
                              dropTarget === `snack-${index}` ? "drag-over" : ""
                            }`}
                            onDragOver={(event) => event.preventDefault()}
                            onDragEnter={() => setDropTarget(`snack-${index}`)}
                            onDragLeave={() => setDropTarget("")}
                            onDrop={(event) =>
                              handleMealDrop(event, `snack-${index}`, "bữa phụ")
                            }
                            onClick={() => !snack && setShowLibrary(true)}
                            {...foodHover(snack)}
                          >
                            {snack ? (
                              <>
                                <img src={snack.image} alt="" />
                                <strong>{snack.name}</strong>
                                <button
                                  aria-label={`Bỏ ${snack.name}`}
                                  onClick={(event) => {
                                    event.stopPropagation()
                                    closeHover()
                                    setScheduledDrops((current) => {
                                      const next = { ...current }
                                      delete next[`${activeDay}-snack-${index}`]
                                      return next
                                    })
                                  }}
                                >
                                  <Icon name="close" size={14} />
                                </button>
                              </>
                            ) : (
                              <>
                                <Icon name="plus" size={14} /> Bữa phụ
                              </>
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
                    <article
                      className={dayIndex === activeDay ? "active" : ""}
                      key={day.date}
                      onClick={() => setActiveDay(dayIndex)}
                    >
                      <header>
                        <div>
                          <span>{day.label}</span>
                          <strong>{day.date}/06</strong>
                        </div>
                        <b>{1650 + dayIndex * 35} kcal</b>
                      </header>
                      {baseMeals.map((meal, mealIndex) => (
                        <div className="week-meal" key={meal.type}>
                          <img src={meal.image} alt="" />
                          <span>
                            <strong>{meal.name}</strong>
                            <small>
                              {meal.type} · {meal.kcal} kcal
                            </small>
                          </span>
                          {dayIndex === 4 && mealIndex === 2 ? (
                            <Icon name="warn" size={14} />
                          ) : (
                            <Icon name="check" size={14} />
                          )}
                        </div>
                      ))}
                      <button
                        onClick={(event) => {
                          event.stopPropagation()
                          setActiveDay(dayIndex)
                          setShowLibrary(true)
                        }}
                      >
                        <Icon name="plus" size={14} /> Thêm món
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </div>

            <aside className="drag-food-panel">
              <h2 className="panel-title">Món ăn</h2>
              <div className="drag-tools">
                <label className="drag-search">
                  <Icon name="search" size={15} />
                  <input
                    value={dragQuery}
                    onChange={(event) => setDragQuery(event.target.value)}
                    placeholder="Tìm món…"
                    aria-label="Tìm món ăn"
                  />
                </label>
                <select
                  className="drag-select"
                  value={dragFilter}
                  onChange={(event) => setDragFilter(event.target.value)}
                  aria-label="Lọc theo nhóm"
                >
                  {[
                    "Tất cả",
                    "Thịt gà",
                    "Cá & hải sản",
                    "Trứng & sữa",
                    "Rau củ",
                    "Ngũ cốc",
                    "Trái cây",
                  ].map((filter) => (
                    <option value={filter} key={filter}>
                      {filter}
                    </option>
                  ))}
                </select>
              </div>
              <div className="draggable-foods">
                {draggableMeals.map((meal) => (
                  <article
                    key={meal.name}
                    draggable
                    className={draggedMeal === meal.name ? "dragging" : ""}
                    onDragStart={(event) => {
                      closeHover()
                      event.dataTransfer.setData("text/plain", meal.name)
                      event.dataTransfer.effectAllowed = "copy"
                      setDraggedMeal(meal.name)
                    }}
                    onDragEnd={() => {
                      setDraggedMeal("")
                      setDropTarget("")
                    }}
                    {...foodHover(foodByName(meal.name))}
                  >
                    <img src={meal.image} alt="" />
                    <strong>{meal.name}</strong>
                    {!meal.safe && (
                      <i className="caution-dot" aria-label="Lưu ý natri" />
                    )}
                    <button
                      onClick={() => {
                        closeHover()
                        quickScheduleMeal(meal.name)
                      }}
                      aria-label={`Thêm ${meal.name} vào bữa phụ`}
                    >
                      <Icon name="plus" size={14} />
                    </button>
                  </article>
                ))}
                {draggableMeals.length === 0 && (
                  <p className="drag-empty">Không có món phù hợp.</p>
                )}
              </div>
              <p className="drag-hint">Kéo món vào lịch để xếp bữa</p>
            </aside>
          </section>
        </div>
      )}

      {activeNav === "Món ăn" && (
        <div className="catalog-page">
          <section className="catalog-page-head">
            <h1>Món ăn</h1>
            <button
              className="primary-button"
              onClick={() => notify("Tính năng tạo món cá nhân đã sẵn sàng")}
            >
              <Icon name="plus" size={16} /> Tạo món
            </button>
          </section>

          <div className="catalog-toolbar">
            <label className="catalog-search">
              <Icon name="search" size={18} />
              <input
                value={catalogQuery}
                onChange={(event) => setCatalogQuery(event.target.value)}
                placeholder="Tìm món hoặc nguyên liệu…"
                aria-label="Tìm món ăn"
              />
            </label>
            <select
              className="catalog-sort"
              value={catalogSort}
              onChange={(event) => setCatalogSort(event.target.value)}
              aria-label="Sắp xếp"
            >
              <option>Phù hợp nhất</option>
              <option>Calo thấp nhất</option>
              <option>Nhanh nhất</option>
            </select>
          </div>

          <div className="catalog-chips" role="group" aria-label="Phân loại">
            {[
              "Tất cả",
              "Thịt gà",
              "Cá & hải sản",
              "Trứng & sữa",
              "Rau củ",
              "Ngũ cốc",
              "Trái cây",
              "Giàu đạm",
              "Ít calo",
              "Thuần chay",
            ].map((item) => (
              <button
                className={catalogCategory === item ? "active" : ""}
                aria-pressed={catalogCategory === item}
                onClick={() => setCatalogCategory(item)}
                key={item}
              >
                {item}
              </button>
            ))}
          </div>

          <p className="catalog-count">{catalogMeals.length} món</p>
          <div className="catalog-grid">
            {catalogMeals.map((meal) => {
              const favorite = favoriteFoods.includes(meal.name)
              return (
                <article
                  className="catalog-card"
                  key={meal.name}
                  {...foodHover(foodByName(meal.name))}
                >
                  <div className="catalog-photo">
                    <img src={meal.image} alt="" loading="lazy" />
                    <button
                      className={favorite ? "favorite" : ""}
                      aria-pressed={favorite}
                      onClick={() =>
                        setFavoriteFoods((items) =>
                          favorite
                            ? items.filter((item) => item !== meal.name)
                            : [...items, meal.name],
                        )
                      }
                      aria-label={`Yêu thích ${meal.name}`}
                    >
                      <Icon name="heart" size={16} />
                    </button>
                    {!meal.safe && (
                      <span className="warn-badge">Natri cao</span>
                    )}
                  </div>
                  <div className="catalog-card-body">
                    <h3>{meal.name}</h3>
                    <button
                      onClick={() => {
                        closeHover()
                        quickScheduleMeal(meal.name)
                        setActiveNav("Thực đơn")
                      }}
                      aria-label={`Thêm ${meal.name} vào thực đơn`}
                    >
                      <Icon name="plus" size={16} />
                    </button>
                  </div>
                </article>
              )
            })}
            {catalogMeals.length === 0 && (
              <div className="catalog-empty">
                <h3>Không tìm thấy món phù hợp</h3>
                <button
                  onClick={() => {
                    setCatalogQuery("")
                    setCatalogCategory("Tất cả")
                  }}
                >
                  Xem tất cả
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {activeNav === "Tiến độ" && (
        <div className="progress-page">
          <section className="progress-page-head">
            <div>
              <p className="eyebrow">HÀNH TRÌNH CỦA BẠN</p>
              <h1>Tiến độ & sức khỏe</h1>
              <p>Theo dõi những thay đổi nhỏ đang tạo nên kết quả lớn.</p>
            </div>
            <div className="progress-actions">
              <div className="range-switch">
                {["7 ngày", "30 ngày", "90 ngày"].map((range) => (
                  <button
                    className={progressRange === range ? "active" : ""}
                    onClick={() => setProgressRange(range)}
                    key={range}
                  >
                    {range}
                  </button>
                ))}
              </div>
              <button
                className="secondary-button"
                onClick={() => window.print()}
              >
                <Icon name="download" size={16} /> Xuất báo cáo
              </button>
            </div>
          </section>

          <section className="progress-stats">
            <article>
              <span className="stat-icon weight">
                <Icon name="chart" size={20} />
              </span>
              <div>
                <small>CÂN NẶNG HIỆN TẠI</small>
                <strong>
                  62,4 <em>kg</em>
                </strong>
                <p>
                  <b>↓ 1,8 kg</b> trong {progressRange}
                </p>
              </div>
              <div className="tiny-spark">
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>
            </article>
            <article>
              <span className="stat-icon calorie">
                <Icon name="flame" size={20} />
              </span>
              <div>
                <small>CALO TRUNG BÌNH</small>
                <strong>
                  1.764 <em>kcal</em>
                </strong>
                <p>
                  <b>95%</b> mục tiêu ngày
                </p>
              </div>
              <div className="stat-ring">
                <span>95</span>
              </div>
            </article>
            <article>
              <span className="stat-icon streak">
                <Icon name="spark" size={20} />
              </span>
              <div>
                <small>CHUỖI HIỆN TẠI</small>
                <strong>
                  12 <em>ngày</em>
                </strong>
                <p>
                  <b>Kỷ lục mới</b> · tiếp tục nhé!
                </p>
              </div>
              <div className="streak-days">
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>
            </article>
            <article>
              <span className="stat-icon score">
                <Icon name="check" size={20} />
              </span>
              <div>
                <small>ĐỘ BÁM KẾ HOẠCH</small>
                <strong>
                  91<em>%</em>
                </strong>
                <p>
                  <b>+6%</b> so với kỳ trước
                </p>
              </div>
              <div className="score-badge">A</div>
            </article>
          </section>

          <section className="progress-grid">
            <article className="progress-card weight-card">
              <header className="card-heading">
                <div>
                  <h2>Xu hướng cân nặng</h2>
                  <p>Mục tiêu 59 kg · còn 3,4 kg</p>
                </div>
                <span className="trend-positive">↓ 2,8%</span>
              </header>
              <div className="weight-chart">
                <div className="chart-y">
                  <span>65</span>
                  <span>64</span>
                  <span>63</span>
                  <span>62</span>
                  <span>61</span>
                </div>
                <div className="line-chart">
                  <div className="goal-line">
                    <span>Mục tiêu 59 kg</span>
                  </div>
                  <svg
                    viewBox="0 0 700 220"
                    preserveAspectRatio="none"
                    aria-label="Biểu đồ cân nặng giảm dần"
                  >
                    <defs>
                      <linearGradient
                        id="weightArea"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="#4b9a72"
                          stopOpacity=".24"
                        />
                        <stop
                          offset="100%"
                          stopColor="#4b9a72"
                          stopOpacity="0"
                        />
                      </linearGradient>
                    </defs>
                    <path
                      d="M10 35 C80 45 95 55 150 60 S245 82 300 93 S390 120 440 125 S525 145 580 157 S650 175 690 180 L690 220 L10 220 Z"
                      fill="url(#weightArea)"
                    />
                    <path
                      d="M10 35 C80 45 95 55 150 60 S245 82 300 93 S390 120 440 125 S525 145 580 157 S650 175 690 180"
                      fill="none"
                      stroke="#3c8e65"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    {[
                      ["10", "35"],
                      ["150", "60"],
                      ["300", "93"],
                      ["440", "125"],
                      ["580", "157"],
                      ["690", "180"],
                    ].map(([cx, cy], index) => (
                      <circle
                        key={cx}
                        cx={cx}
                        cy={cy}
                        r={index === 5 ? 7 : 4}
                        fill="white"
                        stroke="#3c8e65"
                        strokeWidth="3"
                      />
                    ))}
                  </svg>
                  <div className="chart-x">
                    <span>20/05</span>
                    <span>27/05</span>
                    <span>03/06</span>
                    <span>10/06</span>
                    <span>16/06</span>
                  </div>
                  <div className="current-weight">62,4 kg</div>
                </div>
              </div>
              <footer className="chart-insight">
                <Icon name="spark" size={16} />
                <span>
                  <strong>Bạn đang đi đúng hướng</strong>Với tốc độ hiện tại,
                  bạn có thể đạt mục tiêu vào khoảng 28/07.
                </span>
              </footer>
            </article>

            <article className="progress-card calorie-card">
              <header className="card-heading">
                <div>
                  <h2>Calo nạp vào</h2>
                  <p>So với mục tiêu 1.850 kcal/ngày</p>
                </div>
                <button>
                  <Icon name="dots" size={18} />
                </button>
              </header>
              <div className="calorie-bars">
                {[82, 96, 89, 102, 91, 87, 95].map((value, index) => (
                  <div key={index}>
                    <span
                      className={value > 100 ? "over" : ""}
                      style={{ height: `${value}%` }}
                    >
                      <b>{Math.round((1850 * value) / 100)}</b>
                    </span>
                    <small>{days[index].label}</small>
                  </div>
                ))}
                <i className="calorie-target">Mục tiêu</i>
              </div>
              <div className="bar-legend">
                <span>
                  <i /> Trong mục tiêu
                </span>
                <span>
                  <i /> Vượt mục tiêu
                </span>
              </div>
            </article>

            <article className="progress-card macro-progress">
              <header className="card-heading">
                <div>
                  <h2>Cân bằng dinh dưỡng</h2>
                  <p>Trung bình trong {progressRange}</p>
                </div>
                <span className="quality-pill">Rất tốt</span>
              </header>
              <div className="macro-progress-body">
                <div className="macro-donut">
                  <div>
                    <strong>92</strong>
                    <span>điểm</span>
                  </div>
                </div>
                <div className="macro-list">
                  <div>
                    <span>
                      <i className="dot-protein" />
                      Protein
                    </span>
                    <strong>
                      108g <small>/ 120g</small>
                    </strong>
                    <em>
                      <b style={{ width: "90%" }} />
                    </em>
                  </div>
                  <div>
                    <span>
                      <i className="dot-carb" />
                      Tinh bột
                    </span>
                    <strong>
                      187g <small>/ 210g</small>
                    </strong>
                    <em>
                      <b style={{ width: "89%" }} />
                    </em>
                  </div>
                  <div>
                    <span>
                      <i className="dot-fat" />
                      Chất béo
                    </span>
                    <strong>
                      53g <small>/ 62g</small>
                    </strong>
                    <em>
                      <b style={{ width: "85%" }} />
                    </em>
                  </div>
                </div>
              </div>
            </article>

            <article className="progress-card habits-card">
              <header className="card-heading">
                <div>
                  <h2>Thói quen tuần này</h2>
                  <p>5 trên 6 mục tiêu hoàn thành</p>
                </div>
                <strong>83%</strong>
              </header>
              <div className="habit-list">
                {[
                  ["Ghi nhận đủ 3 bữa", "7/7 ngày", true],
                  ["Uống đủ 2 lít nước", "6/7 ngày", true],
                  ["Không bỏ bữa sáng", "7/7 ngày", true],
                  ["Rau xanh mỗi ngày", "5/7 ngày", true],
                  ["Calo trong giới hạn", "6/7 ngày", true],
                  ["Hạn chế natri", "4/7 ngày", false],
                ].map(([name, detail, done]) => (
                  <div key={String(name)}>
                    <span className={done ? "done" : ""}>
                      <Icon name={done ? "check" : "warn"} size={13} />
                    </span>
                    <strong>{name}</strong>
                    <small>{detail}</small>
                  </div>
                ))}
              </div>
            </article>

            <article className="progress-card milestone-card">
              <div className="milestone-icon">
                <Icon name="spark" size={23} />
              </div>
              <div>
                <p className="eyebrow">CỘT MỐC MỚI</p>
                <h2>12 ngày liên tiếp!</h2>
                <p>
                  Bạn đã theo sát kế hoạch gần hai tuần. Đây là chuỗi dài nhất
                  của bạn.
                </p>
                <div className="milestone-progress">
                  <span />
                </div>
                <small>Thêm 2 ngày để mở huy hiệu “Bền bỉ 2 tuần”</small>
              </div>
              <button onClick={() => notify("Đã chia sẻ thành tích của bạn")}>
                <Icon name="share" size={15} /> Chia sẻ
              </button>
            </article>
          </section>
        </div>
      )}

      {activeNav === "Hồ sơ" && (
        <div className="profile-page">
          <section className="profile-page-head">
            <div>
              <p className="eyebrow">HỒ SƠ CÁ NHÂN</p>
              <h1>Thông tin của bạn</h1>
              <p>
                Giúp NutriMate đưa ra gợi ý chính xác và an toàn hơn cho sức
                khỏe.
              </p>
            </div>
            <div className="profile-head-actions">
              <span>
                <Icon name="check" size={15} /> Lưu cục bộ trên thiết bị
              </span>
              {profileEditing ? (
                <>
                  <button
                    className="secondary-button"
                    onClick={() => setProfileEditing(false)}
                  >
                    Hủy
                  </button>
                  <button className="primary-button" onClick={saveProfile}>
                    <Icon name="check" size={16} /> Lưu thay đổi
                  </button>
                </>
              ) : (
                <button
                  className="primary-button"
                  onClick={() => setProfileEditing(true)}
                >
                  <Icon name="settings" size={16} /> Chỉnh sửa hồ sơ
                </button>
              )}
            </div>
          </section>

          <section className="profile-hero">
            <div className="large-avatar">
              NA
              <span>
                <Icon name="settings" size={13} />
              </span>
            </div>
            <div className="profile-identity">
              <h2>{profileData.name}</h2>
              <p>Nữ · 28 tuổi · Thành viên từ tháng 5/2025</p>
              <div></div>
            </div>
            <div className="profile-score">
              <div className="completion-ring">
                <span>
                  <strong>92%</strong>
                  <small>hoàn thiện</small>
                </span>
              </div>
              <p>Hoàn thành hồ sơ để nhận gợi ý chính xác hơn.</p>
            </div>
          </section>

          <div className="profile-tabs">
            {["Sức khỏe", "Thông tin cá nhân", "Bảo mật dữ liệu"].map((tab) => (
              <button
                className={profileTab === tab ? "active" : ""}
                onClick={() => setProfileTab(tab)}
                key={tab}
              >
                {tab}
              </button>
            ))}
          </div>

          {profileTab === "Sức khỏe" && (
            <section className="profile-layout">
              <div className="profile-main">
                <article className="profile-section">
                  <header>
                    <div>
                      <span className="section-icon">
                        <Icon name="chart" size={18} />
                      </span>
                      <div>
                        <h2>Chỉ số cơ thể</h2>
                        <p>Dùng để tính BMI và nhu cầu năng lượng hằng ngày.</p>
                      </div>
                    </div>
                    <span className="updated-label">Cập nhật hôm nay</span>
                  </header>
                  <div className="body-metrics">
                    <label>
                      Chiều cao
                      <div>
                        <input
                          disabled={!profileEditing}
                          value={profileData.height}
                          onChange={(e) =>
                            setProfileData({
                              ...profileData,
                              height: e.target.value,
                            })
                          }
                        />
                        <span>cm</span>
                      </div>
                    </label>
                    <label>
                      Cân nặng
                      <div>
                        <input
                          disabled={!profileEditing}
                          value={profileData.weight}
                          onChange={(e) =>
                            setProfileData({
                              ...profileData,
                              weight: e.target.value,
                            })
                          }
                        />
                        <span>kg</span>
                      </div>
                    </label>
                    <div className="bmi-result">
                      <span>BMI hiện tại</span>
                      <strong>23,8</strong>
                      <b>Bình thường</b>
                    </div>
                  </div>
                  <div className="bmi-scale">
                    <span className="bmi-pointer" />
                    <div>
                      <i />
                      <i />
                      <i />
                      <i />
                    </div>
                    <p>
                      <span>Thiếu cân</span>
                      <span>Bình thường</span>
                      <span>Thừa cân</span>
                      <span>Béo phì</span>
                    </p>
                  </div>
                </article>

                <article className="profile-section">
                  <header>
                    <div>
                      <span className="section-icon activity">
                        <Icon name="flame" size={18} />
                      </span>
                      <div>
                        <h2>Mục tiêu & vận động</h2>
                        <p>Cơ sở để tính lượng calo khuyến nghị.</p>
                      </div>
                    </div>
                  </header>
                  <div className="profile-fields three">
                    <label>
                      Mục tiêu
                      <select
                        disabled={!profileEditing}
                        value={profileData.goal}
                        onChange={(e) =>
                          setProfileData({
                            ...profileData,
                            goal: e.target.value,
                          })
                        }
                      >
                        <option>Giảm cân</option>
                        <option>Giữ cân</option>
                        <option>Tăng cân</option>
                      </select>
                    </label>
                    <label>
                      Cân nặng mục tiêu
                      <div className="unit-input">
                        <input
                          disabled={!profileEditing}
                          value={profileData.targetWeight}
                          onChange={(e) =>
                            setProfileData({
                              ...profileData,
                              targetWeight: e.target.value,
                            })
                          }
                        />
                        <span>kg</span>
                      </div>
                    </label>
                    <label>
                      Mức độ vận động
                      <select
                        disabled={!profileEditing}
                        value={profileData.activity}
                        onChange={(e) =>
                          setProfileData({
                            ...profileData,
                            activity: e.target.value,
                          })
                        }
                      >
                        <option>Ít vận động</option>
                        <option>Vận động nhẹ</option>
                        <option>Vận động vừa</option>
                        <option>Vận động nhiều</option>
                      </select>
                    </label>
                  </div>
                  <div className="calorie-recommend">
                    <Icon name="spark" size={17} />
                    <div>
                      <strong>Mức calo đề xuất</strong>
                      <p>
                        Dựa trên công thức Mifflin-St Jeor và mục tiêu hiện tại
                      </p>
                    </div>
                    <b>
                      1.850 <small>kcal/ngày</small>
                    </b>
                  </div>
                </article>

                <article className="profile-section">
                  <header>
                    <div>
                      <span className="section-icon medical">
                        <Icon name="check" size={18} />
                      </span>
                      <div>
                        <h2>Hồ sơ y khoa</h2>
                        <p>Đối soát món ăn và cảnh báo tương tác tự động.</p>
                      </div>
                    </div>
                    <span className="private-badge">Riêng tư</span>
                  </header>
                  <div className="health-group">
                    <div className="health-group-head">
                      <strong>Bệnh lý nền</strong>
                      <span>Chọn tình trạng đang theo dõi</span>
                    </div>
                    <div className="health-options">
                      {[
                        "Đái tháo đường",
                        "Cao huyết áp",
                        "Gout",
                        "Suy thận",
                        "Viêm dạ dày",
                        "Mỡ máu cao",
                      ].map((item) => (
                        <button
                          disabled={!profileEditing}
                          className={
                            conditions.includes(item) ? "selected" : ""
                          }
                          onClick={() => toggleHealthItem(item, "condition")}
                          key={item}
                        >
                          <span>
                            {conditions.includes(item) && (
                              <Icon name="check" size={11} />
                            )}
                          </span>
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="health-group">
                    <div className="health-group-head">
                      <strong>Dị ứng thực phẩm</strong>
                      <span>Nhóm dị nguyên FDA/WHO</span>
                    </div>
                    <div className="health-options">
                      {[
                        "Đậu phộng",
                        "Hải sản",
                        "Sữa",
                        "Trứng",
                        "Đậu nành",
                        "Gluten",
                        "Hạt cây",
                      ].map((item) => (
                        <button
                          disabled={!profileEditing}
                          className={allergies.includes(item) ? "selected" : ""}
                          onClick={() => toggleHealthItem(item, "allergy")}
                          key={item}
                        >
                          <span>
                            {allergies.includes(item) && (
                              <Icon name="check" size={11} />
                            )}
                          </span>
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="pregnancy-section">
                    <div className="pregnancy-heading">
                      <div>
                        <span>
                          <Icon name="user" size={16} />
                        </span>
                        <div>
                          <strong>Thai kỳ & hậu sản</strong>
                          <small>
                            Điều chỉnh nhu cầu năng lượng và cảnh báo thực phẩm
                            phù hợp.
                          </small>
                        </div>
                      </div>
                      {profileData.pregnancy !== "Không áp dụng" && (
                        <b>Đang áp dụng</b>
                      )}
                    </div>
                    <div className="pregnancy-options">
                      {[
                        "Không áp dụng",
                        "Đang mang thai",
                        "Sau sinh / Cho con bú",
                      ].map((item) => (
                        <button
                          disabled={!profileEditing}
                          className={
                            profileData.pregnancy === item ? "selected" : ""
                          }
                          onClick={() =>
                            setProfileData({ ...profileData, pregnancy: item })
                          }
                          key={item}
                        >
                          <span>
                            {profileData.pregnancy === item && (
                              <Icon name="check" size={11} />
                            )}
                          </span>
                          {item}
                        </button>
                      ))}
                    </div>
                    {profileData.pregnancy !== "Không áp dụng" && (
                      <div className="pregnancy-detail">
                        <label>
                          {profileData.pregnancy === "Đang mang thai"
                            ? "Tuần thai hiện tại"
                            : "Thời gian sau sinh"}
                          <div>
                            <input
                              type="number"
                              min="1"
                              max={
                                profileData.pregnancy === "Đang mang thai"
                                  ? "42"
                                  : "36"
                              }
                              disabled={!profileEditing}
                              value={profileData.pregnancyTime}
                              onChange={(e) =>
                                setProfileData({
                                  ...profileData,
                                  pregnancyTime: e.target.value,
                                })
                              }
                            />
                            <span>
                              {profileData.pregnancy === "Đang mang thai"
                                ? "tuần"
                                : "tháng"}
                            </span>
                          </div>
                        </label>
                        <p>
                          <Icon name="spark" size={14} />{" "}
                          {profileData.pregnancy === "Đang mang thai"
                            ? "NutriMate sẽ bổ sung nhu cầu vi chất và loại trừ món không phù hợp thai kỳ."
                            : "Khuyến nghị sẽ ưu tiên phục hồi và dinh dưỡng hỗ trợ cho con bú."}
                        </p>
                      </div>
                    )}
                  </div>
                  <label className="medicine-field">
                    Thuốc đang sử dụng
                    <input
                      disabled={!profileEditing}
                      value={profileData.medicine}
                      onChange={(e) =>
                        setProfileData({
                          ...profileData,
                          medicine: e.target.value,
                        })
                      }
                      placeholder="Ví dụ: Metformin, Statin..."
                    />
                  </label>
                </article>
              </div>

              <aside className="profile-aside">
                <article className="health-summary">
                  <p className="eyebrow">TỔNG QUAN SỨC KHỎE</p>
                  <h2>Hồ sơ đang hoạt động</h2>
                  <div className="summary-score">
                    <span>
                      <Icon name="check" size={22} />
                    </span>
                    <div>
                      <strong>An toàn</strong>
                      <small>Quy tắc y khoa đã bật</small>
                    </div>
                  </div>
                  <ul>
                    <li>
                      <span>
                        <Icon name="check" size={12} />
                      </span>
                      <div>
                        <strong>{conditions.length} bệnh lý</strong>
                        <small>Đang được theo dõi</small>
                      </div>
                    </li>
                    <li>
                      <span>
                        <Icon name="check" size={12} />
                      </span>
                      <div>
                        <strong>{allergies.length} nhóm dị ứng</strong>
                        <small>Tự động loại khỏi gợi ý</small>
                      </div>
                    </li>
                    {profileData.pregnancy !== "Không áp dụng" && (
                      <li>
                        <span>
                          <Icon name="check" size={12} />
                        </span>
                        <div>
                          <strong>{profileData.pregnancy}</strong>
                          <small>
                            {profileData.pregnancyTime}{" "}
                            {profileData.pregnancy === "Đang mang thai"
                              ? "tuần"
                              : "tháng"}{" "}
                            · Đang đối soát
                          </small>
                        </div>
                      </li>
                    )}
                    <li>
                      <span>
                        <Icon name="check" size={12} />
                      </span>
                      <div>
                        <strong>1.850 kcal/ngày</strong>
                        <small>Mục tiêu năng lượng</small>
                      </div>
                    </li>
                  </ul>
                  <button
                    onClick={() => notify("Đã chạy lại kiểm tra hồ sơ y khoa")}
                  >
                    <Icon name="spark" size={15} /> Kiểm tra lại hồ sơ
                  </button>
                </article>
                <article className="privacy-card">
                  <span>
                    <Icon name="user" size={19} />
                  </span>
                  <div>
                    <h3>Dữ liệu thuộc về bạn</h3>
                    <p>
                      Thông tin sức khỏe chỉ được lưu trên thiết bị, không gửi
                      lên máy chủ.
                    </p>
                    <button onClick={() => setProfileTab("Bảo mật dữ liệu")}>
                      Tìm hiểu thêm <Icon name="chevron" size={12} />
                    </button>
                  </div>
                </article>
              </aside>
            </section>
          )}

          {profileTab === "Thông tin cá nhân" && (
            <section className="personal-panel profile-section">
              <header>
                <div>
                  <span className="section-icon">
                    <Icon name="user" size={18} />
                  </span>
                  <div>
                    <h2>Thông tin cơ bản</h2>
                    <p>Dùng để cá nhân hóa trải nghiệm NutriMate.</p>
                  </div>
                </div>
              </header>
              <div className="profile-fields two">
                <label>
                  Họ và tên
                  <input
                    disabled={!profileEditing}
                    value={profileData.name}
                    onChange={(e) =>
                      setProfileData({ ...profileData, name: e.target.value })
                    }
                  />
                </label>
                <label>
                  Ngày sinh
                  <input
                    type="date"
                    disabled={!profileEditing}
                    value={profileData.birth}
                    onChange={(e) =>
                      setProfileData({ ...profileData, birth: e.target.value })
                    }
                  />
                </label>
                <label>
                  Giới tính
                  <select
                    disabled={!profileEditing}
                    value={profileData.gender}
                    onChange={(e) =>
                      setProfileData({ ...profileData, gender: e.target.value })
                    }
                  >
                    <option>Nữ</option>
                    <option>Nam</option>
                    <option>Khác</option>
                  </select>
                </label>
                <label>
                  Số điện thoại
                  <input
                    disabled={!profileEditing}
                    value={profileData.phone}
                    onChange={(e) =>
                      setProfileData({ ...profileData, phone: e.target.value })
                    }
                  />
                </label>
              </div>
            </section>
          )}

          {profileTab === "Bảo mật dữ liệu" && (
            <section className="privacy-panel">
              <div className="privacy-illustration">
                <Icon name="user" size={30} />
                <span>
                  <Icon name="check" size={16} />
                </span>
              </div>
              <p className="eyebrow">QUYỀN RIÊNG TƯ THEO THIẾT KẾ</p>
              <h2>Thông tin sức khỏe luôn ở bên bạn</h2>
              <p>
                NutriMate xử lý hồ sơ bệnh lý, dị ứng và quy tắc đối soát ngay
                trên trình duyệt. Dữ liệu không được tải lên máy chủ.
              </p>
              <div>
                <span>
                  <Icon name="check" size={15} /> Lưu trữ cục bộ
                </span>
                <span>
                  <Icon name="check" size={15} /> Không chia sẻ bên thứ ba
                </span>
                <span>
                  <Icon name="check" size={15} /> Bạn có toàn quyền xóa
                </span>
              </div>
              <button
                className="secondary-button"
                onClick={() => {
                  localStorage.removeItem("nutrimate-profile")
                  notify("Đã xóa dữ liệu hồ sơ cục bộ")
                }}
              >
                Xóa dữ liệu trên thiết bị
              </button>
            </section>
          )}
        </div>
      )}

      {activeNav === "Cài đặt" && (
        <div className="settings-page">
          <section className="settings-page-head">
            <div>
              <p className="eyebrow">TÙY CHỈNH NUTRIMATE</p>
              <h1>Cài đặt</h1>
              <p>
                Điều chỉnh trải nghiệm, thông báo và quyền riêng tư theo nhu cầu
                của bạn.
              </p>
            </div>
            <button className="primary-button" onClick={saveSettings}>
              <Icon name="check" size={16} /> Lưu cài đặt
            </button>
          </section>

          <section className="settings-layout">
            <aside className="settings-nav">
              <div className="settings-user">
                <div className="avatar">NA</div>
                <span>
                  <strong>Ngọc Anh</strong>
                  <small>Gói cá nhân</small>
                </span>
              </div>
              <nav>
                {[
                  ["settings", "Chung", "Ngôn ngữ và đơn vị"],
                  ["clock", "Thông báo", "Nhắc nhở hằng ngày"],
                  ["user", "Quyền riêng tư", "Dữ liệu trên thiết bị"],
                  ["spark", "Giao diện", "Hiển thị và chuyển động"],
                ].map(([icon, label, detail]) => (
                  <button
                    className={settingsTab === label ? "active" : ""}
                    onClick={() => setSettingsTab(label)}
                    key={label}
                  >
                    <span>
                      <Icon name={icon} size={17} />
                    </span>
                    <div>
                      <strong>{label}</strong>
                      <small>{detail}</small>
                    </div>
                    <Icon name="chevron" size={13} />
                  </button>
                ))}
              </nav>
              <div className="settings-version">
                <Icon name="leaf" size={15} />
                <span>
                  NutriMate <b>v1.0</b>
                </span>
              </div>
            </aside>

            <div className="settings-content">
              {settingsTab === "Chung" && (
                <>
                  <article className="settings-card">
                    <header>
                      <span>
                        <Icon name="settings" size={18} />
                      </span>
                      <div>
                        <h2>Cài đặt chung</h2>
                        <p>Ngôn ngữ, đơn vị và cách hiển thị dữ liệu.</p>
                      </div>
                    </header>
                    <div className="setting-fields">
                      <label>
                        Ngôn ngữ
                        <select
                          value={appSettings.language}
                          onChange={(e) =>
                            setAppSettings({
                              ...appSettings,
                              language: e.target.value,
                            })
                          }
                        >
                          <option>Tiếng Việt</option>
                          <option>English</option>
                        </select>
                        <small>Ngôn ngữ hiển thị trong toàn bộ ứng dụng.</small>
                      </label>
                      <label>
                        Đơn vị năng lượng
                        <select
                          value={appSettings.energyUnit}
                          onChange={(e) =>
                            setAppSettings({
                              ...appSettings,
                              energyUnit: e.target.value,
                            })
                          }
                        >
                          <option>kcal</option>
                          <option>kJ</option>
                        </select>
                        <small>Áp dụng cho thực đơn và báo cáo.</small>
                      </label>
                      <label>
                        Đơn vị cân nặng
                        <select
                          value={appSettings.weightUnit}
                          onChange={(e) =>
                            setAppSettings({
                              ...appSettings,
                              weightUnit: e.target.value,
                            })
                          }
                        >
                          <option>kg</option>
                          <option>lb</option>
                        </select>
                        <small>Dùng trong hồ sơ và trang tiến độ.</small>
                      </label>
                      <label>
                        Ngày bắt đầu tuần
                        <select
                          value={appSettings.weekStart}
                          onChange={(e) =>
                            setAppSettings({
                              ...appSettings,
                              weekStart: e.target.value,
                            })
                          }
                        >
                          <option>Thứ Hai</option>
                          <option>Chủ Nhật</option>
                        </select>
                        <small>Thay đổi thứ tự lịch thực đơn tuần.</small>
                      </label>
                    </div>
                  </article>
                  <article className="settings-card setting-target-card">
                    <header>
                      <span>
                        <Icon name="flame" size={18} />
                      </span>
                      <div>
                        <h2>Mục tiêu mặc định</h2>
                        <p>Giá trị đang được dùng để lập thực đơn.</p>
                      </div>
                    </header>
                    <div className="default-target">
                      <div>
                        <span>Năng lượng hằng ngày</span>
                        <strong>
                          1.850 <small>{appSettings.energyUnit}</small>
                        </strong>
                      </div>
                      <div>
                        <span>Mục tiêu hiện tại</span>
                        <strong>Giảm cân</strong>
                      </div>
                      <button
                        onClick={() => {
                          setActiveNav("Hồ sơ")
                          setProfileTab("Sức khỏe")
                        }}
                      >
                        Chỉnh sửa trong hồ sơ <Icon name="chevron" size={13} />
                      </button>
                    </div>
                  </article>
                </>
              )}

              {settingsTab === "Thông báo" && (
                <article className="settings-card">
                  <header>
                    <span>
                      <Icon name="clock" size={18} />
                    </span>
                    <div>
                      <h2>Thông báo & nhắc nhở</h2>
                      <p>Chọn những cập nhật bạn muốn nhận.</p>
                    </div>
                  </header>
                  <div className="toggle-list">
                    {[
                      [
                        "mealReminder",
                        "Nhắc giờ ăn",
                        "Nhận lời nhắc trước các bữa ăn đã lên lịch.",
                        "07:15 · 11:45 · 18:15",
                      ],
                      [
                        "waterReminder",
                        "Nhắc uống nước",
                        "Nhắc uống nước đều đặn trong ngày.",
                        "Mỗi 2 giờ",
                      ],
                      [
                        "progressReminder",
                        "Tổng kết tiến độ",
                        "Nhận bản tóm tắt dinh dưỡng vào cuối tuần.",
                        "Chủ Nhật · 20:00",
                      ],
                      [
                        "medicalAlerts",
                        "Cảnh báo y khoa",
                        "Luôn thông báo khi món ăn xung đột với hồ sơ.",
                        "Ưu tiên cao",
                      ],
                    ].map(([key, title, detail, schedule]) => (
                      <div className="toggle-row" key={key}>
                        <span className="toggle-icon">
                          <Icon
                            name={
                              key === "medicalAlerts"
                                ? "warn"
                                : key === "waterReminder"
                                  ? "bowl"
                                  : "clock"
                            }
                            size={17}
                          />
                        </span>
                        <div>
                          <strong>{title}</strong>
                          <p>{detail}</p>
                          <small>{schedule}</small>
                        </div>
                        <button
                          className={
                            appSettings[(key as keyof typeof appSettings)]
                              ? "switch on"
                              : "switch"
                          }
                          onClick={() =>
                            setAppSettings({
                              ...appSettings,
                              [key]:
                                !appSettings[(key as keyof typeof appSettings)],
                            })
                          }
                          aria-label={`Bật tắt ${title}`}
                        >
                          <i />
                        </button>
                      </div>
                    ))}
                  </div>
                </article>
              )}

              {settingsTab === "Quyền riêng tư" && (
                <>
                  <article className="settings-card privacy-settings-card">
                    <header>
                      <span>
                        <Icon name="user" size={18} />
                      </span>
                      <div>
                        <h2>Quyền riêng tư & dữ liệu</h2>
                        <p>Kiểm soát dữ liệu được lưu trên thiết bị này.</p>
                      </div>
                    </header>
                    <div className="local-data-status">
                      <span>
                        <Icon name="check" size={21} />
                      </span>
                      <div>
                        <strong>Dữ liệu đang được bảo vệ</strong>
                        <p>
                          Hồ sơ y khoa, dị ứng và thực đơn chỉ được xử lý cục
                          bộ.
                        </p>
                      </div>
                      <b>Riêng tư</b>
                    </div>
                    <div className="data-actions">
                      <button onClick={exportLocalData}>
                        <span>
                          <Icon name="download" size={17} />
                        </span>
                        <div>
                          <strong>Xuất dữ liệu</strong>
                          <small>Tải bản sao JSON về thiết bị</small>
                        </div>
                        <Icon name="chevron" size={14} />
                      </button>
                      <button
                        onClick={() => {
                          localStorage.clear()
                          notify("Đã xóa toàn bộ dữ liệu cục bộ")
                        }}
                      >
                        <span className="danger">
                          <Icon name="close" size={17} />
                        </span>
                        <div>
                          <strong>Xóa dữ liệu cục bộ</strong>
                          <small>Không thể hoàn tác thao tác này</small>
                        </div>
                        <Icon name="chevron" size={14} />
                      </button>
                    </div>
                  </article>
                </>
              )}

              {settingsTab === "Giao diện" && (
                <article className="settings-card">
                  <header>
                    <span>
                      <Icon name="spark" size={18} />
                    </span>
                    <div>
                      <h2>Giao diện & khả năng tiếp cận</h2>
                      <p>Điều chỉnh mật độ hiển thị và hiệu ứng.</p>
                    </div>
                  </header>
                  <div className="display-options">
                    <button
                      className={!appSettings.compact ? "selected" : ""}
                      onClick={() =>
                        setAppSettings({ ...appSettings, compact: false })
                      }
                    >
                      <span className="display-preview comfortable">
                        <i />
                        <i />
                        <i />
                      </span>
                      <div>
                        <strong>Thoải mái</strong>
                        <small>Khoảng cách rộng, dễ đọc</small>
                      </div>
                      <Icon name="check" size={15} />
                    </button>
                    <button
                      className={appSettings.compact ? "selected" : ""}
                      onClick={() =>
                        setAppSettings({ ...appSettings, compact: true })
                      }
                    >
                      <span className="display-preview compact">
                        <i />
                        <i />
                        <i />
                        <i />
                      </span>
                      <div>
                        <strong>Thu gọn</strong>
                        <small>Hiển thị nhiều nội dung hơn</small>
                      </div>
                      <Icon name="check" size={15} />
                    </button>
                  </div>
                  <div className="toggle-row standalone">
                    <span className="toggle-icon">
                      <Icon name="spark" size={17} />
                    </span>
                    <div>
                      <strong>Giảm hiệu ứng chuyển động</strong>
                      <p>Hạn chế animation và chuyển động trong giao diện.</p>
                    </div>
                    <button
                      className={
                        appSettings.reduceMotion ? "switch on" : "switch"
                      }
                      onClick={() =>
                        setAppSettings({
                          ...appSettings,
                          reduceMotion: !appSettings.reduceMotion,
                        })
                      }
                    >
                      <i />
                    </button>
                  </div>
                </article>
              )}
            </div>
          </section>
        </div>
      )}

      <div className={activeNav === "Tổng quan" ? "" : "route-hidden"}>
        <section className="page-head">
          <div>
            <h1>Chào buổi sáng </h1>
          </div>
          <div className="head-actions">
            <button
              className="secondary-button"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href)
                notify("Đã sao chép liên kết thực đơn")
              }}
            >
              <Icon name="share" size={17} /> Chia sẻ
            </button>
            <button className="secondary-button" onClick={() => window.print()}>
              <Icon name="download" size={17} /> Xuất danh sách
            </button>
          </div>
        </section>

        <section className="workspace">
          <aside className="assistant-panel">
            <div className="assistant-head">
              <div className="bot-avatar">
                <Icon name="spark" size={21} />
              </div>
              <div>
                <strong>Trợ lý Nutri</strong>
              </div>
            </div>
            <div className="chat-body">
              <div className="bot-message">
                <p>Chào Ngọc Anh! Tôi đã xem qua thực đơn hôm nay của bạn.</p>
                <div className="insight">
                  <Icon name="check" size={16} />
                  <span>
                    <strong>Thực đơn khá cân bằng</strong>
                    <small>Đạt 92% nhu cầu dinh dưỡng</small>
                  </span>
                </div>
                <p>
                  Bữa tối hơi cao natri do phần sốt. Bạn muốn tôi gợi ý một lựa
                  chọn nhẹ nhàng hơn không?
                </p>
              </div>
              <span className="message-time">Nutri · 08:32</span>
              {chat.map((item, index) => (
                <div className="user-message" key={`${item}-${index}`}>
                  {item}
                </div>
              ))}
              <div className="quick-actions">
                <button onClick={() => quickAsk("Gợi ý món thay thế ít natri")}>
                  <Icon name="spark" size={15} /> Gợi ý món thay thế
                </button>
                <button onClick={() => quickAsk("Phân tích chi tiết thực đơn")}>
                  <Icon name="chart" size={15} /> Phân tích chi tiết
                </button>
              </div>
            </div>
            <form className="chat-input" onSubmit={sendMessage}>
              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Hỏi Nutri về dinh dưỡng..."
                aria-label="Tin nhắn cho trợ lý"
              />
              <button className="send-button" aria-label="Gửi tin nhắn">
                <Icon name="send" size={17} />
              </button>
            </form>
          </aside>

          <div className="planner-panel">
            <div className="planner-head">
              <h2>16 – 22 tháng 6</h2>
              <div className="planner-actions">
                <button
                  className="primary-button"
                  onClick={() => setActiveNav("Thực đơn")}
                >
                  Lập thực đơn
                </button>
              </div>
            </div>
            <div className="day-tabs">
              {days.map((day, index) => (
                <button
                  key={day.date}
                  className={activeDay === index ? "day active" : "day"}
                  onClick={() => setActiveDay(index)}
                >
                  <span>{day.label}</span>
                  <strong>{day.date}</strong>
                  {index === 0 && <i />}
                </button>
              ))}
            </div>
            <div className="selected-summary">
              <span>
                <Icon name="calendar" size={16} />{" "}
                {activeDay === 0
                  ? "Hôm nay"
                  : `${days[activeDay].label}, ${days[activeDay].date}/06`}
              </span>
              <span>3 bữa · {totals.kcal.toLocaleString("vi-VN")} kcal</span>
            </div>
            <div className="meal-list">
              {baseMeals.map((meal) => (
                <article
                  className={`meal-card ${meal.status}`}
                  key={meal.type}
                  {...foodHover(foodFromBase(meal))}
                >
                  <div className="meal-time">
                    <strong>{meal.time}</strong>
                    <span>{meal.type}</span>
                  </div>
                  <img src={meal.image} alt="" />
                  <div className="meal-copy">
                    <div className="meal-title">
                      <h3>{meal.name}</h3>
                      {meal.status !== "safe" && (
                        <span className="warn-badge">Natri cao</span>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </div>

      {showLibrary && (
        <div
          className="library-backdrop"
          onMouseDown={() => setShowLibrary(false)}
        >
          <section
            className="food-library"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <header className="library-head">
              <h2>
                Thêm món · {days[activeDay].label}, {days[activeDay].date}/06
              </h2>
              <button
                className="modal-close"
                onClick={() => setShowLibrary(false)}
                aria-label="Đóng"
              >
                <Icon name="close" />
              </button>
            </header>
            <div className="library-tools">
              <label className="food-search">
                <Icon name="search" size={18} />
                <input
                  autoFocus
                  value={foodQuery}
                  onChange={(e) => setFoodQuery(e.target.value)}
                  placeholder="Tìm món…"
                  aria-label="Tìm món ăn"
                />
              </label>
            </div>
            <div className="category-pills">
              {[
                "Tất cả",
                "Thịt gà",
                "Cá & hải sản",
                "Trứng & sữa",
                "Rau củ",
                "Ngũ cốc",
                "Trái cây",
              ].map((category) => (
                <button
                  className={foodCategory === category ? "active" : ""}
                  onClick={() => setFoodCategory(category)}
                  key={category}
                >
                  {category}
                </button>
              ))}
            </div>
            <div className="food-grid">
              {filteredMeals.map((meal) => {
                const isAdded = addedMeals.includes(meal.name)
                return (
                  <article
                    className="food-card"
                    key={meal.name}
                    {...foodHover(foodByName(meal.name))}
                  >
                    <div className="food-photo">
                      <img src={meal.image} alt="" loading="lazy" />
                      {!meal.safe && (
                        <span className="warn-badge">Natri cao</span>
                      )}
                    </div>
                    <div className="food-info">
                      <h3>{meal.name}</h3>
                      <button
                        disabled={isAdded}
                        className={isAdded ? "added-button" : "add-food-button"}
                        onClick={() => addMeal(meal.name)}
                      >
                        {isAdded ? "Đã thêm" : "Thêm"}
                      </button>
                    </div>
                  </article>
                )
              })}
              {filteredMeals.length === 0 && (
                <div className="empty-food">
                  <Icon name="bowl" size={30} />
                  <strong>Không tìm thấy món phù hợp</strong>
                  <span>Thử từ khóa hoặc nhóm bữa ăn khác.</span>
                </div>
              )}
            </div>
            <footer className="library-foot">
              <span>{addedMeals.length} món đã chọn</span>
              <button
                className="primary-button"
                onClick={() => {
                  setShowLibrary(false)
                  notify(
                    `Đã cập nhật thực đơn với ${addedMeals.length} món mới`,
                  )
                }}
              >
                Hoàn tất
              </button>
            </footer>
          </section>
        </div>
      )}

      {showGoal && (
        <div className="modal-backdrop" onMouseDown={() => setShowGoal(false)}>
          <section
            className="goal-modal"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setShowGoal(false)}
              aria-label="Đóng"
            >
              <Icon name="close" />
            </button>
            <div className="modal-icon">
              <Icon name="chart" size={23} />
            </div>
            <p className="eyebrow">LỘ TRÌNH THÔNG MINH</p>
            <h2>Điều chỉnh mục tiêu</h2>
            <p>
              NutriMate sẽ tính mức năng lượng an toàn dựa trên sinh trắc và
              thời gian của bạn.
            </p>
            <div className="goal-options">
              {["Giảm cân", "Giữ cân", "Tăng cân"].map((item) => (
                <button
                  className={goal === item ? "active" : ""}
                  onClick={() => setGoal(item)}
                  key={item}
                >
                  {item}
                </button>
              ))}
            </div>
            <label>
              Mục tiêu thay đổi <strong>3 kg</strong>
              <input type="range" min="1" max="10" defaultValue="3" />
            </label>
            <label>
              Thời gian dự kiến <strong>8 tuần</strong>
              <input type="range" min="2" max="24" defaultValue="8" />
            </label>
            <div className="safe-target">
              <Icon name="check" size={18} />
              <span>
                <strong>Lộ trình an toàn</strong>
                <small>Mục tiêu đề xuất: 1.850 kcal/ngày</small>
              </span>
            </div>
            <button
              className="primary-button full"
              onClick={() => {
                setShowGoal(false)
                notify(`Đã cập nhật mục tiêu: ${goal}`)
              }}
            >
              Lưu mục tiêu
            </button>
          </section>
        </div>
      )}
      {hover && <FoodPopover hover={hover} />}
      {toast && (
        <div className="toast">
          <Icon name="check" size={17} /> {toast}
        </div>
      )}
    </main>
  )
}

export default App
