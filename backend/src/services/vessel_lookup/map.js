// Đổi dữ liệu thô của nguồn ngoài (và dòng danh mục tàu) thành bản đề xuất theo cột của bảng vessel.
// Hàm thuần: không đọc DB, `refs` là danh mục loại tàu và quốc gia đã đọc sẵn.

// Bỏ dấu, hạ chữ thường, bỏ dấu câu, gọn khoảng trắng. Dùng để so khớp tên.
function normalize(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function text(value, max) {
  if (value === null || value === undefined) return null
  const out = String(value).trim().replace(/\s+/g, ' ')
  return out ? out.slice(0, max) : null
}

// Đoạn mô tả nhiều dòng (nồi hơi, cẩu, máy phụ…): giữ xuống dòng, gọn khoảng trắng trong từng dòng, bỏ dòng trống.
function para(value, max) {
  if (value === null || value === undefined || typeof value === 'object') return null
  const out = String(value).split(/\r?\n|\r/).map((line) => line.trim().replace(/\s+/g, ' ')).filter(Boolean).join('\n')
  return out ? out.slice(0, max) : null
}

// Trường chưa từng thấy dữ liệu thật (hạt, quặng, xe, nhiên liệu, chân vịt đuôi…): giữ nguyên cách nguồn ghi thành chữ, dạng nào cũng nhận.
// Số 0 coi như nguồn không có số liệu. Danh sách: mỗi mục một dòng. Đối tượng: mỗi khoá một dòng "khoá: giá trị".
function loose(value, max) {
  const line = (item) => {
    if (item === null || item === undefined || item === '' || item === 0) return null
    if (typeof item === 'boolean') return item ? 'Có' : 'Không'
    if (typeof item === 'number') return String(item)
    if (typeof item === 'string') return para(item, max)
    if (Array.isArray(item)) return item.map(line).filter(Boolean).join('\n') || null
    if (typeof item === 'object') {
      return Object.entries(item).map(([key, inner]) => {
        const out = line(inner)
        return out ? `${key}: ${out.replace(/\n/g, ', ')}` : null
      }).filter(Boolean).join('\n') || null
    }
    return null
  }
  const out = line(value)
  return out ? out.slice(0, max) : null
}

// Chủ tàu hiện tại theo phần chi tiết của nguồn (khi phần chính không ghi owner_name): mục vai trò 0 (Chủ tàu) trong `owners`,
// không có thì lần đổi chủ gần nhất trong `h_owners`.
function currentOwner(info = {}) {
  const owners = Array.isArray(info.owners) ? info.owners : []
  const now = owners.find((item) => Number(item?.role) === 0 && typeof item?.name === 'string' && item.name.trim())
  if (now) return now.name
  const history = (Array.isArray(info.h_owners) ? info.h_owners : [])
    .filter((item) => Number(item?.role) === 0 && typeof (item?.owner ?? item?.name) === 'string')
    .sort((a, b) => Number(b?.dt || 0) - Number(a?.dt || 0))
  return history.length ? history[0].owner ?? history[0].name : null
}

// Số đầu tiên trong chữ ("Number of holds: 11", "1000 teu"); nguồn trả số thì dùng luôn.
function firstNumber(value) {
  if (typeof value === 'number') return value
  const match = /\d[\d,]*(\.\d+)?/.exec(String(value ?? ''))
  return match ? match[0] : null
}

// Số không âm; `max` để bỏ giá trị vượt ràng buộc của form (và của cột trong DB).
function number(value, max = Infinity) {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(String(value).replace(/[,\s]/g, ''))
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= max ? parsed : null
}

// Số dương (0 coi như nguồn không có số liệu).
function positive(value, max) {
  const parsed = number(value, max)
  return parsed ? parsed : null
}

// Tiền: nguồn ghi "USD 189,900,000". Chỉ nhận USD (hoặc số trơn), đơn vị khác thì bỏ.
function usd(value, max) {
  const raw = String(value ?? '').trim()
  const match = /^(?:USD|US\$|\$)?\s*([\d.,\s]+)$/i.exec(raw)
  return match ? positive(match[1], max) : null
}

function count(value, max) {
  const parsed = number(value, max)
  return parsed === null ? null : Math.round(parsed)
}

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }

