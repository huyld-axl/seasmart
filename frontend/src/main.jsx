import './devAuth'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { applyCssVariables } from './theme/tokens'
import './index.css'
import './theme/themes.css'
import useThemeStore, { applyThemeAttribute } from './stores/themeStore'
import App from './App.jsx'

applyCssVariables()
// Gắn theme đã chọn trước lần vẽ đầu, tránh nháy theme gốc.
applyThemeAttribute(useThemeStore.getState().theme)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)
