// Nguồn token DUY NHẤT của Catoro: Ant Design (ConfigProvider) và CSS (biến --*) cùng đọc từ đây.
// Giá trị theo skill ui-ux (references/tokens.css, budgets.md), chỉ thay màu nhấn và font.
// ĐỔI THƯƠNG HIỆU: màu nhấn ở `primary` (kéo theo primaryHover, primaryLight, ringFocus), font ở `fontFamily`.

export const COLORS = {
  // Màu nhấn navy của dự án. Chỉ ở nút chính, link, control đang chọn (M4).
  primary: '#003366',
  primaryHover: '#1a4775', // lệch về phía nền một bậc
  primaryForeground: '#ffffff',
  primaryLight: 'rgba(0, 51, 102, 0.06)',

  background: '#f4f4f6', // nền trang, xám nhạt
  surface: '#ffffff', // nền card, ô nhập, header, sidebar
  foreground: '#2c2c2c', // chữ chính
  muted: '#707070', // chữ phụ, nhãn, placeholder. 4.95:1 trên surface, 4.51:1 trên background

  // Hai token viền (M14): đường tóc của card và vạch chia; viền ô nhập, nút viền, đường kẻ khung app.
  // Chủ dự án chốt lại 13/10/2026 (luật chốt #19): bản cũ #f7f7f8 / #eaeaea làm khung danh sách mờ, không rõ ranh giới.
  border: '#e5e6ea', // 1.25:1 trên surface
  borderStrong: '#d3d5db', // 1.47:1 trên surface

  secondary: '#e7e8ec', // mục đang chọn (sidebar, tab, trang), nút phụ
  secondaryHover: '#dbdce2',
  itemHover: '#f4f4f6', // rê mục sidebar, dòng danh sách, dòng bảng
  surfaceHover: '#f8f8fa', // rê card chọn
  tableHeader: '#e9eef5', // nền dòng tiêu đề mọi bảng: xanh nhạt, chữ navy, vạch navy dưới (chốt 20/10/2026)
  buttonHover: '#f1f1f3', // rê nút viền: chỉ đổi nền (luật chốt #5)

  ringFocus: 'rgba(0, 51, 102, 0.1)',
  borderFocus: '#003366',

  // Bốn tông trạng thái (M7). Chữ trên nền nhạt đều ≥ 4.5:1.
  neutral: '#52525c',
  neutralBg: '#f4f4f5',
  success: '#007a55',
  successBg: '#ecfdf5',
  warning: '#bb4d00',
  warningBg: '#fffbeb',
  warningBorder: '#fee685',
  errorStrong: '#c10007',
  errorBg: '#fef2f2',
  errorBorder: '#ffc9c9',
  error: '#fb2c36', // chỉ cho viền ô nhập lỗi, không cho chữ
  errorText: '#e7000b', // câu lỗi dưới ô

  // Nút nguy hiểm: nền đỏ mờ, chữ đỏ đậm, luôn hiện (luật chốt #2).
  danger: '#c70036',
  dangerBg: 'rgba(255, 32, 86, 0.1)',
  dangerBgHover: 'rgba(255, 32, 86, 0.15)',
}

export const FONT_FAMILY = "'Twemoji Country Flags', 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"

// Bo góc theo chiều cao (F1, luật chốt #10): dưới 40px là 8, từ 40px là 12, card và modal 16.
export const RADIUS = { sm: 8, md: 12, lg: 16, full: 9999 }

// Bóng chỉ cho lớp nổi (M15).
export const ELEVATION = {
  popover: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
  modal: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
}

// Theme "Cảng biển": phong cách trang giới thiệu (catoro-ldp, src/styles/global.css): cam làm màu nhấn, chữ navy đậm,
// nền xanh xám nhạt, thẻ trắng bo 20px có bóng mờ, sidebar navy, nút bo tròn hẳn. Font Be Vietnam Pro (chữ) và Lexend (tiêu đề).
// Chỉ ghi token khác bản gốc; phần còn lại (trạng thái, nút nguy hiểm…) dùng chung.
// Cam của trang giới thiệu là #d9640b (chữ trắng 3,6:1); trong app nút nhỏ và link chữ thường nên hạ một bậc cho đủ 4,4:1.
export const HARBOR_COLORS = {
  primary: '#c4580a',
  primaryHover: '#a94b08',
  primaryForeground: '#ffffff',
  primaryLight: 'rgba(217, 100, 11, 0.08)',

  background: '#f3f6f9',
  surface: '#ffffff',
  foreground: '#14284b', // navy đậm của trang giới thiệu
  muted: '#4b5e78', // 6,4:1 trên trắng

  border: '#d3dce7', // đậm hơn bản gốc một bậc: nền trang xanh nhạt làm vạch mảnh dễ chìm
  borderStrong: '#b6c3d2',

  secondary: '#e4ecf4', // mục đang chọn, nút phụ: xanh xám nhạt (cam để dành cho nút chính và sidebar)
  secondaryHover: '#d8e3ee',
  itemHover: '#eef3f8',
  surfaceHover: '#f6f9fc',
  tableHeader: '#eaf0f5',
  buttonHover: '#eef3f8',

  ringFocus: 'rgba(217, 100, 11, 0.16)',
  borderFocus: '#d9640b',
}