// Ngày dạng "2022-07-25 00:00:00", "2022-07-25" hoặc "25 Jul 2007" -> "YYYY-MM-DD". Ngày không có thật thì bỏ.
function date(value) {
  const raw = String(value ?? '').trim()
  let parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw)?.slice(1).map(Number)
  if (!parts) {
    const match = /^(\d{1,2})[\s-]+([a-z]{3})[a-z]*[\s-]+(\d{4})$/i.exec(raw)
    parts = match && MONTHS[match[2].toLowerCase()] ? [Number(match[3]), MONTHS[match[2].toLowerCase()], Number(match[1])] : null
  }
  if (!parts) return null
  const [y, m, d] = parts
  const check = new Date(Date.UTC(y, m - 1, d))
  if (y < 1900 || y > 2100 || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

function flag(value) {
  if (value === true || value === 1 || String(value).toLowerCase() === 'true') return 1
  if (value === false || value === 0 || String(value).toLowerCase() === 'false') return 0
  return null
}

// Từ khoá trong tên loại tàu của nguồn ngoài -> mã loại tàu của Catoro. Từ trên xuống, gặp là dừng.
const TYPE_KEYWORDS = [
  [/chemical/, 'TANKER-CHEM'],
  [/\b(lng|lpg|gas)\b/, 'TANKER-GAS'],
  [/crude|oil|product|tanker/, 'TANKER-OIL'],
  [/container/, 'CONTAINER'],
  [/bulk|ore carrier|cement|limestone/, 'BULK'],
  [/general cargo|multi purpose|multipurpose|cargo/, 'GENERAL-CARGO'],
  [/ro ro|roro|vehicle|car carrier/, 'RORO'],
  [/tug/, 'TUG'],
  [/offshore|supply|platform/, 'OFFSHORE'],
  [/passenger|cruise/, 'PASSENGER'],
  [/ferry|high speed/, 'FERRY'],
  [/fishing|trawler/, 'FISHING'],
  [/dredg/, 'DREDGER'],
  [/crane/, 'CRANE'],
  [/barge/, 'BARGE'],
]

// Trả id loại tàu hoặc null. Thử khớp đúng tên tiếng Anh trước, rồi mới dò từ khoá.
function matchVesselType(raw, types = []) {
  const key = normalize(raw)
  if (!key) return null
  const exact = types.find((type) => normalize(type.name_en) === key || normalize(type.code) === key)
  if (exact) return exact.id
  const hit = TYPE_KEYWORDS.find(([pattern]) => pattern.test(key))
  const found = hit && types.find((type) => String(type.code) === hit[1])
  return found ? found.id : null
}

// Tên gọi khác của quốc gia ở các nguồn tàu biển (khác name_en trong danh mục).
const COUNTRY_ALIASES = {
  'marshall is': 'MH', 'marshall islands': 'MH', 'hong kong china': 'HK', 'hong kong': 'HK', 'korea south': 'KR', 'south korea': 'KR',
  'korea republic of': 'KR', 'russian federation': 'RU', 'united states of america': 'US', 'usa': 'US', 'uk': 'GB',
  'united kingdom': 'GB', 'great britain': 'GB', 'viet nam': 'VN', 'cayman is': 'KY', 'bahamas the': 'BS',
  'st vincent grenadines': 'VC', 'st kitts nevis': 'KN', 'cook is': 'CK', 'china people s republic of': 'CN', 'china pr': 'CN',
}

// Cảng đăng ký theo tên. Trùng tên ở nhiều nước thì ưu tiên cảng thuộc nước treo cờ.
function matchPort(raw, ports = [], countryId = null) {
  const key = normalize(raw)
  if (!key) return null
  const hits = ports.filter((port) => normalize(port.name) === key)
  const best = hits.find((port) => countryId && port.country_id === countryId) || (hits.length === 1 ? hits[0] : null)
  return best ? best.id : null
}

// Tên chính thức dài ("The Kingdom of Denmark", "Republic of Panama") -> tên ngắn để khớp danh mục.
const OFFICIAL_PREFIX = /^(the )?((kingdom|republic|commonwealth|federation|principality|grand duchy|state|union|sultanate|independent state) of )(the )?/

function matchCountry(raw, countries = []) {
  const full = normalize(raw)
  if (!full) return null
  const upper = String(raw).trim().toUpperCase()
  const byCode = countries.find((country) => String(country.code).toUpperCase() === upper)
  if (byCode) return byCode.id
  for (const key of new Set([full, full.replace(OFFICIAL_PREFIX, ''), full.replace(/^the /, '')])) {
    const byName = countries.find((country) => normalize(country.name_en) === key || normalize(country.name_vi) === key)
    if (byName) return byName.id
    const code = COUNTRY_ALIASES[key]
    const alias = code && countries.find((country) => String(country.code).toUpperCase() === code)
    if (alias) return alias.id
  }
  return null
}

function mapStatus(value) {
  const key = normalize(value)
  if (!key) return null
  if (key.includes('construction')) return 'UNDER_CONSTRUCTION'
  if (key.includes('scrap') || key.includes('broken')) return 'SCRAPPED'
  if (key.includes('laid')) return 'LAID_UP'
  return 'ACTIVE'
}

// Kiểm "không đăng kiểm" trước "đăng kiểm", vì "unclassed" cũng chứa "classed".
function mapClassStatus(value) {
  const key = normalize(value)
  // Nguồn có khi trả đường dẫn tra cứu thay cho trạng thái: không suy ra được gì.
  if (!key || /^(https?:|www\.)/i.test(String(value).trim())) return null
  if (key.includes('suspend')) return 'SUSPENDED'
  if (key.includes('withdraw')) return 'WITHDRAWN'
  if (key.includes('not class') || key.includes('unclass')) return 'UNCLASSED'
  if (key.includes('class')) return 'IN_CLASS'
  return null
}

function mapDpClass(value) {
  const key = normalize(value)
  if (!key) return null
  if (key === 'none') return 'NONE'
  const match = /dp\s*s?\s*([123])/.exec(key)
  return match ? `DP${match[1]}` : null
}

// Scrubber: nguồn ghi "Installed" / "Not installed" hoặc true/false.
function scrubber(value) {
  const bool = flag(value)
  if (bool !== null) return bool
  const key = normalize(value)
  if (!key) return null
  if (/\b(not|no|none|without)\b/.test(key)) return 0
  return /install|fitted|yes|open|closed|hybrid/.test(key) ? 1 : null
}

function year(value) {
  const match = /\d{4}/.exec(String(value ?? ''))
  const parsed = match ? Number(match[0]) : null
  return parsed && parsed >= 1900 && parsed <= 2100 ? parsed : null
}

const first = (...values) => values.find((value) => value !== null && value !== undefined && String(value).trim() !== '') ?? null

function digits(value, length) {
  const out = String(value ?? '').trim()
  return new RegExp(`^\\d{${length}}$`).test(out) ? out : null
}

function compact(object) {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== null && value !== undefined))
}

