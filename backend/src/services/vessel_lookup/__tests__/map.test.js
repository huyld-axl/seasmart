import { describe, expect, it } from 'vitest'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const { date, matchVesselType, matchCountry, matchPort, mapClassStatus, mapDpClass, mapProposal, mapCatalogRow } = require('../map')

const types = [
  { id: 1, code: 'BULK', name_en: 'Bulk Carrier', name_vi: 'Tàu hàng rời' },
  { id: 2, code: 'CONTAINER', name_en: 'Container Ship', name_vi: 'Tàu container' },
  { id: 3, code: 'TANKER-OIL', name_en: 'Oil Tanker', name_vi: 'Tàu chở dầu' },
  { id: 4, code: 'TANKER-CHEM', name_en: 'Chemical Tanker', name_vi: 'Tàu chở hóa chất' },
  { id: 5, code: 'GENERAL-CARGO', name_en: 'General Cargo', name_vi: 'Tàu hàng tổng hợp' },
  { id: 6, code: 'FISHING', name_en: 'Fishing Vessel', name_vi: 'Tàu đánh cá' },
]
const countries = [
  { id: 10, code: 'MH', name_en: 'Marshall Islands', name_vi: 'Quần đảo Marshall' },
  { id: 11, code: 'PA', name_en: 'Panama', name_vi: 'Panama' },
  { id: 12, code: 'VN', name_en: 'Vietnam', name_vi: 'Việt Nam' },
  { id: 13, code: 'HK', name_en: 'Hong Kong', name_vi: null },
  { id: 14, code: 'DK', name_en: 'Denmark', name_vi: 'Đan Mạch' },
]
const ports = [
  { id: 20, name: 'Douglas', country_id: 14 },
  { id: 21, name: 'Majuro', country_id: 10 },
  { id: 22, name: 'Victoria', country_id: 11 },
  { id: 23, name: 'Victoria', country_id: 13 },
]
const refs = { types, countries, ports }

describe('matchVesselType', () => {
  it('khớp đúng tên tiếng Anh, bỏ qua hoa thường và dấu câu', () => {
    expect(matchVesselType('bulk carrier', types)).toBe(1)
    expect(matchVesselType('CONTAINER SHIP', types)).toBe(2)
  })
  it('dò từ khoá khi không khớp đúng tên', () => {
    expect(matchVesselType('Crude Oil Tanker', types)).toBe(3)
    expect(matchVesselType('Chemical/Oil Products Tanker', types)).toBe(4)
    expect(matchVesselType('General Cargo Ship', types)).toBe(5)
    expect(matchVesselType('Fishing Trawler', types)).toBe(6)
  })
  it('không khớp thì null', () => {
    expect(matchVesselType('Limestone Carrier', [types[3]])).toBeNull()
    expect(matchVesselType('', types)).toBeNull()
    expect(matchVesselType('Yacht', types)).toBeNull()
  })
})

describe('matchCountry', () => {
  it('khớp mã ISO2, tên tiếng Anh và tên tiếng Việt', () => {
    expect(matchCountry('PA', countries)).toBe(11)
    expect(matchCountry('panama', countries)).toBe(11)
    expect(matchCountry('Quần đảo Marshall', countries)).toBe(10)
  })
  it('khớp tên gọi khác của nguồn tàu biển', () => {
    expect(matchCountry('Marshall Is.', countries)).toBe(10)
    expect(matchCountry('Hong Kong, China', countries)).toBe(13)
    expect(matchCountry('Viet Nam', countries)).toBe(12)
  })
  it('không khớp thì null', () => {
    expect(matchCountry('Atlantis', countries)).toBeNull()
    expect(matchCountry(null, countries)).toBeNull()
  })
})

