// Điền link ảnh món hàng loạt cho CSDL gốc (src/data/foods.json, trường "image").
//
//   pnpm anh:xuat              → tạo anh-mon.csv (mã món, tên món, link ảnh hiện tại)
//   (mở anh-mon.csv bằng Excel / Google Sheets, dán link ảnh vào cột link_anh, lưu lại dạng CSV)
//   pnpm anh:nhap anh-mon.csv  → kiểm tra link rồi ghi vào foods.json
//
// Link hợp lệ: https://… trỏ thẳng tới file ảnh, hoặc /images/… (ảnh đặt trong thư mục public/).
// Link trang ảnh Wikimedia Commons (…/wiki/File:Ten_anh.jpg) được tự đổi sang link file ảnh, bản rộng 800 px.
// Ô để trống = bỏ ảnh (app dùng ảnh minh họa theo nhóm món).

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FOODS = path.join(root, 'src/data/foods.json')
const [, , command, file = 'anh-mon.csv'] = process.argv
const foods = JSON.parse(fs.readFileSync(FOODS, 'utf8'))

const csvCell = (v) => (/[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

function parseCsv(text) {
  text = text.replace(/^﻿/, '')
  const firstLine = text.split(/\r?\n/, 1)[0]
  const sep = (firstLine.match(/;/g) ?? []).length > (firstLine.match(/,/g) ?? []).length ? ';' : ',' // Excel tiếng Việt hay lưu bằng dấu ;
  const rows = []
  let row = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === sep) { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += ch
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim()))
}

/** Chuẩn hóa link; trả về [link, lỗi]. */
function normalize(raw) {
  const link = raw.trim()
  if (!link) return [null, null]
  if (link.startsWith('/images/')) return /^\/images\/[\w./-]+\.(jpe?g|png|webp|avif)$/i.test(link) ? [link, null] : [null, 'đường dẫn trong public/images phải là file .jpg, .png, .webp hoặc .avif']
  let url
  try { url = new URL(link) } catch { return [null, 'không phải đường link'] }
  if (url.protocol !== 'https:') return [null, 'link phải bắt đầu bằng https://']
  if (link.length > 600) return [null, 'link quá dài']
  if (/(^|\.)google\.[a-z.]+$/.test(url.hostname) && /imgres|search/.test(url.pathname)) return [null, 'đây là link trang tìm kiếm Google, hãy mở ảnh rồi chọn "Sao chép địa chỉ hình ảnh"']
  if (url.hostname === 'commons.wikimedia.org' && url.pathname.startsWith('/wiki/File:')) {
    const name = url.pathname.slice('/wiki/File:'.length)
    return [`https://commons.wikimedia.org/wiki/Special:FilePath/${name}?width=800`, null]
  }
  return [url.href, null]
}

if (command === 'xuat') {
  const lines = ['ma_mon,ten_mon,link_anh', ...foods.map((f) => [f.code, f.name, f.image ?? ''].map(csvCell).join(','))]
  fs.writeFileSync(path.resolve(file), `﻿${lines.join('\r\n')}\r\n`) // BOM để Excel hiện đúng tiếng Việt
  console.log(`Đã tạo ${file} (${foods.length} món). Dán link ảnh vào cột link_anh rồi chạy: pnpm anh:nhap ${file}`)
} else if (command === 'nhap') {
  if (!fs.existsSync(file)) { console.error(`Không thấy file ${file}`); process.exit(1) }
  const rows = parseCsv(fs.readFileSync(file, 'utf8'))
  const header = rows.shift()?.map((h) => h.trim().toLowerCase()) ?? []
  const codeCol = header.indexOf('ma_mon'), linkCol = header.indexOf('link_anh')
  if (codeCol < 0 || linkCol < 0) { console.error('File cần có cột ma_mon và link_anh (dùng file tạo bởi pnpm anh:xuat).'); process.exit(1) }
  const byCode = new Map(foods.map((f) => [f.code, f]))
  const errors = []
  let changed = 0, filled = 0
  for (const [i, row] of rows.entries()) {
    const code = (row[codeCol] ?? '').trim()
    const dish = byCode.get(code)
    if (!dish) { errors.push(`Dòng ${i + 2}: không có món mã "${code}"`); continue }
    const [link, error] = normalize(row[linkCol] ?? '')
    if (error) { errors.push(`Dòng ${i + 2} (${code} ${dish.name}): ${error}`); continue }
    if ((dish.image ?? null) !== link) { dish.image = link; changed++ }
    if (link) filled++
  }
  if (errors.length) {
    console.error(`Có ${errors.length} dòng lỗi, chưa ghi gì vào foods.json:\n- ${errors.join('\n- ')}`)
    process.exit(1)
  }
  fs.writeFileSync(FOODS, `${JSON.stringify(foods, null, 1)}\n`)
  console.log(`Đã cập nhật ${changed} món. Hiện có ${filled}/${foods.length} món có ảnh.`)
} else if (command === 'nguon') {
  // Danh sách ghi nguồn ảnh Wikimedia Commons (docs/nguon-anh.md)
  const rows = foods.filter((f) => f.image?.includes('Special:FilePath/')).map((f) => {
    const name = f.image.split('Special:FilePath/')[1].split('?')[0]
    return `| ${f.code} | ${f.name} | [${decodeURIComponent(name).replace(/_/g, ' ')}](https://commons.wikimedia.org/wiki/File:${name}) |`
  })
  // Ảnh từ trang khác (nhóm tự chọn): ghi tên trang và link ảnh
  const others = foods.filter((f) => f.image?.startsWith('http') && !f.image.includes('Special:FilePath/')).map((f) =>
    `| ${f.code} | ${f.name} | [${new URL(f.image).hostname}](${f.image}) |`)
  const head = fs.readFileSync(path.join(root, 'docs/nguon-anh.md'), 'utf8').split('| --- | --- | --- |')[0]
  const otherPart = others.length
    ? `\n## Ảnh từ trang khác\n\nNhóm tự chọn các ảnh dưới đây từ trang web khác. Ảnh thuộc bản quyền của trang nguồn, chỉ dùng minh họa trong bài tập; nếu trang nguồn yêu cầu, gỡ ảnh bằng cách xóa link trong \`foods.json\`.\n\n| Mã | Món | Trang nguồn |\n| --- | --- | --- |\n${others.join('\n')}\n`
    : ''
  fs.writeFileSync(path.join(root, 'docs/nguon-anh.md'), `${head}| --- | --- | --- |\n${rows.join('\n')}\n${otherPart}`)
  console.log(`Đã ghi ${rows.length + others.length} nguồn ảnh vào docs/nguon-anh.md (${others.length} ảnh từ trang khác)`)
} else {
  console.log('Cách dùng:\n  pnpm anh:xuat [file.csv]\n  pnpm anh:nhap [file.csv]\n  pnpm anh:nguon')
}
