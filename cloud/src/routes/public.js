// API công khai cho trang giới thiệu (LDP, repo catoro-ldp, ở /intro cùng tên miền). nginx chuyển /account/public/* tới
// đây (bỏ tiền tố /account), cùng tên miền nên không cần CORS. Không cần đăng nhập.
// Chỉ có form liên hệ: chống spam bằng ô bẫy, thời gian điền tối thiểu, chỉ nhận JSON từ chính trang, giới hạn theo IP,
// gộp gửi trùng. Tra tàu công khai nằm ở API riêng của LDP (catoro-ldp: api/, đường /intro/api).
const config = require('../config')
const pool = require('../db')
const mailer = require('../services/mailer')
const { EMAIL } = require('../util')

const fail = (statusCode, error, message, extra = {}) => ({ statusCode, error, message, ...extra })

// ---- Form liên hệ ----
const PHONE = /^(\+?84|0)\d{9,10}$/
const LINK = /https?:|www\.|<|>/i
const MIN_FILL_MS = 3000
const clean = (value, max) => String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().replace(/\s+/g, ' ').slice(0, max)

function validLead(body) {
  const lead = { name: clean(body.name, 121), company: clean(body.company, 201), contact: clean(body.contact, 121) }
  const fields = []
  if (!lead.name || lead.name.length > 120 || LINK.test(lead.name)) fields.push('name')
  if (!lead.company || lead.company.length > 200 || LINK.test(lead.company)) fields.push('company')
  const compact = lead.contact.replace(/[\s.-]/g, '')
  if (!(PHONE.test(compact) || (EMAIL.test(lead.contact) && lead.contact.length <= 120))) fields.push('contact')
  if (fields.length) throw fail(400, 'invalid', fields.length === 1 && fields[0] === 'contact' ? 'Số điện thoại hoặc email chưa đúng.' : 'Anh chị điền đủ ba mục giúp Axalize nhé.', { fields })
  return lead
}

// Chỉ nhận từ chính trang: trình duyệt gửi Sec-Fetch-Site; trang khác không gửi được JSON khi không qua CORS.
function fromOwnSite(request) {
  const site = request.headers['sec-fetch-site']
  return !site || site === 'same-origin'
}

async function notify(lead, id) {
  const to = config.leadEmail || config.adminEmail
  if (!to) return
  const when = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
  await mailer.send({
    to,
    subject: `Khách để lại thông tin: ${lead.company}`,
    text: `Có khách để lại thông tin ở trang giới thiệu Catoro (#${id}, ${when}).\n\nHọ tên: ${lead.name}\nĐơn vị: ${lead.company}\nLiên hệ: ${lead.contact}\n\nXem tất cả ở khu quản trị, mục Khách liên hệ.`,
  })
}

// Lỗi kèm ô sai: trả thẳng, vì bộ xử lý lỗi chung chỉ giữ error + message.
async function withExtras(reply, run) {
  try {
    return await run()
  } catch (error) {
    if (error && !(error instanceof Error) && error.statusCode < 500 && error.fields) {
      const { statusCode, ...body } = error
      return reply.code(statusCode).send(body)
    }
    throw error
  }
}

async function publicRoutes(fastify) {
  fastify.post('/public/leads', { bodyLimit: 4096, config: { rateLimit: { max: 5, timeWindow: '1 hour' } } }, (request, reply) => withExtras(reply, async () => {
    if (!String(request.headers['content-type'] || '').startsWith('application/json')) throw fail(415, 'bad_request', 'Yêu cầu không hợp lệ')
    if (!fromOwnSite(request)) throw fail(403, 'forbidden', 'Yêu cầu không hợp lệ')
    const body = request.body && typeof request.body === 'object' ? request.body : {}
    // Ô bẫy (người không thấy, bot hay điền) hoặc gửi quá nhanh sau khi mở trang: trả như thành công, không lưu.
    const elapsed = Number(body.elapsed_ms)
    if (clean(body.website, 200) || !(elapsed >= MIN_FILL_MS)) {
      request.log.info({ ip: request.ip, elapsed }, 'Bỏ form liên hệ nghi spam')
      return reply.code(201).send({ ok: true })
    }
    const lead = validLead(body)
    // Gửi lại cùng số / email trong 24 giờ: không lưu thêm, không báo lại.
    const { rows: [dupe] } = await pool.query(
      "SELECT id FROM lead WHERE lower(regexp_replace(contact, '[\\s.-]', '', 'g')) = $1 AND created_at > NOW() - INTERVAL '24 hours' LIMIT 1",
      [lead.contact.replace(/[\s.-]/g, '').toLowerCase()]
    )
    if (dupe) return reply.code(201).send({ ok: true })
    const { rows: [row] } = await pool.query(
      'INSERT INTO lead (name, company, contact, page, ip, user_agent) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
      [lead.name, lead.company, lead.contact, clean(body.page, 200) || null, request.ip, clean(request.headers['user-agent'], 300) || null]
    )
    try {
      await notify(lead, row.id)
    } catch (error) {
      request.log.error({ err: error }, 'Không gửi được thư báo khách liên hệ')
    }
    return reply.code(201).send({ ok: true })
  }))
}

module.exports = publicRoutes
