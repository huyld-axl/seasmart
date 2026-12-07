import { useState } from 'react'
import { Button, Card, Form, Input, Menu, Modal, Pagination, Select, Skeleton, Space, Steps, Table, Tabs, Tooltip } from 'antd'
import { DeleteOutlined, FileTextOutlined, DatabaseOutlined, MoreOutlined, PlusOutlined, ReloadOutlined, SafetyCertificateOutlined, SearchOutlined, SendOutlined, TeamOutlined } from '@ant-design/icons'
import { DownloadIcon, UploadIcon } from '../components/ds/TransferIcons'
import ProductBrand from '../components/common/ProductBrand'
import MoneyInput from '../components/ds/MoneyInput'
import StatusBadge from '../components/ds/StatusBadge'
import KpiBars from '../components/ds/KpiBars'
import ProgressMeter from '../components/ds/ProgressMeter'
import DueTag from '../components/ds/DueTag'
import { STATUS, STATUS_GROUP_LABELS } from '../components/ds/statusMap'
import ReviewField from '../components/ds/ReviewField'
import DocumentViewer from '../components/ds/DocumentViewer'
import FileDropzone from '../components/ds/FileDropzone'
import UploadPanel from '../components/ds/UploadPanel'
import FieldInput from '../components/ds/FieldInput'
import VesselMatchChip from '../components/ds/VesselMatchChip'
import DocTypeBar from '../components/ds/DocTypeBar'
import ReviewPager from '../components/ds/ReviewPager'
import RecordTable from '../components/ds/RecordTable'
import VoyageTimeline from '../components/ds/VoyageTimeline'
import CertificateTable, { CategoryTag } from '../components/ds/CertificateTable'
import DocThumb from '../components/ds/DocThumb'
import RowActions from '../components/ds/RowActions'
import ListFooter from '../components/ds/ListFooter'
import { actionColumn } from '../components/ds/actionColumn'
import AuditTimeline from '../components/ds/AuditTimeline'
import Banner from '../components/ds/Banner'
import ConfirmGate from '../components/ds/ConfirmGate'
import CountdownCheck from '../components/ds/CountdownCheck'
import HelpLink from '../components/ds/HelpLink'
import CooldownButton from '../components/ds/CooldownButton'
import SourceChip from '../components/ds/SourceChip'
import SparkIcon from '../components/ds/SparkIcon'
import ChoiceCardGroup from '../components/ds/ChoiceCardGroup'
import ToggleRow from '../components/ds/ToggleRow'
import PasswordField from '../components/ds/PasswordField'
import PrimaryMark from '../components/ds/PrimaryMark'
import QrScanButton from '../components/ds/QrScanButton'
import { QuickContact } from '../components/ds/ContactActions'
import CopyButton from '../components/ds/CopyButton'
import { EmailActions, PhoneActions } from '../components/ds/ContactActions'
import PermissionCheck from '../components/ds/PermissionCheck'
import { SegmentedPick } from './admin/fleet/FleetParts'
import LogoField from '../components/ds/LogoField'
import { ConflictBody } from '../components/ds/ConflictDialog'
import { conflictTitle } from '../components/ds/conflictMerge'
import ScanButton from '../components/ds/ScanButton'
import AutofillBanner from '../components/ds/AutofillBanner'
import DescriptionList from '../components/ds/DescriptionList'
import InfoTable, { InfoList } from '../components/ds/InfoTable'
import SlidePanel from '../components/ds/SlidePanel'
import RequirementFit from '../components/ds/RequirementFit'
import CrewTimeline, { CrewTimelineLegend } from '../components/ds/CrewTimeline'
import StageChips from '../components/ds/StageChips'
import StageTrack from '../components/ds/StageTrack'
import useToast from '../components/ds/useToast'
import Fab from '../components/ds/Fab'
import BottomSheet from '../components/ds/BottomSheet'
import DateField, { DateRangeField } from '../components/ds/DateField'
import ScrollRow from '../components/ds/ScrollRow'
import RowList from '../components/ds/RowList'
import ListCard, { ListCardList, MoneyStrip } from '../components/ds/ListCard'
import useViewport from '../hooks/useViewport'
import dayjs from 'dayjs'
import ToastContent from '../components/ds/ToastContent'
import { EmptyState, FilterChips, ListRow, ProgressBar, SaveStatus, StatusTabs } from '../components/ds/Controls'
import { COLORS, ELEVATION, RADIUS } from '../theme/tokens'
import './DesignSystemPage.css'

// Trang xem design system (skill ui-ux, D9). Dùng CHÍNH component của app, không vẽ lại.
// Ví dụ ép trạng thái (rê, focus) bọc trong <div inert data-demo-state> để probe bỏ qua.
// Mọi dữ liệu trên trang là giả (synthetic).

const SWATCHES = [
  ['primary', 'Màu nhấn: nút chính, link, control đang chọn'],
  ['primaryHover', 'Rê nút chính'],
  ['background', 'Nền trang'],
  ['surface', 'Nền card, ô nhập, header, sidebar'],
  ['foreground', 'Chữ chính'],
  ['muted', 'Chữ phụ, nhãn, placeholder'],
  ['border', 'Viền card, vạch chia'],
  ['borderStrong', 'Viền ô nhập, nút viền, kẻ khung app'],
  ['secondary', 'Mục đang chọn, nút phụ'],
  ['itemHover', 'Rê mục sidebar, dòng'],
  ['buttonHover', 'Rê nút viền'],
  ['neutral', 'Trạng thái trung lập'],
  ['success', 'Trạng thái ổn, đã xong'],
  ['warning', 'Trạng thái cần chú ý'],
  ['errorStrong', 'Trạng thái lỗi, bị chặn'],
  ['danger', 'Nút nguy hiểm'],
]

const CONTRAST_PAIRS = [
  ['Chữ chính trên nền card', 'foreground', 'surface'],
  ['Chữ chính trên nền trang', 'foreground', 'background'],
  ['Chữ phụ trên nền card', 'muted', 'surface'],
  ['Chữ phụ trên nền trang', 'muted', 'background'],
  ['Chữ trên nút chính', 'primaryForeground', 'primary'],
  ['Link trên nền card', 'primary', 'surface'],
  ['Badge trung lập', 'neutral', 'neutralBg'],
  ['Badge ổn', 'success', 'successBg'],
  ['Badge cần chú ý', 'warning', 'warningBg'],
  ['Badge lỗi', 'errorStrong', 'errorBg'],
  ['Nút nguy hiểm', 'danger', 'dangerBg'],
  ['Câu lỗi dưới ô nhập', 'errorText', 'surface'],
]

const TYPE_SCALE = [
  ['xs · 12 · 400', 12, 400, 'Cập nhật lúc 14:32 · 06/10/2026'],
  ['sm · 14 · 400 (mặc định)', 14, 400, 'Sổ thuyền viên của Nguyễn Thị Hồng Nhung có 3 dòng sea service cần xem lại.'],
  ['sm · 14 · 500 (nút, nhãn)', 14, 500, 'Công bố hồ sơ'],
  ['base · 16 · 600 (tên card)', 16, 600, 'Kết quả kiểm tra'],
  ['lg · 18 · 600 (tiêu đề khối, tên bản ghi)', 18, 600, 'Trần Minh Khôi · Chief Officer'],
  ['xl · 20 · 600 (tên trang)', 20, 600, 'Duyệt tài liệu'],
  ['2xl · 24 · 600 (số liệu)', 24, 600, '1.284 ngày đi biển'],
]

const SPACING = [4, 8, 12, 16, 20, 24, 32, 40]

const FIELD_STATES = [
  { label: 'Họ tên', value: 'Nguyễn Thị Hồng Nhung Phương Anh', state: 'PROPOSED', page: 1, isCritical: true },
  { label: 'Ngày sinh', value: '02/11/1995', state: 'ACCEPTED', page: 1, isCritical: true },
  { label: 'Sign on · dòng 2', value: '05/01/2022', state: 'EDITED', page: 3, isCritical: true, reason: 'AI đọc nhầm tháng 07 thành 01, đối chiếu dấu xuất cảnh' },
  { label: 'Sign off · dòng 3', value: '', state: 'UNKNOWN', page: 3, isCritical: true },
  { label: 'Sign off · dòng 3', value: '', state: 'UNKNOWN_KEPT', page: 3, isCritical: true, reason: 'Ô bị nhoè mực, không có giấy tờ khác đối chiếu' },
  { label: 'Sign on · dòng 3', value: '24/09/2022', state: 'DATE_AMBIGUOUS', page: 3, isCritical: true },
  { label: 'Rank raw · dòng 1', value: 'Bosun', state: 'REJECTED', page: 3, reason: 'Sổ ghi AB, AI đọc lẫn sang dòng chữ ký' },
  { label: 'IMO · dòng 3', value: '9524454', state: 'PROPOSED', page: 3, vesselStatus: 'NOT_CHECKED' },
]

