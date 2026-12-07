import { describe, expect, it } from 'vitest'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const { classify, fieldsOf, unhandled, TOP_MAPPED } = require('../coverage')
const { mapProposal } = require('../map')

describe('phân loại trường của nguồn tra IMO', () => {
  it('xếp đúng nhóm', () => {
    expect(classify('data.mmsi')).toBe('mapped')
    expect(classify('data.brand_new')).toBe('unknown')
    expect(classify('shipinfo.teu')).toBe('mapped')
    expect(classify('shipinfo.sisters')).toBe('shown')
    expect(classify('shipinfo.devs')).toBe('ignored')
    expect(classify('shipinfo.grain')).toBe('mapped')
    expect(classify('shipinfo.stern_thruster')).toBe('mapped')
    expect(classify('shipinfo.something_new')).toBe('unknown')
    expect(classify('metadata.hifleet_detail')).toBe('pending')
    expect(classify('metadata._crawled_at')).toBe('ignored')
  })
  it('chỉ báo trường có dữ liệu mà chưa đọc: trường lạ, hifleet trả được', () => {
    const raw = {
      name: 'X', mmsi: null, brand_new: 'có', empty_new: null,
      metadata: { _sources: { shipinfo: true }, hifleet_list: { ships: [1] }, hifleet_detail: null, shipinfo: { grain: 12000, ore: null, teu: 5, sanctions: [], wow: [] } },
    }
    expect(unhandled(raw).map((field) => field.path).sort()).toEqual(['data.brand_new', 'metadata.hifleet_list'])
    expect(fieldsOf(raw).find((field) => field.path === 'shipinfo.wow')).toMatchObject({ status: 'unknown', filled: false })
  })
  it('mọi trường đánh dấu "đã vào cột" ở phần chính đều được map.js đọc', () => {
    const raw = Object.fromEntries(TOP_MAPPED.map((key) => [key, null]))
    expect(() => mapProposal(raw, {})).not.toThrow()
  })
})
