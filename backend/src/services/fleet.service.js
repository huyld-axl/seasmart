const { assertVersion } = require('../utils/row_version')
const { ownSql } = require('../utils/pic')
const { isValidImo } = require('../utils/imo')
const { assertOwnerData, assertVesselData } = require('../utils/field_rules')
const { trashFiles } = require('../utils/file_trash')
const sharp = require('sharp')
const { withTransaction } = require('../utils/transaction')
const fileStore = require('../utils/file_store')
const tree = require('../utils/readable_tree')
const fileLayout = require('./file_layout.service')
const { sourceInfo, withCatoroLinks } = require('./vessel_lookup/source_info')

const MAX_LIST_LIMIT = 100

// Cột được phép ghi cho từng bảng (pickAllowed)
const VESSEL_COLUMNS = [
  'vessel_name', 'vessel_name_prev', 'imo_number', 'call_sign', 'mmsi', 'official_number', 'inmarsat_number',
  'vessel_type_id', 'flag_country_id', 'year_built', 'port_of_registry_id', 'classification_society', 'status', 'class_status',
  'class_number', 'class_notation', 'solas_category', 'trade_area', 'ice_class',
  'shipyard', 'hull_number', 'ship_design', 'delivery_date', 'last_dry_dock', 'next_dry_dock',
  'gross_tonnage', 'net_tonnage', 'deadweight', 'length_overall', 'breadth', 'depth', 'draft', 'service_speed', 'passenger_capacity', 'crew_capacity',
  'teu', 'teu_14', 'reefer_capacity', 'liquid_capacity', 'hold_count', 'tank_capacity', 'cargo_gear',
  'grain_capacity', 'ore_capacity', 'reefer_cargo_capacity', 'car_capacity', 'truck_capacity', 'fuel_capacity', 'stern_thruster',
  'engine_power_kw', 'engine_type', 'engine_maker', 'engine_model', 'engine_rpm', 'propulsion_type',
  'aux_engine_count', 'aux_engine_power_kw', 'aux_engine_info', 'thruster_power_kw', 'voltage_system', 'dp_class', 'has_boiler', 'has_refrigeration', 'has_scrubber', 'boiler_info',
  'ship_owner_id', 'technical_manager', 'commercial_manager', 'estimated_value', 'newbuild_price', 'crew_nationality', 'service_note', 'notes',
]
const OWNER_COLUMNS = [
  'company_name', 'company_name_en', 'country_id', 'tax_id', 'address', 'phone', 'zalo', 'fax', 'email', 'website',
  'is_active', 'notes',
]
const CONTACT_MAX = 20
const LOGO_MAX_BYTES = 2 * 1024 * 1024
// Ảnh nhỏ của logo: tệp phát sinh trong kho nội bộ (file_store.derived), tạo lúc cần.
const ensureLogoThumb = (logoRef) => fileStore.derived(logoRef, '-thumb.webp', (buffer) =>
  sharp(buffer).rotate().resize(96, 96, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer())
const VESSEL_STATUSES = ['ACTIVE', 'LAID_UP', 'UNDER_CONSTRUCTION', 'SCRAPPED']
// Ảnh tàu: JPG / PNG / WebP tối đa 5 MB. Ảnh nhỏ (đầu trang, form) tạo lúc cần như logo.
const PHOTO_MAX_BYTES = 5 * 1024 * 1024
const ensurePhotoThumb = (ref) => fileStore.derived(ref, '-thumb.webp', (buffer) =>
  sharp(buffer).rotate().resize(480, 320, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer())
// Chỉ tải ảnh từ máy chủ ảnh của nguồn tra IMO (không cho backend gọi tới địa chỉ tuỳ ý).
const PHOTO_SOURCE_HOSTS = ['static.vesselfinder.net']

function pickAllowed(data, allowed) {
  return Object.fromEntries(
    Object.entries(data || {})
      .filter(([key]) => allowed.includes(key))
      .map(([key, value]) => [key, value === '' ? null : value])
  )
}

function paging(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1)
  const limit = Math.min(MAX_LIST_LIMIT, Math.max(1, Number.parseInt(query.limit, 10) || 20))
  return { page, limit, offset: (page - 1) * limit }
}

// Người liên hệ gửi từ form: bỏ dòng trống, tối đa CONTACT_MAX người, đúng một người chính (mặc định người đầu tiên) nếu có người.
function cleanContacts(list) {
  const text = (value, max) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null)
  const rows = (Array.isArray(list) ? list : [])
    .map((item) => ({
      name: text(item?.name, 150), position: text(item?.position, 100), phone: text(item?.phone, 30), zalo: text(item?.zalo, 300), email: text(item?.email, 150),
      whatsapp: text(item?.whatsapp, 300), line_id: text(item?.line_id, 300), wechat_id: text(item?.wechat_id, 300), is_primary: Boolean(item?.is_primary),
    }))
    .filter((item) => item.name || item.position || item.phone || item.zalo || item.email || item.whatsapp || item.line_id || item.wechat_id)
  if (rows.some((item) => !item.name)) throw { statusCode: 400, message: 'Người liên hệ cần có họ tên' }
  if (rows.length > CONTACT_MAX) throw { statusCode: 400, message: `Tối đa ${CONTACT_MAX} người liên hệ` }
  const primary = rows.findIndex((item) => item.is_primary)
  return rows.map((item, index) => ({ ...item, is_primary: index === (primary === -1 ? 0 : primary) }))
}

