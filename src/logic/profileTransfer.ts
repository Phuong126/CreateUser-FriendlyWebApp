// Chuyển hồ sơ sang máy khác: file .json hoặc mã dán được. Không qua máy chủ.
// Dữ liệu nhận về từ file/mã của người khác nên được lọc từng trường trước khi dùng.

export const PROFILE_KIND = 'nutrimate-profile'
const CODE_PREFIX = 'NMHS1.'

export type ProfilePacket = {
  profile: Record<string, string>
  conditions: string[]
  allergies: string[]
  coverColor?: string
  coverImage?: string // data:image/… (chỉ có trong file)
}

const toBase64Url = (text: string) => {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  bytes.forEach((b) => { bin += String.fromCharCode(b) })
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const fromBase64Url = (code: string) => {
  const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'))
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

export function profileFile(packet: ProfilePacket) {
  return { app: 'NutriMate', kind: PROFILE_KIND, version: 1, exportedAt: new Date().toISOString(), ...packet }
}

/** Mã hồ sơ để dán sang máy khác (không kèm ảnh bìa). */
export function profileCode(packet: ProfilePacket) {
  const { coverImage: _image, ...rest } = packet
  return CODE_PREFIX + toBase64Url(JSON.stringify(rest))
}

/**
 * Đọc hồ sơ từ file hồ sơ, file sao lưu đầy đủ hoặc mã hồ sơ.
 * `fields`: các trường hồ sơ hợp lệ (giá trị mặc định); `known*`: tên bệnh, dị ứng, màu bìa app biết.
 */
export function readProfile(
  input: unknown,
  fields: Record<string, string>,
  known: { conditions: string[]; allergies: string[]; covers: string[] },
): ProfilePacket | null {
  let raw = input
  if (typeof raw === 'string') {
    const text = raw.trim().replace(/\s+/g, '')
    if (!text.startsWith(CODE_PREFIX)) return null
    try { raw = JSON.parse(fromBase64Url(text.slice(CODE_PREFIX.length))) } catch { return null }
    raw = { app: 'NutriMate', ...(raw as object) }
  }
  if (!raw || typeof raw !== 'object' || (raw as { app?: unknown }).app !== 'NutriMate') return null
  const r = raw as Record<string, unknown>
  const source = (r.profile && typeof r.profile === 'object' ? r.profile : null) as Record<string, unknown> | null
  if (!source) return null
  const profile: Record<string, string> = {}
  for (const key of Object.keys(fields)) {
    const v = source[key]
    if (typeof v === 'string') profile[key] = v.replace(/[\u0000-\u001f]/g, ' ').slice(0, 300)
  }
  const list = (v: unknown, allowed: string[]) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && allowed.includes(x)) : [])
  // File sao lưu đầy đủ để bệnh lý / dị ứng trong profile; file hồ sơ để riêng
  const conditions = list(r.conditions ?? source.conditions, known.conditions)
  const allergies = list(r.allergies ?? source.allergies, known.allergies)
  const coverColor = typeof r.coverColor === 'string' && known.covers.includes(r.coverColor) ? r.coverColor : undefined
  const coverImage = typeof r.coverImage === 'string' && /^data:image\/(png|jpe?g|webp);base64,/.test(r.coverImage) && r.coverImage.length < 4_000_000 ? r.coverImage : undefined
  return { profile, conditions, allergies, coverColor, coverImage }
}
