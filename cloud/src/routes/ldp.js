// Tài khoản tra cứu tàu cho trang giới thiệu (LDP, repo catoro-ldp). nginx chuyển /account/public/* tới đây (bỏ tiền tố
// /account), cùng tên miền với trang nên không cần CORS. Khách chưa đăng nhập tra 2 lượt mỗi ngày ở API tra cứu của LDP;
// đăng ký / đăng nhập ở đây cấp cookie catoro_ldp (services/ldp_session.js) để API đó bỏ giới hạn.
//   POST /public/ldp/signup  { name, email, phone?, consent, website, elapsed_ms }  → gửi mã
//   POST /public/ldp/login   { email }                                            → gửi mã
//   POST /public/ldp/verify  { email, code }                                      → cấp phiên
//   GET  /public/ldp/google?back=/intro/tra-cuu-tau                               → Google, quay về /google/callback (routes/web.js)
//   GET  /public/ldp/me                                                           → { signedIn, name, email, needPhone }
//   POST /public/ldp/phone   { phone }                                            → số điện thoại sau Google ('' = bỏ qua)
//   POST /public/ldp/logout
const config = require('../config')
const ldpUsers = require('../services/ldp_users')
const session = require('../services/ldp_session')
const google = require('../services/google')

const fail = (statusCode, error, message, extra = {}) => ({ statusCode, error, message, ...extra })
const MIN_FILL_MS = 3000
const DEFAULT_BACK = '/intro/tra-cuu-tau'
const enabled = () => Boolean(config.ldpSessionSecret)

// Chỉ quay về trang của chính LDP (/intro/...), không bao giờ sang tên miền khác.
function safeBack(value) {
  const back = String(value || '')
  return /^\/intro(\/[A-Za-z0-9/_-]*)?(\?[A-Za-z0-9=&%_.-]*)?$/.test(back) ? back : DEFAULT_BACK
}
const withParam = (back, param) => `${back}${back.includes('?') ? '&' : '?'}${param}`

// Chỉ nhận từ chính trang: trình duyệt gửi Sec-Fetch-Site; trang khác không gửi được JSON khi không qua CORS.
function checkPost(request) {
  if (!String(request.headers['content-type'] || '').startsWith('application/json')) throw fail(415, 'bad_request', 'Yêu cầu không hợp lệ')
  const site = request.headers['sec-fetch-site']
  if (site && site !== 'same-origin') throw fail(403, 'forbidden', 'Yêu cầu không hợp lệ')
  if (!enabled()) throw fail(503, 'disabled', 'Đăng ký tra cứu đang tạm ngừng. Anh chị thử lại sau.')
  return request.body && typeof request.body === 'object' ? request.body : {}
}

// Lỗi kèm ô sai / thời gian chờ: trả thẳng, vì bộ xử lý lỗi chung chỉ giữ error + message.
async function handle(reply, run) {
  try {
    return await run()
  } catch (error) {
    if (error && !(error instanceof Error) && error.statusCode < 500) {
      const { statusCode, ...body } = error
      return reply.code(statusCode).send({ ok: false, ...body })
    }
    throw error
  }
}

function startSession(reply, user) {
  const { value, maxAgeSec } = session.issue(user.id)
  reply.setCookie(session.COOKIE, value, session.cookieOpts(maxAgeSec))
}

const publicUser = (user) => ({ signedIn: true, name: user.full_name, email: user.email, needPhone: ldpUsers.needsPhone(user) })

async function currentUser(request) {
  const id = session.read(request.cookies[session.COOKIE])
  return id ? ldpUsers.active(id) : null
}

