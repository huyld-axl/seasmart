import { Card } from 'antd'
import ChoiceCardGroup from '../../../components/ds/ChoiceCardGroup'
import useThemeStore from '../../../stores/themeStore'
import { THEMES } from '../../../theme/tokens'
import './settings.css'

// Dải màu xem trước của một theme: nền, sidebar, màu nhấn, chữ.
function Swatches({ theme }) {
  const c = theme.colors
  const colors = [theme.extra.siderBg, c.primary, c.foreground, c.background]
  return (
    <span className="theme-swatches" aria-hidden="true">
      {colors.map((color, index) => (
        <span key={index} style={{ background: color }} />
      ))}
    </span>
  )
}

// Cài đặt > Giao diện: chọn theme, áp dụng ngay, nhớ theo trình duyệt / máy này.
export default function ThemeSettingsCard() {
  const theme = useThemeStore((state) => state.theme)
  const setTheme = useThemeStore((state) => state.setTheme)
  const options = Object.values(THEMES).map((item) => ({
    value: item.key,
    title: item.label,
    description: (
      <>
        <Swatches theme={item} />
        {item.description}
      </>
    ),
  }))
  return (
    <Card title="Giao diện">
      <ChoiceCardGroup
        name="theme"
        legend="Kiểu giao diện"
        columns={2}
        options={options}
        value={theme}
        onChange={setTheme}
      />
      <div className="theme-note">Đổi là áp dụng ngay, chỉ trên trình duyệt / máy này.</div>
    </Card>
  )
}
