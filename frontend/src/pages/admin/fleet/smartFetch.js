import { filled } from './fleetView'

// Lấy thông tin thông minh: đổi bản đề xuất của máy chủ (cột của vessel) thành thay đổi cho form tàu.
// Trường form mà bản đề xuất điền khi ô còn trống. Không gồm `imo_number` vì đó là khoá để tra.
export const SMART_FIELDS = [
  'vessel_name', 'vessel_name_prev', 'call_sign', 'mmsi', 'official_number', 'inmarsat_number',
  'vessel_type_id', 'flag_country_id', 'year_built', 'port_of_registry_id', 'classification_society', 'class_status',
  'class_number', 'class_notation', 'solas_category', 'trade_area', 'ice_class',
  'shipyard', 'hull_number', 'ship_design', 'delivery_date', 'last_dry_dock', 'next_dry_dock',
  'gross_tonnage', 'net_tonnage', 'deadweight', 'length_overall', 'breadth', 'depth', 'draft', 'teu', 'service_speed', 'passenger_capacity', 'crew_capacity',
  'teu_14', 'reefer_capacity', 'liquid_capacity', 'hold_count', 'tank_capacity', 'cargo_gear', 'boiler_info',
  'grain_capacity', 'ore_capacity', 'reefer_cargo_capacity', 'car_capacity', 'truck_capacity', 'fuel_capacity', 'stern_thruster',
  'newbuild_price', 'crew_nationality', 'service_note',
  'engine_power_kw', 'engine_type', 'engine_maker', 'engine_model', 'engine_rpm', 'propulsion_type',
  'aux_engine_count', 'aux_engine_power_kw', 'aux_engine_info', 'thruster_power_kw', 'voltage_system', 'dp_class',
  'technical_manager', 'estimated_value',
  // Chủ tàu: máy chủ chỉ đề xuất khi tên nguồn trùng đúng một đối tác.
  'ship_owner_id',
]
// Trường form luôn có giá trị mặc định (Hoạt động, Không…): không có "ô trống", nên chỉ điền khi người dùng chưa chạm vào.
export const DEFAULTED_FIELDS = ['status', 'has_boiler', 'has_refrigeration', 'has_scrubber']
const TOGGLES = ['has_boiler', 'has_refrigeration', 'has_scrubber']

// Cờ 0/1 của máy chủ -> true/false như ô ToggleRow của form.
export function formProposal(proposal = {}) {
  const out = { ...proposal }
  for (const key of TOGGLES) if (key in out) out[key] = Number(out[key]) === 1
  return out
}
// Trường lấy từ một dòng danh mục tàu thế giới.
export const CATALOG_FIELDS = ['vessel_name', 'imo_number', 'mmsi', 'vessel_type_id', 'flag_country_id']

const pick = (source, keys) => Object.fromEntries(keys.filter((key) => filled(source?.[key])).map((key) => [key, source[key]]))

export const catalogValues = (prefill) => pick(prefill, CATALOG_FIELDS)

// Thêm tàu: chỉ điền vào ô còn trống, giữ nguyên ô người dùng đã có.
// untouched: các trường trong DEFAULTED_FIELDS người dùng chưa chạm, được thay giá trị mặc định bằng giá trị của nguồn.
export function fillBlanks(values, proposal, untouched = []) {
  const next = formProposal(proposal)
  const defaults = DEFAULTED_FIELDS.filter((key) => untouched.includes(key) && filled(next?.[key]) && next[key] !== values?.[key])
  return pick(next, [...SMART_FIELDS.filter((key) => !filled(values?.[key])), ...defaults])
}

// Sửa tàu: không ghi đè. Liệt kê ô trống hoặc khác giá trị hiện tại; ô trống được chọn sẵn.
// display(key, value) đổi id thành tên để hiện cho người dùng.
export function compareRows(values, proposal, { labels = {}, display = (key, value) => value } = {}) {
  proposal = formProposal(proposal)
  return [...SMART_FIELDS, ...DEFAULTED_FIELDS].filter((key) => filled(proposal?.[key]) && String(values?.[key] ?? '') !== String(proposal[key])).map((key) => ({
    key,
    label: labels[key] || key,
    current: filled(values?.[key]) ? display(key, values[key]) : null,
    next: display(key, proposal[key]),
    value: proposal[key],
    on: !filled(values?.[key]),
  }))
}