const UPLOADS = [
  { id: 'u1', name: 'So-thuyen-vien-Khoi.pdf', kind: 'pdf', state: 'running' },
  { id: 'u2', name: 'IMG_2041.jpg', kind: 'image', state: 'running' },
  { id: 'u3', name: 'chung-chi-an-toan-2-mat.pdf', kind: 'pdf', state: 'done', summary: '1 chứng chỉ' },
  { id: 'u4', name: 'Ho-chieu.jpg', kind: 'image', state: 'other', summary: 'Giấy khác (hộ chiếu)' },
]
const UPLOAD_PROBLEMS = [
  { id: 'p1', name: 'Scan_0019.pdf', kind: 'pdf', state: 'error', error: 'Không đọc được tệp này.' },
  { id: 'p2', name: 'Giay-khen-2019.pdf', kind: 'pdf', state: 'stuck' },
  { id: 'p3', name: 'ghi-chu-chuyen-tau.docx', kind: 'other', state: 'unsupported' },
  { id: 'p4', name: 'Scan-so-day-du.pdf', kind: 'pdf', state: 'tooBig', size: '31,4 MB' },
  { id: 'p5', name: 'IMG_2041 (1).jpg', kind: 'image', state: 'duplicate', duplicateOf: '10/10/2026' },
  { id: 'p6', name: 'IMG_2050.jpg', kind: 'image', state: 'unsent' },
  { id: 'p7', name: 'IMG_2051.jpg', kind: 'image', state: 'saved' },
]
const VOYAGE_TL = [
  { id: 1, start: '2026-05-05', end: null, vessel: 'MV Lotus Pearl', owner: 'Lotus Shipping', rank: 'Oiler', code: 'CT-2026-018' },
  { id: 2, start: '2025-06-02', end: '2026-02-28', vessel: 'MV Halong Spirit', owner: 'Halong Marine', rank: 'Oiler', code: 'CT-2025-031' },
  { id: 3, start: '2024-03-10', end: '2024-12-20', vessel: 'MV Ocean Glory', owner: 'Ocean Fleet', rank: 'AB', code: 'CT-2024-009' },
]
const TRIPS = [
  { id: 't0', vessel: 'MV Ocean Pride', owner: 'Hải Phong Shipping', rank: 'Thợ máy', join: '02/10/2026', leave: 'Đang trên tàu', code: 'CT-2026-0139' },
  { id: 't1', vessel: 'MV Halong Spirit', owner: 'Hải Phong Shipping', rank: 'Thợ máy', join: '03/12/2025', leave: '17/06/2026', code: 'CT-2025-0088' },
]
const TRIP_COLUMNS = [
  { key: 'vessel', title: 'Tàu', card: 'title', render: (t) => t.vessel },
  { key: 'owner', title: 'Chủ tàu', render: (t) => t.owner },
  { key: 'rank', title: 'Chức danh', render: (t) => t.rank },
  { key: 'join', title: 'Lên tàu', mono: true, render: (t) => t.join },
  { key: 'leave', title: 'Rời tàu', mono: true, card: 'end', render: (t) => t.leave },
  { key: 'code', title: 'Chuyến', mono: true, render: (t) => t.code },
  { key: 'open', title: 'Thao tác', right: true, render: () => <a className="ds-link" href="#ho-so-giay-to">Mở chuyến</a> },
]
// Đội ngũ MV Ocean Pride, mỗi hàng một chuyến (wireframe co-hoi-chuyen-tau, Màn 10).
const CREW_ROWS = [
  { id: 1, title: 'Phạm Minh Đức', subtitle: 'Thuyền trưởng · CT-2026-0101', onClick: () => {}, bars: [{ kind: 'planned', start: '2026-06-05', end: '2027-03-05' }, { kind: 'onboard', start: '2026-06-05', end: '2026-10-26', label: 'Hải Phòng →' }] },
  { id: 2, title: 'Nguyễn Hữu Toàn', subtitle: 'Máy trưởng · CT-2026-0102', onClick: () => {}, bars: [{ kind: 'planned', start: '2026-06-05', end: '2027-03-05' }, { kind: 'onboard', start: '2026-06-05', end: '2026-10-26', label: 'Hải Phòng →' }, { kind: 'moved', start: '2027-03-05', end: '2027-04-05', label: 'dời +1 tháng' }] },
  { id: 3, title: 'Đỗ Văn Nam', subtitle: 'Thủy thủ AB · CT-2026-0104', onClick: () => {}, bars: [{ kind: 'planned', start: '2026-06-05', end: '2027-03-05' }, { kind: 'onboard', start: '2026-06-18', end: '2026-10-26', label: 'Busan · muộn 13 ngày' }] },
  { id: 4, title: 'Trần Văn Bình', subtitle: 'Thợ máy · CT-2026-0103', onClick: () => {}, bars: [{ kind: 'planned', start: '2026-06-05', end: '2027-02-05' }, { kind: 'left', start: '2026-06-05', end: '2026-09-14', label: 'Rời sớm' }] },
  { id: 5, title: 'Lê Quang Huy', subtitle: 'Thợ máy · CT-2026-0139', onClick: () => {}, bars: [{ kind: 'planned', start: '2026-10-02', end: '2027-07-02' }, { kind: 'onboard', start: '2026-10-02', end: '2026-10-26', label: 'SIN' }] },
  { id: 6, title: 'CH26047', subtitle: 'Thủy thủ AB · cơ hội, chưa chốt', onClick: () => {}, bars: [{ kind: 'opening', start: '2026-11-08', end: '2027-08-08', label: 'Dự kiến 08/11 · chủ tàu đã chọn Hoàng Gia Khánh' }] },
]
const CERTS = [
  { id: 'c1', name: 'Advanced Fire Fighting', number: 'A2949.AF/BNHP', issuedOn: '02/07/2020', expiresOn: '02/07/2025', status: 'EXPIRED' },
  { id: 'c2', name: 'Ship Security Officer', number: 'SSO/HP/1182', issuedOn: '17/02/2022', expiresOn: '17/02/2027', status: 'VALID' },
  { id: 'c3', name: 'Basic Safety Training', number: 'BST/HP/0237/2023', issuedOn: '14/05/2023', expiresOn: '14/05/2028', status: 'VALID' },
  { id: 'c4', name: 'Medical First Aid', number: 'MFA 55102', issuedOn: '21/03/2021', expiresOn: '', status: 'NO_EXPIRY', manual: true },
]
const VIEWER_REGIONS = [
  { key: 'vessel', label: 'Tên tàu', x: 6, y: 22, w: 56, h: 12 },
  { key: 'signOff', label: 'Ngày rời tàu', x: 6, y: 60, w: 40, h: 12 },
]

const FILES = [
  { name: 'so-thuyen-vien-nguyen-thi-hong-nhung-phuong-anh.pdf', state: 'uploading', progress: 71 },
  { name: 'so-thuyen-vien-tran-minh-khoi.pdf', state: 'waiting', size: '6,8 MB' },
  { name: 'so-thuyen-vien-le-van-duc-trang-1.jpg', state: 'failed', error: 'Mất kết nối mạng' },
  { name: 'so-thuyen-vien-tran-minh-khoi-ban-chup-lai.pdf', state: 'duplicate', duplicateOf: '09:12 · 03/10/2026' },
  { name: 'so-thuyen-vien-pham-quoc-bao.pdf', state: 'done', size: '2,4 MB' },
]

const AUDIT = [
  { id: 4, kind: 'export', tone: 'warning', title: 'Bản xuất CV · Chủ tàu Demo A chuyển sang Cần làm lại', time: '15:02 · 06/10/2026', actor: 'Hệ thống', source: 'Hồ sơ đổi sang revision 3' },
  { id: 3, kind: 'edit', tone: 'success', title: 'Sửa Sign on · dòng 2', time: '14:58 · 06/10/2026', before: '05/07/2022', after: '05/01/2022', reason: 'AI đọc nhầm tháng 07 thành 01, đối chiếu dấu xuất cảnh', actor: 'Lê Thu Hà', source: 'Trang 3 · so-thuyen-vien-nguyen-thi-hong-nhung.pdf' },
  { id: 2, kind: 'accept', tone: 'success', title: 'Chấp nhận 14 trường AI đề xuất', time: '14:51 · 06/10/2026', actor: 'Lê Thu Hà', source: 'Trang 1–3' },
  { id: 1, kind: 'upload', tone: 'neutral', title: 'Tải lên sổ thuyền viên', time: '14:40 · 06/10/2026', actor: 'Phạm Văn Tùng', source: 'so-thuyen-vien-nguyen-thi-hong-nhung.pdf · 12 trang' },
]

const INFO_FIELDS = [
  ['Mã thuyền viên', 'TV-0142', 4], ['Chức danh', 'Máy hai', 4],
  ['Ngày sinh', '12/05/1992', 4], ['Tên tiếng Trung', null, 4],
  ['Địa chỉ thường trú', 'Số 18, ngõ 42 Trần Hưng Đạo, TP. Nam Định', 12],
  { sub: 'Hộ chiếu' },
  ['Số hộ chiếu', 'C1234567', 4], ['Ngày hết hạn', '03/08/2031', 4],
]
const INFO_ITEMS = [
  { title: 'Trần Thị Lan', tags: ['Liên lạc', 'Bảo lãnh'], fields: [['Họ tên', 'Trần Thị Lan'], ['Quan hệ', 'Vợ'], ['Số điện thoại', '0987 111 222'], ['Zalo', null]] },
  { title: 'Nguyễn Văn Bình', fields: [['Họ tên', 'Nguyễn Văn Bình'], ['Quan hệ', 'Bố'], ['Số điện thoại', '0915 333 444'], ['Zalo', null]] },
]

const DETAILS = [
  { label: 'Họ tên', value: 'Nguyễn Thị Hồng Nhung Phương Anh' },
  { label: 'Ngày sinh', value: '02/11/1995' },
  { label: 'Rank', value: 'Able Seaman (AB)' },
  { label: 'Quốc tịch', value: '🇻🇳 Việt Nam' },
  { label: 'Hộ chiếu', value: 'D0000002' },
  { label: 'Số điện thoại', value: '' },
]

const TEMPLATE_OPTIONS = [
  { value: 'cv', title: 'CV thuyền viên', aside: 'Mẫu A · v1', description: 'Một trang thông tin cá nhân và 10 dòng sea service gần nhất.' },
  { value: 'matrix', title: 'Sea service matrix', aside: 'Mẫu B · v1', description: 'Bảng kinh nghiệm theo loại tàu và Rank, tối đa 30 dòng.' },
]

const CONTACT_OPTIONS = [
  { value: 'replace', title: 'Thay bằng liên lạc của agency', description: 'Ẩn SĐT, email thuyền viên; in SĐT và email của agency.' },
  { value: 'hide', title: 'Ẩn thông tin liên lạc', description: 'Không in SĐT, email nào trên bản xuất.' },
  { value: 'show', title: 'Hiện đầy đủ', description: 'In SĐT và email của thuyền viên như trong hồ sơ.' },
]

const NAV_ITEMS = [
  { key: 'documents', icon: <FileTextOutlined />, label: 'Tài liệu' },
  { key: 'seafarers', icon: <TeamOutlined />, label: 'Thuyền viên' },
  { key: 'exports', icon: <SendOutlined />, label: 'Bản xuất' },
  { key: 'catalog', icon: <DatabaseOutlined />, label: 'Danh mục', children: [{ key: 'cert', label: 'Chứng chỉ' }, { key: 'vessel-type', label: 'Loại tàu' }, { key: 'port', label: 'Cảng biển' }] },
  { key: 'admin', icon: <SafetyCertificateOutlined />, label: 'Quản trị' },
]

// Tỉ lệ tương phản WCAG; màu có alpha thì trộn lên nền trắng trước.
function parseColor(value) {
  if (value.startsWith('#')) {
    const hex = value.slice(1)
    return [0, 2, 4].map((offset) => parseInt(hex.slice(offset, offset + 2), 16))
  }
  const [r, g, b, a = 1] = value.match(/[\d.]+/g).map(Number)
  return [r, g, b].map((channel) => Math.round(channel * a + 255 * (1 - a)))
}

