import { describe, expect, it } from 'vitest'
import { cardLayout } from '../cccdImage'

describe('cardLayout', () => {
  it('xếp mặt trước trên, mặt sau dưới, cùng chiều rộng', () => {
    const out = cardLayout([{ width: 1000, height: 630 }, { width: 2000, height: 1260 }])
    expect(out.width).toBe(1600)
    expect(out.sides[0]).toEqual({ y: 0, width: 1600, height: 1008 })
    expect(out.sides[1]).toEqual({ y: 1032, width: 1600, height: 1008 })
    expect(out.height).toBe(2040)
  })

  it('ảnh nhỏ không phóng quá ảnh lớn nhất', () => {
    const out = cardLayout([{ width: 800, height: 500 }, { width: 600, height: 400 }])
    expect(out.width).toBe(800)
    expect(out.sides[1].height).toBe(533)
  })
})