// Tên cũ: chuỗi, hoặc danh sách (chuỗi / { name }) mà phần tử đầu là tên gần nhất.
// Tên cũ gần nhất, khác tên hiện tại. Nguồn: lịch sử tên `h_names` [{ dt, sn }] (mới nhất trước), rồi `ex_names`, rồi tên lúc hạ thuỷ.
// Nguồn thường ghi cả tên hiện tại vào các mục này, nên phải loại ra.
function previousName(info = {}, currentName) {
  const history = (Array.isArray(info.h_names) ? info.h_names : []).slice().sort((a, b) => Number(b?.dt || 0) - Number(a?.dt || 0)).map((item) => item?.sn)
  const ex = Array.isArray(info.ex_names) ? info.ex_names : [info.ex_names]
  const names = [...history, ...ex.map((item) => (item && typeof item === 'object' ? item.name : item)), info.maiden_name]
  const current = normalize(currentName)
  return text(names.find((name) => text(name, 150) && normalize(name) !== current), 150)
}

// Số Inmarsat: các số trong `comm` (loại Inmarsat), nối bằng dấu phẩy nếu vừa cột; không có thì lấy trường gốc.
function inmarsat(raw, info = {}) {
  const numbers = (Array.isArray(info.comm) ? info.comm : []).filter((item) => /inmarsat/i.test(item?.type || '') && text(item?.no, 30)).map((item) => text(item.no, 30))
  const joined = [...new Set([text(raw.inmarsat_number, 30), ...numbers].filter(Boolean))].join(', ')
  return joined.length <= 30 ? text(joined, 30) : text(raw.inmarsat_number, 30) || numbers[0] || null
}

