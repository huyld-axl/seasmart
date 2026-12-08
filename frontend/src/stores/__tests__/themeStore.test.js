import { beforeEach, describe, expect, it } from 'vitest'
import useThemeStore from '../themeStore'

describe('themeStore', () => {
  beforeEach(() => {
    localStorage.clear()
    useThemeStore.setState({ theme: 'classic' })
  })

  it('đổi theme thì gắn data-theme và nhớ vào localStorage', () => {
    useThemeStore.getState().setTheme('harbor')
    expect(useThemeStore.getState().theme).toBe('harbor')
    expect(document.documentElement.dataset.theme).toBe('harbor')
    expect(localStorage.getItem('catoro.theme')).toBe('harbor')
  })

  it('bỏ qua theme không có', () => {
    useThemeStore.getState().setTheme('khong-co')
    expect(useThemeStore.getState().theme).toBe('classic')
  })
})
