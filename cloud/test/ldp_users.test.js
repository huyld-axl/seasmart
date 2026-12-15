// Tài khoản tra cứu tàu của trang giới thiệu: đăng ký bằng mã email, đăng nhập lại, Google, phiên catoro_ldp.
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { createRequire } from 'module'

const require = createRequire(import.meta.url)
const { resetDb } = require('./helpers')
const { build } = require('../server')
const mailer = require('../src/services/mailer')
const config = require('../src/config')
const session = require('../src/services/ldp_session')
const ldpUsers = require('../src/services/ldp_users')
const { safeBack } = require('../src/routes/ldp')
const pool = () => require('../src/db')
let app
let testIp = 0

const post = (url, body, { ip = `10.9.${testIp}.1`, cookie, headers = {} } = {}) =>
  app.inject({
    method: 'POST',
    url,
    remoteAddress: ip,
    headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin', ...(cookie ? { cookie } : {}), ...headers },
    payload: JSON.stringify(body),
  })
const GOOD = { name: 'Trần Thị B', email: 'B.Tran@Congty.vn', phone: '0912 345 678', consent: true, website: '', elapsed_ms: 6000 }
const lastCode = (to) => {
  const mail = [...mailer.sent].reverse().find((m) => m.to === to)
  return mail?.subject.match(/(\d{6})$/)?.[1] || null
}
const sessionCookie = (res) => {
  const c = res.cookies.find((x) => x.name === session.COOKIE)
  return c ? `${c.name}=${c.value}` : null
}
// Bỏ thời gian chờ gửi lại 60 giây giữa các bước trong test.
const ageCodes = () => pool().query("UPDATE ldp_login_code SET created_at = created_at - INTERVAL '2 minutes'")

beforeAll(async () => {
  await resetDb()
  app = build({ logger: false })
  await app.ready()
})
afterAll(() => app.close())
beforeEach(async () => {
  testIp += 1
  await pool().query('TRUNCATE ldp_login_code, ldp_user')
})

describe('đăng ký bằng email', () => {
  it('gửi mã, nhập đúng thì tạo tài khoản và cấp phiên; không gửi thư báo cho quản trị', async () => {
    const before = mailer.sent.length
    const res = await post('/public/ldp/signup', GOOD)
    expect(res.statusCode).toBe(200)
    const code = lastCode('b.tran@congty.vn')
    expect(code).toMatch(/^\d{6}$/)
    // Chưa nhập mã thì chưa có tài khoản
    expect((await pool().query('SELECT COUNT(*)::int AS n FROM ldp_user')).rows[0].n).toBe(0)

    const ok = await post('/public/ldp/verify', { email: 'b.tran@congty.vn', code })
    expect(ok.statusCode).toBe(200)
    // Chỉ một thư: thư mã gửi khách (người đăng ký mới xem ở /internal, không gửi thư báo)
    expect(mailer.sent.length).toBe(before + 1)
    expect(ok.json()).toMatchObject({ ok: true, signedIn: true, name: 'Trần Thị B', email: 'b.tran@congty.vn', needPhone: false })
    const cookie = sessionCookie(ok)
    expect(cookie).toBeTruthy()
    const { rows } = await pool().query('SELECT full_name, phone, signup_method, consent_at FROM ldp_user')
    expect(rows[0]).toMatchObject({ full_name: 'Trần Thị B', phone: '0912345678', signup_method: 'email_code' })
    expect(rows[0].consent_at).toBeTruthy()

    const me = await app.inject({ method: 'GET', url: '/public/ldp/me', headers: { cookie } })
    expect(me.json()).toMatchObject({ signedIn: true, name: 'Trần Thị B' })
  })

  it('số điện thoại không bắt buộc; báo ô sai; phải tích đồng ý', async () => {
    expect((await post('/public/ldp/signup', { ...GOOD, phone: '' })).statusCode).toBe(200)
    const bad = await post('/public/ldp/signup', { ...GOOD, name: '', email: 'abc', phone: '123', consent: false }, { ip: '10.9.0.2' })
    expect(bad.statusCode).toBe(400)
    expect(bad.json().fields).toEqual(['name', 'email', 'phone', 'consent'])
  })

  it('ô bẫy hoặc gửi quá nhanh: trả như thành công nhưng không gửi thư', async () => {
    const before = mailer.sent.length
    expect((await post('/public/ldp/signup', { ...GOOD, website: 'x' })).statusCode).toBe(200)
    expect((await post('/public/ldp/signup', { ...GOOD, elapsed_ms: 500 })).statusCode).toBe(200)
    expect(mailer.sent.length).toBe(before)
  })

  it('mã sai 5 lần thì hết hiệu lực; gửi lại phải chờ 60 giây', async () => {
    await post('/public/ldp/signup', GOOD)
    expect((await post('/public/ldp/signup', GOOD)).statusCode).toBe(429)
    for (let i = 0; i < 4; i++) expect((await post('/public/ldp/verify', { email: GOOD.email, code: '000000' })).json().error).toBe('code_invalid')
    expect((await post('/public/ldp/verify', { email: GOOD.email, code: '000000' })).json().error).toBe('code_expired')
    expect((await post('/public/ldp/verify', { email: GOOD.email, code: lastCode('b.tran@congty.vn') })).json().error).toBe('code_expired')
  })

  it('đăng ký lại email đã có: gửi mã đăng nhập, không ghi đè tên cũ', async () => {
    await post('/public/ldp/signup', GOOD)
    await post('/public/ldp/verify', { email: GOOD.email, code: lastCode('b.tran@congty.vn') })
    await ageCodes()
    await post('/public/ldp/signup', { ...GOOD, name: 'Người Khác' })
    const res = await post('/public/ldp/verify', { email: GOOD.email, code: lastCode('b.tran@congty.vn') })
    expect(res.json().name).toBe('Trần Thị B')
    expect((await pool().query('SELECT COUNT(*)::int AS n FROM ldp_user')).rows[0].n).toBe(1)
  })
})