async function ldpRoutes(fastify) {
  const sendLimit = { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } }, bodyLimit: 4096 }

  fastify.post('/public/ldp/signup', sendLimit, (request, reply) => handle(reply, async () => {
    const body = checkPost(request)
    // Ô bẫy hoặc gửi quá nhanh sau khi mở trang: trả như thành công, không gửi thư.
    const elapsed = Number(body.elapsed_ms)
    if (String(body.website || '').trim() || !(elapsed >= MIN_FILL_MS)) {
      request.log.info({ ip: request.ip, elapsed }, 'Bỏ đăng ký tra cứu nghi bot')
      return { ok: true }
    }
    const signup = ldpUsers.validSignup(body)
    await ldpUsers.sendCode({ email: signup.email, signup, ip: request.ip })
    return { ok: true }
  }))

  fastify.post('/public/ldp/login', sendLimit, (request, reply) => handle(reply, async () => {
    const body = checkPost(request)
    await ldpUsers.sendCode({ email: body.email, signup: null, ip: request.ip })
    return { ok: true }
  }))

  fastify.post('/public/ldp/verify', { config: { rateLimit: { max: 30, timeWindow: '10 minutes' } }, bodyLimit: 1024 }, (request, reply) => handle(reply, async () => {
    const body = checkPost(request)
    const { user, created } = await ldpUsers.verifyCode({ email: body.email, code: body.code, ip: request.ip })
    if (created) ldpUsers.notifySignup(user).catch((error) => request.log.error({ err: error }, 'Không gửi được thư báo khách đăng ký tra cứu'))
    startSession(reply, user)
    return { ok: true, ...publicUser(user) }
  }))

  fastify.get('/public/ldp/me', async (request, reply) => {
    reply.header('Cache-Control', 'no-store')
    const user = enabled() ? await currentUser(request) : null
    if (!user && request.cookies[session.COOKIE]) reply.clearCookie(session.COOKIE, { path: '/' })
    return user ? publicUser(user) : { signedIn: false, enabled: enabled(), google: enabled() && google.enabled() }
  })

  fastify.post('/public/ldp/phone', { bodyLimit: 1024 }, (request, reply) => handle(reply, async () => {
    const body = checkPost(request)
    const user = await currentUser(request)
    if (!user) throw fail(401, 'signed_out', 'Phiên đăng nhập đã hết. Anh chị đăng nhập lại.')
    await ldpUsers.setPhone(user.id, body.phone)
    return { ok: true }
  }))

  fastify.post('/public/ldp/logout', async (request, reply) => {
    reply.clearCookie(session.COOKIE, { path: '/' })
    return { ok: true }
  })

  // Google: dùng chung đường quay về /google/callback của trang tài khoản (không phải khai thêm trong Google Console);
  // cookie catoro_g đánh dấu ldp để callback biết cấp phiên tra cứu và quay về trang LDP.
  fastify.get('/public/ldp/google', { config: { rateLimit: { max: 20, timeWindow: '10 minutes' } } }, async (request, reply) => {
    const back = safeBack(request.query.back)
    if (!enabled() || !google.enabled()) return reply.redirect(withParam(back, 'ldp_loi=google'))
    const { url, pending } = google.start()
    reply.setCookie('catoro_g', JSON.stringify({ ...pending, ldp: true, back }), {
      path: config.basePath || '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: config.secureCookies,
      signed: true,
      maxAge: 600,
    })
    return reply.redirect(url)
  })
}

// Gọi từ /google/callback (routes/web.js) khi cookie catoro_g có ldp: true.
async function finishGoogle(request, reply, pending) {
  const back = safeBack(pending.back)
  if (request.query.error) return reply.redirect(back)
  try {
    const profile = await google.finish({ code: String(request.query.code || ''), state: String(request.query.state || ''), pending })
    const { user, created } = await ldpUsers.forGoogle(profile, request.ip)
    if (created) ldpUsers.notifySignup(user).catch((error) => request.log.error({ err: error }, 'Không gửi được thư báo khách đăng ký tra cứu'))
    startSession(reply, user)
    return reply.redirect(back)
  } catch (error) {
    request.log.info({ err: error }, 'Đăng nhập Google cho tra cứu không được')
    const code = error?.error === 'google_mismatch' ? 'google_email' : error?.error === 'account_disabled' ? 'khoa' : 'google'
    return reply.redirect(withParam(back, `ldp_loi=${code}`))
  }
}

module.exports = ldpRoutes
module.exports.finishGoogle = finishGoogle
module.exports.safeBack = safeBack
