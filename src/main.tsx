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

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
