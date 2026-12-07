import { describe, it, expect } from 'vitest'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const { fleetService, pickAllowed, VESSEL_COLUMNS, OWNER_COLUMNS } = require('../fleet.service')

// Pool giả: trả về hàng theo đoạn SQL khớp đầu tiên, ghi lại mọi câu đã chạy.
function fakePool(routes) {
  const calls = []
  return {
    calls,
    async query(sql, params = []) {
      calls.push({ sql, params })
      const hit = routes.find(([needle]) => sql.includes(needle))
      return hit ? hit[1](sql, params) : [[]]
    },
  }
}
const count = (n) => [[{ n }]]

describe('fleet.service', () => {
  it('cột ghi được gồm đủ trường mới của tàu và đối tác', () => {
    for (const key of ['call_sign', 'status', 'class_status', 'dp_class', 'engine_power_kw', 'engine_type', 'passenger_capacity', 'crew_capacity', 'has_boiler', 'has_refrigeration', 'port_of_registry_id']) {
      expect(VESSEL_COLUMNS).toContain(key)
    }
    for (const key of ['tax_id', 'phone', 'fax', 'email', 'website', 'is_active']) expect(OWNER_COLUMNS).toContain(key)
  })

  it('mọi trường Lấy thông minh đề xuất đều có cột ghi được', () => {
    const { mapProposal } = require('../vessel_lookup/map')
    const { proposal } = mapProposal({
      name: 'A', imo_number: '9747613', mmsi: '538006748', call_sign: 'ABC1', inmarsat_number: '1', year_built: 2010, class_society: 'NK', lifecycle_status: 'In Service',
      class_status: 'In Class', class_number: '1', class_notation: '1', solas_category: '1', trade_area: '1', shipyard: '1', hull_number: '1',
      delivery_date: '2010-01-01', last_dry_dock: '2020-01-01', next_dry_dock: '2025-01-01', gross_tonnage: 1, deadweight: 1, passenger_capacity: 1, crew_capacity: 1,
      engine_power_kw: 1, engine_type: '1', engine_maker: '1', engine_model: '1', engine_rpm: 1, propulsion_type: '1', aux_engine_count: 1, aux_engine_power_kw: 1,
      thruster_power_kw: 1, voltage_system: '1', estimated_value: 1, scrubber: 'Installed', dp_class: 'DP1', has_boiler: true, has_refrigeration: true, manager_name: '1',
      metadata: { shipinfo: { home_port: 'P', official_number: '1', other_engine: '1', teu: 1, speed: 1, ice_class: '1', ship_design: '1', tonnage: { nrt: 1 }, dimensions: { length_overall: 1, breadth: 1, depth: 1, draft: 1 }, ex_names: 'B' } },
    }, { ports: [{ id: 1, name: 'P', country_id: null }] })
    expect(Object.keys(proposal).length).toBeGreaterThan(45)
    for (const key of Object.keys(proposal)) expect(VESSEL_COLUMNS).toContain(key)
  })

  it('pickAllowed bỏ cột lạ và đổi chuỗi rỗng thành null', () => {
    expect(pickAllowed({ vessel_name: 'A', call_sign: '', id: 9, deleted_at: 'x' }, VESSEL_COLUMNS)).toEqual({ vessel_name: 'A', call_sign: null })
  })

  it('không xoá tàu đang được dùng, báo 409', async () => {
    const pool = fakePool([
      ['FROM voyage', () => count(1)],
      ['FROM seafarer_document', () => count(0)],
    ])
    await expect(fleetService.softDelete(pool, 'vessel', 5)).rejects.toMatchObject({ statusCode: 409 })
    expect(pool.calls.some((call) => call.sql.startsWith('UPDATE'))).toBe(false)
  })

  it('xoá mềm tàu chưa ai dùng', async () => {
    const pool = fakePool([
      ['FROM voyage', () => count(0)],
      ['FROM seafarer_document', () => count(0)],
      ['UPDATE "vessel"', () => [{ affectedRows: 1 }]],
    ])
    await expect(fleetService.softDelete(pool, 'vessel', 5)).resolves.toEqual({ success: true })
  })

  it('không xoá đối tác đang có tàu, báo 409', async () => {
    const pool = fakePool([
      ['FROM vessel', () => count(3)],
      ['FROM voyage', () => count(0)],
      ['FROM export_pack', () => count(0)],
    ])
    await expect(fleetService.softDelete(pool, 'ship_owner', 2)).rejects.toMatchObject({ statusCode: 409 })
  })

  it('danh sách tàu trả số đếm theo trạng thái cho các tab', async () => {
    const pool = fakePool([
      ['GROUP BY v.status', () => [[{ status: 'ACTIVE', n: '8' }, { status: 'LAID_UP', n: '1' }]]],
      ['ORDER BY v.vessel_name', () => [[{ id: 1, vessel_name: 'A' }]]],
    ])
    const result = await fleetService.listVessels(pool, { status: 'LAID_UP' })
    expect(result.counts).toEqual({ all: 9, ACTIVE: 8, LAID_UP: 1, UNDER_CONSTRUCTION: 0, SCRAPPED: 0 })
    expect(result.total).toBe(1)
    const rowsCall = pool.calls.find((call) => call.sql.includes('ORDER BY v.vessel_name'))
    expect(rowsCall.sql).toContain('v.status = ?')
    expect(rowsCall.params).toContain('LAID_UP')
  })

  it('lọc quốc gia cho cả dữ liệu, số tab và phân trang đối tác', async () => {
    const pool = fakePool([
      ['GROUP BY o.is_active', () => [[{ is_active: 1, n: '4' }, { is_active: 0, n: '2' }]]],
      ['ORDER BY o.company_name', () => [[{ id: 1, company_name: 'Singapore partner' }]]],
    ])
    const result = await fleetService.listOwners(pool, { country_id: 7, active: '1', page: 2, limit: 2 })
    expect(result.counts).toEqual({ all: 6, active: 4, inactive: 2 })
    expect(result.total).toBe(4)
    const rows = pool.calls.find((call) => call.sql.includes('ORDER BY o.company_name'))
    const counts = pool.calls.find((call) => call.sql.includes('GROUP BY o.is_active'))
    expect(rows.sql).toContain('o.country_id = ?')
    expect(rows.params).toEqual([7, 1, 2, 2])
    expect(counts.sql).toContain('o.country_id = ?')
    expect(counts.params).toEqual([7])
  })

  it('lọc trạng thái lạ bị bỏ qua, không đưa vào SQL', async () => {
    const pool = fakePool([['GROUP BY v.status', () => [[]]], ['ORDER BY v.vessel_name', () => [[]]]])
    await fleetService.listVessels(pool, { status: "ACTIVE' OR 1=1" })
    expect(pool.calls.every((call) => !call.params.includes("ACTIVE' OR 1=1"))).toBe(true)
  })

  it('danh sách đối tác đếm đang hợp tác và ngừng hợp tác', async () => {
    const pool = fakePool([
      ['GROUP BY o.is_active', () => [[{ is_active: 1, n: '6' }, { is_active: 0, n: '1' }]]],
      ['ORDER BY o.company_name', () => [[]]],
    ])
    const result = await fleetService.listOwners(pool, {})
    expect(result.counts).toEqual({ all: 7, active: 6, inactive: 1 })
    expect(result.total).toBe(7)
  })
})