async function replaceContacts(conn, ownerId, contacts) {
  await conn.query('DELETE FROM ship_owner_contact WHERE ship_owner_id = ?', [ownerId])
  for (const [index, item] of contacts.entries()) {
    await conn.query(
      'INSERT INTO ship_owner_contact (ship_owner_id, name, position, phone, zalo, email, whatsapp, line_id, wechat_id, is_primary, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [ownerId, item.name, item.position, item.phone, item.zalo, item.email, item.whatsapp, item.line_id, item.wechat_id, item.is_primary ? 1 : 0, index]
    )
  }
}

function validateVessel(data) {
  assertVesselData(data)
  if (data.imo_number != null && !isValidImo(data.imo_number)) {
    throw { statusCode: 400, message: 'IMO sai số kiểm tra' }
  }
}

async function duplicateGuard(promise, message) {
  try {
    return await promise
  } catch (error) {
    if (error.code === '23505') throw { statusCode: 409, message }
    throw error
  }
}

const VESSEL_SELECT = `SELECT v.id, v.version, v.vessel_name, v.vessel_name_prev, v.imo_number, v.call_sign, v.mmsi, v.official_number, v.inmarsat_number,
    v.vessel_type_id, vt.name_vi AS vessel_type_name, v.flag_country_id, COALESCE(c.name_vi, c.name_en) AS flag_name, c.code AS flag_code, c.flag_emoji AS flag_emoji,
    v.year_built, v.port_of_registry_id, p.name AS port_of_registry_name, v.classification_society, v.status, v.class_status,
    v.class_number, v.class_notation, v.solas_category, v.trade_area, v.ice_class,
    v.shipyard, v.hull_number, v.ship_design, v.delivery_date, v.last_dry_dock, v.next_dry_dock,
    v.gross_tonnage, v.net_tonnage, v.deadweight, v.length_overall, v.breadth, v.depth, v.draft, v.service_speed, v.passenger_capacity, v.crew_capacity,
    v.teu, v.teu_14, v.reefer_capacity, v.liquid_capacity, v.hold_count, v.tank_capacity, v.cargo_gear,
    v.grain_capacity, v.ore_capacity, v.reefer_cargo_capacity, v.car_capacity, v.truck_capacity, v.fuel_capacity, v.stern_thruster,
    v.engine_power_kw, v.engine_type, v.engine_maker, v.engine_model, v.engine_rpm, v.propulsion_type,
    v.aux_engine_count, v.aux_engine_power_kw, v.aux_engine_info, v.thruster_power_kw, v.voltage_system, v.dp_class, v.has_boiler, v.has_refrigeration, v.has_scrubber, v.boiler_info,
    v.ship_owner_id, o.company_name AS ship_owner_name,
    v.technical_manager, v.commercial_manager, v.estimated_value, v.newbuild_price, v.crew_nationality, v.service_note, v.notes, v.updated_at,
    (v.photo_path IS NOT NULL) AS has_photo, v.photo_source, v.photo_updated_at,
    (SELECT COUNT(*) FROM seafarer_voyage sv WHERE sv.vessel_id = v.id AND sv.leave_date IS NULL AND sv.deleted_at IS NULL) AS crew_on_board
  FROM vessel v
  LEFT JOIN vessel_type vt ON vt.id = v.vessel_type_id
  LEFT JOIN country c ON c.id = v.flag_country_id
  LEFT JOIN port p ON p.id = v.port_of_registry_id
  LEFT JOIN ship_owner o ON o.id = v.ship_owner_id`

const OWNER_SELECT = `SELECT o.id, o.version, o.company_name, o.company_name_en, o.country_id, COALESCE(c.name_vi, c.name_en) AS country_name, c.code AS country_code, c.flag_emoji AS country_flag_emoji,
    o.tax_id, o.address, o.phone, o.zalo, o.fax, o.email, o.website,
    o.is_active, o.notes, o.updated_at, o.logo_updated_at,
    (SELECT COALESCE(json_agg(json_build_object('id', ct.id, 'name', ct.name, 'position', ct.position, 'phone', ct.phone, 'zalo', ct.zalo, 'email', ct.email, 'whatsapp', ct.whatsapp, 'line_id', ct.line_id, 'wechat_id', ct.wechat_id, 'is_primary', ct.is_primary = 1)
       ORDER BY ct.is_primary DESC, ct.sort_order, ct.id), '[]'::json) FROM ship_owner_contact ct WHERE ct.ship_owner_id = o.id) AS contacts,
    (o.logo_path IS NOT NULL) AS has_logo,
    (SELECT COUNT(*) FROM vessel v WHERE v.ship_owner_id = o.id AND v.deleted_at IS NULL) AS vessel_count,
    (SELECT COUNT(*) FROM export_pack ep WHERE ep.ship_owner_id = o.id AND ep.deleted_at IS NULL) AS pack_count
  FROM ship_owner o
  LEFT JOIN country c ON c.id = o.country_id`

