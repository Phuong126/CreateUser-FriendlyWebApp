// Dữ liệu riêng của người dùng, lưu trong IndexedDB của trình duyệt (chỉ trên thiết bị này, dùng được khi offline):
// - món tự tạo (mã M9001…), nguyên liệu tự tạo (mã NL9001…)
// - ảnh món và ảnh bìa hồ sơ (Blob đã thu nhỏ)
// - danh sách món gốc bị ẩn
// Không gửi lên máy chủ. Sao lưu / chuyển máy bằng file .json (exportBackup / importBackup).

import type { Dish, Ingredient } from '../data'

const DB_NAME = 'nutrimate'
const DB_VERSION = 1
type StoreName = 'dishes' | 'ingredients' | 'images' | 'meta'

let dbPromise: Promise<IDBDatabase> | null = null
function openDb() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('dishes')) db.createObjectStore('dishes', { keyPath: 'code' })
      if (!db.objectStoreNames.contains('ingredients')) db.createObjectStore('ingredients', { keyPath: 'code' })
      if (!db.objectStoreNames.contains('images')) db.createObjectStore('images')
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => { dbPromise = null; reject(req.error) }
  })
  return dbPromise
}

const done = (tx: IDBTransaction) => new Promise<void>((resolve, reject) => {
  tx.oncomplete = () => resolve()
  tx.onerror = () => reject(tx.error)
  tx.onabort = () => reject(tx.error)
})
const result = <T>(req: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})

async function getAll<T>(store: StoreName) {
  const db = await openDb()
  return result(db.transaction(store).objectStore(store).getAll() as IDBRequest<T[]>)
}

/** Ghi / xóa nhiều mục trong một giao dịch: hoặc tất cả, hoặc không gì cả. */
export async function write(ops: { store: StoreName; put?: unknown; key?: string; del?: string }[]) {
  const db = await openDb()
  const stores = [...new Set(ops.map((o) => o.store))]
  const tx = db.transaction(stores, 'readwrite')
  for (const op of ops) {
    const s = tx.objectStore(op.store)
    if (op.del !== undefined) s.delete(op.del)
    else if (op.key !== undefined) s.put(op.put, op.key)
    else s.put(op.put)
  }
  return done(tx)
}

export type UserData = {
  dishes: Dish[]
  ingredients: Ingredient[]
  hidden: string[]
  images: Map<string, Blob> // khóa: mã món (món gốc hoặc tự tạo) hoặc 'cover'
}

export async function loadUserData(): Promise<UserData> {
  const db = await openDb()
  const [dishes, ingredients] = await Promise.all([getAll<Dish>('dishes'), getAll<Ingredient>('ingredients')])
  const hidden = ((await result(db.transaction('meta').objectStore('meta').get('hidden'))) as string[] | undefined) ?? []
  const images = new Map<string, Blob>()
  await new Promise<void>((resolve, reject) => {
    const req = db.transaction('images').objectStore('images').openCursor()
    req.onsuccess = () => {
      const cursor = req.result
      if (!cursor) return resolve()
      if (cursor.value instanceof Blob) images.set(String(cursor.key), cursor.value)
      cursor.continue()
    }
    req.onerror = () => reject(req.error)
  })
  return { dishes, ingredients, hidden, images }
}

export const saveHidden = (codes: string[]) => write([{ store: 'meta', key: 'hidden', put: codes }])
export const saveImage = (key: string, blob: Blob | null) => write([blob ? { store: 'images', key, put: blob } : { store: 'images', del: key }])

// ---------- Ảnh: thu nhỏ trước khi lưu ----------

/** Thu nhỏ ảnh về cạnh dài tối đa `maxSize` px, nén WebP (trình duyệt không hỗ trợ thì JPEG). */
export async function compressImage(file: Blob, maxSize = 800, quality = 0.82): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('File không phải ảnh.')
  if (file.size > 25 * 1024 * 1024) throw new Error('Ảnh quá lớn (tối đa 25 MB).')
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('Không đọc được ảnh này.') })
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const toBlob = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
  const webp = await toBlob('image/webp')
  const blob = webp?.type === 'image/webp' ? webp : await toBlob('image/jpeg')
  if (!blob) throw new Error('Không nén được ảnh.')
  return blob
}

// ---------- Sao lưu ----------

const blobToDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result))
  reader.onerror = () => reject(reader.error)
  reader.readAsDataURL(blob)
})

export async function exportBackup(extra: Record<string, unknown>) {
  const data = await loadUserData()
  const images: Record<string, string> = {}
  for (const [key, blob] of data.images) images[key] = await blobToDataUrl(blob)
  return { app: 'NutriMate', version: 1, exportedAt: new Date().toISOString(), ...extra, dishes: data.dishes, ingredients: data.ingredients, hidden: data.hidden, images }
}

const USER_DISH = /^M9\d{3}$/
const USER_ING = /^NL9\d{3}$/

/** Nhập file sao lưu: thêm / ghi đè món, nguyên liệu, ảnh của người dùng. Trả về số món đã nhập. */
export async function importBackup(raw: unknown) {
  if (!raw || typeof raw !== 'object' || (raw as { app?: string }).app !== 'NutriMate') throw new Error('File không phải bản sao lưu NutriMate.')
  const b = raw as { dishes?: Dish[]; ingredients?: Ingredient[]; hidden?: string[]; images?: Record<string, string> }
  const dishes = (b.dishes ?? []).filter((d) => USER_DISH.test(d?.code) && typeof d.name === 'string' && Array.isArray(d.recipe))
  const ingredients = (b.ingredients ?? []).filter((i) => USER_ING.test(i?.code) && typeof i.name === 'string' && i.per100g)
  const ops: Parameters<typeof write>[0] = [
    ...dishes.map((put) => ({ store: 'dishes' as const, put })),
    ...ingredients.map((put) => ({ store: 'ingredients' as const, put })),
  ]
  if (Array.isArray(b.hidden)) ops.push({ store: 'meta', key: 'hidden', put: b.hidden.filter((c) => typeof c === 'string') })
  for (const [key, url] of Object.entries(b.images ?? {})) {
    if ((key !== 'cover' && !/^M\d{1,4}$/.test(key)) || typeof url !== 'string' || !url.startsWith('data:image/')) continue
    ops.push({ store: 'images', key, put: await (await fetch(url)).blob() })
  }
  if (ops.length) await write(ops)
  return dishes.length
}

/** Xóa toàn bộ món, nguyên liệu, ảnh và danh sách ẩn của người dùng trên thiết bị này. */
export async function clearUserData() {
  const db = await openDb()
  const tx = db.transaction(['dishes', 'ingredients', 'images', 'meta'], 'readwrite')
  for (const store of ['dishes', 'ingredients', 'images', 'meta'] as const) tx.objectStore(store).clear()
  return done(tx)
}
