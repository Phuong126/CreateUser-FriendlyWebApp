// Form tạo / sửa món của người dùng.
// - Món làm từ nguyên liệu: dinh dưỡng, dị ứng và nhãn tự tính từ nguyên liệu → Rule Engine cảnh báo đúng.
// - Thiếu nguyên liệu: tạo nguyên liệu mới ngay trong form; Gemini có thể điền số liệu và nhóm dị ứng.
// - Gemini có thể tạo cả món từ một câu mô tả; người dùng kiểm tra lại rồi mới lưu.

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  COOKING_TAGS, DISH_CATEGORIES, INGREDIENT_TAGS, MARKET_GROUPS, METRICS, METRIC_LABEL, METRIC_MAX,
  allergens as allergenList, autoCategories, deriveDish, ingredients, isUserIngredient, nextCode,
  type Dish, type Ingredient, type Metric,
} from '../data'
import { aiDish, aiIngredient, type AiIngredient } from '../api/chat'
import type { SafetyLevel, Warning } from '../logic/ruleEngine'
import { compressImage } from '../storage/userData'
import { Icon } from './Icon'
import { foldVi } from '../logic/text'

export type DishSaveResult = { dish: Dish; image: Blob | null | undefined; ingredients: Ingredient[] }

type Row = { key: number; code: string; text: string; grams: string }
/** Nguyên liệu đang soạn: mới (code rỗng) hoặc nguyên liệu tự tạo trước đó đang sửa (code NL9…). */
type Draft = { key: number; code: string; name: string; marketGroup: string; per100g: Record<Metric, string>; allergens: string[]; tags: string[]; ai: boolean; busy: boolean }

type Props = {
  initial?: Dish | null
  initialImage?: string | null
  aiRequest?: string
  takenNames: Set<string>
  check: (dish: Dish) => { level: SafetyLevel; warnings: Warning[] }
  usedDishCodes: string[]
  online: boolean
  aiAvailable: boolean
  onSave: (result: DishSaveResult) => Promise<void>
  onClose: () => void
}

let uid = 0
const nextKey = () => ++uid
const emptyPer100 = () => Object.fromEntries(METRICS.map((m) => [m, ''])) as Record<Metric, string>
const fold = (s: string) => s.toLowerCase().normalize('NFC').trim()
const num = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) ? n : NaN }
const LEVEL_TEXT: Record<SafetyLevel, string> = { 1: 'Không phù hợp với hồ sơ của bạn', 2: 'Cần lưu ý với hồ sơ của bạn', 3: 'An toàn với hồ sơ của bạn' }

const draftFromIngredient = (i: Ingredient): Draft => ({
  key: nextKey(), code: i.code, name: i.name, marketGroup: i.marketGroup,
  per100g: Object.fromEntries(METRICS.map((m) => [m, String(i.per100g[m] ?? 0)])) as Record<Metric, string>,
  allergens: [...i.allergens], tags: [...i.tags], ai: false, busy: false,
})
const draftFromAi = (a: AiIngredient, key = nextKey()): Draft => ({
  key, code: '', name: a.name, marketGroup: MARKET_GROUPS.includes(a.marketGroup) ? a.marketGroup : 'Gia vị',
  per100g: Object.fromEntries(METRICS.map((m) => [m, String(a.per100g[m] ?? 0)])) as Record<Metric, string>,
  allergens: [...a.allergens], tags: [...a.tags], ai: true, busy: false,
})