describe('trạng thái và DP class', () => {
  it('không đăng kiểm được kiểm trước đăng kiểm', () => {
    expect(mapClassStatus('Unclassed')).toBe('UNCLASSED')
    expect(mapClassStatus('Not Classed')).toBe('UNCLASSED')
    expect(mapClassStatus('In Class')).toBe('IN_CLASS')
    expect(mapClassStatus('Class Suspended')).toBe('SUSPENDED')
    expect(mapClassStatus('Class Withdrawn')).toBe('WITHDRAWN')
    expect(mapClassStatus('???')).toBeNull()
    expect(mapClassStatus('https://classdirect.lr.org/lros?lrno=1009883')).toBeNull()
  })
  it('đổi DP class các dạng viết', () => {
    expect(mapDpClass('DPS-1')).toBe('DP1')
    expect(mapDpClass('DP 2')).toBe('DP2')
    expect(mapDpClass('dp3')).toBe('DP3')
    expect(mapDpClass('None')).toBe('NONE')
    expect(mapDpClass('abc')).toBeNull()
  })
})

describe('dữ liệu thật của nguồn (IMO 9619907)', () => {
  const maersk = {
    name: 'MAERSK MC-KINNEY MOLLER', mmsi: 219018271, flag: 'The Kingdom of Denmark', estimated_value: 'USD 189,900,000', inmarsat_number: '422000541',
    propulsion_type: 'Main Propulsion System Port Designer: MANManufacturer Name: DOOSAN',
    metadata: { shipinfo: {
      official_number: 'D4602', ex_names: 'MAERSK MC-KINNEY MOLLER', maiden_name: 'MAERSK MC-KINNEY MOLLER', h_names: [{ dt: 1370034000, sn: 'MAERSK MC-KINNEY MOLLER' }],
      comm: [{ no: '422000541', type: 'Inmarsat C Text / Data' }, { no: '422000542', type: 'Inmarsat C Text / Data' }],
      propeller: 'Propellers: 2x Fixed pitch propeller\r\nDiameter: 9.650 mm',
    } },
  }
  it('khớp cờ tên chính thức, đọc giá USD, lấy đủ số Inmarsat, chân vịt dễ đọc', () => {
    const { proposal } = mapProposal(maersk, refs)
    expect(proposal).toMatchObject({
      mmsi: '219018271', official_number: 'D4602', flag_country_id: 14, estimated_value: 189900000, inmarsat_number: '422000541, 422000542',
      propulsion_type: 'Propellers: 2x Fixed pitch propeller Diameter: 9.650 mm',
    })
  })
  it('tên cũ trùng tên hiện tại thì bỏ; lấy tên khác gần nhất trong lịch sử', () => {
    expect(mapProposal(maersk, refs).proposal).not.toHaveProperty('vessel_name_prev')
    const renamed = { ...maersk, metadata: { shipinfo: { h_names: [{ dt: 1, sn: 'OLD ONE' }, { dt: 3, sn: 'MAERSK MC-KINNEY MOLLER' }, { dt: 2, sn: 'OLD TWO' }] } } }
    expect(mapProposal(renamed, refs).proposal.vessel_name_prev).toBe('OLD TWO')
  })
  it('thông số khai thác: TEU, tốc độ thiết kế, scrubber, mẫu thiết kế, cấp băng', () => {
    const ops = { name: 'X', metadata: { shipinfo: { teu: 18340, speed: 22, scrubber: 'Installed', ship_design: 'Triple-E', ice_class: '1A Super', eta: { speed: 12.1 } } } }
    expect(mapProposal(ops, refs).proposal).toMatchObject({ teu: 18340, service_speed: 22, has_scrubber: 1, ship_design: 'Triple-E', ice_class: '1A Super' })
    expect(mapProposal({ name: 'X', metadata: { shipinfo: { scrubber: 'Not installed' } } }, refs).proposal.has_scrubber).toBe(0)
    expect(mapProposal({ name: 'X', metadata: { shipinfo: { scrubber: 'Planned?' } } }, refs).proposal).not.toHaveProperty('has_scrubber')
  })
  it('hàng hoá, mô tả thiết bị, quốc tịch thuyền viên, giá đóng mới (dữ liệu thật của 9619907 và 9172765)', () => {
    const info = {
      teu_14: 12665, reefer: '1000 teu', holds: 'Number of holds: 11', liquid: 6997, nb_price: 'USD 190,000,000', scrap: 'Not in Service since 2018',
      tank_cap: 'Diesel oil: 1.108,60 m³; Fuel oil: 14.017,90 m³', gear: 'Pumps: 3x500 cmph', lifting: '2x Engine room cranes - SWL 10,0 t each\r\n1x Monorail crane',
      boiler: '1x Fired boiler Aalborg OS\r\n\r\nManufacturer:   Alfa Laval', crew_nat: '🇵🇭Filipino, 🇩🇰Danish',
    }
    expect(mapProposal({ name: 'X', estimated_value: 'USD 3,078,000', metadata: { shipinfo: info } }, refs).proposal).toMatchObject({
      teu_14: 12665, reefer_capacity: 1000, hold_count: 11, liquid_capacity: 6997, newbuild_price: 190000000, estimated_value: 3078000,
      service_note: 'Not in Service since 2018', tank_capacity: 'Diesel oil: 1.108,60 m³\nFuel oil: 14.017,90 m³',
      cargo_gear: 'Pumps: 3x500 cmph\n2x Engine room cranes - SWL 10,0 t each\n1x Monorail crane',
      boiler_info: '1x Fired boiler Aalborg OS\nManufacturer: Alfa Laval', crew_nationality: 'Filipino, Danish',
    })
  })
  it('trường chưa từng thấy dữ liệu thật (hạt, quặng, xe, nhiên liệu, chân vịt đuôi): dạng nào cũng thành chữ', () => {
    const info = {
      grain: 120345.5, ore: 'Ore: 95,000 t', ref_cap: { volume: '4500 m³', unit: null }, cars: ['4900 cars', '', null], trucks: 0,
      fuel: { hfo: 3200, mdo: '450 m³', list: ['a', 'b'] }, stern_thruster: true,
    }
    const { proposal } = mapProposal({ name: 'X', metadata: { shipinfo: info } }, refs)
    expect(proposal).toMatchObject({
      grain_capacity: '120345.5', ore_capacity: 'Ore: 95,000 t', reefer_cargo_capacity: 'volume: 4500 m³', car_capacity: '4900 cars',
      fuel_capacity: 'hfo: 3200\nmdo: 450 m³\nlist: a, b', stern_thruster: 'Có',
    })
    expect(proposal).not.toHaveProperty('truck_capacity')
    expect(mapProposal({ name: 'X', metadata: { shipinfo: { stern_thruster: '1x 1,500 kW\r\nMaker: Kawasaki', grain: {}, cars: [] } } }, refs).proposal)
      .toMatchObject({ stern_thruster: '1x 1,500 kW\nMaker: Kawasaki' })
    expect(mapProposal({ name: 'X', metadata: { shipinfo: { grain: 'x'.repeat(300) } } }, refs).proposal.grain_capacity).toHaveLength(100)
  })
  it('giá trị ước tính không lấy nhầm giá đóng mới', () => {
    expect(mapProposal({ name: 'X', metadata: { shipinfo: { nb_price: 'USD 5' } } }, refs).proposal).not.toHaveProperty('estimated_value')
  })
  it('giá đơn vị khác USD thì bỏ', () => {
    expect(mapProposal({ name: 'X', estimated_value: 'EUR 1,000' }, refs).proposal).not.toHaveProperty('estimated_value')
  })
  it('khớp các dạng tên nước chính thức khác', () => {
    expect(matchCountry('Republic of Panama', countries)).toBe(11)
    expect(matchCountry('The Marshall Islands', countries)).toBe(10)
  })
})

