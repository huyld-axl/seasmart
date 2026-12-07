import { Link } from 'react-router-dom'
import dayjs from 'dayjs'
import { Button } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { withFlag } from '../../../utils/flag'

// Các khối "Thông tin nguồn ngoài" (lần tra IMO gần nhất), dùng chung cho thẻ ở trang chi tiết tàu và khối chỉ xem trong form tàu.
// Luôn đủ khối và đủ trường: nguồn không có thì ô ghi "Chưa có", không ẩn khối hay cột nào.

export const EMPTY_SOURCE = {
  found: false,
  photo: null,
  voyage: null,
  sisters: [],
  owners: [],
  owner_history: [],
  name_history: [],
  flag_history: [],
  records: { detentions: [], sanctions: [], black_list: [] },
  register: [],
}

const time = (iso, format = 'DD/MM/YYYY HH:mm') => (iso ? dayjs(iso).format(format) : null)
const day = (iso) => time(iso, 'DD/MM/YYYY')
export const sourceTime = (iso) => time(iso)
const num = (value, unit) => (value === null || value === undefined ? null : `${Number(value).toLocaleString('vi-VN')}${unit ? ` ${unit}` : ''}`)
// Mã vai trò của nguồn: 0 là chủ tàu đăng ký, 1 là công ty quản lý (khớp với trường manager_name); mã khác nguồn không ghi nghĩa.
const ROLE = { 0: 'Chủ tàu', 1: 'Quản lý' }
const role = (code) => (code === null || code === undefined ? null : ROLE[code] || 'Vai trò khác')
const RECORD_KIND = { detentions: 'Giữ tàu', sanctions: 'Trừng phạt', black_list: 'Danh sách đen' }
// Tên trường thường gặp của giữ tàu / trừng phạt / danh sách đen. Nguồn chưa từng trả dữ liệu thật nên đây là phỏng đoán theo tên:
// tên khác giữ nguyên như nguồn ghi.
const RECORD_LABELS = {
  port: 'Cảng', country: 'Nước', date: 'Ngày', inspection_date: 'Ngày kiểm tra', detention_date: 'Ngày giữ', detained: 'Ngày giữ', release_date: 'Ngày thả',
  released: 'Ngày thả', days: 'Số ngày bị giữ', duration: 'Thời gian', deficiencies: 'Số khiếm khuyết', authority: 'Cơ quan', mou: 'Tổ chức PSC',
  reason: 'Lý do', grounds: 'Lý do', type: 'Loại', name: 'Tên', program: 'Chương trình', programme: 'Chương trình', list: 'Danh sách',
  source: 'Nguồn', listed: 'Ngày đưa vào', since: 'Từ ngày', until: 'Đến ngày', status: 'Trạng thái', note: 'Ghi chú', notes: 'Ghi chú',
  description: 'Mô tả', url: 'Đường dẫn', link: 'Đường dẫn',
}
const recordLabel = (key) => (key ? RECORD_LABELS[String(key).toLowerCase()] || key : 'Nội dung')

// Danh sách rỗng vẫn hiện đủ cột: một dòng mà mọi ô là "Chưa có".
const orEmptyRow = (items, labels) => (items.length ? items : [{ id: 'empty', title: 'Chưa có', fields: labels.map((label) => [label, null]) }])

