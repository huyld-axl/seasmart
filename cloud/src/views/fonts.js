// Font Be Vietnam Pro cho trang của máy chủ dịch vụ, cùng font với app. Tệp font do frontend phục vụ ở /fonts/harbor/
// (cùng tên miền với /account trên stg và prod; CSP cho phép font-src 'self'). Máy dev không có tệp thì về font hệ thống.
const RANGES = {
  vietnamese: 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB',
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
}

const FONT_CSS = [400, 500, 600, 700]
  .flatMap((weight) => Object.entries(RANGES).map(([subset, range]) =>
    `@font-face{font-family:'Be Vietnam Pro';font-style:normal;font-display:swap;font-weight:${weight};src:url(/fonts/harbor/be-vietnam-pro-${subset}-${weight}-normal.woff2) format('woff2');unicode-range:${range}}`))
  .join('\n')

module.exports = FONT_CSS