describe('date và matchPort', () => {
  it('đọc các dạng ngày của nguồn, bỏ ngày không có thật', () => {
    expect(date('2022-07-25 00:00:00')).toBe('2022-07-25')
    expect(date('25 Jul 2007')).toBe('2007-07-25')
    expect(date('5 September 2019')).toBe('2019-09-05')
    expect(date('31 Feb 2020')).toBeNull()
    expect(date('2020')).toBeNull()
    expect(date(null)).toBeNull()
  })
  it('khớp cảng theo tên, trùng tên thì theo nước treo cờ', () => {
    expect(matchPort('douglas', ports)).toBe(20)
    expect(matchPort('Victoria', ports, 13)).toBe(23)
    expect(matchPort('Victoria', ports)).toBeNull()
    expect(matchPort('Atlantis', ports)).toBeNull()
  })
})

describe('mapProposal', () => {
  const raw = {
    name: ' GEIYO K ', imo_number: '9747613', vessel_type: 'Bulk Carrier', flag: 'Marshall Is.', mmsi: '538006748', call_sign: 'V7KT9XYZ123',
    year_built: '2014-05', gross_tonnage: '31,557', deadweight: 56000, class_society: 'NK', class_status: 'In Class', lifecycle_status: 'In Service',
    dp_class: 'DPS-2', has_boiler: true, has_refrigeration: 'false', manager_name: 'Sealift Management', owner_name: 'Sealift Maritime S.A.',
    class_number: 'C123', engine_maker: 'MAN',
  }
  it('đổi sang cột của vessel, chỉ giữ trường hợp lệ', () => {
    const { proposal } = mapProposal(raw, refs)
    expect(proposal).toEqual({
      vessel_name: 'GEIYO K', imo_number: '9747613', mmsi: '538006748', call_sign: 'V7KT9XYZ12', vessel_type_id: 1, flag_country_id: 10,
      year_built: 2014, classification_society: 'NK', status: 'ACTIVE', class_status: 'IN_CLASS', gross_tonnage: 31557, deadweight: 56000,
      class_number: 'C123', engine_maker: 'MAN', dp_class: 'DP2', has_boiler: 1, has_refrigeration: 0, technical_manager: 'Sealift Management',
    })
  })
  it('chữ khoá ngoại không khớp đi vào unmatched, thông tin phụ vào extra', () => {
    const { unmatched, extra } = mapProposal({ ...raw, vessel_type: 'Yacht', flag: 'Atlantis' }, refs)
    expect(unmatched).toEqual({ vessel_type: 'Yacht', flag: 'Atlantis', ship_owner: 'Sealift Maritime S.A.' })
    expect(extra).toEqual({ owner_name: 'Sealift Maritime S.A.' })
  })
  it('điền đủ mọi trường nguồn trả về, kể cả phần metadata.shipinfo', () => {
    const full = {
      name: 'DRAGON', imo_number: 1009883, mmsi: 235055412, call_sign: 'MSFX3', flag: 'Marshall Is.', vessel_type: 'Bulk Carrier',
      year_built: '25 Jul 2007', delivery_date: '25 Jul 2007', last_dry_dock: '2022-07-25 00:00:00', next_dry_dock: '2027-07-24 00:00:00',
      shipyard: 'Palmer Johnson - Sturgeon Bay', hull_number: '247', class_society: 'LRS', class_status: 'https://classdirect.lr.org/lros?lrno=1009883',
      class_number: 'LR123', class_notation: '100A1 SSC Yacht', solas_category: 'Cargo', trade_area: 'Unrestricted', inmarsat_number: '423500000',
      gross_tonnage: 309, crew_capacity: 0, engine_power_kw: 5440, engine_type: 'MTU 16V4000M90', engine_maker: 'Detroit Diesel', engine_model: '16V4000M90',
      engine_rpm: 2100, propulsion_type: '2 FIXED PITCH', aux_engine_count: 2, aux_engine_power_kw: 162, thruster_power_kw: 75, voltage_system: '440V 60Hz',
      estimated_value: 12000000, has_boiler: false, has_refrigeration: false, manager_name: 'MIDSUMMER MARINE', owner_name: 'Liberty Marine Sarl',
      metadata: { shipinfo: {
        home_port: 'Majuro', official_number: '739305', propeller: '2x Fixed pitch propeller', other_engine: 'John Deere 2 x 6068TFM',
        tonnage: { brt: null, nrt: 92 }, dimensions: { depth: 4.2, draft: 1.86, breadth: 8.4, length_overall: 41.1 }, ex_names: [{ name: 'SEA DRAGON' }],
      } },
    }
    const { proposal, unmatched } = mapProposal(full, refs)
    expect(proposal).toEqual({
      vessel_name: 'DRAGON', vessel_name_prev: 'SEA DRAGON', imo_number: '1009883', mmsi: '235055412', call_sign: 'MSFX3', official_number: '739305',
      inmarsat_number: '423500000', vessel_type_id: 1, flag_country_id: 10, year_built: 2007, port_of_registry_id: 21, classification_society: 'LRS',
      class_number: 'LR123', class_notation: '100A1 SSC Yacht', solas_category: 'Cargo', trade_area: 'Unrestricted',
      shipyard: 'Palmer Johnson - Sturgeon Bay', hull_number: '247', delivery_date: '2007-07-25', last_dry_dock: '2022-07-25', next_dry_dock: '2027-07-24',
      gross_tonnage: 309, net_tonnage: 92, length_overall: 41.1, breadth: 8.4, depth: 4.2, draft: 1.86,
      engine_power_kw: 5440, engine_type: 'MTU 16V4000M90', engine_maker: 'Detroit Diesel', engine_model: '16V4000M90', engine_rpm: 2100,
      propulsion_type: '2x Fixed pitch propeller', aux_engine_count: 2, aux_engine_power_kw: 162, aux_engine_info: 'John Deere 2 x 6068TFM', thruster_power_kw: 75,
      voltage_system: '440V 60Hz', has_boiler: 0, has_refrigeration: 0, technical_manager: 'MIDSUMMER MARINE', estimated_value: 12000000,
    })
    expect(unmatched).toEqual({ ship_owner: 'Liberty Marine Sarl' })
  })
  it('cảng không có trong danh mục đi vào unmatched; số vượt ràng buộc bị bỏ', () => {
    const { proposal, unmatched } = mapProposal({ name: 'X', engine_rpm: 99999, breadth: 999, metadata: { shipinfo: { home_port: 'Douglas Bay' } } }, refs)
    expect(proposal).toEqual({ vessel_name: 'X' })
    expect(unmatched).toEqual({ port_of_registry: 'Douglas Bay' })
  })
  it('bỏ giá trị sai: MMSI sai độ dài, năm ngoài khoảng, số âm', () => {
    const { proposal } = mapProposal({ name: 'X', mmsi: '12345', year_built: '1850', gross_tonnage: -5, deadweight: 'abc' }, refs)
    expect(proposal).toEqual({ vessel_name: 'X' })
  })
  it('boolean chỉ đưa vào khi nguồn trả rõ true/false', () => {
    expect(mapProposal({ name: 'X', has_boiler: undefined }, refs).proposal).not.toHaveProperty('has_boiler')
    expect(mapProposal({ name: 'X', has_boiler: 'maybe' }, refs).proposal).not.toHaveProperty('has_boiler')
  })
})