// Chữ gợi ý cho trường khoá ngoại không khớp danh mục: chỉ khi ô còn trống.
export function unmatchedHints(unmatched = {}, values = {}) {
  return {
    vessel_type: !filled(values.vessel_type_id) && unmatched.vessel_type ? unmatched.vessel_type : null,
    flag: !filled(values.flag_country_id) && unmatched.flag ? unmatched.flag : null,
    port_of_registry: !filled(values.port_of_registry_id) && unmatched.port_of_registry ? unmatched.port_of_registry : null,
    ship_owner: !filled(values.ship_owner_id) && unmatched.ship_owner ? unmatched.ship_owner : null,
  }
}

// Mã loại tàu tự sinh từ tên tiếng Anh, tránh trùng mã có sẵn.
export function vesselTypeCode(nameEn, existingCodes = []) {
  const base = String(nameEn || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'TYPE'
  const taken = new Set(existingCodes.map((code) => String(code).toUpperCase()))
  if (!taken.has(base)) return base
  let n = 2
  while (taken.has(`${base}-${n}`)) n += 1
  return `${base}-${n}`
}

// Form Thêm tàu mở từ Danh mục tàu thế giới (hoặc từ ô tìm có IMO): dựng giá trị ban đầu, nguồn của từng trường, gợi ý và thông báo.
// incoming = { prefill, unmatched, smart } trong location.state; smart là kết quả Lấy thông tin thông minh nếu người dùng đã chọn lấy.
export function seedFromIncoming(base, incoming) {
  if (!incoming) return { values: base, sources: {}, unmatched: {}, catalogCount: 0, smartCount: 0, smart: null }
  const catalog = catalogValues(incoming.prefill)
  const merged = { ...base, ...catalog }
  const smart = incoming.smart || null
  const patch = smart?.found ? fillBlanks(merged, smart.proposal, DEFAULTED_FIELDS) : {}
  return {
    values: { ...merged, ...patch },
    sources: { ...Object.fromEntries(Object.keys(catalog).map((key) => [key, 'catalog'])), ...Object.fromEntries(Object.keys(patch).map((key) => [key, 'smart'])) },
    unmatched: { ...(incoming.unmatched || {}), ...(smart?.found ? smart.unmatched : {}) },
    catalogCount: Object.keys(catalog).length,
    smartCount: Object.keys(patch).length,
    smart,
    // Nơi mở form ghi trong thông báo (mặc định là danh mục tàu thế giới).
    origin: incoming.origin || null,
  }
}

// Thông báo đầu form: { key, tone: 'neutral' | 'warning', title, description, vesselId? }.
export function seedNotices(seed, fetchedAt) {
  const out = []
  if (seed.catalogCount) out.push({ key: 'catalog', tone: 'neutral', title: `Đã điền ${seed.catalogCount} trường từ ${seed.origin || 'danh mục tàu thế giới'}`, description: 'Kiểm tra lại rồi bấm Thêm tàu.' })
  const smart = seed.smart
  if (smart?.found) out.push({ key: 'smart', tone: 'neutral', title: `Đã lấy thêm ${seed.smartCount} trường bằng Lấy thông minh${fetchedAt ? ` (lúc ${fetchedAt})` : ''}`, description: 'Ô đã có giá trị được giữ nguyên.' })
  else if (smart) out.push({ key: 'smart', tone: 'warning', title: `Nguồn bên ngoài không có tàu IMO ${smart.imo_number}`, description: 'Các trường còn lại nhập tay.' })
  if (smart?.existing_vessel && !smart.existing_vessel.deleted) {
    out.push({ key: 'existing', tone: 'warning', title: `IMO này đã có trong Catoro: ${smart.existing_vessel.vessel_name}`, description: 'Thêm tiếp sẽ báo trùng IMO. Mở tàu đã có để sửa.', vesselId: smart.existing_vessel.id })
  }
  return out
}