describe('fleet.service: người liên hệ của đối tác', () => {
  const ownerRow = [[{ id: 5, company_name: 'ACME', contacts: [] }]]
  const body = (contacts) => ({ company_name: 'ACME', contacts })
  function txPool() {
    const calls = []
    const conn = {
      async beginTransaction() {},
      async commit() {},
      async rollback() {},
      release() {},
      async query(sql, params = []) {
        calls.push({ sql, params })
        if (sql.includes('FROM ship_owner o')) return ownerRow
        return sql.startsWith('INSERT INTO ship_owner (') ? [{ insertId: 5 }] : [[]]
      },
    }
    return { calls, async getConnection() { return conn }, async query(sql) { return sql.includes('FROM ship_owner o') ? [[{ id: 5, company_name: 'ACME', contacts: [] }]] : ownerRow } }
  }
  const contactInserts = (pool) => pool.calls.filter((call) => call.sql.startsWith('INSERT INTO ship_owner_contact'))

  it('người đầu tiên là liên hệ chính khi không ai được chọn', async () => {
    const pool = txPool()
    await fleetService.createOwner(pool, body([{ name: 'An' }, { name: 'Bình' }]))
    expect(contactInserts(pool).map((call) => call.params[9])).toEqual([1, 0])
  })

  it('giữ đúng một liên hệ chính theo lựa chọn và bỏ dòng trống', async () => {
    const pool = txPool()
    await fleetService.createOwner(pool, body([{ name: 'An' }, { name: '' }, { name: 'Bình', is_primary: true }, { name: 'Chi', is_primary: true }]))
    const inserts = contactInserts(pool)
    expect(inserts.map((call) => call.params[1])).toEqual(['An', 'Bình', 'Chi'])
    expect(inserts.map((call) => call.params[9])).toEqual([0, 1, 0])
  })

  it('lưu kênh chat WhatsApp, LINE, WeChat của người liên hệ', async () => {
    const pool = txPool()
    await fleetService.createOwner(pool, body([{ name: 'An', whatsapp: ' +65 9123 ', line_id: 'an.line', wechat_id: 'an_wx' }]))
    expect(contactInserts(pool)[0].params.slice(3, 9)).toEqual([null, null, null, '+65 9123', 'an.line', 'an_wx'])
  })

  it('lưu Zalo độc lập và không suy ra từ số điện thoại', async () => {
    const pool = txPool()
    await fleetService.createOwner(pool, body([{ name: 'An', phone: '0901000000', zalo: '0902000000' }, { name: 'Bình', phone: '0903000000' }]))
    const inserts = contactInserts(pool)
    expect(inserts[0].params.slice(3, 5)).toEqual(['0901000000', '0902000000'])
    expect(inserts[1].params.slice(3, 5)).toEqual(['0903000000', null])
  })

  it('từ chối người liên hệ không có họ tên' , async () => {
    await expect(fleetService.createOwner(txPool(), body([{ phone: '0901' }]))).rejects.toMatchObject({ statusCode: 400 })
  })

  it('sửa danh sách liên hệ cập nhật thời gian chỉnh sửa đối tác', async () => {
    const pool = txPool()
    await fleetService.updateOwner(pool, 5, { contacts: [{ name: 'An' }] })
    expect(pool.calls.filter((call) => call.sql.startsWith('UPDATE ship_owner')).map((call) => call.sql)).toEqual(['UPDATE ship_owner SET updated_at = NOW() WHERE id = ?'])
    expect(pool.calls.some((call) => call.sql.startsWith('DELETE FROM ship_owner_contact'))).toBe(true)
  })
})