function luminance(value) {
  const [r, g, b] = parseColor(value).map((channel) => {
    const c = channel / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrastRatio(foreground, background) {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a)
  return (light + 0.05) / (dark + 0.05)
}

// Khung danh sách (luật chốt #19): thanh công cụ, dòng tiêu đề, các dòng và dòng chân cùng một card.
const LIST_TABS = [
  { value: 'all', label: 'Tất cả', count: 3 },
  { value: 'onboard', label: 'Đang trên tàu', count: 1 },
  { value: 'waiting', label: 'Chờ tàu', count: 2 },
]
const LIST_ROWS = [
  { id: 1, name: 'Trần Minh Khôi', rank: 'Thợ máy chính (Oiler)', status: 'ON_VESSEL', where: 'MV Lotus Pearl · đến 05/01/2027' },
  { id: 2, name: 'Lê Văn Đức', rank: 'Chief Engineer (CE)', status: 'AVAILABLE', where: 'Sẵn sàng từ 01/11/2026' },
  { id: 3, name: 'Hoàng Thị Mai Trang', rank: 'Cook', status: 'AVAILABLE', where: 'Sẵn sàng từ ngay' },
]
const LIST_COLUMNS = [
  {
    title: 'Thuyền viên',
    key: 'person',
    render: (_, row) => (
      <span className="ds-cell2">
        <span className="ds-cell2__main">{row.name}</span>
        <span className="ds-cell2__sub">{row.rank}</span>
      </span>
    ),
  },
  { title: 'Tình trạng', key: 'status', width: 160, render: (_, row) => <StatusBadge group="crew" value={row.status} /> },
  { title: 'Tàu / sẵn sàng', dataIndex: 'where', key: 'where' },
  actionColumn((row) => <RowActions name={row.name} onView={() => {}} onEdit={row.status === 'ON_VESSEL' ? undefined : () => {}} />),
]

function CountdownDemo() {
  const [checked, setChecked] = useState(false)
  const [round, setRound] = useState(0)
  return (
    <Space direction="vertical">
      <CountdownCheck label="Tôi đã xem các thay đổi trên" checked={checked} onChange={setChecked} resetKey={round} />
      <Button size="small" onClick={() => { setChecked(false); setRound((value) => value + 1) }}>Đếm lại</Button>
    </Space>
  )
}

// Bảng khoản tiền minh hoạ RowList: desktop là bảng, điện thoại là dòng hai tầng.
const MONEY_COLUMNS = [
  { title: 'Khoản', dataIndex: 'name', mobile: 'title' },
  { title: 'Kiểu', dataIndex: 'kind', mobile: 'sub' },
  { title: 'Phải thu', dataIndex: 'in', align: 'right', render: (value) => value.toLocaleString('vi-VN') },
  { title: 'Phải chi', dataIndex: 'out', align: 'right', render: (value) => value.toLocaleString('vi-VN') },
  { title: 'Chênh lệch', key: 'diff', align: 'right', mobile: 'value', render: (_, row) => (row.in - row.out).toLocaleString('vi-VN') },
  { title: 'Thu / chi', key: 'both', hidden: true, mobile: 'meta', render: (_, row) => `Thu ${row.in.toLocaleString('vi-VN')} · Chi ${row.out.toLocaleString('vi-VN')}` },
]
const MONEY_ROWS = [
  { id: 1, name: 'Lương thuyền viên', kind: 'Hằng tháng', in: 1500, out: 1200 },
  { id: 2, name: 'Phí tuyển dụng', kind: 'Một lần', in: 800, out: 0 },
  { id: 3, name: 'Vé máy bay', kind: 'Một lần', in: 450, out: 450 },
]
const FORM_SECTIONS = ['Thông tin cá nhân', 'Giấy tờ tuỳ thân', 'Liên lạc', 'Gia quyến', 'Tài khoản ngân hàng', 'Chứng chỉ']

// Mục "Điện thoại" (kế hoạch responsive mục 4.3). Component đổi khuôn theo bề rộng màn nên khung 375px là chính trang
// này nhúng lại (iframe); ở điện thoại không nhúng nữa.
function PhoneDemos() {
  const { isPhone } = useViewport()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [day, setDay] = useState(dayjs('2026-11-05'))
  const [range, setRange] = useState([dayjs('2026-11-01'), dayjs('2026-11-30')])
  const [month, setMonth] = useState(dayjs('2026-11-01'))
  const [section, setSection] = useState(FORM_SECTIONS[1])
  return (
    <div className={isPhone ? 'dsp-phone' : 'dsp-phone dsp-phone--split'}>
      <div className="dsp-grid-2">
        <Demo label="Fab: nút nổi Thêm … của danh sách, chỉ ở điện thoại (ở đây đứng tại chỗ để xem)">
          <div className="dsp-fab-stage"><Fab inline label="Thêm thuyền viên" /></div>
        </Demo>
        <Demo label="BottomSheet: bộ lọc ở điện thoại; kéo tay kéo xuống, chạm nền mờ hoặc × để đóng">
          <div><Button onClick={() => setSheetOpen(true)}>Mở sheet Bộ lọc</Button></div>
          <BottomSheet
            open={sheetOpen}
            title="Bộ lọc"
            onClose={() => setSheetOpen(false)}
            footer={<><Button onClick={() => setSheetOpen(false)}>Xoá lọc</Button><Button type="primary" onClick={() => setSheetOpen(false)}>Xem 12 chuyến</Button></>}
          >
            <Form layout="vertical" requiredMark={false}>
              <Form.Item label="Tàu"><Select placeholder="Tất cả" options={[{ value: 1, label: 'MV Mekong Star' }, { value: 2, label: 'MV Ocean Glory' }]} /></Form.Item>
              <Form.Item label="Lên tàu trong khoảng"><DateRangeField value={range} onChange={setRange} format="DD/MM/YYYY" /></Form.Item>
            </Form>
          </BottomSheet>
        </Demo>
        <Demo label="DateField: desktop là DatePicker, điện thoại là bảng chọn ngày của máy">
          <DateField value={day} onChange={setDay} format="DD/MM/YYYY" style={{ width: '100%' }} />
        </Demo>
        <Demo label="DateRangeField: điện thoại tách hai ô Từ / Đến">
          <DateRangeField value={range} onChange={setRange} format="DD/MM/YYYY" style={{ width: '100%' }} />
        </Demo>
        <Demo label="DateField chọn tháng">
          <DateField picker="month" value={month} onChange={setMonth} format="MM/YYYY" style={{ width: '100%' }} />
        </Demo>
        <Demo label="ScrollRow: hàng mục form / chip cuộn ngang, mép mờ, vạch chỉ, mục đang chọn vào giữa">
          <div className="dsp-scrollrow-stage">
            <ScrollRow label="Mục của form" activeKey={section}>
              {FORM_SECTIONS.map((name) => (
                <button key={name} type="button" className="dsp-chip" aria-current={name === section ? 'true' : undefined} onClick={() => setSection(name)}>{name}</button>
              ))}
            </ScrollRow>
          </div>
        </Demo>
        <Demo label="ListCard: thẻ danh sách ở điện thoại. Tiền + cảnh báo + nút việc kế tiếp (yêu cầu thanh toán quá hạn)" wide>
          <div className="dsp-box dsp-box--flush">
            <ListCardList>
              <ListCard
                title="Đỗ Mạnh Cường"
                figure={{ value: '1.595', unit: 'USD' }}
                sub={<>Kỳ 3/10 · <span className="ds-mono">TT-2026-00060</span></>}
                badge={<StatusBadge group="bill" value="OVERDUE" />}
                fields={[
                  { label: 'Tàu', value: 'MV Ocean Glory' },
                  { label: 'Chủ tàu', value: 'Lotus Shipping Pte. Ltd.' },
                  { label: 'Kỳ thu', value: '01/09 – 30/09/2026' },
                  { label: 'Hạn thanh toán', value: '04/11/2026', tone: 'err' },
                ]}
                alert={{ text: 'Quá hạn 5 ngày, chưa thu', tone: 'err' }}
                actions={[{ label: 'Ghi nhận đã thu', onClick: () => {} }]}
                onOpen={() => {}}
                openLabel="Mở yêu cầu thanh toán TT-2026-00060"
              />
            </ListCardList>
          </div>
        </Demo>
        <Demo label="ListCard: dải Thu − Chi, ô cả hàng, hai nút (hợp đồng chờ duyệt)" wide>
          <div className="dsp-box dsp-box--flush">
            <ListCardList>
              <ListCard
                title="Trần Minh Khôi"
                figure={{ value: '+300', unit: 'USD/th', tone: 'pos' }}
                sub={<>Máy trưởng · <span className="ds-mono">HĐ-2026-0058</span></>}
                badge={<StatusBadge group="contract" value="PENDING" />}
                fields={[
                  { label: 'Tàu', value: 'MV Mekong Star' },
                  { label: 'Chủ tàu', value: 'Halong Maritime JSC' },
                  { label: 'Thời hạn', value: '15/10/2026 → 14/04/2027 · 6 tháng', wide: true },
                ]}
                extra={<MoneyStrip income="2.600" expense="2.300" result="+300 USD/tháng" resultTone="pos" />}
                actions={[{ label: 'Duyệt', onClick: () => {} }, { label: 'Từ chối', danger: true, onClick: () => {} }]}
                onOpen={() => {}}
              />
            </ListCardList>
          </div>
        </Demo>
        <Demo label="ListCard: có ảnh đại diện, dải cảnh báo cam, không nút" wide>
          <div className="dsp-box dsp-box--flush">
            <ListCardList>
              <ListCard
                media={<span className="ds-lcard__demo-ava">NV</span>}
                title="Ngô Quang Vinh"
                sub="Thủy thủ trực ca"
                badge={<StatusBadge group="crew" value="ON_VESSEL" />}
                fields={[{ label: 'Tàu hiện tại', value: 'MV Ocean Glory' }]}
                alert={{ text: '2 giấy tờ chờ duyệt', tone: 'warn' }}
                onOpen={() => {}}
              />
            </ListCardList>
          </div>
        </Demo>
        <Demo label="ListCard: tối thiểu, chỉ tiêu đề và trạng thái (tên chủ tàu dài bị cắt bằng …)" wide>
          <div className="dsp-box dsp-box--flush">
            <ListCardList>
              <ListCard title="Qingdao Ocean Star Shipping and Maritime Management Co., Ltd." badge={<StatusBadge group="partner" value="ACTIVE" />} onOpen={() => {}} />
            </ListCardList>
          </div>
        </Demo>
        <Demo label="RowList: bảng ít cột, điện thoại thành dòng hai tầng" wide>
          <div className="dsp-box"><RowList columns={MONEY_COLUMNS} dataSource={MONEY_ROWS} pagination={false} size="middle" /></div>
        </Demo>
      </div>
      {isPhone ? null : (
        <figure className="dsp-phone__frame">
          <iframe title="Design system ở khổ điện thoại 375px" src="/internal/design-system/#dien-thoai" width="375" height="760" loading="lazy" />
          <figcaption>Cùng mục này ở khổ 375px</figcaption>
        </figure>
      )}
    </div>
  )
}

function Section({ id, title, children }) {
  return (
    <section id={id} className="dsp-section">
      <h2 className="dsp-section__title">{title}</h2>
      {children}
    </section>
  )
}

// Một ví dụ có nhãn trạng thái ở trên. `state` có giá trị thì là ví dụ ép trạng thái (inert).
function Demo({ label, state, children, wide = false }) {
  return (
    <div className={`dsp-demo${wide ? ' dsp-demo--wide' : ''}`}>
      <p className="dsp-demo__label">{label}</p>
      {state ? (
        <div inert data-demo-state={state}>
          {children}
        </div>
      ) : (
        children
      )}
    </div>
  )
}

function WidePanelDemo() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Mở panel Đề xuất ứng viên</Button>
      <SlidePanel
        open={open}
        size="wide"
        title="Đề xuất ứng viên · Máy hai · MV Lotus Star"
        description="Rảnh trước 25/10/2026, đối chiếu 11 yêu cầu."
        onClose={() => setOpen(false)}
        hasForm={false}
        footer={<><Button onClick={() => setOpen(false)}>Huỷ</Button><Button type="primary" onClick={() => setOpen(false)}>Thêm 2 ứng viên</Button></>}
      >
        <ListRow title="Phí Văn Hậu" meta="Máy hai · 41 tuổi · Ở bờ" trailing={<RequirementFit fit={{ required: { ok: 8, total: 8 }, preferred: { ok: 3, total: 3 } }} short />} />
        <ListRow title="Lâm Đức Toàn" meta="Máy hai · 36 tuổi · Ở bờ" trailing={<RequirementFit fit={{ required: { ok: 8, total: 8 }, preferred: { ok: 2, total: 3 } }} short />} />
      </SlidePanel>
    </>
  )
}

