// API công khai cho trang giới thiệu: form liên hệ chống spam.
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { createRequire } from 'module'

const require = createRequire(import.meta.url)
const { resetDb } = require('./helpers')
const { build } = require('../server')
const mailer = require('../src/services/mailer')
const config = require('../src/config')
const pool = () => require('../src/db')
let app

const lead = (body, ip = '10.8.0.1', headers = {}) =>
  app.inject({ method: 'POST', url: '/public/leads', remoteAddress: ip, headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin', ...headers }, payload: JSON.stringify(body) })
const GOOD = { name: 'Nguyễn Văn A', company: 'Công ty Cung ứng B', contact: '0901 234 567', website: '', elapsed_ms: 8000, page: '/intro' }

beforeAll(async () => {
  await resetDb()
  app = build({ logger: false })
  await app.ready()
})
afterAll(() => app.close())
beforeEach(async () => {
  await pool().query('TRUNCATE lead')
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

  it('không tin X-Forwarded-For do khách tự gửi', async () => {
    const send = (spoof) => app.inject({ method: 'POST', url: '/public/leads', remoteAddress: '172.18.0.5', headers: { 'content-type': 'application/json', 'x-forwarded-for': `${spoof}, 203.0.113.50` }, payload: JSON.stringify({ ...GOOD, contact: `09${String(Math.random()).slice(2, 10)}` }) })
    const codes = []
    for (let i = 0; i < 6; i++) codes.push((await send(`1.2.3.${i}`)).statusCode)
    expect(codes).toEqual([201, 201, 201, 201, 201, 429])
    const { rows } = await pool().query("SELECT DISTINCT ip FROM lead WHERE ip = '203.0.113.50'")
    expect(rows).toHaveLength(1)
  })
})