describe('ảnh tàu từ nguồn ngoài', () => {
  const { downloadSourcePhoto } = require('../fleet.service')
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])
  const ok = (body, headers = {}) => async () => ({ ok: true, headers: { get: (key) => headers[key] ?? null }, arrayBuffer: async () => body })
  it('chỉ tải https từ máy chủ ảnh của nguồn, không theo chuyển hướng', async () => {
    let options
    const buffer = await downloadSourcePhoto('https://static.vesselfinder.net/ship-photo/1/1?v1', async (url, opts) => { options = opts; return ok(jpeg)() })
    expect(buffer.equals(jpeg)).toBe(true)
    expect(options.redirect).toBe('error')
    await expect(downloadSourcePhoto('http://static.vesselfinder.net/a.jpg', ok(jpeg))).rejects.toMatchObject({ statusCode: 400 })
    await expect(downloadSourcePhoto('https://evil.example/a.jpg', ok(jpeg))).rejects.toMatchObject({ statusCode: 400 })
    await expect(downloadSourcePhoto('https://static.vesselfinder.net.evil.example/a.jpg', ok(jpeg))).rejects.toMatchObject({ statusCode: 400 })
    await expect(downloadSourcePhoto('không phải link', ok(jpeg))).rejects.toMatchObject({ statusCode: 400 })
  })
  it('ảnh quá 5 MB hoặc nguồn lỗi thì báo, không lưu', async () => {
    await expect(downloadSourcePhoto('https://static.vesselfinder.net/a', ok(jpeg, { 'content-length': String(6 * 1024 * 1024) }))).rejects.toMatchObject({ statusCode: 413 })
    await expect(downloadSourcePhoto('https://static.vesselfinder.net/a', ok(Buffer.alloc(5 * 1024 * 1024 + 1)))).rejects.toMatchObject({ statusCode: 413 })
    await expect(downloadSourcePhoto('https://static.vesselfinder.net/a', async () => ({ ok: false }))).rejects.toMatchObject({ statusCode: 502 })
    await expect(downloadSourcePhoto('https://static.vesselfinder.net/a', async () => { throw new Error('offline') })).rejects.toMatchObject({ statusCode: 502 })
  })
  it('thư mục ảnh tàu theo tên và IMO', () => {
    const tree = require('../../utils/readable_tree')
    expect(tree.vesselPhotoPath({ id: 3, vessel_name: 'Maersk Mc-Kinney Moller', imo_number: '9619907' }, '.jpg')).toBe('Tàu/MAERSK MC-KINNEY MOLLER - IMO 9619907/Ảnh tàu.jpg')
    expect(tree.vesselPhotoPath({ id: 3, vessel_name: 'Sà lan 1', imo_number: null }, '.png')).toBe('Tàu/SÀ LAN 1 - T3/Ảnh tàu.png')
  })
})
