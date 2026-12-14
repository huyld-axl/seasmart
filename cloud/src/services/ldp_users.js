// Tài khoản tra cứu tàu của LDP (migrations/008_ldp_user.sql). Đăng ký: họ tên, email, số điện thoại (không bắt buộc),
// đồng ý điều khoản → mã 6 số qua email → nhập đúng thì tạo tài khoản. Đăng nhập lại: mã qua email hoặc Google.
// Mã: hạn 10 phút, sai 5 lần thì hết hiệu lực, gửi lại sau 60 giây, tối đa 5 thư / email / giờ và 20 / IP / giờ
// (như services/login_codes.js của tài khoản app).
const crypto = require('crypto')
const pool = require('../db')
const config = require('../config')
const mailer = require('./mailer')
const { sha256, EMAIL } = require('../util')

const fail = (statusCode, error, message, extra = {}) => ({ statusCode, error, message, ...extra })
const TTL_MIN = 10
const MAX_ATTEMPTS = 5
const RESEND_SEC = 60
const MAX_PER_EMAIL_HOUR = 5
const MAX_PER_IP_HOUR = 20

const PHONE = /^(\+?84|0)\d{9,10}$/
const LINK = /https?:|www\.|<|>/i
const clean = (value, max) => String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().replace(/\s+/g, ' ').slice(0, max)
const normalizeEmail = (email) => String(email || '').trim().toLowerCase()
// Lưu số điện thoại dạng gọn (bỏ khoảng trắng, dấu chấm, gạch) để dễ tìm.
const compactPhone = (phone) => clean(phone, 40).replace(/[\s.()-]/g, '')
const hashCode = (email, code) => sha256(`ldp:${email}:${code}`)

function validEmail(email) {
  email = normalizeEmail(email)
  if (!EMAIL.test(email) || email.length > 200) throw fail(400, 'invalid', 'Email chưa đúng.', { fields: ['email'] })
  return email
}

// Số điện thoại không bắt buộc: trống → null; có mà sai → báo ô.
function validPhone(phone) {
  const compact = compactPhone(phone)
  if (!compact) return null
  if (!PHONE.test(compact)) throw fail(400, 'invalid', 'Số điện thoại chưa đúng.', { fields: ['phone'] })
  return compact
}

function validSignup(body) {
  const fields = []
  const fullName = clean(body.name, 121)
  if (!fullName || fullName.length > 120 || LINK.test(fullName)) fields.push('name')
  const email = normalizeEmail(body.email)
  if (!EMAIL.test(email) || email.length > 200) fields.push('email')
  let phone = null
  try {
    phone = validPhone(body.phone)
  } catch {
    fields.push('phone')
  }
  if (body.consent !== true) fields.push('consent')
  if (fields.length) {
    const only = fields.length === 1 ? fields[0] : null
    const message =
      only === 'email' ? 'Email chưa đúng.' : only === 'phone' ? 'Số điện thoại chưa đúng.' : only === 'consent' ? 'Anh chị tích ô đồng ý điều khoản giúp Catoro nhé.' : 'Anh chị kiểm tra lại các ô được đánh dấu.'
    throw fail(400, 'invalid', message, { fields })
  }
  return { fullName, email, phone }
}

