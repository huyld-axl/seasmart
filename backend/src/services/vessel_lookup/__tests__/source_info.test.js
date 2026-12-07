import { describe, expect, it } from 'vitest'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const { sourceInfo } = require('../source_info')

const raw = {
  imo_number: 9619907,
  metadata: { shipinfo: {
    pics: [{ url: 'http://insecure.example/a.jpg' }, { url: 'https://static.vesselfinder.net/ship-photo/9619907/1', author: null }],
    eta: { dep: 1795673460, eta: 1796328000, rep: 1795973804, dest: 'NINGBO > TANJONG PELEPAS', speed: 12.1, course: 212, draught: 15.4 },
    sisters: [{ imo: '9619907', name: 'SELF' }, { imo: '9619919', mmsi: '219018501', name: 'MAJESTIC MAERSK', type: 'CONTAINER SHIP' }],
    owners: [{ name: 'MAERSK A/S', role: 0 }, { name: '', role: 1 }],
    h_owners: [{ dt: 1372712400, role: 0, owner: 'MOLLER-MAERSK A/S' }, { dt: 1422828000, role: 0, owner: 'MAERSK A/S' }],
    h_names: [{ dt: 1370034000, sn: 'MAERSK MC-KINNEY MOLLER' }],
    h_flags: [{ dt: 1370034000, flag: 'DK' }],
    detentions: [{ port: 'Rotterdam', date: '2020-01-01', deficiencies: 3, extra: null }],
    sanctions: ['OFAC'],
    black_list: [],
    reg_parsed: { 'General Data::Flag': 'Denmark', 'Milestone Dates::Launch Date': '24-Feb-2013', 'General Data::Services': '', Lone: 'x' },
  } },
}

describe('sourceInfo', () => {
  const out = sourceInfo(raw)
  it('ảnh: chỉ nhận link https', () => {
    expect(out.photo).toEqual({ url: 'https://static.vesselfinder.net/ship-photo/9619907/1', author: null, link: null })
  })
  it('chuyến đang chạy: đổi giây sang giờ ISO', () => {
    expect(out.voyage).toMatchObject({ destination: 'NINGBO > TANJONG PELEPAS', eta_at: new Date(1796328000 * 1000).toISOString(), speed: 12.1, draught: 15.4 })
  })
  it('tàu chị em bỏ chính tàu này; chủ tàu bỏ dòng trống; lịch sử mới nhất trước', () => {
    expect(out.sisters).toEqual([{ imo: '9619919', mmsi: '219018501', name: 'MAJESTIC MAERSK', type: 'CONTAINER SHIP' }])
    expect(out.owners).toEqual([{ name: 'MAERSK A/S', role: 0 }])
    expect(out.owner_history.map((item) => item.name)).toEqual(['MAERSK A/S', 'MOLLER-MAERSK A/S'])
    expect(out.flag_history).toEqual([{ code: 'DK', since: new Date(1370034000 * 1000).toISOString() }])
  })
  it('giữ tàu, trừng phạt: hiện được mọi dạng, bỏ ô trống', () => {
    expect(out.records.detentions).toEqual([[['port', 'Rotterdam'], ['date', '2020-01-01'], ['deficiencies', '3']]])
    expect(out.records.sanctions).toEqual([[['', 'OFAC']]])
    expect(out.records.black_list).toEqual([])
  })
  it('hồ sơ đăng kiểm gom theo mục, bỏ dòng rỗng', () => {
    expect(out.register).toEqual([
      { section: 'General Data', fields: [['Flag', 'Denmark']] },
      { section: 'Milestone Dates', fields: [['Launch Date', '24-Feb-2013']] },
      { section: 'Khác', fields: [['Lone', 'x']] },
    ])
  })
  it('bản thô thiếu metadata vẫn chạy', () => {
    expect(sourceInfo({ name: 'X' })).toMatchObject({ photo: null, voyage: null, sisters: [], register: [] })
  })
})