describe('đăng nhập bằng email', () => {
  it('email đã đăng ký nhận mã đăng nhập', async () => {
    await post('/public/ldp/signup', GOOD)
    await post('/public/ldp/verify', { email: GOOD.email, code: lastCode('b.tran@congty.vn') })
    await ageCodes()
    expect((await post('/public/ldp/login', { email: 'b.tran@congty.vn' })).statusCode).toBe(200)
    const res = await post('/public/ldp/verify', { email: 'b.tran@congty.vn', code: lastCode('b.tran@congty.vn') })
    expect(res.statusCode).toBe(200)
    expect(sessionCookie(res)).toBeTruthy()
  })

  it('email chưa đăng ký: báo ngay, không gửi thư, không tạo tài khoản', async () => {
    const before = mailer.sent.length
    const res = await post('/public/ldp/login', { email: 'chua.co@gmail.com' })
    expect(res.statusCode).toBe(404)
    expect(res.json()).toMatchObject({ error: 'not_registered', fields: ['email'] })
    expect(mailer.sent.length).toBe(before)
    expect((await pool().query('SELECT COUNT(*)::int AS n FROM ldp_user')).rows[0].n).toBe(0)
  })

  it('tài khoản bị khoá không đăng nhập được và phiên cũ hết dùng', async () => {
    await post('/public/ldp/signup', GOOD)
    const ok = await post('/public/ldp/verify', { email: GOOD.email, code: lastCode('b.tran@congty.vn') })
    await pool().query('UPDATE ldp_user SET disabled_at = NOW()')
    await ageCodes()
    expect((await post('/public/ldp/login', { email: GOOD.email })).json().error).toBe('account_disabled')
    const me = await app.inject({ method: 'GET', url: '/public/ldp/me', headers: { cookie: sessionCookie(ok) } })
    expect(me.json().signedIn).toBe(false)
  })
})

