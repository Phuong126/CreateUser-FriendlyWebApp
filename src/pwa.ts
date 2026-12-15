// Chạy offline (PWA): đăng ký service worker public/sw.js sau khi trang tải xong.
// Bỏ qua khi đang chạy thử (pnpm dev) và trong khung xem trước của Figma Make.

const inFigma = /(^|\.)figma\.(site|com)$|figmaiframepreview/.test(location.hostname)

export function registerOffline() {
  if (!import.meta.env.PROD || inFigma || !('serviceWorker' in navigator)) return
  window.addEventListener('load', async () => {
    try {
      const base = import.meta.env.BASE_URL
      const registration = await navigator.serviceWorker.register(`${base}sw.js`, { scope: base })
      await navigator.serviceWorker.ready
      // Lần mở đầu: các file đã tải trước khi service worker chạy → gửi để lưu luôn
      const sendLoaded = () => registration.active?.postMessage({
        type: 'CACHE_URLS',
        urls: [location.origin + base, ...performance.getEntriesByType('resource').map((e) => e.name), ...[...document.images].map((img) => img.src)],
      })
      sendLoaded()
      // Tải trước bộ hiểu câu (nlp.js) để trợ lý vẫn trả lời được khi mất mạng
      await import('./logic/assistant').catch(() => undefined)
      setTimeout(sendLoaded, 1500)
    } catch {
      /* trình duyệt không cho dùng service worker: web vẫn chạy bình thường khi có mạng */
    }
  })
}
