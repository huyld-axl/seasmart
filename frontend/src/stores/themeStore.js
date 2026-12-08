import { create } from 'zustand'
import { DEFAULT_THEME, THEMES } from '../theme/tokens'

// Theme giao diện (Cài đặt > Giao diện), nhớ theo trình duyệt / máy. Gắn vào <html data-theme>, biến CSS của theme
// nằm ở :root[data-theme=…] (theme/tokens.js) nên đổi theme không cần tải lại trang.
const STORAGE_KEY = 'catoro.theme'

function readStoredTheme() {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return THEMES[value] ? value : DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

export function applyThemeAttribute(theme) {
  document.documentElement.dataset.theme = theme
}

const useThemeStore = create((set) => ({
  theme: readStoredTheme(),
  setTheme: (theme) => {
    if (!THEMES[theme]) return
    try {
      localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      // Trình duyệt chặn lưu (chế độ riêng tư): vẫn đổi cho phiên này.
    }
    applyThemeAttribute(theme)
    set({ theme })
  },
}))

export default useThemeStore