describe('phiên catoro_ldp', () => {
  it('chữ ký sai, sửa nội dung, hết hạn đều không nhận', () => {
    const { value } = session.issue('11111111-1111-1111-1111-111111111111')
    expect(session.read(value)).toBe('11111111-1111-1111-1111-111111111111')
    const [payload, mac] = value.split('.')
    const forged = Buffer.from(JSON.stringify({ u: '22222222-2222-2222-2222-222222222222', x: Date.now() + 1e9 })).toString('base64url')
    expect(session.read(`${forged}.${mac}`)).toBeNull()
    expect(session.read(`${payload}.${mac}x`)).toBeNull()
    expect(session.read(value, Date.now() + 31 * 86400 * 1000)).toBeNull()
    expect(session.read('rac')).toBeNull()
  })

  it('cookie dùng cho cả trang: Path=/, HttpOnly, SameSite=Lax', async () => {
    await post('/public/ldp/signup', GOOD)
    const ok = await post('/public/ldp/verify', { email: GOOD.email, code: lastCode('b.tran@congty.vn') })
    const c = ok.cookies.find((x) => x.name === session.COOKIE)
    expect(c).toMatchObject({ path: '/', httpOnly: true, sameSite: 'Lax' })
    const out = await post('/public/ldp/logout', {}, { cookie: sessionCookie(ok) })
    expect(out.cookies.find((x) => x.name === session.COOKIE).value).toBe('')
  })

  it('chỉ nhận JSON từ chính trang', async () => {
    expect((await post('/public/ldp/signup', GOOD, { headers: { 'sec-fetch-site': 'cross-site' } })).statusCode).toBe(403)
    const form = await app.inject({ method: 'POST', url: '/public/ldp/login', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'email=a@b.vn' })
    expect(form.statusCode).toBe(415)
  })
})

describe('Google', () => {
  it('tạo tài khoản lần đầu, lần sau tìm theo google_sub; hỏi số điện thoại một lần', async () => {
    const first = await ldpUsers.forGoogle({ sub: 'g-1', email: 'Ha@gmail.com', name: 'Hà' }, '10.9.0.9')
    expect(first.created).toBe(true)
    expect(first.user).toMatchObject({ email: 'ha@gmail.com', full_name: 'Hà', signup_method: 'google' })
    expect(ldpUsers.needsPhone(first.user)).toBe(true)
    const again = await ldpUsers.forGoogle({ sub: 'g-1', email: 'ha@gmail.com', name: 'Hà' })
    expect([again.created, again.user.id]).toEqual([false, first.user.id])

    await ldpUsers.setPhone(first.user.id, '')
    expect(ldpUsers.needsPhone(await ldpUsers.findById(first.user.id))).toBe(false)
    await expect(ldpUsers.setPhone(first.user.id, '12ab')).rejects.toMatchObject({ statusCode: 400 })
  })

  it('email đã đăng ký bằng mã: gắn Google vào tài khoản đó', async () => {
    await post('/public/ldp/signup', GOOD)
    await post('/public/ldp/verify', { email: GOOD.email, code: lastCode('b.tran@congty.vn') })
    const { user, created } = await ldpUsers.forGoogle({ sub: 'g-2', email: 'b.tran@congty.vn', name: 'B' })
    expect(created).toBe(false)
    expect(user).toMatchObject({ full_name: 'Trần Thị B', google_sub: 'g-2' })
  })

  it('bắt đầu Google: Google chưa cài thì quay về trang kèm báo lỗi; chỉ quay về /intro', async () => {
    const res = await app.inject({ method: 'GET', url: '/public/ldp/google?back=/intro/tra-cuu-tau' })
    expect(res.statusCode).toBe(302)
    expect(res.headers.location).toBe('/intro/tra-cuu-tau?ldp_loi=google')
    expect(safeBack('https://gia-mao.vn')).toBe('/intro/tra-cuu-tau')
    expect(safeBack('//gia-mao.vn/intro')).toBe('/intro/tra-cuu-tau')
    expect(safeBack('/intro/tra-cuu-tau?imo=9321483')).toBe('/intro/tra-cuu-tau?imo=9321483')
  })

  it('Google đã cài: chuyển sang Google, cookie chờ đánh dấu ldp', async () => {
    const saved = { ...config.google }
    config.google.clientId = 'client-thu.apps.googleusercontent.com'
    config.google.clientSecret = 'bi-mat-thu'
    try {
      const res = await app.inject({ method: 'GET', url: '/public/ldp/google?back=/intro/tra-cuu-tau' })
      expect(res.statusCode).toBe(302)
      expect(new URL(res.headers.location).searchParams.get('redirect_uri')).toBe(`${config.publicUrl}/google/callback`)
      const pending = res.cookies.find((c) => c.name === 'catoro_g')
      const { valid, value } = app.unsignCookie(pending.value)
      expect(valid).toBe(true)
      expect(JSON.parse(value)).toMatchObject({ ldp: true, back: '/intro/tra-cuu-tau' })
    } finally {
      Object.assign(config.google, saved)
    }
  })
})
