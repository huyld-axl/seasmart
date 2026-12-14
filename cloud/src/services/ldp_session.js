// Phiên tài khoản tra cứu của LDP: cookie catoro_ldp = "<payload>.<chữ ký>", payload = base64url(JSON { u: id, x: hạn ms }),
// chữ ký = HMAC-SHA256(LDP_SESSION_SECRET, payload) dạng base64url. API tra cứu của catoro-ldp (api/src/session.js) kiểm
// đúng định dạng này bằng cùng khoá, nên hai bên phải sửa cùng lúc nếu đổi.
const crypto = require('crypto')
const config = require('../config')

const COOKIE = 'catoro_ldp'
const sign = (payload, secret) => crypto.createHmac('sha256', secret).update(payload).digest('base64url')

function issue(userId, now = Date.now()) {
  const maxAgeSec = config.ldpSessionDays * 86400
  const payload = Buffer.from(JSON.stringify({ u: userId, x: now + maxAgeSec * 1000 })).toString('base64url')
  return { value: `${payload}.${sign(payload, config.ldpSessionSecret)}`, maxAgeSec }
}

// Cookie hợp lệ và còn hạn → id tài khoản, không thì null.
function read(value, now = Date.now()) {
  if (!config.ldpSessionSecret || typeof value !== 'string') return null
  const [payload, mac, extra] = value.split('.')
  if (!payload || !mac || extra !== undefined) return null
  const expected = Buffer.from(sign(payload, config.ldpSessionSecret))
  const actual = Buffer.from(mac)
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null
  try {
    const { u, x } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    return typeof u === 'string' && Number(x) > now ? u : null
  } catch {
    return null
  }
}

// Path=/: cả trang /intro, API tra cứu /intro/api và /account/public/ldp đều đọc được. HttpOnly: script trang không đọc.
const cookieOpts = (maxAgeSec) => ({ path: '/', httpOnly: true, sameSite: 'lax', secure: config.secureCookies, maxAge: maxAgeSec })

module.exports = { COOKIE, issue, read, cookieOpts }