export const HARBOR_FONT_FAMILY = "'Twemoji Country Flags', 'Be Vietnam Pro', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
export const HARBOR_HEADING_FONT = "'Lexend', 'Be Vietnam Pro', ui-sans-serif, system-ui, sans-serif"

// Các theme người dùng chọn được (Cài đặt > Giao diện). `key` ghi vào <html data-theme> và localStorage (stores/themeStore.js).
// `extra`: giá trị chỉ CSS dùng (bóng thẻ, sidebar, chữ và vạch dòng tiêu đề bảng, nền đầu khối).
export const THEMES = {
  classic: {
    key: 'classic',
    label: 'Xám tối giản',
    description: 'Giao diện quen thuộc: nền xám nhạt, màu nhấn navy.',
    colors: COLORS,
    fontFamily: FONT_FAMILY,
    headingFont: FONT_FAMILY,
    radius: RADIUS,
    pill: false,
    extra: {
      cardShadow: 'none',
      siderBg: COLORS.surface,
      tableHeaderText: COLORS.primary,
      panelHeadBg: 'color-mix(in srgb, var(--primary) 14%, var(--surface))',
    },
  },
  harbor: {
    key: 'harbor',
    label: 'Cảng biển',
    description: 'Giống trang giới thiệu Catoro: cam và navy, thẻ trắng bo tròn, sidebar navy.',
    colors: { ...COLORS, ...HARBOR_COLORS },
    fontFamily: HARBOR_FONT_FAMILY,
    headingFont: HARBOR_HEADING_FONT,
    radius: { ...RADIUS, lg: 20 },
    pill: true, // nút bo tròn hẳn như nút của trang giới thiệu
    extra: {
      cardShadow: '0 14px 36px -8px rgb(20 41 74 / 0.08)',
      siderBg: '#0a2547',
      tableHeaderText: '#14284b',
      panelHeadBg: '#eaf0f5',
    },
  },
}
export const DEFAULT_THEME = 'harbor' // chủ dự án chốt 08/12/2026: theme Cảng biển là mặc định
export const themeOf = (key) => THEMES[key] || THEMES[DEFAULT_THEME]

// Biến CSS sinh từ cùng bộ trên, gắn vào :root lúc khởi động (main.jsx). Theme gốc ở :root, theme khác ở
// :root[data-theme='<key>'] chỉ ghi biến khác gốc; đổi theme chỉ là đổi thuộc tính data-theme của <html>.
const toKebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

function themeVariables(theme) {
  const vars = {}
  for (const [name, value] of Object.entries(theme.colors)) vars[`--${toKebab(name)}`] = value
  vars['--app-font'] = theme.fontFamily
  vars['--heading-font'] = theme.headingFont
  for (const [name, value] of Object.entries(theme.radius)) vars[`--radius-${name}`] = `${value}px`
  vars['--elevation-popover'] = ELEVATION.popover
  vars['--elevation-modal'] = ELEVATION.modal
  for (const [name, value] of Object.entries(theme.extra)) vars[`--${toKebab(name)}`] = value
  return vars
}

const cssBlock = (selector, entries) => `${selector} {\n  ${entries.map(([name, value]) => `${name}: ${value};`).join('\n  ')}\n}`

export function buildCssVariables() {
  const base = themeVariables(THEMES[DEFAULT_THEME])
  const blocks = [cssBlock(':root', Object.entries(base))]
  for (const theme of Object.values(THEMES)) {
    if (theme.key === DEFAULT_THEME) continue
    const diff = Object.entries(themeVariables(theme)).filter(([name, value]) => base[name] !== value)
    blocks.push(cssBlock(`:root[data-theme='${theme.key}']`, diff))
  }
  return blocks.join('\n')
}

export function applyCssVariables() {
  const style = document.createElement('style')
  style.dataset.catoroTokens = ''
  style.textContent = buildCssVariables()
  document.head.prepend(style)
}