// Panel trượt và toast mở thật (bấm nút); thanh bước tĩnh, bước 2/4.
function OverlayDemos() {
  const [panelOpen, setPanelOpen] = useState(false)
  const toast = useToast()
  return (
    <div className="dsp-states">
      <Demo label="Panel trượt: thêm và sửa chung một form">
        <Button onClick={() => setPanelOpen(true)}>Mở panel Thêm tàu</Button>
        <SlidePanel
          open={panelOpen}
          title="Thêm tàu"
          onClose={() => setPanelOpen(false)}
          footer={
            <>
              <Button onClick={() => setPanelOpen(false)}>Huỷ</Button>
              <Button type="primary" onClick={() => setPanelOpen(false)}>Thêm tàu</Button>
            </>
          }
        >
          <Form layout="vertical" requiredMark>
            <Form.Item label="Tên tàu" required><Input defaultValue="MV Lotus Pearl" /></Form.Item>
            <Form.Item label="IMO" extra="Để trống nếu tàu không có IMO."><Input defaultValue="9074729" /></Form.Item>
          </Form>
        </SlidePanel>
      </Demo>
      <Demo label="Toast: bốn loại (useToast). Nền trắng, chỉ icon mang màu; [icon] [chữ, mô tả] [hành động] [✕]" wide>
        <div className="dsp-grid-2 dsp-toasts">
          <ToastContent static kind="success" title="Đã lưu MV Lotus Pearl" />
          <ToastContent static kind="success" title="Đã xoá chuyến VN-2611" actionLabel="Hoàn tác" onAction={() => {}} />
          <ToastContent static kind="info" title={'Đã tự tích "Xem danh sách và hồ sơ"'} description="Cần quyền Xem của Thuyền viên mới làm được việc khác." />
          <ToastContent static kind="warning" title="Đã lưu đối tác Pacific Ocean" description="Chưa tải được logo. Thử tải lại ở trang sửa." onClose={() => {}} />
          <ToastContent static kind="error" title="Không lưu được hợp đồng HĐ-0412" description="Mất kết nối tới máy chủ." actionLabel="Thử lại" onAction={() => {}} onClose={() => {}} />
        </div>
        <div className="dsp-inline">
          <Button onClick={() => toast.success('Đã lưu MV Lotus Pearl')}>Xong việc</Button>
          <Button onClick={() => toast.success('Đã xoá MV Lotus Pearl', { actionLabel: 'Hoàn tác', onAction: () => toast.success('Đã khôi phục MV Lotus Pearl') })}>Có Hoàn tác</Button>
          <Button onClick={() => toast.info('Đã bỏ các thay đổi chưa lưu')}>Thông tin</Button>
          <Button onClick={() => toast.warning('Đã lưu hồ sơ Nguyễn Văn An', { description: 'Chưa tải được ảnh chân dung. Thử lại ở trang sửa.' })}>Cảnh báo</Button>
          <Button onClick={() => toast.error('Không lưu được hồ sơ', { description: 'Mất kết nối tới máy chủ.' })}>Lỗi</Button>
        </div>
        <ul className="dsp-note dsp-rules">
          <li>Xong việc tự tắt sau 4 giây (có Hoàn tác thì 8), thông tin 6, cảnh báo 8 và có nút đóng; lỗi 10 giây, có nút đóng. Đổi trang thì các toast cũ tự đóng.</li>
          <li>Tối đa 3 toast; cùng một câu thì thay toast cũ. Góc dưới phải, giữa đáy ở màn hẹp, luôn trên thanh lưu.</li>
          <li>Chữ: xong việc &quot;Đã + việc + tên&quot;, lỗi &quot;Không + việc + được + tên&quot;; câu một dòng không chấm cuối, lý do và cách sửa ở dòng mô tả.</li>
          <li>Lỗi máy chủ do nơi gọi báo; api/client.js chỉ báo mất kết nối, một toast cho mọi request hỏng cùng lúc.</li>
        </ul>
      </Demo>
      <Demo label="Thanh bước" wide>
        <Steps
          current={1}
          size="small"
          items={[{ title: 'Người' }, { title: 'Giấy tờ' }, { title: 'Điền thêm' }, { title: 'Gửi duyệt' }]}
        />
      </Demo>
    </div>
  )
}

// Ảnh giả cho minh hoạ DocThumb: một trang giấy vẽ bằng SVG, và một PDF rỗng.
const DEMO_PAGE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 40"><rect width="30" height="40" fill="#fff"/><rect x="3" y="3" width="24" height="3" fill="#d3d5db"/><rect x="3" y="9" width="8" height="10" fill="#e5e6ea"/><rect x="13" y="10" width="14" height="2" fill="#d3d5db"/><rect x="13" y="14" width="11" height="2" fill="#d3d5db"/><rect x="3" y="24" width="24" height="2" fill="#e5e6ea"/><rect x="3" y="29" width="20" height="2" fill="#e5e6ea"/></svg>'
const demoImage = () => Promise.resolve(new Blob([DEMO_PAGE], { type: 'image/svg+xml' }))
const demoPdf = () => Promise.resolve(new Blob(['%PDF-1.4'], { type: 'application/pdf' }))

