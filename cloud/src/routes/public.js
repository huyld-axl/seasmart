// API công khai cho trang giới thiệu (LDP, repo catoro-ldp, ở /intro cùng tên miền). nginx chuyển /account/public/* tới
// đây (bỏ tiền tố /account), cùng tên miền nên không cần CORS. Không cần đăng nhập.
// - Tra tàu theo IMO: 2 lượt mỗi ngày (giờ Việt Nam) cho mỗi khách, nhận khách theo IP (chỉ lưu bản băm có khoá). Tra lại
//   IMO đã tra trong ngày, IMO không tìm thấy, nguồn lỗi: không tốn lượt. Kết quả lưu lại để IMO đã tra không gọi nguồn ngoài
//   lần nữa; cả trang có trần số lần gọi nguồn ngoài mỗi ngày.
// - Form liên hệ: chống spam bằng ô bẫy, thời gian điền tối thiểu, chỉ nhận JSON từ chính trang, giới hạn theo IP, gộp gửi trùng.
const crypto = require('crypto')
const config = require('../config')
const pool = require('../db')
const mailer = require('../services/mailer')
const { getSource } = require('./services')
const { EMAIL } = require('../util')

const TODAY = "(NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date"
const fail = (statusCode, error, message, extra = {}) => ({ statusCode, error, message, ...extra })

function isValidImo(value) {
  if (!/^\d{7}$/.test(String(value || ''))) return false
  const digits = String(value).split('').map(Number)
  const sum = digits.slice(0, 6).reduce((total, digit, index) => total + digit * (7 - index), 0)
  return sum % 10 === digits[6]
}

// Khách = băm IP kèm khoá cookie: không lưu IP thô, không dò ngược được từ bảng.
const visitorOf = (request) => crypto.createHmac('sha256', config.cookieSecret).update(`lookup:${request.ip}`).digest('hex')

// ---- Đổi dữ liệu thô của nguồn ngoài / danh mục tàu thành dạng LDP hiển thị ----
const first = (...values) => values.find((v) => v !== null && v !== undefined && String(v).trim() !== '') ?? null
const text = (value, max = 150) => {
  const out = value == null ? '' : String(value).trim().replace(/\s+/g, ' ')
  return out ? out.slice(0, max) : null
}
const number = (value) => {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(String(value).replace(/[,\s]/g, ''))
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}
const year = (value) => {
  const match = /\d{4}/.exec(String(value ?? ''))
  const parsed = match ? Number(match[0]) : null
  return parsed && parsed >= 1900 && parsed <= 2100 ? parsed : null
}

function fromSource(imo, raw) {
  return {
    imo,
    name: text(raw.name) || `IMO ${imo}`,
    type: text(first(raw.vessel_type, raw.type, raw.ship_type), 100),
    flag: text(first(raw.flag, raw.flag_country, raw.flag_country_name, raw.flag_state), 100),
    yearBuilt: year(raw.year_built),
    deadweight: number(raw.deadweight),
    grossTonnage: number(raw.gross_tonnage),
    enginePowerKw: number(raw.engine_power_kw),
  }
}

const fromCatalog = (row) => ({
  imo: row.imo_number,
  name: text(row.ship_name) || `IMO ${row.imo_number}`,
  type: text(first(row.ship_type, row.ship_type_group), 100),
  flag: text(row.flag_name, 100),
  yearBuilt: null,
  deadweight: null,
  grossTonnage: null,
  enginePowerKw: null,
})

// ---- Lượt tra ----
async function usedToday(visitor, db = pool) {
  const { rows } = await db.query(`SELECT imo_number, charged FROM public_lookup WHERE day = ${TODAY} AND visitor = $1`, [visitor])
  return rows
}

const remainingOf = (rows) => Math.max(0, config.publicLookup.perDay - rows.filter((r) => r.charged).length)

