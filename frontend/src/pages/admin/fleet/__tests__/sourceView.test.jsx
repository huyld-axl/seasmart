import { describe, expect, it } from 'vitest'
import { sourceSections } from '../sourceView'

const labelsOf = (section) => [
  ...(section.fields || []).map((field) => field[0]),
  ...(section.items?.[0]?.fields || []).map((field) => field[0]),
]

describe('khối Thông tin nguồn ngoài', () => {
  it('chưa tra (null): vẫn đủ khối và đủ trường, ô trống', () => {
    const sections = sourceSections(null, { photo: 'ảnh' })
    expect(sections.map((section) => section.title)).toEqual([
      'Ảnh tàu', 'Chuyến đang chạy', 'Tàu chị em', 'Chủ tàu và quản lý', 'Lịch sử chủ tàu và quản lý', 'Lịch sử tên và cờ', 'Giữ tàu, trừng phạt, danh sách đen', 'Hồ sơ đăng kiểm',
    ])
    const byKey = Object.fromEntries(sections.map((section) => [section.key, section]))
    expect(labelsOf(byKey['src-voyage'])).toEqual(['Hành trình', 'Rời cảng', 'Dự kiến đến (ETA)', 'Cập nhật vị trí', 'Tốc độ', 'Hướng đi', 'Mớn nước hiện tại'])
    expect(byKey['src-voyage'].fields.every((field) => field[1] === null)).toBe(true)
    expect(labelsOf(byKey['src-sisters'])).toEqual(['Tên tàu', 'IMO', 'MMSI', 'Loại tàu', 'Trong Catoro'])
    expect(byKey['src-sisters']).toMatchObject({ countLabel: '0 tàu', keepEmpty: true })
    expect(byKey['src-sisters'].items[0].fields.every((field) => field[1] === null)).toBe(true)
    expect(byKey['src-records'].items.map((item) => item.fields)).toEqual([
      [['Loại', 'Giữ tàu'], ['Nội dung', null]],
      [['Loại', 'Trừng phạt'], ['Nội dung', null]],
      [['Loại', 'Danh sách đen'], ['Nội dung', null]],
    ])
    expect(byKey['src-register'].fields).toEqual([['Hồ sơ đăng kiểm', null, 12]])
  })
  it('có dữ liệu: đếm đúng, không còn dòng "Chưa có"', () => {
    const data = { found: true, sisters: [{ imo: '9619919', name: 'MAJESTIC MAERSK', mmsi: null, type: 'CONTAINER SHIP', vessel_id: null }], records: { detentions: [[['port', 'Rotterdam'], ['WeirdKey', 'x'], ['', 'y']]] } }
    const byKey = Object.fromEntries(sourceSections(data).map((section) => [section.key, section]))
    expect(byKey['src-sisters'].countLabel).toBe('1 tàu')
    expect(byKey['src-sisters'].items).toHaveLength(1)
    expect(byKey['src-records'].items[0].fields).toEqual([['Loại', 'Giữ tàu'], ['Cảng', 'Rotterdam'], ['WeirdKey', 'x'], ['Nội dung', 'y']])
    expect(byKey).not.toHaveProperty('src-photo')
  })
})