function sniffLogo(buffer) {
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg'
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'image/png'
  return null
}

function sniffPhoto(buffer) {
  if (buffer.length > 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  return sniffLogo(buffer)
}
const PHOTO_EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }

// Tải ảnh từ link ảnh của nguồn tra IMO: chỉ https tới host cho phép, không theo chuyển hướng, tối đa PHOTO_MAX_BYTES.
async function downloadSourcePhoto(url, fetchImpl = fetch) {
  let target
  try {
    target = new URL(url)
  } catch {
    throw { statusCode: 400, message: 'Link ảnh của nguồn ngoài không hợp lệ' }
  }
  if (target.protocol !== 'https:' || !PHOTO_SOURCE_HOSTS.includes(target.hostname)) throw { statusCode: 400, message: 'Không tải ảnh từ địa chỉ này' }
  let response
  try {
    response = await fetchImpl(target.href, { redirect: 'error', signal: AbortSignal.timeout(20000) })
  } catch {
    throw { statusCode: 502, message: 'Không tải được ảnh từ nguồn ngoài. Kiểm tra kết nối mạng rồi thử lại.' }
  }
  if (!response.ok) throw { statusCode: 502, message: 'Nguồn ngoài không còn ảnh này' }
  if (Number(response.headers.get('content-length')) > PHOTO_MAX_BYTES) throw { statusCode: 413, message: 'Ảnh của nguồn ngoài lớn hơn 5 MB' }
  const buffer = Buffer.from(await response.arrayBuffer())
  if (buffer.length > PHOTO_MAX_BYTES) throw { statusCode: 413, message: 'Ảnh của nguồn ngoài lớn hơn 5 MB' }
  return buffer
}

