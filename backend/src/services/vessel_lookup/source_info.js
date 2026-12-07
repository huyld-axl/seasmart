// Thẻ "Thông tin nguồn ngoài" ở trang chi tiết tàu: các mục dạng danh sách hoặc đổi theo thời gian của lần tra IMO gần nhất
// (ảnh, chuyến đang chạy, tàu chị em, lịch sử chủ / tên / cờ, giữ tàu, trừng phạt, hồ sơ đăng kiểm). Không ghi vào bảng vessel.
const { hasData } = require('./coverage')

const isoFromSeconds = (value) => {
  const seconds = Number(value)
  return Number.isFinite(seconds) && seconds > 0 ? new Date(seconds * 1000).toISOString() : null
}
const str = (value) => (value === null || value === undefined || String(value).trim() === '' ? null : String(value).trim())
const list = (value) => (Array.isArray(value) ? value : [])
const num = (value) => (value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? null : Number(value))
const newestFirst = (a, b) => String(b.since || '').localeCompare(String(a.since || ''))

// Bản ghi chưa biết dạng (giữ tàu, trừng phạt, danh sách đen): đổi thành các cặp [nhãn, chữ] để hiện được mọi kiểu.
function pairs(item) {
  if (item === null || item === undefined) return []
  if (typeof item !== 'object') return [['', String(item)]]
  return Object.entries(item)
    .filter(([, value]) => hasData(value))
    .map(([key, value]) => [key, typeof value === 'object' ? JSON.stringify(value) : String(value)])
}

// raw: bản thô đã lưu trong vessel_lookup. Trả dữ liệu đã gọn để giao diện chỉ việc hiện.
function sourceInfo(raw = {}) {
  const info = (raw.metadata && typeof raw.metadata.shipinfo === 'object' && raw.metadata.shipinfo) || {}
  const ownImo = str(raw.imo_number)
  const pic = list(info.pics).find((item) => /^https:\/\//.test(String(item?.url || '')))
  const eta = info.eta && typeof info.eta === 'object' ? info.eta : null

  const register = {}
  for (const [key, value] of Object.entries(info.reg_parsed && typeof info.reg_parsed === 'object' ? info.reg_parsed : {})) {
    if (!str(value)) continue
    const [section, ...rest] = key.split('::')
    const label = rest.join('::') || section
    ;(register[rest.length ? section : 'Khác'] ||= []).push([label, String(value).trim()])
  }

  return {
    photo: pic ? { url: pic.url, author: str(pic.author), link: str(pic.link) } : null,
    voyage: eta
      ? {
          destination: str(eta.dest),
          departed_at: isoFromSeconds(eta.dep),
          eta_at: isoFromSeconds(eta.eta),
          reported_at: isoFromSeconds(eta.rep ?? eta.ts),
          speed: num(eta.speed),
          course: num(eta.course),
          draught: num(eta.draught),
        }
      : null,
    sisters: list(info.sisters)
      .filter((item) => str(item?.imo) !== ownImo)
      .map((item) => ({ imo: str(item?.imo), mmsi: str(item?.mmsi), name: str(item?.name), type: str(item?.type) }))
      .filter((item) => item.name || item.imo),
    owners: list(info.owners).map((item) => ({ name: str(item?.name), role: num(item?.role) })).filter((item) => item.name),
    owner_history: list(info.h_owners)
      .map((item) => ({ name: str(item?.owner ?? item?.name), role: num(item?.role), since: isoFromSeconds(item?.dt) }))
      .filter((item) => item.name)
      .sort(newestFirst),
    name_history: list(info.h_names).map((item) => ({ name: str(item?.sn ?? item?.name), since: isoFromSeconds(item?.dt) })).filter((item) => item.name).sort(newestFirst),
    flag_history: list(info.h_flags).map((item) => ({ code: str(item?.flag), since: isoFromSeconds(item?.dt) })).filter((item) => item.code).sort(newestFirst),
    records: {
      detentions: list(info.detentions).map(pairs).filter((item) => item.length),
      sanctions: list(info.sanctions).map(pairs).filter((item) => item.length),
      black_list: list(info.black_list).map(pairs).filter((item) => item.length),
    },
    register: Object.entries(register).map(([section, fields]) => ({ section, fields })),
  }
}

// Thêm liên kết với dữ liệu của Catoro: tàu chị em đã có (vessel_id), tên nước của mã cờ trong lịch sử cờ.
async function withCatoroLinks(db, info) {
  const out = { ...info }
  const imos = out.sisters.map((item) => item.imo).filter((imo) => /^\d{7}$/.test(imo || ''))
  if (imos.length) {
    const [known] = await db.query(`SELECT id, imo_number FROM vessel WHERE deleted_at IS NULL AND imo_number IN (${imos.map(() => '?').join(',')})`, imos)
    const byImo = new Map(known.map((item) => [item.imo_number, item.id]))
    out.sisters = out.sisters.map((item) => ({ ...item, vessel_id: byImo.get(item.imo) || null }))
  }
  const codes = [...new Set(out.flag_history.map((item) => item.code.toUpperCase()))]
  if (codes.length) {
    const [countries] = await db.query(`SELECT code, COALESCE(name_vi, name_en) AS name, flag_emoji FROM country WHERE UPPER(code) IN (${codes.map(() => '?').join(',')})`, codes)
    const byCode = new Map(countries.map((item) => [String(item.code).toUpperCase(), item]))
    out.flag_history = out.flag_history.map((item) => ({ ...item, country_name: byCode.get(item.code.toUpperCase())?.name || null, flag_emoji: byCode.get(item.code.toUpperCase())?.flag_emoji || null }))
  }
  return out
}

module.exports = { sourceInfo, withCatoroLinks }
