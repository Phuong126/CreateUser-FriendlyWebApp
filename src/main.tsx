import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
// Font đóng gói cùng app (không tải từ Google Fonts) để dùng được khi offline
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import '@fontsource/be-vietnam-pro/800.css'
import './index.css'
import { registerOffline } from './pwa'

registerOffline()

// Link ảnh món hỏng (trang ảnh xóa file, mất mạng chưa lưu…): thay bằng ảnh minh họa, không để ô trống
const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1636044992119-be0892f9de94?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=85&w=800'
document.addEventListener('error', (event) => {
  const img = event.target
  if (!(img instanceof HTMLImageElement) || img.dataset.fallback || !/^https?:/.test(img.currentSrc || img.src)) return
  img.dataset.fallback = '1'
  img.src = FALLBACK_IMAGE
}, true)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
