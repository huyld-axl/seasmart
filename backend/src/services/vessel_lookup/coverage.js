// Trường nào của nguồn tra IMO đã vào Catoro, trường nào chưa. Dùng cho:
//  - cảnh báo log khi một lần tra mới trả trường có dữ liệu mà Catoro chưa đọc (index.js),
//  - script quét toàn bộ bản đã lưu: backend/scripts/vessel_lookup_coverage.js.
// Thêm trường mới vào map.js hay thẻ Thông tin nguồn ngoài thì chuyển tên trường sang nhóm tương ứng ở đây.

// Phần chính (`data`): đều đã đổi thành cột của vessel.
const TOP_MAPPED = [
  'name', 'imo_number', 'mmsi', 'call_sign', 'flag', 'vessel_type', 'year_built', 'class_society', 'class_status', 'class_number', 'class_notation',
  'solas_category', 'trade_area', 'lifecycle_status', 'shipyard', 'hull_number', 'delivery_date', 'last_dry_dock', 'next_dry_dock',
  'gross_tonnage', 'deadweight', 'passenger_capacity', 'crew_capacity', 'engine_power_kw', 'engine_type', 'engine_maker', 'engine_model',
  'engine_rpm', 'propulsion_type', 'aux_engine_count', 'aux_engine_power_kw', 'thruster_power_kw', 'voltage_system', 'dp_class',
  'has_boiler', 'has_refrigeration', 'manager_name', 'owner_name', 'estimated_value', 'inmarsat_number',
]

// metadata.shipinfo
const SHIPINFO = {
  // Đổi thành cột của vessel (map.js).
  mapped: [
    'official_number', 'ex_names', 'maiden_name', 'comm', 'tonnage', 'dimensions', 'home_port', 'propeller', 'other_engine', 'teu', 'teu_14',
    'speed', 'scrubber', 'ice_class', 'ship_design', 'nb_price', 'holds', 'reefer', 'liquid', 'tank_cap', 'gear', 'lifting', 'boiler', 'crew_nat', 'scrap',
    // Chốt khi chưa có dữ liệu thật: đọc dạng chữ, giữ nguyên cách nguồn ghi (map.js, hàm loose).
    'ore', 'cars', 'fuel', 'grain', 'trucks', 'ref_cap', 'stern_thruster',
  ],
  // Hiện ở thẻ Thông tin nguồn ngoài của trang chi tiết tàu (source_info.js).
  shown: ['pics', 'eta', 'sisters', 'owners', 'h_owners', 'h_names', 'h_flags', 'detentions', 'sanctions', 'black_list', 'reg_parsed'],
  // Cố ý bỏ: lỗi kỹ thuật của nguồn, bản thô trùng với reg_parsed.
  ignored: ['devs', 'reg_data_raw'],
  // Đã biết tên nhưng chưa từng thấy dữ liệu thật nên chưa biết dạng: chờ kết quả quét rồi mới đọc.
  pending: [],
}

const META_KNOWN = ['shipinfo', '_sources', '_crawled_at', 'hifleet_list', 'hifleet_detail']

const hasData = (value) => {
  if (value === null || value === undefined || value === '') return false
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'object') return Object.values(value).some(hasData)
  return true
}

// Trạng thái của một trường: mapped | shown | ignored | pending | unknown.
function classify(path) {
  const [scope, key] = path.split('.')
  if (scope === 'data') return key === 'metadata' || TOP_MAPPED.includes(key) ? 'mapped' : 'unknown'
  if (scope === 'shipinfo') return Object.keys(SHIPINFO).find((group) => SHIPINFO[group].includes(key)) || 'unknown'
  if (scope === 'metadata') return ['hifleet_list', 'hifleet_detail'].includes(key) ? 'pending' : META_KNOWN.includes(key) ? 'ignored' : 'unknown'
  return 'unknown'
}

// Mọi trường của một bản trả về: [{ path, status, filled, value }]. path dạng data.<khoá>, shipinfo.<khoá>, metadata.<khoá>.
function fieldsOf(raw = {}) {
  const meta = raw.metadata && typeof raw.metadata === 'object' ? raw.metadata : {}
  const info = meta.shipinfo && typeof meta.shipinfo === 'object' ? meta.shipinfo : {}
  const rows = [
    ...Object.entries(raw).filter(([key]) => key !== 'metadata').map(([key, value]) => [`data.${key}`, value]),
    ...Object.entries(meta).filter(([key]) => key !== 'shipinfo').map(([key, value]) => [`metadata.${key}`, value]),
    ...Object.entries(info).map(([key, value]) => [`shipinfo.${key}`, value]),
  ]
  return rows.map(([path, value]) => ({ path, status: classify(path), filled: hasData(value), value }))
}

// Trường có dữ liệu mà Catoro chưa đọc (chưa biết, hoặc đang chờ quét).
const unhandled = (raw) => fieldsOf(raw).filter((field) => field.filled && (field.status === 'unknown' || field.status === 'pending'))

module.exports = { TOP_MAPPED, SHIPINFO, classify, fieldsOf, unhandled, hasData }
