// Service worker của NutriMate: cho web chạy khi không có mạng.
// - Trang (HTML): lấy bản mới từ mạng, mất mạng thì dùng bản đã lưu.
// - JS, CSS, font, icon (file có mã băm, không đổi): lấy từ bộ nhớ trước, chưa có thì tải và lưu.
// - Ảnh món (Unsplash): lưu sau lần xem đầu tiên.
// - /api/* (chatbot Gemini): không bao giờ lưu.
// Đổi VERSION khi sửa file này để trình duyệt xóa bộ nhớ cũ.
// PRECACHE và BUILD được điền tự động khi build (plugin nutrimate-offline-precache trong vite.config.ts):
// mỗi lần build có danh sách file mới → trình duyệt cài lại service worker và lưu bản mới.

const VERSION = 'nutrimate-v4'
const PRECACHE = []
const BUILD = 'dev'
const SHELL = `${VERSION}-shell-${BUILD}`
const RUNTIME = `${VERSION}-runtime`
const IMAGES = `${VERSION}-images`
const BASE = new URL(self.registration.scope).pathname // '/' trên Vercel

// Cài đặt: lưu sẵn trang + toàn bộ JS, CSS, font, icon của bản build này.
// JS/CSS bắt buộc phải lưu được (lỗi thì lần mở sau cài lại); file khác lưu được bao nhiêu thì lưu.
self.addEventListener('install', (event) => {
  const fresh = (url) => new Request(url, { cache: 'reload' })
  const required = [BASE, ...PRECACHE.filter((f) => /\.(js|css)$/.test(f)).map((f) => BASE + f)]
  const optional = PRECACHE.filter((f) => !/\.(js|css)$/.test(f)).map((f) => BASE + f)
  event.waitUntil(
    caches.open(SHELL)
      .then((cache) => cache.addAll(required.map(fresh))
        .then(() => Promise.all(optional.map((url) => cache.add(fresh(url)).catch(() => undefined)))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== RUNTIME && k !== IMAGES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// Trang gửi danh sách file đã tải ở lần mở đầu (trước khi service worker kịp chạy) để lưu luôn
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'CACHE_URLS' || !Array.isArray(event.data.urls)) return
  event.waitUntil(
    caches.open(RUNTIME).then((cache) =>
      Promise.all(event.data.urls.filter(isCacheable).map((url) => cache.match(url, { ignoreVary: true }).then((hit) => hit || cache.add(url).catch(() => undefined)))),
    ),
  )
})

function isCacheable(url) {
  const u = new URL(url, self.location.href)
  if (u.origin === self.location.origin) return !u.pathname.startsWith('/api/') && !u.pathname.endsWith('/sw.js')
  return u.protocol === 'https:' && /\.(jpe?g|png|webp|avif|gif)$/i.test(u.pathname) || u.hostname === 'images.unsplash.com'
}

// Ảnh món từ trang ngoài (trường "image" trong foods.json là link https): giữ tối đa 600 ảnh
const MAX_IMAGES = 600
async function trimImages(cache) {
  const keys = await cache.keys()
  if (keys.length > MAX_IMAGES) await Promise.all(keys.slice(0, keys.length - MAX_IMAGES).map((k) => cache.delete(k)))
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  // Chatbot và mọi API: luôn đi mạng
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) return

  // Điều hướng trang (kể cả link chia sẻ ?thucdon=…): mạng trước, mất mạng thì trang đã lưu
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) caches.open(SHELL).then((cache) => cache.put(BASE, response.clone()))
          return response
        })
        .catch(() => caches.match(BASE, { cacheName: SHELL, ignoreVary: true }).then((hit) => hit || Response.error())),
    )
    return
  }

  // Ảnh từ trang ngoài (Unsplash, link ảnh món): hiện ngay bản đã lưu (offline vẫn có ảnh),
  // đồng thời tải lại ở nền khi có mạng để link đã sửa / ảnh đã đổi được cập nhật
  if (url.origin !== self.location.origin && request.destination === 'image') {
    event.respondWith(
      caches.open(IMAGES).then(async (cache) => {
        const hit = await cache.match(request, { ignoreVary: true })
        const refresh = fetch(request).then((response) => {
          if (response.ok || response.type === 'opaque') cache.put(request, response.clone()).then(() => trimImages(cache))
          return response
        })
        if (hit) {
          event.waitUntil(refresh.catch(() => undefined))
          return hit
        }
        return refresh.catch(() => Response.error())
      }),
    )
    return
  }

  // File tĩnh cùng địa chỉ (JS, CSS, font, icon): bộ nhớ trước, chưa có thì tải và lưu
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request, { ignoreVary: true }).then((hit) => hit || fetch(request).then((response) => {
        if (response.ok) caches.open(RUNTIME).then((cache) => cache.put(request, response.clone()))
        return response
      })),
    )
  }
})