// data: kết quả /vessels/:id/source hoặc `source` của Lấy thông minh (null = chưa tra).
// photo: nội dung khối ảnh (null để bỏ khối ảnh, ví dụ trong form đã có ô Ảnh tàu riêng).
// onAddSister(item): nút "Thêm tàu" cho tàu chị em chưa có trong Catoro (không truyền thì ghi "Chưa có").
export function sourceSections(input, { photo = null, onAddSister = null } = {}) {
  const data = { ...EMPTY_SOURCE, ...(input || {}), records: { ...EMPTY_SOURCE.records, ...(input?.records || {}) } }
  const v = data.voyage || {}
  const history = [
    ...data.name_history.map((item) => ({ since: item.since, kind: 'Tên', value: item.name })),
    ...data.flag_history.map((item) => ({ since: item.since, kind: 'Cờ', value: item.country_name ? withFlag(item.code, item.country_name, item.flag_emoji) : item.code })),
  ].sort((a, b) => String(b.since || '').localeCompare(String(a.since || '')))
  const records = Object.entries(data.records).flatMap(([kind, rows]) => rows.map((fields) => ({ kind, fields })))
  const registerRows = data.register.reduce((sum, group) => sum + group.fields.length, 0)

  return [
    photo && { key: 'src-photo', title: 'Ảnh tàu', countLabel: data.photo ? '1 ảnh' : '0 ảnh', content: photo },
    {
      key: 'src-voyage',
      title: 'Chuyến đang chạy',
      fields: [
        ['Hành trình', v.destination ?? null, 12],
        ['Rời cảng', time(v.departed_at), 4],
        ['Dự kiến đến (ETA)', time(v.eta_at), 4],
        ['Cập nhật vị trí', time(v.reported_at), 4],
        ['Tốc độ', num(v.speed, 'hải lý/giờ'), 4],
        ['Hướng đi', num(v.course, '°'), 4],
        ['Mớn nước hiện tại', num(v.draught, 'm'), 4],
      ],
    },
    {
      key: 'src-sisters',
      title: 'Tàu chị em',
      countLabel: `${data.sisters.length} tàu`,
      keepEmpty: true,
      items: orEmptyRow(data.sisters.map((item) => ({
        id: item.imo || item.name,
        title: item.name,
        fields: [
          ['Tên tàu', item.vessel_id ? <Link to={`/vessels/${item.vessel_id}`}>{item.name}</Link> : item.name],
          ['IMO', item.imo ? <span className="fl-mono">{item.imo}</span> : null],
          ['MMSI', item.mmsi],
          ['Loại tàu', item.type],
          ['Trong Catoro', item.vessel_id ? <Link to={`/vessels/${item.vessel_id}`}>Mở tàu</Link> : onAddSister ? <Button size="small" icon={<PlusOutlined />} onClick={() => onAddSister(item)}>Thêm tàu</Button> : 'Chưa có'],
        ],
      })), ['Tên tàu', 'IMO', 'MMSI', 'Loại tàu', 'Trong Catoro']),
    },
    {
      key: 'src-owners',
      title: 'Chủ tàu và quản lý',
      countLabel: `${data.owners.length} mục`,
      keepEmpty: true,
      items: orEmptyRow(data.owners.map((item, index) => ({ id: index, title: item.name, fields: [['Tên', item.name], ['Vai trò', role(item.role)]] })), ['Tên', 'Vai trò']),
    },
    {
      key: 'src-owner-history',
      title: 'Lịch sử chủ tàu và quản lý',
      countLabel: `${data.owner_history.length} lần`,
      keepEmpty: true,
      items: orEmptyRow(data.owner_history.map((item, index) => ({ id: index, title: item.name, fields: [['Từ ngày', day(item.since)], ['Tên', item.name], ['Vai trò', role(item.role)]] })), ['Từ ngày', 'Tên', 'Vai trò']),
    },
    {
      key: 'src-history',
      title: 'Lịch sử tên và cờ',
      countLabel: `${history.length} lần`,
      keepEmpty: true,
      items: orEmptyRow(history.map((item, index) => ({ id: index, title: `${item.kind}: ${typeof item.value === 'string' ? item.value : ''}`, fields: [['Từ ngày', day(item.since)], ['Thay đổi', item.kind], ['Giá trị', item.value]] })), ['Từ ngày', 'Thay đổi', 'Giá trị']),
    },
    {
      key: 'src-records',
      title: 'Giữ tàu, trừng phạt, danh sách đen',
      countLabel: `${records.length} ghi nhận`,
      keepEmpty: true,
      // Chưa có ghi nhận nào: mỗi loại một dòng "Chưa có". Có ghi nhận: cột theo đúng tên trường của nguồn.
      items: records.length
        ? records.map((item, index) => ({ id: index, title: RECORD_KIND[item.kind], fields: [['Loại', RECORD_KIND[item.kind]], ...item.fields.map(([label, value]) => [recordLabel(label), value])] }))
        : Object.values(RECORD_KIND).map((kind) => ({ id: kind, title: kind, fields: [['Loại', kind], ['Nội dung', null]] })),
    },
    {
      key: 'src-register',
      title: 'Hồ sơ đăng kiểm',
      countLabel: `${registerRows} dòng`,
      ...(registerRows
        ? { groups: data.register.map((group) => ({ sub: group.section, fields: group.fields.map(([label, value]) => [label, value, 12]) })) }
        : { fields: [['Hồ sơ đăng kiểm', null, 12]] }),
    },
  ].filter(Boolean)
}