export default function DesignSystemPage() {
  const [template, setTemplate] = useState('cv')
  const [contactPolicy, setContactPolicy] = useState('replace')
  const [statusTab, setStatusTab] = useState('review')
  const [kpiTab, setKpiTab] = useState('opp')
  const [chips, setChips] = useState(['blocked'])

  return (
    <div className="dsp">
      <header className="dsp-header">
        <ProductBrand />
        <h1 className="dsp-header__title">Design system</h1>
        <p className="dsp-header__text">Token và component dùng chung cho mọi màn Catoro. Chỉ giao diện sáng. Dữ liệu trên trang là giả.</p>
      </header>

      <Section id="mau" title="Màu">
        <div className="dsp-swatches">
          {SWATCHES.map(([name, role]) => (
            <div key={name} className="dsp-swatch">
              <span className="dsp-swatch__chip" style={{ background: COLORS[name] }} />
              <span className="dsp-swatch__name">{name}</span>
              <span className="dsp-swatch__value">{COLORS[name]}</span>
              <span className="dsp-swatch__role">{role}</span>
            </div>
          ))}
        </div>
        <div className="dsp-table-wrap">
          <table className="dsp-table">
            <thead>
              <tr><th>Cặp chữ trên nền</th><th>Mẫu</th><th>Tỉ lệ</th><th /></tr>
            </thead>
            <tbody>
              {CONTRAST_PAIRS.map(([label, fg, bg]) => {
                const ratio = contrastRatio(COLORS[fg], COLORS[bg])
                return (
                  <tr key={label}>
                    <td>{label}</td>
                    <td><span className="dsp-pair" style={{ color: COLORS[fg], background: COLORS[bg] }}>Đã duyệt 12/18</span></td>
                    <td className="dsp-num">{ratio.toFixed(2)}:1</td>
                    <td>{ratio < 4.5 ? <span className="dsp-fail">Dưới 4.5:1</span> : null}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="chu" title="Chữ">
        <p className="dsp-note">Một font Inter, phân vai bằng độ đậm. Bảy bậc, không cỡ nào ngoài thang.</p>
        <div className="dsp-type">
          {TYPE_SCALE.map(([label, size, weight, sample]) => (
            <div key={label} className="dsp-type__row">
              <span className="dsp-type__meta">{label}</span>
              <span style={{ fontSize: size, fontWeight: weight }}>{sample}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section id="nhip" title="Khoảng cách, bo góc, viền, bóng">
        <div className="dsp-grid-2">
          <div>
            <p className="dsp-demo__label">Khoảng cách giữa khối (px)</p>
            <div className="dsp-spacing">
              {SPACING.map((size) => (
                <div key={size} className="dsp-spacing__row">
                  <span className="dsp-num">{size}</span>
                  <span className="dsp-spacing__bar" style={{ width: size * 4 }} />
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="dsp-demo__label">Bo góc: dưới 40px là 8, từ 40px là 12, card và hộp thoại 16</p>
            <div className="dsp-radius">
              {[['sm', 'Chip nhỏ, tab, nút 36px'], ['md', 'Nút, ô nhập 40px'], ['lg', 'Card, hộp thoại'], ['full', 'Badge, chip lọc']].map(([name, role]) => (
                <div key={name} className="dsp-radius__item">
                  <span className="dsp-radius__box" style={{ borderRadius: RADIUS[name] }} />
                  <span className="dsp-swatch__name">{name === 'full' ? 'full' : `${RADIUS[name]}px`}</span>
                  <span className="dsp-swatch__role">{role}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="dsp-demo__label">Hai vai viền</p>
            <div className="dsp-borders">
              <div className="dsp-border-sample" style={{ borderColor: COLORS.border }}>border · card, vạch chia</div>
              <div className="dsp-border-sample" style={{ borderColor: COLORS.borderStrong }}>borderStrong · ô nhập, nút viền</div>
            </div>
          </div>
          <div>
            <p className="dsp-demo__label">Bóng chỉ cho lớp nổi</p>
            <div className="dsp-borders">
              <div className="dsp-shadow-sample" style={{ boxShadow: ELEVATION.popover }}>Dropdown, popover</div>
              <div className="dsp-shadow-sample" style={{ boxShadow: ELEVATION.modal }}>Hộp thoại, panel trượt</div>
            </div>
          </div>
        </div>
      </Section>

      <Section id="nut" title="Nút">
        <div className="dsp-states">
          <Demo label="Viền · mặc định · thường"><Button>Lưu nháp</Button></Demo>
          <Demo label="Viền · rê" state="hover"><Button>Lưu nháp</Button></Demo>
          <Demo label="Viền · khoá"><Button disabled>Lưu nháp</Button></Demo>
          <Demo label="Viền · có icon"><Button icon={<UploadIcon />}>Tải tài liệu lên</Button></Demo>
          <Demo label="Icon tải lên / tải xuống"><Space wrap><Button icon={<UploadIcon />}>Tải lên</Button><Button icon={<DownloadIcon />}>Tải xuống</Button><Button icon={<DownloadIcon />}>Tải log</Button></Space></Demo>
          <p className="dsp-note">Mọi thao tác tải tệp và xuất log dùng UploadIcon / DownloadIcon từ components/ds/TransferIcons, thay cho icon tải lên / tải xuống mặc định của Ant Design.</p>
        </div>
        <div className="dsp-states">
          <Demo label="Chính · thường"><Button type="primary">Công bố hồ sơ</Button></Demo>
          <Demo label="Chính · rê" state="hover"><Button type="primary">Công bố hồ sơ</Button></Demo>
          <Demo label="Chính · đang xử lý"><Button type="primary" loading>Công bố hồ sơ</Button></Demo>
          <Demo label="Chính · khoá"><Button type="primary" disabled>Công bố hồ sơ</Button></Demo>
        </div>
        <div className="dsp-states">
          <Demo label="Phụ · thường"><Button color="default" variant="filled">Huỷ</Button></Demo>
          <Demo label="Mờ · thường"><Button type="text">Bỏ chọn</Button></Demo>
          <Demo label="Mờ · rê" state="hover"><Button type="text">Bỏ chọn</Button></Demo>
          <Demo label="Nguy hiểm · thường"><Button color="danger" variant="filled" icon={<DeleteOutlined />}>Xoá tài liệu</Button></Demo>
          <Demo label="Chỉ icon">
            <Tooltip title="Thêm thao tác"><Button type="text" icon={<MoreOutlined />} aria-label="Thêm thao tác" /></Tooltip>
          </Demo>
        </div>
      </Section>

      <Section id="badge" title="Badge trạng thái">
        <p className="dsp-note">Một bảng ánh xạ cho mọi màn (D2). Trạng thái cùng tông tách nhau bằng hình ở đầu badge.</p>
        <div className="dsp-badges">
          {Object.entries(STATUS).map(([group, values]) => (
            <div key={group} className="dsp-badges__row">
              <span className="dsp-badges__group">{STATUS_GROUP_LABELS[group]}</span>
              <span className="dsp-badges__list">
                {Object.keys(values).map((value) => <StatusBadge key={value} group={group} value={value} />)}
              </span>
            </div>
          ))}
        </div>
      </Section>

      <Section id="o-nhap" title="Ô nhập">
        <Form layout="vertical" className="dsp-form" requiredMark>
          <div className="dsp-states dsp-states--form">
            <Demo label="Thường">
              <Form.Item label="Số IMO" required><Input placeholder="7 chữ số, ví dụ 9163283" /></Form.Item>
            </Demo>
            <Demo label="Đang gõ" state="focus">
              <Form.Item label="Số IMO" required><Input defaultValue="91632" /></Form.Item>
            </Demo>
            <Demo label="Lỗi">
              <Form.Item label="Số IMO" required validateStatus="error" help="Sai số kiểm tra: chữ số cuối phải là 3">
                <Input defaultValue="9524454" />
              </Form.Item>
            </Demo>
            <Demo label="Khoá">
              <Form.Item label="Số IMO"><Input defaultValue="9194945" disabled /></Form.Item>
            </Demo>
            <Demo label="Ô chọn">
              <Form.Item label="Rank"><Select placeholder="Chọn Rank" options={[{ value: 'AB', label: 'Able Seaman (AB)' }, { value: 'CO', label: 'Chief Officer' }]} /></Form.Item>
            </Demo>
            <Demo label="Ô tiền">
              <Form.Item label="Lương cơ bản"><MoneyInput defaultValue={1150} /></Form.Item>
            </Demo>
            <Demo label="Ô chọn ngày">
              <Form.Item label="Sign off"><DateField format="DD/MM/YYYY" style={{ width: '100%' }} /></Form.Item>
            </Demo>
          </div>
        </Form>
      </Section>

      <Section id="card" title="Card và dòng danh sách">
        <div className="dsp-grid-2">
          <Card title="Kết quả kiểm tra" extra={<StatusBadge group="readiness" value="BLOCKED" />}>
            <ul className="dsp-list">
              <ListRow trailing={<StatusBadge group="rule" value="FAIL" />} title="IMO sai số kiểm tra" meta="Dòng 3 · 9524454 · Sửa IMO hoặc đính bằng chứng" />
              <ListRow trailing={<StatusBadge group="rule" value="FAIL" />} title="Hai hợp đồng trùng 6 ngày" meta="Dòng 2 và 3 · Xác nhận là bàn giao hoặc sửa ngày" />
              <ListRow trailing={<StatusBadge group="rule" value="UNKNOWN" />} title="Thiếu Sign off" meta="Dòng 3 · Ô không đọc được" />
              <ListRow trailing={<StatusBadge group="rule" value="PASS" />} title="Đủ trường trọng yếu" meta="6 / 6 trường đã duyệt" />
            </ul>
            <p className="dsp-card-foot">Chưa đánh giá: chứng chỉ, visa</p>
          </Card>
          <Card title="Thông tin cá nhân">
            <DescriptionList items={DETAILS} />
          </Card>
        </div>
        <Demo label="InfoTable: bảng nhãn | giá trị của màn chi tiết, hai cặp mỗi dòng; điện thoại một cặp" wide>
          <div className="dsp-box"><InfoTable fields={INFO_FIELDS} /></div>
        </Demo>
        <Demo label="InfoList: bản ghi lặp (tài khoản, người thân) mỗi bản ghi một dòng; điện thoại thành thẻ" wide>
          <div className="dsp-box"><InfoList items={INFO_ITEMS} /></div>
        </Demo>
      </Section>

      <Section id="khung-danh-sach" title="Khung danh sách">
        <div className="ds-card">
          <div className="ds-toolbar">
            <StatusTabs tabs={LIST_TABS} value="all" />
            <Input className="ds-toolbar__search" allowClear prefix={<SearchOutlined />} placeholder="Tìm tên, CCCD, số sổ" aria-label="Tìm thuyền viên" />
            <span className="ds-toolbar__end">
              <Button type="primary" icon={<PlusOutlined />}>Thêm thuyền viên</Button>
            </span>
          </div>
          <Table rowKey="id" dataSource={LIST_ROWS} columns={LIST_COLUMNS} pagination={false} scroll={{ x: 'max-content', y: 150 }} />
          <ListFooter total={57} page={1} pageSize={20} unit="thuyền viên" onChange={() => {}} />
        </div>
        <ul className="dsp-notes">
          <li>Ba khối riêng cách nhau 12px: toolbar (tab trạng thái, tìm, lọc, nút tạo), bảng, dòng chân <code>ListFooter</code> (Hiển thị a–b / tổng, trang, số dòng/trang).</li>
          <li>Trang danh sách gắn <code>ds-card ds-card--fixed</code> và <code>{'scroll={useListSticky()}'}</code>: cả khung vừa màn hình, đứng yên; chỉ thân bảng cuộn (ở đây thân bảng cố định 150px để minh hoạ).</li>
          <li>Đầu bảng: nền xanh nhạt, chữ navy, kẻ dọc giữa các cột, vạch navy dưới (theme Table + ds.css, tự áp mọi bảng).</li>
          <li>Cột cuối <code>actionColumn</code> + <code>RowActions</code>: nút Xem, Sửa (ẩn khi không được sửa), Xoá tuỳ chọn; dính mép phải. Không dùng mũi tên hay menu ⋯.</li>
        </ul>
      </Section>

      <Section id="hop-thoai" title="Hộp thoại">
        <div className="dsp-modal">
          <Modal._InternalPanelDoNotUseOrYouWillBeFired
            title="Sửa Sign on · dòng 2"
            footer={
              <div className="dsp-modal__footer">
                <Button color="default" variant="filled">Huỷ</Button>
                <Button type="primary">Lưu thay đổi</Button>
              </div>
            }
          >
            <Form layout="vertical" requiredMark>
              <Form.Item label="Sign on" required><DateField format="DD/MM/YYYY" style={{ width: '100%' }} /></Form.Item>
              <Form.Item label="Lý do sửa" required extra="Lý do lưu vào lịch sử hồ sơ, ai xem hồ sơ cũng thấy.">
                <Input.TextArea rows={3} placeholder="Ví dụ: AI đọc nhầm tháng, đối chiếu dấu xuất cảnh" />
              </Form.Item>
            </Form>
          </Modal._InternalPanelDoNotUseOrYouWillBeFired>
        </div>
      </Section>

      <Section id="xung-dot" title="Hộp xung đột khi hai người cùng sửa">
        <div className="dsp-modal">
          <Modal._InternalPanelDoNotUseOrYouWillBeFired
            title={conflictTitle('hoa@abc.vn', '2026-11-12T10:42:00')}
            footer={
              <div className="dsp-modal__footer">
                <Button color="default" variant="filled">Huỷ phần của tôi</Button>
                <Button type="primary">Lấy bản mới, giữ phần tôi đã đổi</Button>
              </div>
            }
          >
            <ConflictBody
              by="hoa@abc.vn"
              labels={{ phone: 'Điện thoại', permanent_address: 'Địa chỉ thường trú', email: 'Email' }}
              rows={[
                { key: 'phone', kind: 'theirs', theirs: '0912 345 678' },
                { key: 'permanent_address', kind: 'mine', mine: '12 Lê Lợi, Hải Phòng' },
                { key: 'email', kind: 'both', theirs: 'an@abc.vn', mine: 'an.nguyen@abc.vn' },
              ]}
            />
          </Modal._InternalPanelDoNotUseOrYouWillBeFired>
        </div>
      </Section>

      <Section id="panel" title="Panel trượt, toast, thanh bước">
        <OverlayDemos />
      </Section>

      <Section id="rong" title="Trạng thái rỗng, lỗi, đang tải">
        <div className="dsp-grid-3">
          <Demo label="Rỗng">
            <div className="dsp-box"><EmptyState title="Chưa có tài liệu nào" description="Tải sổ thuyền viên lên để AI đề xuất dữ liệu." action={<Button icon={<UploadIcon />}>Tải tài liệu lên</Button>} /></div>
          </Demo>
          <Demo label="Lỗi tải">
            <div className="dsp-box"><EmptyState isError title="Không tải được danh sách tài liệu" description="Mất kết nối tới máy chủ." action={<Button icon={<ReloadOutlined />}>Thử lại</Button>} /></div>
          </Demo>
          <Demo label="Đang tải">
            <div className="dsp-box dsp-box--pad"><Skeleton active paragraph={{ rows: 3 }} title={false} /></div>
          </Demo>
        </div>
        <div className="dsp-grid-2">
          <Demo label="Việc chạy lâu: AI trích xuất">
            <div className="dsp-box dsp-box--pad">
              <ProgressBar label="Đang trích xuất trang 7 / 12" done={7} total={12} />
              <p className="dsp-note dsp-note--tight">so-thuyen-vien-tran-minh-khoi.pdf · xong sẽ chuyển sang Chờ duyệt</p>
            </div>
          </Demo>
          <Demo label="Tự lưu bản nháp duyệt">
            <div className="dsp-box dsp-box--pad dsp-inline">
              <SaveStatus state="saving" />
              <SaveStatus state="saved" />
              <SaveStatus state="failed" />
            </div>
          </Demo>
        </div>
      </Section>

      <Section id="o-truong" title="Ô trường duyệt">
        <p className="dsp-note">Trường trọng yếu có dấu *. Bấm chip trang để khung tài liệu nhảy tới trang bằng chứng.</p>
        <div className="dsp-grid-2">
          {FIELD_STATES.map((field, index) => (
            <ReviewField key={`${field.label}-${field.state}`} {...field} isActive={index === 3} />
          ))}
        </div>
      </Section>

      <Section id="tai-lieu" title="Khung xem tài liệu">
        <DocumentViewer fileName="so-thuyen-vien-nguyen-thi-hong-nhung-phuong-anh.pdf" page={3} pageCount={12} zoom={100} evidenceLabel="Sign off · dòng 3" />
      </Section>

      <Section id="tai-len" title="Khung kéo thả tệp">
        <div className="dsp-box dsp-box--pad">
          <FileDropzone files={FILES} />
        </div>
      </Section>

      <Section id="tai-giay-to" title="Tải giấy tờ lên">
        <p className="dsp-note">Một khung: dòng tóm tắt, mỗi tệp một dòng, khung thả ở chân. Người dùng chỉ cần biết đang xử lý, xong, hoặc tệp nào cần làm gì.</p>
        <div className="dsp-states">
          <Demo label="Chưa có tệp" wide state="none"><UploadPanel seafarerName="Khôi" /></Demo>
          <Demo label="Đang xử lý và đã xong" wide state="running">
            <UploadPanel files={UPLOADS} summary={{ title: 'Đang xử lý 2 tệp. Bạn có thể làm việc khác, trang tự cập nhật.', note: 'Xong đến đâu duyệt được đến đó.' }} />
          </Demo>
          <Demo label="Xử lý xong, chờ duyệt" wide state="done">
            <UploadPanel files={UPLOADS.filter((file) => file.state !== 'running')} summary={{ title: 'Xong: 1 chứng chỉ, 1 khác', action: 'Duyệt 1 giấy' }} />
          </Demo>
          <Demo label="Tệp cần xử lý: lỗi, kẹt, sai định dạng, quá lớn, trùng, chưa gửi, chưa đọc" wide state="problems">
            <UploadPanel files={UPLOAD_PROBLEMS} summary={{ title: '7 tệp cần bạn xử lý' }} />
          </Demo>
        </div>
      </Section>

      <Section id="duyet-giay" title="Duyệt từng giấy">
        <p className="dsp-note">Bản gốc bên trái, ô bên phải. Bỏ qua ô là chấp nhận, gõ khác là "Đã sửa" (dấu tích xanh lá). Chỉ ngày chưa chắc và số GCNKNCM cần bấm ✓ một lần.</p>
        <div className="dsp-states">
          <Demo label="Ô: giữ nguyên, có đích" state="plain">
            <FieldInput label="Chức danh" value="OLR" destination="profile" hint="→ Thợ máy (Oiler)" />
          </Demo>
          <Demo label="Ô: ngày AI chưa chắc, cần ✓" state="unsure">
            <FieldInput label="Ngày rời tàu" value="17/06/2019" state="DATE_AMBIGUOUS" needsConfirm hint="Chữ viết tay, kiểm lại với bản gốc" />
          </Demo>
          <Demo label="Ô: đã sửa" state="edited">
            <FieldInput label="Ngày rời tàu" value="12/06/2019" state="EDITED" aiRead="17/06/2019" />
          </Demo>
          <Demo label="Ô: không đọc được" state="unknown">
            <FieldInput label="Loại tàu" value="" state="UNKNOWN" />
          </Demo>
          <Demo label="Ô: số cần so, đã xác nhận" state="confirmed">
            <FieldInput label="Số GCNKNCM" value="004217/HP" state="ACCEPTED" needsConfirm mono hint="Số dài, so từng ký tự với bản gốc" />
          </Demo>
          <Demo label="Ô Tên tàu kèm chip đối chiếu" state="vessel">
            <FieldInput label="Tên tàu" value="MV Halong Spirit" isActive>
              <VesselMatchChip status="NOT_CHECKED" />
            </FieldInput>
          </Demo>
          <Demo label="Chip đối chiếu: khớp, chưa kiểm, không thấy" state="chips">
            <div className="dsp-inline">
              <VesselMatchChip status="VERIFIED" />
              <VesselMatchChip status="NOT_CHECKED" />
              <VesselMatchChip status="NOT_FOUND" />
            </div>
          </Demo>
          <Demo label="Loại giấy và chuyển giấy" state="typebar">
            <DocTypeBar kind="book" subtitle="Bố trí chức danh · chuyến 2" />
            <ReviewPager index={3} total={9} />
          </Demo>
        </div>
        <Demo label="Khung xem bản gốc có vùng ô (cần AI trả vị trí ô)" wide>
          <DocumentViewer fileName="so-thuyen-vien-khoi.pdf" page={3} pageCount={12} regions={VIEWER_REGIONS} activeRegion="signOff" />
        </Demo>
      </Section>

      <Section id="ho-so-giay-to" title="Chuyến tàu và chứng chỉ">
        <div className="dsp-states">
          <Demo label="Bảng bản ghi (RecordTable): cùng kiểu bảng chứng chỉ, hẹp thì thành thẻ; không có dòng thì chỉ hiện trạng thái trống, không có tiêu đề cột" wide>
            <RecordTable rows={TRIPS} columns={TRIP_COLUMNS} />
            <RecordTable rows={[]} columns={TRIP_COLUMNS} empty={<EmptyState title="Chưa có chuyến tàu nào" description="Chuyến sinh ra khi chốt người trên cơ hội." />} />
          </Demo>
          <Demo label="Dòng thời gian chuyến tàu (VoyageTimeline): mới nhất trước, năm ở mép trái, khoảng ở bờ nét đứt, chuyến đang đi chấm xanh" wide>
            <VoyageTimeline today="2026-11-03" items={VOYAGE_TL} />
          </Demo>
          <Demo label="Bảng chứng chỉ: còn hạn, hết hạn, không thời hạn (nhập tay)" wide>
            <CertificateTable certs={CERTS} />
          </Demo>
          <Demo label="Màu nhóm giấy tờ (CategoryTag, kèm nước cấp nếu có; FilterChips nhận chip.dot = ds-cat--{nhóm})">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {[['DOCUMENT', 'Tuỳ thân'], ['COMPETENCY', 'Bằng (COC)', 'Panama'], ['STCW', 'Chứng chỉ (COP)', 'Việt Nam'], ['MEDICAL', 'Y tế'], ['OTHER', 'Khác']].map(([categoryKey, category, country]) => <CategoryTag key={categoryKey} cert={{ categoryKey, category, country }} />)}
            </div>
          </Demo>
          <Demo label="Ảnh thu nhỏ giấy tờ (DocThumb): có ảnh, PDF, chưa có ảnh bấm để nạp, chưa có ảnh chỉ xem; cỡ sm và md">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
              <DocThumb name="Hộ chiếu" cacheKey="ds-demo-img" load={demoImage} />
              <DocThumb name="Chứng chỉ PDF" cacheKey="ds-demo-pdf" load={demoPdf} />
              <DocThumb name="Sổ thuyền viên" onUpload={() => {}} />
              <DocThumb name="CCCD" />
              <div style={{ width: 160 }}><DocThumb size="md" name="Hộ chiếu" cacheKey="ds-demo-img" load={demoImage} /></div>
              <div style={{ width: 160 }}><DocThumb size="md" name="Sổ thuyền viên" onUpload={() => {}} /></div>
            </div>
          </Demo>
          <Demo label="Bảng giấy tờ có cột ảnh (tab Giấy tờ): truyền thumb" wide>
            <CertificateTable certs={CERTS} thumb={(cert) => <DocThumb name={cert.name} cacheKey="ds-demo-img" load={cert.hasFile ? demoImage : undefined} onUpload={() => {}} />} />
          </Demo>
        </div>
      </Section>


      <Section id="co-hoi-chuyen" title="Cơ hội và chuyến">
        <div className="dsp-states">
          <Demo label="Đối chiếu hồ sơ yêu cầu (RequirementFit): đủ, thiếu, bấm mở bảng đối chiếu, dạng ngắn">
            <div className="dsp-inline">
              <RequirementFit fit={{ required: { ok: 8, total: 8 }, preferred: { ok: 3, total: 3 } }} />
              <RequirementFit fit={{ required: { ok: 7, total: 8 }, preferred: { ok: 2, total: 3 } }} onOpen={() => {}} />
              <RequirementFit fit={{ required: { ok: 8, total: 8 }, preferred: { ok: 1, total: 3 } }} short />
              <RequirementFit fit={{ required: { ok: 0, total: 0 }, preferred: { ok: 0, total: 0 } }} />
            </div>
          </Demo>
          <Demo label="Panel trượt rộng (SlidePanel size=&quot;wide&quot;, 720px): bảng đề xuất ứng viên">
            <WidePanelDemo />
          </Demo>
          <Demo label="Biểu đồ đội ngũ theo hàng (CrewTimeline): mỗi hàng một chuyến, vạch hôm nay, hàng cơ hội nhạt" wide>
            <CrewTimeline from="2026-06-01" to="2027-08-31" today="2026-10-26" rows={CREW_ROWS} />
            <CrewTimelineLegend />
          </Demo>
          <Demo label="CrewTimeline khi không có chuyến" wide>
            <CrewTimeline from="2026-10-01" to="2026-10-31" today="2026-10-26" rows={[]} />
          </Demo>
          <Demo label="Đường giai đoạn (StageTrack): chevron, nút bước tiếp, khung thông tin và việc cần làm. Mốc bấm được thì làm việc luôn" wide>
            <StageTrack
              current={3}
              steps={[
                { key: 'a', label: 'Mới' },
                { key: 'b', label: 'Đang chọn ứng viên', note: '1', onClick: () => {}, hint: 'Thêm ứng viên' },
                { key: 'c', label: 'Chờ kết quả', onClick: () => {}, hint: 'Bỏ nhãn chủ tàu đã chọn' },
                { key: 'd', label: 'Chủ tàu đã chọn' },
                { key: 'e', label: 'Đã chốt', onClick: () => {} },
              ]}
              next={{ label: 'Chốt người', onClick: () => {} }}
              info={[['Chủ tàu chọn', 'Nguyễn Văn Hải'], ['Gửi hồ sơ', '12/10/2026'], ['Hạn chốt', '15/10/2026 · quá 14 ngày']]}
              todo={[{ key: 'a', label: 'Thêm ứng viên', done: true }, { key: 'b', label: 'Gửi hồ sơ cho chủ tàu', done: true }, { key: 'c', label: 'Chủ tàu chọn người', done: true }, { key: 'd', label: 'Chốt người: ngày xuống, nơi xuống', done: false }]}
              end={<><Button danger>Không thành</Button><Button>Huỷ cơ hội</Button></>}
            />
          </Demo>
          <Demo label="Chặng nhỏ trong dòng bảng (StageChips): xong · việc kế tiếp (bấm được) · chưa tới · xong cả chuỗi" wide>
            <div className="dsp-inline">
              <StageChips steps={[{ key: 'a', label: 'Ráp', state: 'done', onClick: () => {} }, { key: 'b', label: 'Gửi', state: 'done', onClick: () => {} }, { key: 'c', label: 'Chủ tàu chọn', state: 'next', onClick: () => {} }]} note="29/10 · 29/10 · chờ chủ tàu" />
              <StageChips steps={[{ key: 'a', label: 'Ráp', state: 'next', onClick: () => {} }, { key: 'b', label: 'Gửi', state: 'todo' }, { key: 'c', label: 'Chủ tàu chọn', state: 'todo' }]} note="chưa ráp hồ sơ" />
              <StageChips steps={[{ key: 'a', label: 'Ráp', state: 'complete', onClick: () => {} }, { key: 'b', label: 'Gửi', state: 'complete', onClick: () => {} }, { key: 'c', label: 'Chủ tàu chọn', state: 'complete', onClick: () => {} }]} note="29/10 · 29/10 · 30/10" />
            </div>
          </Demo>
          <Demo label="StageTrack khi cơ hội đã đóng: cả đường xám, giữ mốc đã tới" wide>
            <StageTrack
              stopped
              current={1}
              steps={[{ key: 'a', label: 'Mới' }, { key: 'b', label: 'Đang chọn ứng viên' }, { key: 'c', label: 'Chờ kết quả' }, { key: 'd', label: 'Chủ tàu đã chọn' }, { key: 'e', label: 'Đã chốt' }]}
              info={[['Số ứng viên', 2]]}
              todo={[{ key: 'a', label: 'Thêm ứng viên', done: true }, { key: 'b', label: 'Gửi hồ sơ cho chủ tàu', done: false }]}
              end={<><StatusBadge group="opportunity" value="LOST" /><Button>Mở lại</Button></>}
            />
          </Demo>
        </div>
      </Section>

      <Section id="audit" title="Dòng thời gian audit">
        <div className="dsp-box dsp-box--pad"><AuditTimeline items={AUDIT} /></div>
      </Section>

      <Section id="nut-cho" title="Nút có thời gian chờ, chip nguồn">
        <div className="dsp-states">
          <Demo label="Nút chờ · sẵn sàng"><CooldownButton icon={<SparkIcon />}>Lấy thông minh</CooldownButton></Demo>
          <Demo label="Nút chờ · đang chờ 1:45"><CooldownButton icon={<SparkIcon />} seconds={105}>Lấy thông minh</CooldownButton></Demo>
          <Demo label="Nút chờ · đang xử lý"><CooldownButton icon={<SparkIcon />} loading>Lấy thông minh</CooldownButton></Demo>
          <Demo label="Nút chờ · khoá (IMO sai)"><CooldownButton icon={<SparkIcon />} disabled>Lấy thông minh</CooldownButton></Demo>
          <Demo label="Cổng xác nhận (ConfirmGate): tích ô và chờ 5 giây mới mở nút đồng ý, cho cảnh báo quan trọng"><ConfirmGate label="Tôi hiểu và sẽ tự đính kèm hồ sơ còn thiếu" /></Demo>
          <Demo label="Ô tích đếm ngược (CountdownCheck): ô tắt trong 5 giây đầu, hết giờ mới tích được; dùng ở hộp duyệt lại hợp đồng"><CountdownDemo /></Demo>
          <Demo label="Link Hướng dẫn (HelpLink): mở trang hướng dẫn trong app ở tab mới, đặt ở thanh trên các trang Chuyến tàu, Hợp đồng, Yêu cầu thanh toán"><HelpLink /></Demo>
          <Demo label="Nút chờ · chính, trong hộp xác nhận"><CooldownButton type="primary" icon={<SparkIcon />} seconds={105}>Lấy thông tin thông minh</CooldownButton></Demo>
        </div>
        <div className="dsp-states">
          <Demo label="Chip nguồn · danh mục"><span>Tên tàu<SourceChip source="catalog" /></span></Demo>
          <Demo label="Chip nguồn · thông minh"><span>Năm đóng<SourceChip source="smart" /></span></Demo>
          <Demo label="Chip nguồn · loại mới"><span>Loại tàu<SourceChip source="created" /></span></Demo>
          <p className="dsp-note">Chip nguồn đứng cạnh nhãn trường, cùng kiểu chip "Đã sửa". Người dùng tự sửa trường thì chip biến mất. Nút chờ: bên gọi giữ số giây còn lại (useCooldown), hết giờ tự mở lại; thời gian chờ chính thức do máy chủ giữ.</p>
        </div>
      </Section>

      <Section id="banner" title="Banner">
        <div className="dsp-stack">
          <Banner tone="warning" title="Bản xuất này cũ hơn hồ sơ" description="Hồ sơ đã sang revision 3 sau khi bản xuất được tạo. Tạo lại và gửi duyệt trước khi gửi chủ tàu." action={<Button>Tạo lại bản xuất</Button>} />
          <Banner tone="error" title="Hồ sơ vừa được Lê Thu Hà cập nhật" description="Thay đổi của bạn chưa lưu. Tải lại để xem revision mới rồi sửa tiếp." action={<Button>Tải lại</Button>} />
          <Banner tone="error" title="Hồ sơ bị chặn, chưa xuất được">
            <ul>
              <li>IMO 9524454 ở dòng 3 sai số kiểm tra</li>
              <li>Dòng 2 và dòng 3 trùng 6 ngày</li>
              <li>Thiếu Sign off ở dòng 3</li>
            </ul>
          </Banner>
          <Banner tone="neutral" title="Định hướng" description="Màn này minh hoạ tính năng của giai đoạn sau, chưa chạy trong bản demo." />
        </div>
      </Section>

      <Section id="lua-chon" title="Lựa chọn dạng card">
        <div className="dsp-stack">
          <ChoiceCardGroup name="template" legend="Mẫu bản xuất" columns={2} options={TEMPLATE_OPTIONS} value={template} onChange={setTemplate} />
          <ChoiceCardGroup name="contact" legend="Thông tin liên lạc trên bản xuất" options={CONTACT_OPTIONS} value={contactPolicy} onChange={setContactPolicy} />
        </div>
      </Section>

      <Section id="cong-tac" title="Công tắc bật tắt">
        <div className="dsp-stack">
          <p className="dsp-note">Một kiểu duy nhất cho thuộc tính có / không: nồi hơi, lạnh, người thân là liên lạc hay bảo lãnh. Chọn một trong nhiều giá trị thì dùng nhóm nút, không dùng công tắc.</p>
          <div className="ds-toggle-grid">
            <Demo label="Tắt"><ToggleRow label="Nồi hơi" value={false} onChange={() => {}} /></Demo>
            <Demo label="Bật"><ToggleRow label="Lạnh (Refrigeration)" value onChange={() => {}} /></Demo>
            <Demo label="Đã sửa, chưa lưu"><ToggleRow label="Nồi hơi" value changed onChange={() => {}} /></Demo>
            <Demo label="Gọn (compact): không chữ Có / Không, dùng trong cột lọc hẹp"><ToggleRow compact label="Đủ giấy tờ" value onChange={() => {}} /></Demo>
            <Demo label="Quét mã QR cuối ô nhập (QrScanButton)"><Input style={{ maxWidth: 280 }} placeholder="WhatsApp, LINE, WeChat" suffix={<QrScanButton onText={() => {}} />} /></Demo>
            <Demo label="Liên hệ nhanh (QuickContact): chỉ hiện kênh người đó có"><QuickContact phone="+65 9123 4567" email="an@congty.com" whatsapp="+65 9123 4567" line="an.tan" wechat="an_tan" /></Demo>
            <Demo label="Liên hệ chính (PrimaryMark): chọn một trong nhiều dòng"><Space><PrimaryMark value onChange={() => {}} /><PrimaryMark value={false} onChange={() => {}} /></Space></Demo>
          </div>
        </div>
      </Section>

      <Section id="mat-khau" title="Ô mật khẩu">
        <div className="dsp-stack">
          <p className="dsp-note">Một kiểu duy nhất cho ô đặt mật khẩu: có hiện / ẩn, thanh độ mạnh và luật hiện sẵn dưới ô, đạt luật nào đổi xanh luật đó. Ô đăng nhập chỉ cần ô mật khẩu thường.</p>
          <div className="ds-toggle-grid">
            <Demo label="Chưa nhập"><PasswordField value="" email="hoa.pham@catoro.demo" /></Demo>
            <Demo label="Chưa đạt"><PasswordField value="abc12" email="hoa.pham@catoro.demo" /></Demo>
            <Demo label="Đạt đủ"><PasswordField value="Marine2026" email="hoa.pham@catoro.demo" /></Demo>
          </div>
        </div>
      </Section>

      <Section id="sao-chep" title="Sao chép và gửi mail">
        <div className="dsp-stack">
          <p className="dsp-note">Trường mã số (số hộ chiếu, CCCD, sổ thuyền viên, số điện thoại, số tài khoản, số BHXH, email) có nút sao chép ngay sau giá trị. Số điện thoại có thêm gọi, SMS và Zalo; email có thêm gửi mail (mở ứng dụng mail của thiết bị).</p>
          <div className="ds-toggle-grid">
            <Demo label="Sao chép"><span>C1234567<CopyButton value="C1234567" /></span></Demo>
            <Demo label="Số điện thoại"><span>0912345678<PhoneActions phone="0912345678" /></span></Demo>
            <Demo label="Email"><span>minh.nguyen@example.com<EmailActions email="minh.nguyen@example.com" /></span></Demo>
          </div>
        </div>
      </Section>

      <Section id="o-tich-quyen" title="Ô tích quyền trong ma trận">
        <div className="dsp-stack">
          <p className="dsp-note">Chỉ dùng trong lưới nhiều cột (ma trận vai trò), mỗi ô một quyền hoặc một mục. Ngoài lưới thì dùng công tắc bật tắt, không dùng Checkbox của antd. Phạm vi dữ liệu trong ô lưới dùng nhóm nút cỡ nhỏ.</p>
          <div className="ds-toggle-grid">
            <Demo label="Chưa tích"><PermissionCheck label="Xem" checked={false} onChange={() => {}} /></Demo>
            <Demo label="Đã tích"><PermissionCheck label="Xem" checked onChange={() => {}} /></Demo>
            <Demo label="Một phần (cả mục)"><PermissionCheck label="Thuyền viên" checked="mixed" onChange={() => {}} /></Demo>
            <Demo label="Khoá (Quản trị viên)"><PermissionCheck label="Xem" checked disabled /></Demo>
            <Demo label="Đã sửa, chưa lưu"><PermissionCheck label="Sửa" checked changed onChange={() => {}} /></Demo>
            <Demo label="Phạm vi dữ liệu (nhóm nút cỡ nhỏ)"><SegmentedPick size="small" label="Phạm vi" value="all" onChange={() => {}} options={[{ value: 'all', label: 'Tất cả' }, { value: 'own', label: 'Do mình tạo' }]} /></Demo>
          </div>
        </div>
      </Section>

      <Section id="logo-cong-ty" title="Ô logo công ty">
        <div className="dsp-stack">
          <p className="dsp-note">Kéo thả hoặc bấm chọn một ảnh logo JPG / PNG, tối đa 2 MB. Logo chỉ tải lên khi bấm lưu form. Ảnh tàu dùng cùng ô, khung ngang (<code>wide</code>).</p>
          <div className="ds-toggle-grid">
            <Demo label="Chưa có logo"><LogoField onPick={() => {}} /></Demo>
            <Demo label="Lỗi"><LogoField error="Logo lớn hơn 2 MB, chọn ảnh nhỏ hơn" onPick={() => {}} /></Demo>
            <Demo label="Ảnh tàu (khung ngang)"><LogoField wide noun="ảnh tàu" hint="JPG, PNG hoặc WebP, tối đa 5 MB." accept="image/jpeg,image/png,image/webp" onPick={() => {}} /></Demo>
          </div>
        </div>
      </Section>

      <Section id="quet-giay-to" title="Nút quét giấy tờ và dòng AI điền">
        <div className="dsp-stack">
          <p className="dsp-note">Nút chính “Tự điền từ giấy tờ” nhận nhiều tệp, AI tự nhận loại. Nút nhỏ “Quét …” nằm ở đầu khối đúng loại giấy. Ô vừa điền có nhãn AI trong ô và dòng tóm tắt đầu khối; chỉ điền ô trống, ô đã có dữ liệu thì hỏi trước khi ghi đè.</p>
          <div className="ds-toggle-grid">
            <Demo label="Nút chính"><ScanButton variant="auto" label="Tự điền từ giấy tờ" onPick={() => {}} /></Demo>
            <Demo label="Nút quét một loại"><ScanButton label="Quét hộ chiếu" onPick={() => {}} /></Demo>
            <Demo label="Đang đọc"><ScanButton label="Quét hộ chiếu" loading onPick={() => {}} /></Demo>
            <Demo label="Xong (5 giây)"><ScanButton label="Quét hộ chiếu" doneText="Đã điền 8 ô" /></Demo>
          </div>
          <Demo label="Dòng tóm tắt và nhãn trong ô" wide>
            <AutofillBanner text="Đã điền 3 ô từ hộ chiếu, 1 ô cần kiểm tra." onClear={() => {}} />
            <p><span className="ds-aitag">AI</span> <span className="ds-aitag ds-aitag--warn">AI ?</span></p>
          </Demo>
        </div>
      </Section>

      <Section id="kpi" title="KPI Tổng quan">
        <Demo label="Biểu đồ cột 6 tháng: tháng này gạch chéo, mục tiêu nét đứt" wide>
          <div style={{ height: 220, display: 'flex' }}>
            <KpiBars
              target={28000}
              format={(v) => `${(v / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}k`}
              data={[['T6', 19200], ['T7', 21400], ['T8', 22900], ['T9', 24600], ['T10', 26300], ['Tháng này', 26900, true]].map(([label, value, projected]) => ({ label, value, projected }))}
            />
          </div>
        </Demo>
        <Demo label="Biểu đồ chưa đặt mục tiêu">
          <div style={{ height: 160, display: 'flex' }}>
            <KpiBars data={[['T9', 4], ['T10', 2], ['Tháng này', 1, true]].map(([label, value, projected]) => ({ label, value, projected }))} />
          </div>
        </Demo>
        <Demo label="Thanh tiến độ: đúng tiến độ, chậm (đỏ), có phần sắp vào, đạt, cỡ nhỏ">
          <div style={{ display: 'grid', gap: 18, width: 320 }}>
            <ProgressMeter done={1} target={3} pace={0.4} />
            <ProgressMeter done={1} target={3} pace={2} />
            <ProgressMeter done={1} target={3} pace={0.4} pending={3} />
            <ProgressMeter done={3} target={3} pace={2} />
            <ProgressMeter done={0} target={2} pace={0.27} size="sm" />
          </div>
        </Demo>
        <Demo label="Nhãn KPI cỡ lớn">
          <Space wrap>
            <StatusBadge group="kpi" value="DONE" size="lg" />
            <StatusBadge group="kpi" value="ON_TRACK" size="lg" />
            <StatusBadge group="kpi" value="BEHIND" size="lg" />
            <StatusBadge group="kpi" value="SHORT" size="lg" label="Thiếu 1.100 USD" />
          </Space>
        </Demo>
        <Demo label="Nhãn đếm ngày cuối dòng cảnh báo">
          <Space wrap>
            <DueTag days={4} late />
            <DueTag days={0} />
            <DueTag days={5} />
            <DueTag late text="2 việc" />
          </Space>
        </Demo>
        <Demo label="Tab có chấm đỏ (tab có việc quá hạn)" wide>
          <StatusTabs value={kpiTab} onChange={setKpiTab} mobileLabel="Mục:" tabs={[
            { value: 'opp', label: 'Hạn chốt cơ hội', count: 6, dot: true },
            { value: 'cert', label: 'Chứng chỉ', count: 9, dot: true },
            { value: 'cal', label: 'Xuống / rời tàu', count: 5 },
            { value: 'work', label: 'Chờ xử lý', count: 6, dot: true },
          ]} />
        </Demo>
      </Section>

      <Section id="dien-thoai" title="Điện thoại">
        <p className="dsp-note">Dưới 640px: ô nhập 44px chữ 16px, nút nhỏ có vùng bấm 40×40, dialog thành sheet từ đáy (quy tắc chung, không cần component). Các component dưới đây chỉ đổi khuôn ở điện thoại; desktop giữ như cũ.</p>
        <PhoneDemos />
      </Section>

      <Section id="tab" title="Tab, chip lọc, phân trang">
        <Demo label="Tab chia nội dung trang chi tiết" wide>
          <Tabs defaultActiveKey="profile" items={[
            { key: 'profile', label: 'Hồ sơ' },
            { key: 'sea', label: 'Sea service' },
            { key: 'checks', label: 'Kiểm tra' },
            { key: 'exports', label: 'Bản xuất' },
            { key: 'history', label: 'Lịch sử' },
          ]} />
        </Demo>
        <Demo label="Tab trạng thái trên bảng" wide>
          <StatusTabs value={statusTab} onChange={setStatusTab} tabs={[
            { value: 'all', label: 'Tất cả', count: 24 },
            { value: 'processing', label: 'Đang trích xuất', count: 2 },
            { value: 'review', label: 'Chờ duyệt', count: 5 },
            { value: 'failed', label: 'Lỗi', count: 1 },
          ]} />
        </Demo>
        <Demo label="Tab trạng thái dạng gọn (thanh công cụ ít chỗ)">
          <StatusTabs compact mobileLabel="Trạng thái:" value={statusTab} onChange={setStatusTab} tabs={[
            { value: 'all', label: 'Tất cả', count: 24 },
            { value: 'processing', label: 'Đang trích xuất', count: 2 },
            { value: 'review', label: 'Chờ duyệt', count: 5 },
          ]} />
        </Demo>
        <Demo label="Chip lọc" wide>
          <FilterChips
            selected={chips}
            onToggle={(value) => setChips((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]))}
            chips={[
              { value: 'ready', label: 'Sẵn sàng (phạm vi MVP)' },
              { value: 'review', label: 'Cần xem lại' },
              { value: 'blocked', label: 'Bị chặn' },
              { value: 'ongoing', label: 'Đang trên tàu' },
            ]}
          />
        </Demo>
        <Demo label="Phân trang ở chân bảng" wide>
          <div className="dsp-pager">
            <p className="dsp-pager__count"><span className="dsp-hide-sm">1 tới 25 trong </span>312 thuyền viên</p>
            <Pagination className="dsp-pager__full" total={312} pageSize={25} defaultCurrent={1} showSizeChanger={false} />
            <Pagination className="dsp-pager__simple" simple total={312} pageSize={25} defaultCurrent={1} />
          </div>
        </Demo>
      </Section>

      <Section id="sidebar" title="Mục sidebar">
        <div className="dsp-sidebar">
          <div className="dsp-sidebar__head"><ProductBrand /></div>
          <Menu mode="inline" selectedKeys={['cert']} defaultOpenKeys={['catalog']} items={NAV_ITEMS} />
        </div>
      </Section>

    </div>
  )
}
