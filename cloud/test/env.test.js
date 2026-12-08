// Docker compose đọc cloud/.env raw nên giữ dấu nháy: gỡ trước khi máy chủ dịch vụ đọc biến (src/env.js).
import { describe, it, expect } from 'vitest'
import { createRequire } from 'module'

const require = createRequire(import.meta.url)
const { unquote, normalizeEnv } = require('../src/env')

describe('env', () => {
  it('gỡ một cặp nháy cùng loại và khoảng trắng / \\r quanh giá trị', () => {
    expect(unquote('"abc"')).toBe('abc')
    expect(unquote("'abc'")).toBe('abc')
    expect(unquote(' "a b c"\r')).toBe('a b c')
    expect(unquote('abc\r')).toBe('abc')
  })

  it('giữ nguyên khi không bọc nháy hoặc nháy lệch', () => {
    for (const value of ['abc', 'a"b', '"abc', "'abc\"", '"', '']) expect(unquote(value)).toBe(value)
  })

  it('normalizeEnv sửa thẳng trong đối tượng env', () => {
    const env = { VESSEL_API_ENC_KEY: '"k=="', VESSEL_LOOKUP_PROVIDER: 'legacy_proxy' }
    normalizeEnv(env)
    expect(env).toEqual({ VESSEL_API_ENC_KEY: 'k==', VESSEL_LOOKUP_PROVIDER: 'legacy_proxy' })
  })
})