describe('mapCatalogRow', () => {
  it('đổi dòng danh mục thành bản điền sẵn', () => {
    const row = { ship_name: 'EVER GIVEN', imo_number: '9811000', mmsi: '353136000', ship_type: 'CONTAINER SHIP', ship_type_group: 'CARGO SHIP', flag_code: 'PA', flag_name: 'PANAMA' }
    expect(mapCatalogRow(row, refs)).toEqual({
      prefill: { vessel_name: 'EVER GIVEN', imo_number: '9811000', mmsi: '353136000', vessel_type_id: 2, flag_country_id: 11 },
      unmatched: {},
    })
  })
  it('loại tàu và cờ không khớp thì để trống kèm chữ gốc', () => {
    const row = { ship_name: 'XXII', imo_number: '7112759', mmsi: null, ship_type: 'LIMESTONE CARRIER', ship_type_group: 'OTHER/AUXILIARY', flag_code: null, flag_name: 'BAHRAIN' }
    const out = mapCatalogRow(row, { types: [types[3]], countries })
    expect(out.prefill).toEqual({ vessel_name: 'XXII', imo_number: '7112759' })
    expect(out.unmatched).toEqual({ vessel_type: 'LIMESTONE CARRIER', flag: 'BAHRAIN' })
  })
})