const ldpUsers = {
  TTL_MIN,
  RESEND_SEC,
  normalizeEmail,
  validPhone,
  validSignup,

  async findById(id, db = pool) {
    const { rows } = await db.query('SELECT * FROM ldp_user WHERE id = $1 AND deleted_at IS NULL', [id])
    return rows[0] || null
  },

  async findByEmail(email, db = pool) {
    const { rows } = await db.query('SELECT * FROM ldp_user WHERE email = $1 AND deleted_at IS NULL', [normalizeEmail(email)])
    return rows[0] || null
  },

  // Tài khoản dùng được (chưa khoá / xoá) theo id, cho /me và kiểm phiên.
  async active(id, db = pool) {
    if (!/^[0-9a-f-]{36}$/i.test(String(id || ''))) return null
    const user = await ldpUsers.findById(id, db)
    return user && !user.disabled_at ? user : null
  },

  async waitSeconds(email, db = pool) {
    const { rows } = await db.query('SELECT EXTRACT(EPOCH FROM NOW() - MAX(created_at)) AS age FROM ldp_login_code WHERE email = $1', [email])
    const age = rows[0].age === null ? Infinity : Number(rows[0].age)
    return Math.max(0, Math.ceil(RESEND_SEC - age))
  },

  // Gửi mã. signup = { fullName, phone } khi đăng ký; null khi đăng nhập. Email đã có tài khoản thì mã luôn là mã đăng
  // nhập (đăng ký lại không ghi đè tên / số cũ). Đăng nhập bằng email chưa có tài khoản: gửi thư mời đăng ký, không có mã
  // dùng được (trả như thường để không dò được email nào đã đăng ký).
  async sendCode({ email, signup = null, ip }, db = pool) {
    email = validEmail(email)
    const wait = await ldpUsers.waitSeconds(email, db)
    if (wait > 0) throw fail(429, 'resend_wait', `Vừa gửi mã. Anh chị thử gửi lại sau ${wait} giây.`, { retryAfter: wait })
    const { rows: [counts] } = await db.query(
      `SELECT COUNT(*) FILTER (WHERE email = $1)::int AS by_email, COUNT(*) FILTER (WHERE ip = $2)::int AS by_ip
       FROM ldp_login_code WHERE created_at > NOW() - INTERVAL '1 hour'`,
      [email, ip || '']
    )
    if (counts.by_email >= MAX_PER_EMAIL_HOUR || counts.by_ip >= MAX_PER_IP_HOUR) throw fail(429, 'send_limited', 'Đã gửi quá nhiều mã. Anh chị thử lại sau 1 giờ.')

    const user = await ldpUsers.findByEmail(email, db)
    if (user?.disabled_at) {
      // Tài khoản bị khoá: không gửi mã, trả như thường.
      await ldpUsers.recordCode(db, { email, signup: null, codeHash: 'x', usable: false, ip })
      return
    }
    const pendingSignup = !user && signup ? { full_name: signup.fullName, phone: signup.phone, consent_at: new Date().toISOString(), ip: ip || null } : null
    const usable = Boolean(user || pendingSignup)
    const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0')
    await db.query('UPDATE ldp_login_code SET revoked_at = NOW() WHERE email = $1 AND used_at IS NULL AND revoked_at IS NULL', [email])
    await ldpUsers.recordCode(db, { email, signup: pendingSignup, codeHash: hashCode(email, code), usable, ip })
    if (usable) await mailer.ldpCode(email, code)
    else await mailer.ldpNoAccount(email)
  },

  async recordCode(db, { email, signup, codeHash, usable, ip }) {
    await db.query(
      `INSERT INTO ldp_login_code (email, signup, code_hash, usable, ip, expires_at) VALUES ($1, $2, $3, $4, $5, NOW() + ($6 || ' minutes')::interval)`,
      [email, signup ? JSON.stringify(signup) : null, codeHash, usable, ip || null, String(TTL_MIN)]
    )
  },

  // Mã đúng → { user, created }. Lần đăng ký: tạo tài khoản (email đã kịp có tài khoản thì dùng tài khoản đó).
  async verifyCode({ email, code, ip }, db = pool) {
    email = validEmail(email)
    code = String(code || '').replace(/\D/g, '')
    const { rows: [row] } = await db.query(
      'SELECT * FROM ldp_login_code WHERE email = $1 AND used_at IS NULL AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 1',
      [email]
    )
    if (!row || row.expires_at < new Date() || row.attempts >= MAX_ATTEMPTS) throw fail(400, 'code_expired', 'Mã đã hết hiệu lực. Anh chị bấm Gửi lại mã.')
    if (!row.usable || code.length !== 6 || hashCode(email, code) !== row.code_hash) {
      const { rows: [next] } = await db.query('UPDATE ldp_login_code SET attempts = attempts + 1 WHERE id = $1 RETURNING attempts', [row.id])
      if (next.attempts >= MAX_ATTEMPTS) throw fail(400, 'code_expired', 'Sai quá nhiều lần, mã đã hết hiệu lực. Anh chị bấm Gửi lại mã.')
      throw fail(400, 'code_invalid', 'Mã chưa đúng. Anh chị kiểm tra lại thư.')
    }
    await db.query('UPDATE ldp_login_code SET used_at = NOW() WHERE id = $1', [row.id])

    let user = await ldpUsers.findByEmail(email, db)
    let created = false
    if (!user && row.signup) {
      const s = row.signup
      const { rows } = await db.query(
        `INSERT INTO ldp_user (email, full_name, phone, signup_method, consent_at, signup_ip) VALUES ($1, $2, $3, 'email_code', $4, $5)
         ON CONFLICT (email) DO NOTHING RETURNING *`,
        [email, s.full_name, s.phone || null, s.consent_at, s.ip || ip || null]
      )
      user = rows[0] || (await ldpUsers.findByEmail(email, db))
      created = Boolean(rows[0])
    }
    if (!user) throw fail(400, 'code_expired', 'Mã đã hết hiệu lực. Anh chị bấm Gửi lại mã.')
    if (user.disabled_at) throw fail(403, 'account_disabled', 'Tài khoản này đã bị khoá. Anh chị liên hệ Axalize.')
    await ldpUsers.recordLogin(user, 'email_code', db)
    return { user, created }
  },

  // Google (email Google đã xác minh): theo google_sub, rồi theo email (gắn google_sub); chưa có thì tạo. Bấm "Tiếp tục
  // với Google" ở form là đồng ý điều khoản (dòng chữ ngay dưới nút).
  async forGoogle({ sub, email, name }, ip, db = pool) {
    email = normalizeEmail(email)
    let { rows: [user] } = await db.query('SELECT * FROM ldp_user WHERE google_sub = $1 AND deleted_at IS NULL', [sub])
    let created = false
    if (!user) {
      ;({ rows: [user] } = await db.query('UPDATE ldp_user SET google_sub = $2 WHERE email = $1 AND deleted_at IS NULL AND google_sub IS NULL RETURNING *', [email, sub]))
    }
    if (!user) {
      if (await ldpUsers.findByEmail(email, db)) throw fail(400, 'google_mismatch', 'Email này đã gắn với một tài khoản Google khác. Anh chị đăng nhập bằng mã gửi qua email.')
      const fullName = clean(name, 120) || email.split('@')[0]
      ;({ rows: [user] } = await db.query(
        `INSERT INTO ldp_user (email, full_name, google_sub, signup_method, consent_at, signup_ip) VALUES ($1, $2, $3, 'google', NOW(), $4)
         ON CONFLICT (email) DO NOTHING RETURNING *`,
        [email, fullName, sub, ip || null]
      ))
      if (!user) throw fail(409, 'retry', 'Chưa đăng nhập được. Anh chị thử lại.')
      created = true
    }
    if (user.disabled_at) throw fail(403, 'account_disabled', 'Tài khoản này đã bị khoá. Anh chị liên hệ Axalize.')
    await ldpUsers.recordLogin(user, 'google', db)
    return { user, created }
  },

  async recordLogin(user, method, db = pool) {
    await db.query('UPDATE ldp_user SET last_login_at = NOW(), last_login_method = $2 WHERE id = $1', [user.id, method])
  },

  // Sau đăng nhập Google: nhập số điện thoại hoặc bỏ qua (phone rỗng). Chỉ hỏi một lần.
  async setPhone(userId, phone, db = pool) {
    const value = validPhone(phone)
    await db.query('UPDATE ldp_user SET phone = COALESCE($2, phone), phone_asked_at = NOW() WHERE id = $1', [userId, value])
  },

  // Người đăng nhập Google chưa có số và chưa được hỏi.
  needsPhone: (user) => !user.phone && !user.phone_asked_at && user.signup_method === 'google',

  // Thư báo có người đăng ký mới (cùng nơi nhận với form liên hệ).
  async notifySignup(user) {
    const to = config.leadEmail || config.adminEmail
    if (!to) return
    const when = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
    const how = user.signup_method === 'google' ? 'Google' : 'email'
    await mailer.send({
      to,
      subject: `Khách đăng ký tra cứu tàu: ${user.full_name}`,
      text: `Có khách đăng ký tài khoản tra cứu tàu ở trang giới thiệu Catoro (${when}, đăng ký bằng ${how}).\n\nHọ tên: ${user.full_name}\nEmail: ${user.email}\nSố điện thoại: ${user.phone || '(không để lại)'}\n\nXem tất cả ở khu quản trị, mục Tài khoản tra cứu.`,
    })
  },
}

module.exports = ldpUsers