// raw: phần `data` của nguồn ngoài. Trả { proposal, unmatched, extra }.
//  proposal: chỉ các cột của vessel và chỉ trường có giá trị hợp lệ (đã khớp ràng buộc của form).
//    Trường gốc của nguồn lấy trước; thiếu thì lấy ở `metadata.shipinfo` (kích thước, NT, cảng, số đăng ký…).
//  unmatched: chữ gốc của trường khoá ngoại không khớp danh mục, để giao diện gợi ý chọn tay.
//  extra: thông tin không có cột riêng, chỉ để hiển thị.
function mapProposal(raw = {}, refs = {}) {
  const info = (raw.metadata && typeof raw.metadata.shipinfo === 'object' && raw.metadata.shipinfo) || {}
  const size = info.dimensions || {}
  const rawType = first(raw.vessel_type, raw.type, raw.ship_type)
  const rawFlag = first(raw.flag, raw.flag_country, raw.flag_country_name, raw.flag_state)
  const rawPort = first(raw.home_port, raw.port_of_registry, info.home_port)
  const typeId = matchVesselType(rawType, refs.types)
  const flagId = matchCountry(rawFlag, refs.countries)
  const portId = matchPort(rawPort, refs.ports, flagId)
  const proposal = compact({
    vessel_name: text(raw.name, 150),
    vessel_name_prev: previousName(info, raw.name),
    imo_number: digits(raw.imo_number, 7),
    mmsi: digits(raw.mmsi, 9),
    call_sign: text(raw.call_sign, 10),
    official_number: text(first(raw.official_number, info.official_number), 30),
    inmarsat_number: inmarsat(raw, info),
    vessel_type_id: typeId,
    flag_country_id: flagId,
    year_built: year(raw.year_built),
    port_of_registry_id: portId,
    classification_society: text(raw.class_society, 50),
    status: mapStatus(raw.lifecycle_status),
    class_status: mapClassStatus(raw.class_status),
    class_number: text(raw.class_number, 50),
    class_notation: text(raw.class_notation, 200),
    solas_category: text(raw.solas_category, 50),
    trade_area: text(raw.trade_area, 100),
    ice_class: text(first(raw.ice_class, info.ice_class), 30),
    shipyard: text(raw.shipyard, 200),
    hull_number: text(raw.hull_number, 30),
    ship_design: text(first(raw.ship_design, info.ship_design), 100),
    delivery_date: date(raw.delivery_date),
    last_dry_dock: date(raw.last_dry_dock),
    next_dry_dock: date(raw.next_dry_dock),
    gross_tonnage: positive(raw.gross_tonnage, 1000000),
    net_tonnage: positive(first(raw.net_tonnage, info.tonnage?.nrt), 1000000),
    deadweight: positive(raw.deadweight, 1000000),
    length_overall: positive(first(raw.length_overall, size.length_overall), 600),
    breadth: positive(first(raw.breadth, size.breadth), 200),
    depth: positive(first(raw.depth, size.depth), 200),
    draft: positive(first(raw.draft, size.draft), 100),
    teu: count(first(raw.teu, info.teu), 30000) || null,
    teu_14: count(info.teu_14, 30000) || null,
    reefer_capacity: count(firstNumber(info.reefer), 30000) || null,
    liquid_capacity: positive(info.liquid, 5000000),
    hold_count: count(firstNumber(info.holds), 100) || null,
    tank_capacity: para(typeof info.tank_cap === 'string' ? info.tank_cap.split(/;\s*/).join('\n') : null, 500),
    grain_capacity: loose(info.grain, 100),
    ore_capacity: loose(info.ore, 100),
    reefer_cargo_capacity: loose(info.ref_cap, 100),
    car_capacity: loose(info.cars, 100),
    truck_capacity: loose(info.trucks, 100),
    fuel_capacity: loose(info.fuel, 300),
    cargo_gear: para([info.gear, info.lifting].filter((item) => typeof item === 'string' && item.trim()).join('\n'), 500),
    // Tốc độ thiết kế (hải lý/giờ), không phải tốc độ hiện tại trong `eta`.
    service_speed: positive(first(raw.service_speed, info.speed), 60),
    passenger_capacity: count(raw.passenger_capacity, 20000),
    // Tàu nào cũng có thuyền viên: 0 nghĩa là nguồn không có số liệu.
    crew_capacity: count(raw.crew_capacity, 10000) || null,
    engine_power_kw: positive(raw.engine_power_kw, 500000),
    engine_type: text(raw.engine_type, 100),
    engine_maker: text(raw.engine_maker, 100),
    engine_model: text(raw.engine_model, 100),
    engine_rpm: count(raw.engine_rpm, 30000) || null,
    // `propeller` của shipinfo dễ đọc hơn; trường gốc có khi là chữ dính liền của nhiều mục.
    propulsion_type: text(first(info.propeller, raw.propulsion_type), 300),
    aux_engine_count: count(raw.aux_engine_count, 50) || null,
    aux_engine_power_kw: positive(raw.aux_engine_power_kw, 500000),
    aux_engine_info: para(info.other_engine, 500),
    boiler_info: para(info.boiler, 500),
    thruster_power_kw: positive(raw.thruster_power_kw, 100000),
    stern_thruster: loose(info.stern_thruster, 200),
    voltage_system: text(raw.voltage_system, 50),
    dp_class: mapDpClass(raw.dp_class),
    has_boiler: flag(raw.has_boiler),
    has_refrigeration: flag(raw.has_refrigeration),
    has_scrubber: scrubber(first(raw.scrubber, info.scrubber)),
    technical_manager: text(raw.manager_name, 200),
    estimated_value: usd(raw.estimated_value, 1000000000000),
    newbuild_price: usd(info.nb_price, 1000000000000),
    // Bỏ cờ emoji trước tên nước ("🇵🇭Filipino, 🇩🇰Danish").
    crew_nationality: text(typeof info.crew_nat === 'string' ? info.crew_nat.replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '') : null, 300),
    service_note: text(info.scrap, 200),
  })
  const ownerName = text(first(raw.owner_name, currentOwner(info)), 200)
  const unmatched = compact({
    vessel_type: rawType && typeId === null ? text(rawType, 100) : null,
    flag: rawFlag && flagId === null ? text(rawFlag, 100) : null,
    port_of_registry: rawPort && portId === null ? text(rawPort, 150) : null,
    ship_owner: ownerName,
  })
  const extra = compact({ owner_name: ownerName })
  return { proposal, unmatched, extra }
}

// Dòng ship_catalog -> bản điền sẵn cho form Thêm tàu. Loại tàu thử theo nhóm loại tàu trước, rồi theo tên loại.
function mapCatalogRow(row, refs = {}) {
  const typeId = matchVesselType(row.ship_type, refs.types) ?? matchVesselType(row.ship_type_group, refs.types)
  const flagId = matchCountry(row.flag_code, refs.countries) ?? matchCountry(row.flag_name, refs.countries)
  const prefill = compact({
    vessel_name: text(row.ship_name, 150),
    imo_number: row.imo_number || null,
    mmsi: row.mmsi || null,
    vessel_type_id: typeId,
    flag_country_id: flagId,
  })
  const unmatched = compact({
    vessel_type: row.ship_type && typeId === null ? text(row.ship_type, 100) : null,
    flag: row.flag_name && flagId === null ? text(row.flag_name, 100) : null,
  })
  return { prefill, unmatched }
}

module.exports = { normalize, date, matchVesselType, matchCountry, matchPort, mapStatus, mapClassStatus, mapDpClass, mapProposal, mapCatalogRow }
