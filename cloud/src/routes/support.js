// Yêu cầu hỗ trợ từ app máy tính (máy chính ký bằng khoá máy chính, preHandler byMachine của routes/api.js).
// Đầu tiên: "Lưu bản sao lưu lên Google Drive / cloud" ở thẻ Sao lưu dữ liệu; bên mình liên hệ lại, xử lý từng trường hợp.
const config = require('../config')
const pool = require('../db')
const mailer = require('../services/mailer')
const { EMAIL } = require('../util')

const KINDS = { backup_cloud: 'Sao lưu lên Google Drive / cloud' }
const PROVIDERS = { google_drive: 'Google Drive', onedrive: 'OneDrive', dropbox: 'Dropbox', other: 'Khác' }
const PHONE = /^(\+?84|0)\d{9,10}$/
const DAILY_MAX = 5
const clean = (value, max) => String(value ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max)
const fail = (statusCode, message) => ({ statusCode, message })

function validRequest(body) {
  const r = {
    kind: String(body.kind || ''),
    provider: body.provider == null ? null : String(body.provider),
    contactName: clean(body.contact_name, 121),
    contact: clean(body.contact, 121),
    note: clean(body.note, 2001) || null,
    appVersion: clean(body.app_version, 40) || null,
  }
  if (!KINDS[r.kind]) throw fail(400, 'Loại yêu cầu không hợp lệ')
  if (r.provider !== null && !PROVIDERS[r.provider]) throw fail(400, 'Dịch vụ lưu trữ không hợp lệ')
  if (!r.contactName || r.contactName.length > 120) throw fail(400, 'Nhập tên người liên hệ')
  const compact = r.contact.replace(/[\s.-]/g, '')
  if (!(PHONE.test(compact) || (EMAIL.test(r.contact) && r.contact.length <= 120))) throw fail(400, 'Số điện thoại hoặc email chưa đúng')
  if (r.note && r.note.length > 2000) throw fail(400, 'Ghi chú tối đa 2000 ký tự')
  return r
}

async function supportRoutes(fastify) {
  fastify.post('/api/office/support-request', { preHandler: fastify.byMachine, bodyLimit: 8192, config: { rateLimit: { max: 5, timeWindow: '1 hour' } } }, async (request, reply) => {
    const r = validRequest(request.body || {})
    const office = request.office
    // Chống gửi dồn (ngoài giới hạn 5 lần / giờ / IP): cùng loại + dịch vụ + liên hệ trong 24 giờ thì coi như đã nhận, không lưu,
    // không gửi thư lại; mỗi văn phòng tối đa 5 yêu cầu / 24 giờ.
    const { rows: [recent] } = await pool.query(
      `SELECT COUNT(*)::int AS n,
              COUNT(*) FILTER (WHERE kind = $2 AND provider IS NOT DISTINCT FROM $3 AND lower(regexp_replace(contact, '[\\s.-]', '', 'g')) = $4)::int AS dupes
         FROM support_request WHERE office_id = $1 AND created_at > NOW() - INTERVAL '24 hours'`,
      [office.id, r.kind, r.provider, r.contact.replace(/[\s.-]/g, '').toLowerCase()]
    )
    if (recent.dupes) return reply.code(201).send({ duplicate: true })
    if (recent.n >= DAILY_MAX) throw fail(429, 'Văn phòng đã gửi nhiều yêu cầu hôm nay. Hỗ trợ Catoro sẽ liên hệ lại, thử lại sau 24 giờ.')
    const { rows: [row] } = await pool.query(
      'INSERT INTO support_request (office_id, kind, provider, contact_name, contact, note, app_version, ip) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id',
      [office.id, r.kind, r.provider, r.contactName, r.contact, r.note, r.appVersion, request.ip]
    )
    const to = config.leadEmail || config.adminEmail
    if (to) {
      try {
        await mailer.send({
          to,
          subject: `Yêu cầu hỗ trợ: ${KINDS[r.kind]} (${office.name})`,
          text: `Văn phòng ${office.name} gửi yêu cầu hỗ trợ từ app (#${row.id}).\n\nLoại: ${KINDS[r.kind]}\nDịch vụ: ${PROVIDERS[r.provider] || '—'}\nNgười liên hệ: ${r.contactName}\nLiên hệ: ${r.contact}\nGhi chú: ${r.note || '—'}\nPhiên bản app: ${r.appVersion || '—'}\n\nXem tất cả ở khu quản trị, mục Yêu cầu hỗ trợ.`,
        })
      } catch (error) {
        request.log.error({ err: error }, 'Không gửi được thư báo yêu cầu hỗ trợ')
      }
    }
    return reply.code(201).send({ id: row.id })
  })
}

supportRoutes.KINDS = KINDS
supportRoutes.PROVIDERS = PROVIDERS
module.exports = supportRoutes
