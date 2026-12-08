import { describe, expect, it } from 'vitest'
import { COLORS, DEFAULT_THEME, THEMES, buildCssVariables, makeAntTheme, makeAntThemePhone, themeOf } from '../tokens'

describe('theme tokens', () => {
  it('theme gốc giữ nguyên màu nhấn navy ở :root', () => {
    const css = buildCssVariables()
    expect(DEFAULT_THEME).toBe('classic')
    expect(css).toMatch(/:root \{[^}]*--primary: #003366;/)
  })

  it('theme Cảng biển chỉ ghi biến khác gốc dưới data-theme', () => {
    const css = buildCssVariables()
    const harbor = css.slice(css.indexOf(":root[data-theme='harbor']"))
    expect(harbor).toContain('--primary: #c4580a;')
    expect(harbor).toContain('--sider-bg: #0a2547;')
    expect(harbor).not.toContain('--success:')
  })

  it('theme antd theo từng theme, điện thoại giữ ô nhập 44px', () => {
    expect(makeAntTheme('classic').token.colorPrimary).toBe(COLORS.primary)
    expect(makeAntTheme('harbor').token.colorPrimary).toBe(THEMES.harbor.colors.primary)
    expect(makeAntTheme('harbor').components.Button.borderRadius).toBe(9999)
    expect(makeAntTheme('classic').components.Button.borderRadius).toBeUndefined()
    expect(makeAntThemePhone('harbor').components.Input.controlHeight).toBe(44)
  })

  it('theme lạ rơi về theme gốc', () => {
    expect(themeOf('khong-co').key).toBe('classic')
  })
})