export function DishEditor({ initial, initialImage, aiRequest, takenNames, check, usedDishCodes, online, aiAvailable, onSave, onClose }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [categories, setCategories] = useState<string[]>(initial?.categories.filter((c) => DISH_CATEGORIES.includes(c)) ?? [])
  const [cooking, setCooking] = useState<string[]>(initial?.tags.filter((t) => t in COOKING_TAGS) ?? [])
  const [cookMinutes, setCookMinutes] = useState(initial?.cookMinutes ? String(initial.cookMinutes) : '')
  const [rows, setRows] = useState<Row[]>(() => initial?.recipe.length
    ? initial.recipe.map((r) => ({ key: nextKey(), code: r.ingredient, text: ingredients.find((i) => i.code === r.ingredient)?.name ?? '', grams: String(r.grams) }))
    : [{ key: nextKey(), code: '', text: '', grams: '' }])
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [image, setImage] = useState<Blob | null | undefined>(undefined)
  const [aiText, setAiText] = useState(aiRequest ?? '')
  const [aiBusy, setAiBusy] = useState(false)
  const [aiFilled, setAiFilled] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const canAi = online && aiAvailable

  const imageUrl = useMemo(() => (image ? URL.createObjectURL(image) : null), [image])
  useEffect(() => () => { if (imageUrl) URL.revokeObjectURL(imageUrl) }, [imageUrl])
  const shownImage = image === undefined ? initialImage : imageUrl

  // Nguyên liệu chọn được: CSDL + đã tạo + đang soạn (mã tạm "draft:<key>")
  const options = useMemo(() => {
    const draftCodes = new Set(drafts.map((d) => d.code).filter(Boolean))
    return [
      ...ingredients.filter((i) => !draftCodes.has(i.code)).map((i) => ({ code: i.code, name: i.name })),
      ...drafts.map((d) => ({ code: `draft:${d.key}`, name: d.name.trim() })),
    ].filter((o) => o.name)
  }, [drafts])
  // Gõ có dấu hay không dấu đều nhận ra nguyên liệu ("banh pho" → Bánh phở); trùng tên khi bỏ dấu thì ưu tiên tên có dấu khớp đúng
  const byName = useMemo(() => new Map([...options].reverse().flatMap((o) => [[foldVi(o.name), o.code], [fold(o.name), o.code]] as [string, string][])), [options])

  // Xem trước: dinh dưỡng, dị ứng, cảnh báo theo hồ sơ
  const lookup = (code: string): Ingredient | undefined => {
    const d = code.startsWith('draft:') ? drafts.find((x) => `draft:${x.key}` === code) : drafts.find((x) => x.code === code)
    if (d) return { code, name: d.name, marketGroup: d.marketGroup, allergens: d.allergens, tags: d.tags, per100g: Object.fromEntries(METRICS.map((m) => [m, Math.max(0, num(d.per100g[m]) || 0)])) as Record<Metric, number>, gramsPerUnit: null, buyUnit: null }
    return ingredients.find((i) => i.code === code)
  }
  const recipe = rows.filter((r) => r.code && num(r.grams) > 0).map((r) => ({ ingredient: r.code, grams: Math.round(num(r.grams)) }))
  const derived = deriveDish(recipe, cooking, lookup)
  const previewDish: Dish = { code: initial?.code ?? 'M9000', name, categories: [...categories, ...autoCategories(derived.nutrition)], portionG: derived.portionG, nutrition: derived.nutrition, cookMinutes: null, allergens: derived.allergens, tags: derived.tags, image: null, recipe }
  const safety = recipe.length ? check(previewDish) : null
  const allergenName = (code: string) => allergenList.find((a) => a.code === code)?.name ?? code

  // ---------- Hàng nguyên liệu ----------
  const setRow = (key: number, patch: Partial<Row>) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const onRowText = (key: number, text: string) => setRow(key, { text, code: byName.get(fold(text)) ?? byName.get(foldVi(text)) ?? '' })
  const addDraftFor = (rowKey: number | null, draftName: string) => {
    const draft: Draft = { key: nextKey(), code: '', name: draftName.trim(), marketGroup: 'Rau củ', per100g: emptyPer100(), allergens: [], tags: [], ai: false, busy: false }
    setDrafts((list) => [...list, draft])
    if (rowKey !== null) setRow(rowKey, { code: `draft:${draft.key}`, text: draft.name })
    else setRows((list) => [...list.filter((r) => r.text.trim() || r.grams || r.code), { key: nextKey(), code: `draft:${draft.key}`, text: '', grams: '' }])
    if (canAi && draft.name) void fillDraft(draft.key, draft.name)
  }
  const editUserIngredient = (code: string) => {
    const ing = ingredients.find((i) => i.code === code)
    if (ing && !drafts.some((d) => d.code === code)) setDrafts((list) => [...list, draftFromIngredient(ing)])
  }

  // ---------- Nguyên liệu mới ----------
  const setDraft = (key: number, patch: Partial<Draft>) => setDrafts((list) => list.map((d) => (d.key === key ? { ...d, ...patch } : d)))
  const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value])
  const fillDraft = async (key: number, draftName: string) => {
    if (!draftName.trim()) { setError('Nhập tên nguyên liệu trước khi nhờ Gemini.'); return }
    setDraft(key, { busy: true })
    setError('')
    try {
      const ai = await aiIngredient(draftName.trim())
      setDrafts((list) => list.map((d) => (d.key === key ? { ...draftFromAi(ai, key), code: d.code, name: d.name || ai.name } : d)))
    } catch (e) {
      setDraft(key, { busy: false })
      setError(e instanceof Error ? e.message : 'Gemini chưa điền được, bạn nhập tay nhé.')
    }
  }
  const removeDraft = (key: number) => {
    setDrafts((list) => list.filter((d) => d.key !== key))
    setRows((list) => list.map((r) => (r.code === `draft:${key}` ? { ...r, code: '' } : r)))
  }

  // ---------- Gemini tạo cả món ----------
  const generate = async () => {
    const request = aiText.trim()
    if (!request) { setError('Mô tả món bạn muốn, ví dụ "gỏi cuốn tôm thịt".'); return }
    setAiBusy(true)
    setError('')
    try {
      const dish = await aiDish(request, ingredients.map((i) => `${i.code}|${i.name.replace(/[|\n]/g, ' ').slice(0, 80)}`))
      const newDrafts = dish.newIngredients.map((a) => draftFromAi(a))
      const draftByName = new Map(newDrafts.map((d) => [fold(d.name), d]))
      let dishName = dish.name
      for (let n = 2; takenNames.has(fold(dishName)); n++) dishName = `${dish.name} (${n})`
      setName(dishName)
      setCategories(dish.categories.filter((c) => DISH_CATEGORIES.includes(c)))
      setCooking(dish.cooking.filter((c) => c in COOKING_TAGS))
      setCookMinutes(dish.cookMinutes ? String(dish.cookMinutes) : '')
      setDrafts(newDrafts)
      setRows(dish.recipe.map((r) => {
        const d = r.code ? undefined : draftByName.get(fold(r.name))
        return { key: nextKey(), code: d ? `draft:${d.key}` : r.code, text: d ? d.name : r.name, grams: String(r.grams) }
      }))
      setAiFilled(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gemini chưa tạo được món, thử lại nhé.')
    } finally {
      setAiBusy(false)
    }
  }
  const autoRan = useRef(false)
  useEffect(() => {
    if (aiRequest && canAi && !autoRan.current) { autoRan.current = true; void generate() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- Ảnh ----------
  const pickImage = async (file: File | undefined) => {
    if (!file) return
    try { setImage(await compressImage(file)); setError('') } catch (e) { setError(e instanceof Error ? e.message : 'Không đọc được ảnh.') }
  }

  // ---------- Lưu ----------
  const save = async () => {
    const dishName = name.trim().replace(/\s+/g, ' ')
    if (!dishName) return setError('Nhập tên món.')
    if (dishName.length > 80) return setError('Tên món tối đa 80 ký tự.')
    if (takenNames.has(fold(dishName))) return setError(`Đã có món tên "${dishName}". Đặt tên khác nhé.`)
    const used = rows.filter((r) => r.text.trim() || r.grams || r.code)
    if (used.some((r) => r.code.startsWith('draft:') && !drafts.find((d) => `draft:${d.key}` === r.code)?.name.trim())) return setError('Nguyên liệu mới cần có tên.')
    if (used.some((r) => !r.code)) return setError(`Chưa có nguyên liệu "${used.find((r) => !r.code)!.text || '(trống)'}". Chọn trong danh sách hoặc bấm "Tạo nguyên liệu mới".`)
    if (used.some((r) => !(num(r.grams) >= 1 && num(r.grams) <= 2000))) return setError('Khối lượng mỗi nguyên liệu từ 1 đến 2.000 g.')
    if (!used.length) return setError('Thêm ít nhất một nguyên liệu.')
    const neededDrafts = drafts.filter((d) => d.code || used.some((r) => r.code === `draft:${d.key}`))
    for (const d of neededDrafts) {
      if (!d.name.trim()) return setError('Nguyên liệu mới cần có tên.')
      const clash = ingredients.find((i) => fold(i.name) === fold(d.name) && i.code !== d.code)
      if (clash) return setError(`Đã có nguyên liệu "${clash.name}". Chọn nguyên liệu đó thay vì tạo mới.`)
      const bad = METRICS.find((m) => { const v = num(d.per100g[m]); return !(v >= 0 && v <= METRIC_MAX[m]) })
      if (bad) return setError(`${d.name}: ${METRIC_LABEL[bad]} phải từ 0 đến ${METRIC_MAX[bad].toLocaleString('vi-VN')} (cho 100 g).`)
      if (num(d.per100g.protein_g) + num(d.per100g.carb_g) + num(d.per100g.fat_g) > 100) return setError(`${d.name}: tổng đạm + tinh bột + béo không thể vượt 100 g trong 100 g.`)
    }

    // Mã thật cho nguyên liệu mới, rồi đổi mã tạm trong công thức
    const usedIng = ingredients.map((i) => i.code)
    const finalIngredients: Ingredient[] = []
    const codeOf = new Map<string, string>()
    for (const d of neededDrafts) {
      const code = d.code || nextCode('NL', [...usedIng, ...finalIngredients.map((i) => i.code)])
      codeOf.set(`draft:${d.key}`, code)
      finalIngredients.push({
        code, name: d.name.trim().slice(0, 80), marketGroup: d.marketGroup, allergens: d.allergens, tags: d.tags,
        per100g: Object.fromEntries(METRICS.map((m) => [m, num(d.per100g[m])])) as Record<Metric, number>, gramsPerUnit: null, buyUnit: null,
      })
    }
    const finalRecipe = used.map((r) => ({ ingredient: codeOf.get(r.code) ?? r.code, grams: Math.round(num(r.grams)) }))
    const finalLookup = (code: string) => finalIngredients.find((i) => i.code === code) ?? ingredients.find((i) => i.code === code)
    const d = deriveDish(finalRecipe, cooking, finalLookup)
    const minutes = Math.round(num(cookMinutes))
    const dish: Dish = {
      code: initial?.code ?? nextCode('M', usedDishCodes),
      name: dishName,
      categories: [...categories, ...autoCategories(d.nutrition)],
      portionG: d.portionG,
      nutrition: d.nutrition,
      cookMinutes: minutes > 0 ? Math.min(minutes, 600) : null,
      allergens: d.allergens,
      tags: d.tags,
      image: null,
      recipe: finalRecipe,
    }
    setSaving(true)
    try {
      await onSave({ dish, image, ingredients: finalIngredients })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không lưu được món.')
      setSaving(false)
    }
  }

  const userIngredientCodes = rows.map((r) => r.code).filter((c) => isUserIngredient(c) && !drafts.some((d) => d.code === c))

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <section className="dish-editor" role="dialog" aria-label={initial ? 'Sửa món' : 'Tạo món'} onMouseDown={(e) => e.stopPropagation()}>
        <header className="dish-editor-head">
          <h2>{initial ? `Sửa món: ${initial.name}` : 'Tạo món mới'}</h2>
          <button className="modal-close" onClick={onClose} aria-label="Đóng"><Icon name="close" /></button>
        </header>

        <div className="dish-editor-body">
          {!initial && (
            <section className="ai-box">
              <label htmlFor="ai-dish"><Icon name="spark" size={16} /> Nhờ Gemini tạo món</label>
              <div className="ai-row">
                <input id="ai-dish" value={aiText} onChange={(e) => setAiText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void generate() } }} maxLength={300} placeholder='VD: "gỏi cuốn tôm thịt", "canh bí đỏ nấu tôm cho 1 người"' disabled={!canAi || aiBusy} />
                <button className="primary-button" onClick={() => void generate()} disabled={!canAi || aiBusy}>{aiBusy ? 'Đang tạo…' : 'Tạo bằng Gemini'}</button>
              </div>
              <p className="hint">{canAi ? 'Gemini dùng nguyên liệu có sẵn trước; thiếu thì tạo nguyên liệu mới kèm số liệu và nhóm dị ứng. Bạn kiểm tra lại trước khi lưu.' : online ? 'Trợ lý AI chưa được kết nối với máy chủ. Bạn vẫn tạo món thủ công được.' : 'Bạn đang offline: tạo món thủ công từ nguyên liệu có sẵn, Gemini cần có mạng.'}</p>
            </section>
          )}
          {aiFilled && <p className="ai-notice"><Icon name="warn" size={15} /> Gemini vừa điền món này. Kiểm tra khối lượng, số liệu và nhóm dị ứng của nguyên liệu mới trước khi lưu.</p>}

          <div className="dish-basic">
            <button type="button" className="dish-photo-pick" onClick={() => fileRef.current?.click()} aria-label="Chọn ảnh món">
              {shownImage ? <img src={shownImage} alt="" /> : <span><Icon name="image" size={26} />Thêm ảnh</span>}
            </button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { void pickImage(e.target.files?.[0]); e.target.value = '' }} />
            <div className="dish-basic-fields">
              <label>Tên món<input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="VD: Cháo yến mạch chuối" /></label>
              <label>Thời gian nấu (phút)<input value={cookMinutes} onChange={(e) => setCookMinutes(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" placeholder="VD: 20" /></label>
              {shownImage && <button type="button" className="link-button" onClick={() => setImage(null)}>Bỏ ảnh</button>}
            </div>
          </div>

          <fieldset className="chip-field">
            <legend>Nhóm món</legend>
            {DISH_CATEGORIES.map((c) => <button type="button" key={c} className={categories.includes(c) ? 'active' : ''} aria-pressed={categories.includes(c)} onClick={() => setCategories((l) => toggle(l, c))}>{c}</button>)}
          </fieldset>
          <fieldset className="chip-field">
            <legend>Cách chế biến</legend>
            {Object.entries(COOKING_TAGS).map(([k, v]) => <button type="button" key={k} className={cooking.includes(k) ? 'active' : ''} aria-pressed={cooking.includes(k)} onClick={() => setCooking((l) => toggle(l, k))}>{v}</button>)}
          </fieldset>

          <section className="recipe-field">
            <h3>Nguyên liệu cho 1 phần</h3>
            <datalist id="ingredient-options">{options.map((o) => <option key={o.code} value={o.name} />)}</datalist>
            {rows.map((row, index) => {
              const unknown = row.text.trim() && !row.code
              const linked = row.code.startsWith('draft:') ? drafts.find((d) => `draft:${d.key}` === row.code) : undefined
              return (
                <div className="recipe-row" key={row.key}>
                  <input list="ingredient-options" value={linked ? linked.name : row.text} placeholder={linked ? 'Nhập tên ở thẻ nguyên liệu mới bên dưới' : 'Tìm nguyên liệu…'} onChange={(e) => onRowText(row.key, e.target.value)} aria-label={`Nguyên liệu ${index + 1}`} />
                  <label className="grams"><input value={row.grams} onChange={(e) => setRow(row.key, { grams: e.target.value.replace(/[^\d.,]/g, '') })} inputMode="decimal" placeholder="0" aria-label={`Khối lượng nguyên liệu ${index + 1} (gam)`} />g</label>
                  <button type="button" className="icon-button" onClick={() => setRows((l) => (l.length > 1 ? l.filter((r) => r.key !== row.key) : [{ key: nextKey(), code: '', text: '', grams: '' }]))} aria-label={`Bỏ nguyên liệu ${index + 1}`}><Icon name="trash" size={16} /></button>
                  {unknown && <p className="row-hint">Chưa có "{row.text.trim()}" trong danh sách. <button type="button" className="link-button" onClick={() => addDraftFor(row.key, row.text)}>Tạo nguyên liệu mới{canAi ? ' (Gemini điền số liệu)' : ''}</button></p>}
                </div>
              )
            })}
            <div className="recipe-actions">
              <button type="button" className="secondary-button" onClick={() => setRows((l) => [...l, { key: nextKey(), code: '', text: '', grams: '' }])}><Icon name="plus" size={15} /> Thêm nguyên liệu</button>
              <button type="button" className="secondary-button" onClick={() => addDraftFor(null, '')}><Icon name="plus" size={15} /> Nguyên liệu mới chưa có</button>
            </div>
            {userIngredientCodes.length > 0 && <p className="hint">Nguyên liệu bạn tạo trước đây: {userIngredientCodes.map((c) => <button type="button" key={c} className="link-button" onClick={() => editUserIngredient(c)}>sửa {ingredients.find((i) => i.code === c)?.name}</button>)}</p>}
          </section>

          {drafts.map((d) => (
            <section className="draft-ingredient" key={d.key} aria-label={`Nguyên liệu ${d.name || 'mới'}`}>
              <header>
                <h3>{d.code ? 'Sửa nguyên liệu' : 'Nguyên liệu mới'}{d.ai && <span className="ai-tag">Gemini gợi ý</span>}</h3>
                <button type="button" className="icon-button" onClick={() => removeDraft(d.key)} aria-label="Bỏ nguyên liệu này"><Icon name="close" size={16} /></button>
              </header>
              <div className="draft-row">
                <label>Tên<input value={d.name} onChange={(e) => setDraft(d.key, { name: e.target.value })} maxLength={80} placeholder="VD: Bánh tráng" /></label>
                <label>Quầy chợ<select value={d.marketGroup} onChange={(e) => setDraft(d.key, { marketGroup: e.target.value })}>{MARKET_GROUPS.map((g) => <option key={g}>{g}</option>)}</select></label>
                <button type="button" className="secondary-button" disabled={!canAi || d.busy} onClick={() => void fillDraft(d.key, d.name)}><Icon name="spark" size={15} /> {d.busy ? 'Đang điền…' : 'Nhờ Gemini điền'}</button>
              </div>
              <p className="hint">Dinh dưỡng cho 100 g:</p>
              <div className="metric-grid">
                {METRICS.map((m) => <label key={m}>{METRIC_LABEL[m]}<input value={d.per100g[m]} onChange={(e) => setDraft(d.key, { per100g: { ...d.per100g, [m]: e.target.value.replace(/[^\d.,]/g, '') } })} inputMode="decimal" /></label>)}
              </div>
              <fieldset className="chip-field small">
                <legend>Nhóm dị ứng có trong nguyên liệu</legend>
                {allergenList.map((a) => <button type="button" key={a.code} title={a.examples} className={d.allergens.includes(a.code) ? 'active danger' : ''} aria-pressed={d.allergens.includes(a.code)} onClick={() => setDraft(d.key, { allergens: toggle(d.allergens, a.code) })}>{a.name}</button>)}
              </fieldset>
              <fieldset className="chip-field small">
                <legend>Đặc điểm (dùng cho cảnh báo bệnh lý)</legend>
                {Object.entries(INGREDIENT_TAGS).map(([k, v]) => <button type="button" key={k} className={d.tags.includes(k) ? 'active' : ''} aria-pressed={d.tags.includes(k)} onClick={() => setDraft(d.key, { tags: toggle(d.tags, k) })}>{v}</button>)}
              </fieldset>
            </section>
          ))}

          <section className="dish-preview" aria-live="polite">
            <h3>Món sẽ có (1 phần, {derived.portionG} g)</h3>
            <div className="preview-metrics">
              <span><strong>{derived.nutrition.kcal}</strong> kcal</span>
              <span><strong>{derived.nutrition.protein_g}</strong> g đạm</span>
              <span><strong>{derived.nutrition.carb_g}</strong> g tinh bột</span>
              <span><strong>{derived.nutrition.fat_g}</strong> g béo</span>
              <span><strong>{derived.nutrition.natri_mg}</strong> mg natri</span>
            </div>
            <p>Dị ứng: {derived.allergens.length ? derived.allergens.map(allergenName).join(', ') : 'không có nhóm nào trong 14 nhóm'}</p>
            {safety && <div className={`preview-safety level-${safety.level}`}><strong>{LEVEL_TEXT[safety.level]}</strong>{safety.warnings.slice(0, 3).map((w) => <p key={w.rule}>{w.reason}</p>)}</div>}
          </section>
        </div>

        <footer className="dish-editor-foot">
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="secondary-button" onClick={onClose}>Hủy</button>
          <button className="primary-button" onClick={() => void save()} disabled={saving || aiBusy}>{saving ? 'Đang lưu…' : initial ? 'Lưu thay đổi' : 'Lưu món'}</button>
        </footer>
      </section>
    </div>
  )
}