// Giữ một lượt trước khi tra (khoá theo khách để hai request song song không vượt 2 lượt). Trả { remaining } hoặc ném 429.
async function reserve(visitor, imo) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [visitor])
    const rows = await usedToday(visitor, client)
    const same = rows.find((r) => r.imo_number === imo)
    if (!same?.charged) {
      if (remainingOf(rows) <= 0) {
        await client.query('COMMIT')
        throw fail(429, 'quota_exceeded', 'Anh chị đã dùng hết lượt tra hôm nay.', { remaining: 0 })
      }
      await client.query(
        `INSERT INTO public_lookup (day, visitor, imo_number, charged) VALUES (${TODAY}, $1, $2, TRUE)
         ON CONFLICT (day, visitor, imo_number) DO UPDATE SET charged = TRUE`,
        [visitor, imo]
      )
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

// Không tìm thấy / lỗi: trả lại lượt vừa giữ.
const refund = (visitor, imo) => pool.query(`UPDATE public_lookup SET charged = FALSE WHERE day = ${TODAY} AND visitor = $1 AND imo_number = $2`, [visitor, imo])

// Bản lưu → nguồn ngoài → danh mục tàu (khi máy chủ chưa cấu hình nguồn ngoài). Trả vessel hoặc null (không tìm thấy).
async function findVessel(imo, visitor) {
  const { rows: [cached] } = await pool.query(
    `SELECT found, vessel FROM public_vessel WHERE imo_number = $1 AND fetched_at > NOW() - ($2 || ' days')::interval`,
    [imo, String(config.publicLookup.cacheDays)]
  )
  if (cached) return cached.found ? cached.vessel : null

  const source = getSource()
  if (!source) {
    const { rows: [row] } = await pool.query('SELECT imo_number, ship_name, ship_type, ship_type_group, flag_name FROM ship_catalog WHERE imo_number = $1', [imo])
    if (row) return fromCatalog(row)
    const { rows: [{ seeded }] } = await pool.query('SELECT EXISTS (SELECT 1 FROM ship_catalog) AS seeded')
    if (!seeded) throw fail(503, 'unavailable', 'Tra cứu tàu đang tạm dừng. Anh chị thử lại sau.')
    return null
  }

  const { rows: [{ calls }] } = await pool.query(`SELECT COUNT(*)::int AS calls FROM public_lookup WHERE day = ${TODAY} AND from_source`)
  if (calls >= config.publicLookup.sourceCapPerDay) throw fail(503, 'busy', 'Hôm nay trang đã nhận quá nhiều lượt tra. Anh chị thử lại vào ngày mai.')
  await pool.query(`UPDATE public_lookup SET from_source = TRUE WHERE day = ${TODAY} AND visitor = $1 AND imo_number = $2`, [visitor, imo])
  const result = await source.fetchByImo(imo)
  const vessel = result.found ? fromSource(imo, result.raw) : null
  await pool.query(
    `INSERT INTO public_vessel (imo_number, found, vessel) VALUES ($1, $2, $3)
     ON CONFLICT (imo_number) DO UPDATE SET found = EXCLUDED.found, vessel = EXCLUDED.vessel, fetched_at = NOW()`,
    [imo, !!vessel, vessel]
  )
  return vessel
}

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

// Lỗi kèm thông tin cho trang (lượt còn lại, ô sai): trả thẳng, vì bộ xử lý lỗi chung chỉ giữ error + message.
async function withExtras(reply, run) {
  try {
    return await run()
  } catch (error) {
    if (error && !(error instanceof Error) && error.statusCode < 500 && (error.remaining !== undefined || error.fields)) {
      const { statusCode, ...body } = error
      return reply.code(statusCode).send(body)
    }
    throw error
  }
}

async function publicRoutes(fastify) {
  fastify.get('/public/quota', async (request) => {
    const rows = await usedToday(visitorOf(request))
    return { limit: config.publicLookup.perDay, remaining: remainingOf(rows) }
  })

  fastify.get('/public/vessels/:imo', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, (request, reply) => withExtras(reply, async () => {
    const imo = String(request.params.imo || '')
    if (!isValidImo(imo)) throw fail(400, 'imo_invalid', 'Số IMO không đúng. IMO gồm 7 chữ số, số cuối là số kiểm tra.')
    const visitor = visitorOf(request)
    await reserve(visitor, imo)
    let vessel
    try {
      vessel = await findVessel(imo, visitor)
    } catch (error) {
      await refund(visitor, imo)
      throw error
    }
    if (!vessel) await refund(visitor, imo)
    const remaining = remainingOf(await usedToday(visitor))
    if (!vessel) return reply.code(404).send({ error: 'not_found', message: 'Không tìm thấy tàu với số IMO này.', remaining })
    return { vessel, remaining }
  }))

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

publicRoutes.isValidImo = isValidImo
module.exports = publicRoutes