const fleetService = {
  async listVessels(pool, query) {
    const { limit, offset } = paging(query)
    const params = []
    let search = ''
    if (query.search) {
      search = ' AND (unaccent(v.vessel_name::text) ILIKE unaccent(?) OR unaccent(v.imo_number::text) ILIKE unaccent(?) OR unaccent(o.company_name::text) ILIKE unaccent(?))'
      params.push(`%${query.search}%`, `%${query.search}%`, `%${query.search}%`)
    }
    if (query.ship_owner_id) {
      search += ' AND (v.ship_owner_id = ? OR v.ship_owner_id IS NULL)'
      params.push(Number(query.ship_owner_id))
    }
    const status = VESSEL_STATUSES.includes(query.status) ? query.status : null
    const from = 'FROM vessel v LEFT JOIN ship_owner o ON o.id = v.ship_owner_id WHERE v.deleted_at IS NULL'
    const [rows] = await pool.query(
      `${VESSEL_SELECT} WHERE v.deleted_at IS NULL${search}${status ? ' AND v.status = ?' : ''} ORDER BY v.vessel_name LIMIT ? OFFSET ?`,
      [...params, ...(status ? [status] : []), limit, offset]
    )
    const [countRows] = await pool.query(`SELECT v.status, COUNT(*) AS n ${from}${search} GROUP BY v.status`, params)
    const counts = { all: 0, ...Object.fromEntries(VESSEL_STATUSES.map((key) => [key, 0])) }
    for (const row of countRows) {
      counts[row.status] = Number(row.n)
      counts.all += Number(row.n)
    }
    return { data: rows, total: status ? counts[status] : counts.all, counts }
  },

  async getVessel(pool, id) {
    const [[row]] = await pool.query(`${VESSEL_SELECT} WHERE v.id = ? AND v.deleted_at IS NULL`, [id])
    if (!row) throw { statusCode: 404, message: 'Không tìm thấy tàu' }
    return row
  },

  // Thẻ Thông tin nguồn ngoài: lần tra IMO gần nhất có kết quả của tàu này (mọi nguồn), đã gọn bằng sourceInfo.
  // Tàu chị em đã có trong Catoro kèm vessel_id; mã cờ trong lịch sử cờ kèm tên nước.
  async getVesselSource(pool, id) {
    const vessel = await this.getVessel(pool, id)
    if (!vessel.imo_number) return { imo_number: null, found: false }
    const [[row]] = await pool.query(
      `SELECT provider, raw, to_char(fetched_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS fetched_at FROM vessel_lookup
       WHERE imo_number = ? AND status = 'FOUND' AND raw IS NOT NULL ORDER BY fetched_at DESC LIMIT 1`,
      [vessel.imo_number]
    )
    if (!row) return { imo_number: vessel.imo_number, found: false }
    const info = await withCatoroLinks(pool, sourceInfo(row.raw))
    return { imo_number: vessel.imo_number, found: true, provider: row.provider, fetched_at: row.fetched_at, ...info }
  },

  async getVesselDetail(pool, id) {
    const vessel = await this.getVessel(pool, id)
    return { ...vessel, usage: await this.vesselUsage(pool, id) }
  },

  // Các chuyến đi tàu đã khớp với tàu này, mới nhất trước. Đang trên tàu là chuyến chưa có ngày rời.
  async createVessel(pool, body) {
    const data = pickAllowed(body, VESSEL_COLUMNS)
    if (!data.vessel_name) throw { statusCode: 400, message: 'Thiếu tên tàu' }
    validateVessel(data)
    const cols = Object.keys(data)
    const [result] = await duplicateGuard(
      pool.query(`INSERT INTO vessel (${cols.map((c) => `"${c}"`).join(',')}) VALUES (${cols.map(() => '?').join(',')})`, Object.values(data)),
      'IMO này đã có trong danh mục'
    )
    return this.getVessel(pool, result.insertId)
  },

  async updateVessel(pool, id, body) {
    const data = pickAllowed(body, VESSEL_COLUMNS)
    if (!Object.keys(data).length) throw { statusCode: 400, message: 'Không có dữ liệu hợp lệ' }
    if ('vessel_name' in data && !data.vessel_name) throw { statusCode: 400, message: 'Thiếu tên tàu' }
    validateVessel(data)
    await this.getVessel(pool, id)
    const cols = Object.keys(data)
    await withTransaction(pool, async (conn) => {
      // Chống ghi đè (docs/catoro-ke-hoach-desktop-gd3.md 3.4): form gửi version đã đọc.
      const [[current]] = await conn.query('SELECT id, version, updated_at FROM vessel WHERE id = ? AND deleted_at IS NULL FOR UPDATE', [id])
      await assertVersion(conn, current, body.version)
      await duplicateGuard(
        conn.query(`UPDATE vessel SET ${cols.map((c) => `"${c}" = ?`).join(',')} WHERE id = ? AND deleted_at IS NULL`, [...Object.values(data), id]),
        'IMO này đã có trong danh mục'
      )
      // Đổi tên / IMO thì thư mục ảnh tàu trong thư mục hồ sơ đổi theo.
      if ('vessel_name' in data || 'imo_number' in data) await fileLayout.enqueue(conn, 'vessel', id)
    })
    return this.getVessel(pool, id)
  },

  async softDelete(pool, table, id) {
    if (table === 'vessel') {
      const usage = await this.vesselUsage(pool, id)
      if (usage.total) throw { statusCode: 409, message: `Tàu đang được dùng ở ${usage.total} chỗ, không xoá được. Đổi trạng thái sang Nằm bờ hoặc Phá dỡ.` }
    }
    if (table === 'ship_owner') {
      const usage = await this.ownerUsage(pool, id)
      if (usage.total) throw { statusCode: 409, message: `Đối tác đang được dùng ở ${usage.total} chỗ, không xoá được. Chuyển sang Ngừng hợp tác.` }
    }
    const [result] = await pool.query(`UPDATE "${table}" SET deleted_at = NOW() WHERE id = ? AND deleted_at IS NULL`, [id])
    if (!result.affectedRows) throw { statusCode: 404, message: 'Không tìm thấy' }
    return { success: true }
  },

  async vesselUsage(pool, id) {
    // Chuyến cũ (hợp đồng còn đọc), chuyến mới và cơ hội đều chặn xoá tàu.
    const [[b]] = await pool.query(
      `SELECT (SELECT COUNT(*) FROM voyage WHERE vessel_id = ? AND deleted_at IS NULL)
        + (SELECT COUNT(*) FROM seafarer_voyage WHERE vessel_id = ? AND deleted_at IS NULL)
        + (SELECT COUNT(*) FROM opportunity WHERE vessel_id = ? AND deleted_at IS NULL) AS n`, [id, id, id])
    const [[c]] = await pool.query('SELECT COUNT(*) AS n FROM seafarer_document WHERE vessel_id = ? AND deleted_at IS NULL', [id])
    const usage = { voyages: Number(b.n), documents: Number(c.n) }
    return { ...usage, total: usage.voyages + usage.documents }
  },

  async ownerUsage(pool, id) {
    const [[a]] = await pool.query('SELECT COUNT(*) AS n FROM vessel WHERE ship_owner_id = ? AND deleted_at IS NULL', [id])
    const [[b]] = await pool.query('SELECT COUNT(*) AS n FROM voyage WHERE ship_owner_id = ? AND deleted_at IS NULL', [id])
    const [[c]] = await pool.query('SELECT COUNT(*) AS n FROM export_pack WHERE ship_owner_id = ? AND deleted_at IS NULL', [id])
    const usage = { vessels: Number(a.n), voyages: Number(b.n), packs: Number(c.n) }
    return { ...usage, total: usage.vessels + usage.voyages + usage.packs }
  },

  async restore(pool, table, id) {
    const [result] = await duplicateGuard(
      pool.query(`UPDATE "${table}" SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL`, [id]),
      'Không khôi phục được: mã hoặc IMO đã được dùng cho bản ghi khác'
    )
    if (!result.affectedRows) throw { statusCode: 404, message: 'Không có bản ghi đã xoá để khôi phục' }
    return { success: true }
  },

  async listOwners(pool, query) {
    const { limit, offset } = paging(query)
    const params = []
    let search = ''
    if (query.search) {
      search = ' AND (unaccent(o.company_name::text) ILIKE unaccent(?) OR EXISTS (SELECT 1 FROM ship_owner_contact ct WHERE ct.ship_owner_id = o.id AND unaccent(ct.name::text) ILIKE unaccent(?)))'
      params.push(`%${query.search}%`, `%${query.search}%`)
    }
    if (Number.isInteger(Number(query.country_id)) && Number(query.country_id) > 0) {
      search += ' AND o.country_id = ?'
      params.push(Number(query.country_id))
    }
    const present = (column) => `NULLIF(BTRIM(${column}), '') IS NOT NULL`
    for (const missing of new Set(String(query.missing || '').split(','))) {
      if (missing === 'primary') search += ' AND NOT EXISTS (SELECT 1 FROM ship_owner_contact ct WHERE ct.ship_owner_id = o.id AND ct.is_primary = 1)'
      if (missing === 'phone' || missing === 'email') {
        search += ` AND NOT (${present(`o.${missing}`)}) AND NOT EXISTS (SELECT 1 FROM ship_owner_contact ct WHERE ct.ship_owner_id = o.id AND ${present(`ct.${missing}`)})`
      }
    }
    const channelColumns = { zalo: 'zalo', whatsapp: 'whatsapp', line: 'line_id', wechat: 'wechat_id' }
    for (const channel of new Set(String(query.channels || '').split(','))) {
      const column = channelColumns[channel]
      if (!column) continue
      const contactHasChannel = `EXISTS (SELECT 1 FROM ship_owner_contact ct WHERE ct.ship_owner_id = o.id AND ${present(`ct.${column}`)})`
      search += channel === 'zalo' ? ` AND (${present('o.zalo')} OR ${contactHasChannel})` : ` AND ${contactHasChannel}`
    }
    const active = query.active === '1' ? 1 : query.active === '0' ? 0 : null
    const [rows] = await pool.query(
      `${OWNER_SELECT} WHERE o.deleted_at IS NULL${search}${active == null ? '' : ' AND o.is_active = ?'} ORDER BY o.company_name LIMIT ? OFFSET ?`,
      [...params, ...(active == null ? [] : [active]), limit, offset]
    )
    const [countRows] = await pool.query(`SELECT o.is_active, COUNT(*) AS n FROM ship_owner o WHERE o.deleted_at IS NULL${search} GROUP BY o.is_active`, params)
    const counts = { all: 0, active: 0, inactive: 0 }
    for (const row of countRows) {
      counts[Number(row.is_active) === 1 ? 'active' : 'inactive'] = Number(row.n)
      counts.all += Number(row.n)
    }
    const total = active == null ? counts.all : active === 1 ? counts.active : counts.inactive
    return { data: rows, total, counts }
  },

  async getOwner(pool, id) {
    const [[row]] = await pool.query(`${OWNER_SELECT} WHERE o.id = ? AND o.deleted_at IS NULL`, [id])
    if (!row) throw { statusCode: 404, message: 'Không tìm thấy đối tác' }
    return row
  },

  async getOwnerDetail(pool, id) {
    const owner = await this.getOwner(pool, id)
    const [vessels] = await pool.query(
      `SELECT v.id, v.vessel_name, v.imo_number, vt.name_vi AS vessel_type_name, v.status,
              (SELECT COUNT(*) FROM seafarer_voyage sv WHERE sv.vessel_id = v.id AND sv.leave_date IS NULL AND sv.deleted_at IS NULL) AS crew_on_board
       FROM vessel v LEFT JOIN vessel_type vt ON vt.id = v.vessel_type_id
       WHERE v.ship_owner_id = ? AND v.deleted_at IS NULL ORDER BY v.vessel_name`,
      [id]
    )
    const [packs] = await pool.query(
      `SELECT p.id, p.title, p.created_at, s.full_name AS seafarer_name, s.id AS seafarer_id
       FROM export_pack p JOIN seafarer s ON s.id = p.seafarer_id
       WHERE p.ship_owner_id = ? AND p.deleted_at IS NULL ORDER BY p.id DESC LIMIT 5`,
      [id]
    )
    const usage = await this.ownerUsage(pool, id)
    return { ...owner, vessels, recent_packs: packs, usage }
  },

  async listOwnerVessels(pool, ownerId) {
    await this.getOwner(pool, ownerId)
    const [rows] = await pool.query(`
      SELECT v.id, v.vessel_name, v.imo_number, v.status, vt.name_vi AS vessel_type_name,
             COALESCE(c.name_vi, c.name_en) AS flag_name, c.code AS flag_code, c.flag_emoji AS flag_emoji, v.ship_owner_id, o.company_name AS current_owner_name,
             (v.ship_owner_id = ?) IS TRUE AS is_current,
             h.id AS ownership_id, h.started_at, h.ended_at
      FROM vessel v
      LEFT JOIN vessel_type vt ON vt.id = v.vessel_type_id
      LEFT JOIN country c ON c.id = v.flag_country_id
      LEFT JOIN ship_owner o ON o.id = v.ship_owner_id
      LEFT JOIN LATERAL (
        SELECT id, started_at, ended_at FROM vessel_ownership
        WHERE vessel_id = v.id AND ship_owner_id = ?
        ORDER BY ended_at DESC NULLS FIRST, id DESC LIMIT 1
      ) h ON TRUE
      WHERE v.deleted_at IS NULL AND (v.ship_owner_id = ? OR EXISTS (
        SELECT 1 FROM vessel_ownership vh WHERE vh.vessel_id = v.id AND vh.ship_owner_id = ?
      ))
      ORDER BY is_current DESC, v.vessel_name`, [ownerId, ownerId, ownerId, ownerId])
    return { data: rows }
  },

  async linkOwnerVessel(pool, ownerId, body, connection = null) {
    const link = async (conn) => {
      const [[owner]] = await conn.query('SELECT id, is_active FROM ship_owner WHERE id = ? AND deleted_at IS NULL FOR SHARE', [ownerId])
      if (!owner) throw { statusCode: 404, message: 'Không tìm thấy đối tác' }
      if (Number(owner.is_active) !== 1) throw { statusCode: 409, message: 'Đối tác đã ngừng hợp tác' }
      const [[vessel]] = await conn.query('SELECT id, ship_owner_id FROM vessel WHERE id = ? AND deleted_at IS NULL FOR UPDATE', [body.vessel_id])
      if (!vessel) throw { statusCode: 404, message: 'Không tìm thấy tàu' }
      const current = body.is_current !== false
      const start = body.started_at || null
      const end = current ? null : body.ended_at
      if (!current && (!start || !end || end < start)) throw { statusCode: 400, message: 'Thời gian sở hữu không hợp lệ' }
      if (vessel.ship_owner_id !== body.expected_owner_id) throw { statusCode: 409, message: 'Chủ tàu đã thay đổi. Hãy tải lại danh sách và chọn lại tàu.' }
      if (current && vessel.ship_owner_id && vessel.ship_owner_id !== ownerId && start) {
        const [[previous]] = await conn.query('SELECT started_at FROM vessel_ownership WHERE vessel_id = ? AND ship_owner_id = ? AND ended_at IS NULL ORDER BY id DESC LIMIT 1', [vessel.id, vessel.ship_owner_id])
        const previousStart = previous?.started_at instanceof Date ? previous.started_at.toISOString().slice(0, 10) : String(previous?.started_at || '').slice(0, 10)
        if (previousStart && start < previousStart) throw { statusCode: 400, message: 'Ngày bắt đầu sở hữu mới không được trước ngày bắt đầu sở hữu của chủ tàu hiện tại' }
      }
      if (current) {
        if (vessel.ship_owner_id !== ownerId) await conn.query('UPDATE vessel SET ship_owner_id = ? WHERE id = ?', [ownerId, vessel.id])
        if (start) {
          await conn.query('UPDATE vessel_ownership SET started_at = ? WHERE vessel_id = ? AND ship_owner_id = ? AND ended_at IS NULL', [start, vessel.id, ownerId])
          await conn.query('UPDATE vessel_ownership SET ended_at = ? WHERE id = (SELECT id FROM vessel_ownership WHERE vessel_id = ? AND ship_owner_id <> ? ORDER BY ended_at DESC NULLS FIRST, id DESC LIMIT 1) AND ended_at > ?', [start, vessel.id, ownerId, start])
        }
      } else if (vessel.ship_owner_id === ownerId) {
        await conn.query('UPDATE vessel SET ship_owner_id = NULL WHERE id = ?', [vessel.id])
        await conn.query('UPDATE vessel_ownership SET started_at = ?, ended_at = ? WHERE id = (SELECT id FROM vessel_ownership WHERE vessel_id = ? AND ship_owner_id = ? ORDER BY id DESC LIMIT 1)', [start, end, vessel.id, ownerId])
      } else if (body.ownership_id) {
        await conn.query('UPDATE vessel_ownership SET started_at = ?, ended_at = ? WHERE id = ? AND vessel_id = ? AND ship_owner_id = ?', [start, end, body.ownership_id, vessel.id, ownerId])
      } else {
        await conn.query('INSERT INTO vessel_ownership (vessel_id, ship_owner_id, started_at, ended_at) VALUES (?, ?, ?, ?)', [vessel.id, ownerId, start, end])
      }
    }
    if (connection) await link(connection)
    else await withTransaction(pool, link)
    return { success: true }
  },

  async listOwnerVesselCrew(pool, ownerId, vesselId, createdBy = null) {
    await this.getOwner(pool, ownerId)
    const [[vessel]] = await pool.query(`SELECT v.id FROM vessel v WHERE v.id = ? AND v.deleted_at IS NULL
      AND (v.ship_owner_id = ? OR EXISTS (SELECT 1 FROM vessel_ownership h WHERE h.vessel_id = v.id AND h.ship_owner_id = ?))`, [vesselId, ownerId, ownerId])
    if (!vessel) throw { statusCode: 404, message: 'Không tìm thấy tàu liên kết' }
    const [rows] = await pool.query(`WITH active_assignments AS (
      SELECT sv.seafarer_id, sv.vessel_id, r.name_vi AS rank_name, sv.join_date AS sign_on_date
      FROM seafarer_voyage sv
      LEFT JOIN "rank" r ON r.id = sv.rank_id
      WHERE sv.leave_date IS NULL AND sv.deleted_at IS NULL
    ), current_crew AS (
      SELECT seafarer_id, rank_name, sign_on_date FROM active_assignments WHERE vessel_id = ?
    )
    SELECT s.id, s.full_name, s.seafarer_code, cc.rank_name, cc.sign_on_date
    FROM current_crew cc JOIN seafarer s ON s.id = cc.seafarer_id AND s.deleted_at IS NULL
    ${createdBy !== null ? `WHERE ${ownSql('s')}` : ''}`, [vesselId, ...(createdBy !== null ? [createdBy, createdBy] : [])])
    return { data: rows.sort((a, b) => a.full_name.localeCompare(b.full_name, 'vi')) }
  },

  async createOwner(pool, body) {
    assertOwnerData(body)
    const data = pickAllowed(body, OWNER_COLUMNS)
    if (!data.company_name) throw { statusCode: 400, message: 'Thiếu tên đối tác' }
    const contacts = cleanContacts(body.contacts)
    const cols = Object.keys(data)
    const id = await withTransaction(pool, async (conn) => {
      const [result] = await duplicateGuard(
        conn.query(`INSERT INTO ship_owner (${cols.map((c) => `"${c}"`).join(',')}) VALUES (${cols.map(() => '?').join(',')})`, Object.values(data)),
        'Đối tác đã tồn tại'
      )
      await replaceContacts(conn, result.insertId, contacts)
      for (const ownership of body.ownerships || []) await this.linkOwnerVessel(pool, result.insertId, ownership, conn)
      return result.insertId
    })
    return this.getOwner(pool, id)
  },

  async updateOwner(pool, id, body, actorId = null) {
    assertOwnerData(body)
    const data = pickAllowed(body, OWNER_COLUMNS)
    const contacts = body?.contacts === undefined ? null : cleanContacts(body.contacts)
    if (!Object.keys(data).length && !contacts) throw { statusCode: 400, message: 'Không có dữ liệu hợp lệ' }
    if ('company_name' in data && !data.company_name) {
      throw { statusCode: 400, message: 'Thiếu tên đối tác' }
    }
    const before = await this.getOwner(pool, id)
    const cols = Object.keys(data)
    await withTransaction(pool, async (conn) => {
      const [[current]] = await conn.query('SELECT id, version, updated_at FROM ship_owner WHERE id = ? AND deleted_at IS NULL FOR UPDATE', [id])
      await assertVersion(conn, current, body.version)
      if (cols.length) {
        await duplicateGuard(
          conn.query(`UPDATE ship_owner SET ${cols.map((c) => `"${c}" = ?`).join(',')} WHERE id = ? AND deleted_at IS NULL`, [...Object.values(data), id]),
          'Mã đối tác đã tồn tại'
        )
      }
      if (contacts) {
        await replaceContacts(conn, id, contacts)
        if (!cols.length) await conn.query('UPDATE ship_owner SET updated_at = NOW() WHERE id = ?', [id])
      }
      // Đổi tên đối tác: thư mục Đối tác/<tên> đổi theo.
      if ('company_name' in data) await fileLayout.enqueue(conn, 'partner', id)
      const after = await this.getOwner(conn, id)
      const changes = {}
      for (const field of [...cols, ...(contacts ? ['contacts'] : [])]) {
        const from = field === 'contacts' ? cleanContacts(before[field]) : before[field] ?? null
        const to = field === 'contacts' ? cleanContacts(after[field]) : after[field] ?? null
        if (JSON.stringify(from) !== JSON.stringify(to)) changes[field] = [from, to]
      }
      if (Object.keys(changes).length) await conn.query('INSERT INTO ship_owner_revision (ship_owner_id, changed_by, changes) VALUES (?, ?, ?)', [id, actorId, JSON.stringify(changes)])
    })
    return this.getOwner(pool, id)
  },

  async saveOwnerLogo(pool, id, file) {
    const buffer = await file.toBuffer()
    if (file.file?.truncated || buffer.length > LOGO_MAX_BYTES) throw { statusCode: 413, message: 'Logo lớn hơn 2 MB, chọn ảnh nhỏ hơn' }
    const mime = sniffLogo(buffer)
    if (!mime) throw { statusCode: 400, message: 'Chỉ nhận logo JPG hoặc PNG' }
    const [[row]] = await pool.query('SELECT id, company_name, logo_path FROM ship_owner WHERE id = ? AND deleted_at IS NULL', [id])
    if (!row) throw { statusCode: 404, message: 'Không tìm thấy đối tác' }

    // Logo cũ ra thùng rác trước để logo mới lấy đúng tên "Logo" trong thư mục Đối tác.
    if (row.logo_path) await trashFiles(row.logo_path, 'Thay logo đối tác', pool)
    const ext = mime === 'image/png' ? '.png' : '.jpg'
    const ref = await fileStore.put(buffer, { tree: tree.logoPath(row, ext), kind: 'logo', ext }, pool)
    await ensureLogoThumb(ref).catch(() => {})
    await pool.query('UPDATE ship_owner SET logo_path = ?, logo_mime = ?, logo_updated_at = NOW() WHERE id = ?', [ref, mime, id])
    return this.getOwner(pool, id)
  },

  async getOwnerLogo(pool, id, size = 'full') {
    const [[row]] = await pool.query('SELECT logo_path, logo_mime FROM ship_owner WHERE id = ? AND deleted_at IS NULL', [id])
    if (!row?.logo_path || !(await fileStore.exists(row.logo_path, pool))) throw { statusCode: 404, message: 'Chưa có logo' }
    if (size === 'thumb') return { stream: await fileStore.stream(await ensureLogoThumb(row.logo_path), pool), mime: 'image/webp' }
    return { stream: await fileStore.stream(row.logo_path, pool), mime: row.logo_mime }
  },

  // Ảnh tàu. source: 'upload' | 'vesselfinder'. Ảnh cũ ra thùng rác (không xoá ngay).
  async storeVesselPhoto(pool, id, buffer, source) {
    if (buffer.length > PHOTO_MAX_BYTES) throw { statusCode: 413, message: 'Ảnh tàu lớn hơn 5 MB, chọn ảnh nhỏ hơn' }
    const mime = sniffPhoto(buffer)
    if (!mime) throw { statusCode: 400, message: 'Chỉ nhận ảnh tàu JPG, PNG hoặc WebP' }
    const [[row]] = await pool.query('SELECT id, vessel_name, imo_number, photo_path FROM vessel WHERE id = ? AND deleted_at IS NULL', [id])
    if (!row) throw { statusCode: 404, message: 'Không tìm thấy tàu' }
    if (row.photo_path) await trashFiles(row.photo_path, 'Thay ảnh tàu', pool)
    const ext = PHOTO_EXT[mime]
    const ref = await fileStore.put(buffer, { tree: tree.vesselPhotoPath(row, ext), kind: 'vessel-photo', ext }, pool)
    await ensurePhotoThumb(ref).catch(() => {})
    await pool.query('UPDATE vessel SET photo_path = ?, photo_mime = ?, photo_source = ?, photo_updated_at = NOW() WHERE id = ?', [ref, mime, source, id])
    return this.getVessel(pool, id)
  },

  async saveVesselPhoto(pool, id, file) {
    const buffer = await file.toBuffer()
    if (file.file?.truncated) throw { statusCode: 413, message: 'Ảnh tàu lớn hơn 5 MB, chọn ảnh nhỏ hơn' }
    return this.storeVesselPhoto(pool, id, buffer, 'upload')
  },

  // Lưu ảnh của lần tra IMO gần nhất làm ảnh tàu (backend tự tải ảnh về kho tệp).
  async saveVesselPhotoFromSource(pool, id, fetchImpl) {
    const source = await this.getVesselSource(pool, id)
    if (!source.found || !source.photo?.url) throw { statusCode: 404, message: 'Nguồn ngoài không có ảnh của tàu này. Tra lại bằng Lấy thông minh rồi thử lại.' }
    const buffer = await downloadSourcePhoto(source.photo.url, fetchImpl)
    return this.storeVesselPhoto(pool, id, buffer, 'vesselfinder')
  },

  async getVesselPhoto(pool, id, size = 'full') {
    const [[row]] = await pool.query('SELECT photo_path, photo_mime FROM vessel WHERE id = ? AND deleted_at IS NULL', [id])
    if (!row?.photo_path || !(await fileStore.exists(row.photo_path, pool))) throw { statusCode: 404, message: 'Tàu chưa có ảnh' }
    if (size === 'thumb') return { stream: await fileStore.stream(await ensurePhotoThumb(row.photo_path), pool), mime: 'image/webp' }
    return { stream: await fileStore.stream(row.photo_path, pool), mime: row.photo_mime }
  },

  async removeVesselPhoto(pool, id) {
    const [[row]] = await pool.query('SELECT photo_path FROM vessel WHERE id = ? AND deleted_at IS NULL', [id])
    if (!row) throw { statusCode: 404, message: 'Không tìm thấy tàu' }
    await pool.query('UPDATE vessel SET photo_path = NULL, photo_mime = NULL, photo_source = NULL, photo_updated_at = NOW() WHERE id = ?', [id])
    if (row.photo_path) await trashFiles(row.photo_path, 'Gỡ ảnh tàu', pool)
    return this.getVessel(pool, id)
  },

  async removeOwnerLogo(pool, id) {
    const [[row]] = await pool.query('SELECT logo_path FROM ship_owner WHERE id = ? AND deleted_at IS NULL', [id])
    if (!row) throw { statusCode: 404, message: 'Không tìm thấy đối tác' }
    await pool.query('UPDATE ship_owner SET logo_path = NULL, logo_mime = NULL, logo_updated_at = NOW() WHERE id = ?', [id])
    if (row.logo_path) await trashFiles(row.logo_path, 'Gỡ logo đối tác', pool)
    return this.getOwner(pool, id)
  },
}

module.exports = { fleetService, pickAllowed, paging, downloadSourcePhoto, VESSEL_COLUMNS, OWNER_COLUMNS, VESSEL_STATUSES }