// Theme Ant Design: giữ tên token của AntD, trỏ giá trị về bộ token của theme đang chọn.
export function makeAntTheme(themeKey = DEFAULT_THEME) {
  const theme = themeOf(themeKey)
  const c = theme.colors
  const r = theme.radius
  // Chữ mục chưa chọn (menu, tab): chữ chính mờ 30%.
  const dimText = theme.key === 'classic' ? 'rgba(44, 44, 44, 0.7)' : 'rgba(20, 40, 75, 0.72)'
  const pill = theme.pill ? { borderRadius: 9999, borderRadiusSM: 9999, borderRadiusLG: 9999 } : {}
  return {
    token: {
      colorPrimary: c.primary,
      colorLink: c.primary,
      colorLinkHover: c.primaryHover,
      colorSuccess: c.success,
      colorWarning: c.warning,
      colorError: c.errorStrong,
      colorInfo: c.primary,
      colorText: c.foreground,
      colorTextSecondary: c.muted,
      colorTextTertiary: c.muted,
      colorTextDescription: c.muted,
      colorTextPlaceholder: c.muted,
      colorTextDisabled: '#a1a1aa',
      colorBgLayout: c.background,
      colorBgContainer: c.surface,
      colorBgElevated: c.surface,
      colorBorder: c.borderStrong,
      colorBorderSecondary: c.border,
      colorSplit: c.border,
      colorFillTertiary: c.itemHover,
      colorFillSecondary: c.secondary,
      controlItemBgHover: c.itemHover,
      controlItemBgActive: c.secondary,
      controlItemBgActiveHover: c.secondaryHover,
      controlOutline: c.ringFocus,
      controlOutlineWidth: 2,
      borderRadius: r.md,
      borderRadiusSM: r.sm,
      borderRadiusXS: 6,
      borderRadiusLG: r.lg,
      controlHeight: 40,
      controlHeightSM: 32,
      controlHeightLG: 48,
      fontFamily: theme.fontFamily,
      fontSize: 14,
      boxShadow: ELEVATION.popover,
      boxShadowSecondary: ELEVATION.popover,
      boxShadowTertiary: 'none',
      motionDurationMid: '0.2s',
      wireframe: false,
    },
    components: {
      Button: {
        ...pill,
        primaryShadow: 'none',
        defaultShadow: 'none',
        dangerShadow: 'none',
        fontWeight: 500,
        paddingInline: 16,
        defaultHoverBg: c.buttonHover,
        defaultHoverBorderColor: c.borderStrong,
        defaultHoverColor: c.foreground,
        defaultActiveBg: c.secondary,
        defaultActiveBorderColor: c.borderStrong,
        defaultActiveColor: c.foreground,
        textHoverBg: 'rgba(44, 44, 44, 0.05)',
        textTextColor: c.muted, // nút mờ (ghost): chữ phụ, rê vào mới đậm (button.md)
        textTextHoverColor: c.foreground,
      },
      Input: { activeShadow: `0 0 0 2px ${c.ringFocus}`, hoverBorderColor: c.borderStrong, paddingInline: 16 },
      InputNumber: { activeShadow: `0 0 0 2px ${c.ringFocus}`, hoverBorderColor: c.borderStrong },
      Select: { activeOutlineColor: c.ringFocus, hoverBorderColor: c.borderStrong, optionSelectedBg: c.secondary },
      DatePicker: { activeShadow: `0 0 0 2px ${c.ringFocus}`, hoverBorderColor: c.borderStrong },
      Card: { headerFontSize: 16, bodyPadding: 20, headerPadding: 20 },
      Modal: { titleFontSize: 18, contentBg: c.surface, headerBg: c.surface },
      Menu: {
        itemHeight: 40,
        itemBorderRadius: r.md,
        itemColor: dimText,
        itemHoverColor: c.foreground,
        itemHoverBg: c.itemHover,
        itemSelectedBg: c.secondary,
        itemSelectedColor: c.foreground,
        itemActiveBg: c.secondary,
        itemMarginInline: 12,
        iconSize: 16,
      },
      Layout: { bodyBg: c.background, headerBg: c.surface, siderBg: c.surface, headerHeight: 56, headerPadding: '0 24px' },
      Tabs: { inkBarColor: c.foreground, itemSelectedColor: c.foreground, itemHoverColor: c.foreground, itemColor: dimText },
      Pagination: { itemActiveBg: c.secondary, itemSize: 36 },
      Table: { headerBg: c.tableHeader, headerColor: theme.extra.tableHeaderText, rowHoverBg: c.itemHover, borderColor: c.border, headerSplitColor: 'transparent' },
      Tag: { defaultBg: c.neutralBg, defaultColor: c.neutral },
      Descriptions: { labelColor: c.muted },
      Tooltip: { colorBgSpotlight: c.foreground },
    },
  }
}

export const antTheme = makeAntTheme(DEFAULT_THEME)

// Theme ở điện thoại (< 640px, docs/catoro-ke-hoach-responsive-mobile.md mục 4.2): ô nhập, ô chọn, ô ngày, ô số cao 44px
// và chữ gõ 16px (dưới 16px Safari iOS tự phóng to cả trang khi chạm vào ô). Nút giữ 40px. Desktop dùng antTheme.
const PHONE_FIELD = { controlHeight: 44, fontSize: 16 }
export function makeAntThemePhone(themeKey = DEFAULT_THEME) {
  const base = makeAntTheme(themeKey)
  const phoneField = (name) => ({ ...base.components[name], ...PHONE_FIELD })
  return {
    ...base,
    components: {
      ...base.components,
      Input: phoneField('Input'),
      InputNumber: phoneField('InputNumber'),
      // Select tính khoảng đệm theo chữ 14px; dòng 22px (16 × 1,375) để ô vẫn đúng 44px (cỡ nhỏ 32px).
      Select: { ...phoneField('Select'), lineHeight: 1.375 },
      DatePicker: phoneField('DatePicker'),
      Cascader: phoneField('Cascader'),
      Mentions: phoneField('Mentions'),
    },
  }
}

export const antThemePhone = makeAntThemePhone(DEFAULT_THEME)
