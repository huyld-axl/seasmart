import { describe, expect, it } from 'vitest'
import { COLORS, DEFAULT_THEME, THEMES, buildCssVariables, makeAntTheme, makeAntThemePhone, themeOf } from '../tokens'

describe('theme tokens', () => {
  it('theme mặc định Cảng biển nằm ở :root', () => {
    const css = buildCssVariables()
    expect(DEFAULT_THEME).toBe('harbor')
    expect(css).toMatch(/:root \{[^}]*--primary: #c4580a;/)
  })

  it('theme Xám tối giản chỉ ghi biến khác mặc định dưới data-theme', () => {
    const css = buildCssVariables()
    const classic = css.slice(css.indexOf(":root[data-theme='classic']"))
    expect(classic).toContain('--primary: #003366;')
    expect(classic).toContain('--sider-bg: #ffffff;')
    expect(classic).not.toContain('--success:')
  })

  it('theme antd theo từng theme, điện thoại giữ ô nhập 44px', () => {
    expect(makeAntTheme('classic').token.colorPrimary).toBe(COLORS.primary)
    expect(makeAntTheme('harbor').token.colorPrimary).toBe(THEMES.harbor.colors.primary)
    expect(makeAntTheme('harbor').components.Button.borderRadius).toBe(9999)
    expect(makeAntTheme('classic').components.Button.borderRadius).toBeUndefined()
    expect(makeAntThemePhone('harbor').components.Input.controlHeight).toBe(44)
  })

  it('theme lạ rơi về theme gốc', () => {
    expect(themeOf('khong-co').key).toBe('harbor')
  })
})
