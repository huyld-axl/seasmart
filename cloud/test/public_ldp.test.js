// API công khai cho trang giới thiệu: tra tàu 2 lượt / ngày / khách, form liên hệ chống spam.
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { createRequire } from 'module'

const require = createRequire(import.meta.url)
const { resetDb } = require('./helpers')
const { build } = require('../server')
const services = require('../src/routes/services')
const mailer = require('../src/services/mailer')
const config = require('../src/config')
const pool = () => require('../src/db')
let app
let calls

const RAW = { name: 'OCEAN STAR', vessel_type: 'Bulk Carrier', flag: 'Panama', year_built: '2012', deadweight: '58,000', gross_tonnage: 33000, engine_power_kw: '8600' }
const fakeSource = (found = new Set(['9000003', '9000015', '9000027', '9000039'])) => ({
  name: 'fake',
  async fetchByImo(imo) {
    calls.push(imo)
    if (imo === '9000077') throw { statusCode: 502, message: 'Nguồn ngoài báo lỗi' }
    return found.has(imo) ? { found: true, raw: { ...RAW, imo_number: imo } } : { found: false }
  },
})

const lookup = (imo, ip = '10.9.0.1') => app.inject({ method: 'GET', url: `/public/vessels/${imo}`, remoteAddress: ip })
const lead = (body, ip = '10.8.0.1', headers = {}) =>
  app.inject({ method: 'POST', url: '/public/leads', remoteAddress: ip, headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin', ...headers }, payload: JSON.stringify(body) })
const GOOD = { name: 'Nguyễn Văn A', company: 'Công ty Cung ứng B', contact: '0901 234 567', website: '', elapsed_ms: 8000, page: '/intro' }

beforeAll(async () => {
  await resetDb()
  app = build({ logger: false })
  await app.ready()
})
afterAll(() => {
  services.setSource(undefined)
  return app.close()
})
beforeEach(async () => {
  calls = []
  services.setSource(fakeSource())
  await pool().query('TRUNCATE public_vessel, public_lookup, lead')
})

describe('GET /public/vessels/:imo', () => {
  it('trả thông tin tàu và số lượt còn lại', async () => {
    const res = await lookup('9000003')
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({
      vessel: { imo: '9000003', name: 'OCEAN STAR', type: 'Bulk Carrier', flag: 'Panama', yearBuilt: 2012, deadweight: 58000, grossTonnage: 33000, enginePowerKw: 8600 },
      remaining: 1,
    })
  })

  it('2 lượt mỗi ngày mỗi IP; tra lại IMO đã tra không tốn lượt; IP khác có lượt riêng', async () => {
    expect((await lookup('9000003')).json().remaining).toBe(1)
    expect((await lookup('9000015')).json().remaining).toBe(0)
    const again = await lookup('9000003')
    expect(again.statusCode).toBe(200)
    expect(again.json().remaining).toBe(0)
    const third = await lookup('9000027')
    expect(third.statusCode).toBe(429)
    expect(third.json()).toMatchObject({ error: 'quota_exceeded', remaining: 0 })
    expect((await lookup('9000027', '10.9.0.2')).statusCode).toBe(200)
  })

  it('không tìm thấy và nguồn lỗi thì không tốn lượt', async () => {
    const miss = await lookup('9000041')
    expect(miss.statusCode).toBe(404)
    expect(miss.json()).toMatchObject({ error: 'not_found', remaining: 2 })
    expect((await lookup('9000077')).statusCode).toBe(502)
    const quota = await app.inject({ method: 'GET', url: '/public/quota', remoteAddress: '10.9.0.1' })
    expect(quota.json()).toEqual({ limit: 2, remaining: 2 })
  })

  it('IMO đã lưu không gọi lại nguồn ngoài, kể cả với khách khác', async () => {
    await lookup('9000003', '10.9.1.1')
    await lookup('9000003', '10.9.1.2')
    await lookup('9000041', '10.9.1.1')
    await lookup('9000041', '10.9.1.2')
    expect(calls).toEqual(['9000003', '9000041'])
  })

  it('từ chối IMO sai số kiểm tra mà không tốn lượt', async () => {
    const res = await lookup('9000004')
    expect(res.statusCode).toBe(400)
    expect(res.json().error).toBe('imo_invalid')
    expect(calls).toEqual([])
  })

  it('hai request song song của cùng khách không vượt 2 lượt', async () => {
    const codes = (await Promise.all(['9000003', '9000015', '9000027', '9000039'].map((imo) => lookup(imo, '10.9.2.1')))).map((r) => r.statusCode)
    expect(codes.filter((c) => c === 200)).toHaveLength(2)
    expect(codes.filter((c) => c === 429)).toHaveLength(2)
  })

  it('chạm trần gọi nguồn ngoài trong ngày thì báo bận, không tốn lượt', async () => {
    const cap = config.publicLookup.sourceCapPerDay
    config.publicLookup.sourceCapPerDay = 1
    try {
      expect((await lookup('9000003', '10.9.3.1')).statusCode).toBe(200)
      const busy = await lookup('9000015', '10.9.3.2')
      expect(busy.statusCode).toBe(503)
      expect((await app.inject({ method: 'GET', url: '/public/quota', remoteAddress: '10.9.3.2' })).json().remaining).toBe(2)
      // IMO đã lưu vẫn tra được
      expect((await lookup('9000003', '10.9.3.2')).statusCode).toBe(200)
    } finally {
      config.publicLookup.sourceCapPerDay = cap
    }
  })

  it('máy chủ chưa cấu hình nguồn ngoài thì dùng danh mục tàu', async () => {
    services.setSource(null)
    await pool().query("INSERT INTO ship_catalog (source_id, imo_number, ship_name, ship_type, flag_name) VALUES (9000039, '9000039', 'CATALOG SHIP', 'Container Ship', 'Viet Nam') ON CONFLICT DO NOTHING")
    const res = await lookup('9000039', '10.9.4.1')
    expect(res.statusCode).toBe(200)
    expect(res.json().vessel).toMatchObject({ name: 'CATALOG SHIP', type: 'Container Ship', flag: 'Viet Nam', deadweight: null })
    expect((await lookup('9000053', '10.9.4.1')).statusCode).toBe(404)
    await pool().query('TRUNCATE ship_catalog CASCADE')
    expect((await lookup('9000053', '10.9.4.1')).statusCode).toBe(503)
  })
})

describe('POST /public/leads', () => {
  it('lưu thông tin và gửi thư báo', async () => {
    const before = mailer.sent.length
    const res = await lead(GOOD)
    expect(res.statusCode).toBe(201)
    const { rows } = await pool().query('SELECT name, company, contact, page FROM lead')
    expect(rows).toEqual([{ name: 'Nguyễn Văn A', company: 'Công ty Cung ứng B', contact: '0901 234 567', page: '/intro' }])
    if (config.leadEmail || config.adminEmail) expect(mailer.sent.length).toBe(before + 1)
  })

  it('ô bẫy có chữ hoặc gửi quá nhanh: trả như thành công nhưng không lưu', async () => {
    expect((await lead({ ...GOOD, website: 'http://spam.example' }, '10.8.0.2')).statusCode).toBe(201)
    expect((await lead({ ...GOOD, elapsed_ms: 500 }, '10.8.0.3')).statusCode).toBe(201)
    expect((await lead({ ...GOOD, elapsed_ms: undefined }, '10.8.0.4')).statusCode).toBe(201)
    expect((await pool().query('SELECT COUNT(*)::int AS n FROM lead')).rows[0].n).toBe(0)
  })

  it('báo ô sai', async () => {
    const res = await lead({ ...GOOD, name: '', contact: 'abc' }, '10.8.0.5')
    expect(res.statusCode).toBe(400)
    expect(res.json().fields).toEqual(['name', 'contact'])
    expect((await lead({ ...GOOD, company: 'Mua ngay www.spam.vn' }, '10.8.0.5')).json().fields).toEqual(['company'])
    expect((await lead({ ...GOOD, contact: 'a@b.vn' }, '10.8.0.5')).statusCode).toBe(201)
  })

  it('gửi trùng số / email trong 24 giờ không tạo dòng mới', async () => {
    await lead(GOOD, '10.8.0.6')
    await lead({ ...GOOD, contact: '0901234567 ' }, '10.8.0.7')
    await lead({ ...GOOD, contact: '0901.234.567' }, '10.8.0.7')
    expect((await pool().query('SELECT COUNT(*)::int AS n FROM lead')).rows[0].n).toBe(1)
    await lead({ ...GOOD, contact: '0907654321' }, '10.8.0.7')
    expect((await pool().query('SELECT COUNT(*)::int AS n FROM lead')).rows[0].n).toBe(2)
  })

  it('chỉ nhận JSON từ chính trang', async () => {
    expect((await lead(GOOD, '10.8.0.8', { 'sec-fetch-site': 'cross-site' })).statusCode).toBe(403)
    const form = await app.inject({ method: 'POST', url: '/public/leads', remoteAddress: '10.8.0.8', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'name=a&company=b&contact=0901234567&elapsed_ms=9000' })
    expect(form.statusCode).toBe(415)
  })

  it('giới hạn 5 lần mỗi giờ mỗi IP', async () => {
    const codes = []
    for (let i = 0; i < 6; i++) codes.push((await lead({ ...GOOD, contact: `09012345${10 + i}` }, '10.8.0.9')).statusCode)
    expect(codes).toEqual([201, 201, 201, 201, 201, 429])
  })
})
