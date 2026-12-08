// Trang design system ở khu nội bộ (/internal/design-system/, docs/catoro-ke-hoach-khu-noi-bo.md 5.5): trang Vite riêng, không
// nằm trong app (web lẫn máy tính).
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
// Font theme Cảng biển (Be Vietnam Pro, Lexend): import ở JS như Inter, trình duyệt chỉ tải khi theme đó dùng.
import '@fontsource/be-vietnam-pro/vietnamese-400.css'
import '@fontsource/be-vietnam-pro/latin-400.css'
import '@fontsource/be-vietnam-pro/vietnamese-500.css'
import '@fontsource/be-vietnam-pro/latin-500.css'
import '@fontsource/be-vietnam-pro/vietnamese-600.css'
import '@fontsource/be-vietnam-pro/latin-600.css'
import '@fontsource/be-vietnam-pro/vietnamese-700.css'
import '@fontsource/be-vietnam-pro/latin-700.css'
import '@fontsource/lexend/vietnamese-600.css'
import '@fontsource/lexend/latin-600.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { applyCssVariables } from './theme/tokens'
import './index.css'
import './theme/themes.css'
import useThemeStore, { applyThemeAttribute } from './stores/themeStore'
import DesignSystemApp from './DesignSystemApp'

applyCssVariables()
// Gắn theme đã chọn trước lần vẽ đầu, tránh nháy theme gốc.
applyThemeAttribute(useThemeStore.getState().theme)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <DesignSystemApp />
  </StrictMode>
)
