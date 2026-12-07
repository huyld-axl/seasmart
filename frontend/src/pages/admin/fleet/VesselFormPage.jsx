import useFormShortcuts from '../../../hooks/useFormShortcuts'
import { withFlag } from '../../../utils/flag'
import useEditConflict from '../../../hooks/useEditConflict'
import { newRequestKey } from '../../../lib/idempotency'
import { useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { Button, Form, Input, InputNumber, Skeleton, Space } from 'antd'
import Select from '../../../components/ds/SearchSelect'
import useLeaveGuard from '../../../hooks/useLeaveGuard'
import { CheckCircleFilled, InfoCircleOutlined, PlusOutlined } from '@ant-design/icons'
import { EmptyState } from '../../../components/ds/Controls'
import Banner from '../../../components/ds/Banner'
import CooldownButton from '../../../components/ds/CooldownButton'
import SourceChip from '../../../components/ds/SourceChip'
import SparkIcon from '../../../components/ds/SparkIcon'
import useToast from '../../../components/ds/useToast'
import NumberInput from '../../../components/ds/NumberInput'
import DateField from '../../../components/ds/DateField'
import { lookupApi } from '../../../api'
import { vesselApi, vesselPhotoApi, shipOwnerApi } from '../../../api/fleetApi'
import { readAsDataUrl, useFleetItem, useFleetMutations, useVesselPhoto } from '../../../hooks/useFleet'
import LogoField from '../../../components/ds/LogoField'
import { photoProblem } from '../../../components/ds/logoRules'
import { useCooldown, useLookupStatus, useVesselLookup } from '../../../hooks/useLookupCooldown'
import { useCan } from '../../../hooks/usePermission'
import { isValidImo } from '../../../utils/imo'
import { ChoiceGroup } from '../seafarers/SeafarerFormParts'
import {
  VESSEL_STATUS_OPTIONS,
  CLASS_STATUS_OPTIONS,
  DP_CLASS_OPTIONS,
  showDate,
  vesselToFormValues,
  vesselToPayload,
  changedKeys,
  filled,
  photoSourceLabel,
} from './fleetView'
import ToggleRow from '../../../components/ds/ToggleRow'
import { FleetTile, FormFrame, FormSection, SegmentedPick, AddAnotherLabel } from './FleetParts'
import changedLabel from './changedLabel'
import { upperAlnum, vesselRules } from '../../../utils/fieldRules'
import SmartCompareCard from './SmartCompareCard'
import QuickAddVesselType from './QuickAddVesselType'
import { Panel } from '../seafarers/ReadSections'
import { sourceSections, sourceTime } from './sourceView'
import { DEFAULTED_FIELDS, compareRows, fillBlanks, seedFromIncoming, seedNotices, unmatchedHints } from './smartFetch'

const SECTIONS = [
  {
    key: 'id',
    title: 'Nhận dạng',
    desc: 'Ghi tên đúng như trên sổ thuyền viên để AI khớp được chuyến đi tàu.',
    fields: ['vessel_name', 'vessel_name_prev', 'imo_number', 'call_sign', 'mmsi', 'official_number', 'inmarsat_number', 'photo'],
  },
  {
    key: 'reg',
    title: 'Đăng ký và phân loại',
    fields: ['vessel_type_id', 'flag_country_id', 'year_built', 'port_of_registry_id', 'classification_society', 'class_number', 'class_notation', 'solas_category', 'trade_area', 'ice_class', 'status', 'class_status', 'service_note'],
  },
  { key: 'build', title: 'Đóng tàu và lên đà', fields: ['shipyard', 'hull_number', 'ship_design', 'delivery_date', 'last_dry_dock', 'next_dry_dock'] },
  {
    key: 'spec',
    title: 'Thông số',
    desc: 'GRT, DWT đi vào CV. Để trống thì ô tương ứng trong CV xuất ra sẽ trống.',
    fields: ['gross_tonnage', 'net_tonnage', 'deadweight', 'length_overall', 'breadth', 'depth', 'draft', 'service_speed', 'passenger_capacity', 'crew_capacity'],
  },
  { key: 'cargo', title: 'Hàng hoá', fields: ['teu', 'teu_14', 'reefer_capacity', 'liquid_capacity', 'hold_count', 'grain_capacity', 'ore_capacity', 'reefer_cargo_capacity', 'car_capacity', 'truck_capacity', 'tank_capacity', 'fuel_capacity', 'cargo_gear'] },
  {
    key: 'eng',
    title: 'Máy và thiết bị',
    fields: ['engine_power_kw', 'engine_type', 'dp_class', 'engine_maker', 'engine_model', 'engine_rpm', 'propulsion_type', 'thruster_power_kw', 'stern_thruster', 'aux_engine_count', 'aux_engine_power_kw', 'voltage_system', 'aux_engine_info', 'boiler_info'],
  },
  { key: 'mgmt', title: 'Quản lý', fields: ['ship_owner_id', 'technical_manager', 'commercial_manager', 'estimated_value', 'newbuild_price', 'crew_nationality'] },
  { key: 'notes', title: 'Ghi chú', fields: ['notes'] },
  // Chỉ xem: tàu chị em, lịch sử chủ / tên / cờ, giữ tàu, hồ sơ đăng kiểm… của lần tra IMO gần nhất. Không lưu vào tàu.
  { key: 'source', title: 'Thông tin nguồn ngoài', desc: 'Chỉ để xem, không lưu vào tàu. Có dữ liệu sau khi bấm Lấy thông minh ở ô Số IMO.', fields: [] },
]

const FIELD_LABELS = {
  vessel_name: 'Tên tàu', vessel_name_prev: 'Tên cũ', imo_number: 'Số IMO', call_sign: 'Call Sign', mmsi: 'MMSI', photo: 'Ảnh tàu',
  official_number: 'Số đăng ký quốc gia', inmarsat_number: 'Số Inmarsat',
  vessel_type_id: 'Loại tàu', flag_country_id: 'Cờ quốc gia', year_built: 'Năm đóng', port_of_registry_id: 'Cảng đăng ký',
  classification_society: 'Tổ chức đăng kiểm', status: 'Trạng thái', class_status: 'Trạng thái đăng kiểm',
  class_number: 'Số đăng kiểm', class_notation: 'Ký hiệu cấp tàu', solas_category: 'Loại tàu theo SOLAS', trade_area: 'Vùng hoạt động', ice_class: 'Cấp băng', ship_design: 'Mẫu thiết kế', teu: 'Sức chở container', service_speed: 'Tốc độ', has_scrubber: 'Scrubber',
  teu_14: 'TEU ở 14 tấn', reefer_capacity: 'Chỗ container lạnh', liquid_capacity: 'Sức chở hàng lỏng', hold_count: 'Số hầm hàng', tank_capacity: 'Dung tích két',
  grain_capacity: 'Sức chở hạt', ore_capacity: 'Sức chở quặng', reefer_cargo_capacity: 'Sức chở hàng lạnh', car_capacity: 'Sức chở ô tô', truck_capacity: 'Sức chở xe tải',
  fuel_capacity: 'Dung tích nhiên liệu', stern_thruster: 'Chân vịt đuôi',
  cargo_gear: 'Cẩu và thiết bị làm hàng', boiler_info: 'Mô tả nồi hơi', newbuild_price: 'Giá đóng mới', crew_nationality: 'Quốc tịch thuyền viên trên tàu',
  service_note: 'Ghi chú hoạt động',
  shipyard: 'Nhà máy đóng', hull_number: 'Số thân tàu', delivery_date: 'Ngày bàn giao', last_dry_dock: 'Lên đà gần nhất', next_dry_dock: 'Lên đà kế tiếp',
  gross_tonnage: 'GRT', net_tonnage: 'NT', deadweight: 'DWT', length_overall: 'LOA', breadth: 'Chiều rộng (B)', depth: 'Chiều cao mạn (D)', draft: 'Mớn nước',
  passenger_capacity: 'Sức chứa hành khách', crew_capacity: 'Định biên thuyền viên',
  engine_power_kw: 'Công suất máy', engine_type: 'Loại động cơ', dp_class: 'DP Class', has_boiler: 'Nồi hơi', has_refrigeration: 'Lạnh',
  engine_maker: 'Hãng máy chính', engine_model: 'Model máy chính', engine_rpm: 'Vòng quay máy chính', propulsion_type: 'Kiểu chân vịt',
  thruster_power_kw: 'Công suất chân vịt mũi', aux_engine_count: 'Số máy phụ', aux_engine_power_kw: 'Công suất máy phụ', voltage_system: 'Hệ điện',
  aux_engine_info: 'Mô tả máy phụ',
  ship_owner_id: 'Chủ tàu', technical_manager: 'Quản lý kỹ thuật', commercial_manager: 'Quản lý thương mại', estimated_value: 'Giá trị ước tính', notes: 'Ghi chú',
}
const DATE_FIELDS = ['delivery_date', 'last_dry_dock', 'next_dry_dock']
// Ô ngày: form giữ chuỗi 'YYYY-MM-DD', ô DateField nhận và trả dayjs.
const dateItemProps = {
  getValueProps: (value) => ({ value: value ? dayjs(value) : null }),
  normalize: (value) => (value ? dayjs(value).format('YYYY-MM-DD') : null),
}
const toOptions = (rows, label) => (rows || []).map((row) => ({ value: row.id, label: label(row) }))
const errorText = (error, fallback) => error?.response?.data?.error || error?.response?.data?.message || fallback
const imoRule = {
  validator: (_, value) => (!value || isValidImo(value) ? Promise.resolve() : Promise.reject(new Error('IMO có 7 chữ số và chữ số cuối phải đúng số kiểm tra'))),
}
const digitsOnly = (value) => value?.replace(/\D/g, '') || null
const selectProps = { allowClear: true, showSearch: true, optionFilterProp: 'label' }

function VesselForm({ vessel }) {
  const isEdit = !!vessel
  const navigate = useNavigate()
  const toast = useToast()
  const [form] = Form.useForm()
  const location = useLocation()
  const can = useCan()
  const queryClient = useQueryClient()
  // Thêm tàu từ Danh mục tàu thế giới (hoặc từ ô tìm có IMO) mang theo { prefill, unmatched, smart } trong location.state.
  const seed = useMemo(() => seedFromIncoming(vesselToFormValues(vessel), vessel ? null : location.state), [vessel, location.state])
  const initial = seed.values
  const values = Form.useWatch([], form) || initial
  const [sources, setSources] = useState(() => (seed.smart?.found && seed.smart.photo_url ? { ...seed.sources, photo: 'smart' } : seed.sources))
  const [unmatched, setUnmatched] = useState(seed.unmatched)
  const [notices, setNotices] = useState(() => seedNotices(seed, seed.smart?.fetched_at ? dayjs(seed.smart.fetched_at).format('DD/MM/YYYY HH:mm') : ''))
  const [compare, setCompare] = useState(null)
  const [quickType, setQuickType] = useState(false)
  // Khối Thông tin nguồn ngoài: bản vừa Lấy thông minh, hoặc (form Sửa) bản tra gần nhất đã lưu của IMO này.
  const savedSource = useQuery({ queryKey: ['fleet', 'vessels', 'source', String(vessel?.id)], queryFn: () => vesselApi.source(vessel.id), enabled: !!vessel?.imo_number })
  const [lookedSource, setLookedSource] = useState(() => (seed.smart?.found && seed.smart.source ? { ...seed.smart.source, found: true, fetched_at: seed.smart.fetched_at } : null))
  const sourceData = lookedSource || (savedSource.data?.found ? savedSource.data : null)
  const { save } = useFleetMutations(vesselApi)
  const againRef = useRef(false)
  const [again, setAgain] = useState(false)

  const types = useQuery({ queryKey: ['lookup', 'vessel-types'], queryFn: () => lookupApi.vesselTypes().then((r) => r.data) })
  const countries = useQuery({ queryKey: ['lookup', 'countries'], queryFn: () => lookupApi.countries().then((r) => r.data) })
  const ports = useQuery({ queryKey: ['lookup', 'ports'], queryFn: () => lookupApi.ports().then((r) => r.data) })
  const owners = useQuery({ queryKey: ['fleet', 'owner-options'], queryFn: () => shipOwnerApi.list({ limit: 100 }), refetchOnWindowFocus: 'always' })

  const ownerRows = owners.data?.data || []
  const ownerOptions = toOptions(ownerRows, (row) => row.company_name)
  if (vessel?.ship_owner_id && !ownerRows.some((row) => row.id === vessel.ship_owner_id)) {
    ownerOptions.push({ value: vessel.ship_owner_id, label: vessel.ship_owner_name })
  }
  // Đối tác do Lấy thông minh chọn hoặc vừa thêm nhanh: có thể chưa nằm trong 100 dòng đầu của danh sách.
  const [extraOwner, setExtraOwner] = useState(() => (seed.smart?.proposal?.ship_owner_id && seed.smart?.extra?.ship_owner_name ? { id: seed.smart.proposal.ship_owner_id, company_name: seed.smart.extra.ship_owner_name } : null))
  const ownerNames = useRef({})
  if (extraOwner && !ownerOptions.some((option) => option.value === extraOwner.id)) ownerOptions.push({ value: extraOwner.id, label: extraOwner.company_name })
  const [addingOwner, setAddingOwner] = useState(false)

  const lookupStatus = useLookupStatus()
  const lookup = useVesselLookup()
  const imo = values.imo_number
  const cooldown = useCooldown(imo)
  const imoValid = isValidImo(imo)
  const smartOn = !!lookupStatus.data?.enabled && can(isEdit ? 'vessel.update' : 'vessel.create')
  const hints = unmatchedHints(unmatched, values)

  // Ảnh tàu: ảnh đã lưu, ảnh mới chọn, ảnh của nguồn ngoài (máy chủ tải về kho tệp khi lưu), hoặc đánh dấu gỡ. Chỉ ghi khi bấm lưu.
  const savedPhoto = useVesselPhoto(vessel, 'thumb')
  const [photoFile, setPhotoFile] = useState(null)
  const [pickedPhoto, setPickedPhoto] = useState(null)
  const [sourcePhoto, setSourcePhoto] = useState(() => (seed.smart?.found && seed.smart.photo_url ? seed.smart.photo_url : null))
  const [photoRemoved, setPhotoRemoved] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const photoSrc = photoFile ? pickedPhoto : sourcePhoto || (photoRemoved ? null : savedPhoto)
  const hasPhoto = Boolean(photoFile || sourcePhoto || (!photoRemoved && vessel?.has_photo))
  const photoChanged = Boolean(photoFile || sourcePhoto) || (photoRemoved && Boolean(vessel?.has_photo))
  function choosePhoto(file) {
    const problem = photoProblem(file)
    setPhotoError(problem)
    if (problem) return
    setPhotoFile(file)
    setSourcePhoto(null)
    setPhotoRemoved(false)
    setSources((previous) => ({ ...previous, photo: undefined }))
    readAsDataUrl(file).then(setPickedPhoto)
  }
  function removePhoto() {
    setPhotoFile(null)
    setPickedPhoto(null)
    setSourcePhoto(null)
    setPhotoRemoved(true)
    setPhotoError('')
    setSources((previous) => ({ ...previous, photo: undefined }))
  }
  // Lấy thông minh có ảnh: lấy khi tàu đang chưa có ảnh (như điền ô trống), không thay ảnh đã có.
  function takeSourcePhoto(url) {
    if (!url || photoFile || (!photoRemoved && vessel?.has_photo)) return false
    setSourcePhoto(url)
    setPhotoRemoved(false)
    setSources((previous) => ({ ...previous, photo: 'smart' }))
    return true
  }

  const changed = new Set(isEdit ? changedKeys(initial, values, vesselToPayload) : [])
  if (isEdit && photoChanged) changed.add('photo')
  // Rời form khi còn thay đổi chưa lưu thì hỏi lại; form thêm mới tính từ lúc chạm vào ô đầu tiên.
  const leave = useLeaveGuard(isEdit ? changed.size > 0 : form.isFieldsTouched() || photoChanged)
  const stats = SECTIONS.map((section) => section.fields.filter((name) => (name === 'photo' ? hasPhoto : filled(values[name]))).length)
  const done = stats.reduce((sum, count) => sum + count, 0)
  const total = SECTIONS.reduce((sum, section) => sum + section.fields.length, 0)
  const cn = (name, base) => [base, changed.has(name) && 'sf-changed'].filter(Boolean).join(' ') || undefined
  const label = (name, text) => <>{changedLabel(text, changed.has(name))}<SourceChip source={sources[name]} /></>
  const hasName = filled(values.vessel_name?.trim?.() ?? values.vessel_name)

  const setNotice = (notice) => setNotices((previous) => [...previous.filter((item) => item.key !== notice.key), notice])
  const fetchedAt = (iso) => (iso ? dayjs(iso).format('DD/MM/YYYY HH:mm') : '')
  // Đổi id thành tên để hiện trong bảng so sánh.
  function display(key, value) {
    if (key === 'vessel_type_id') return types.data?.find((row) => row.id === value)?.name_vi || String(value)
    if (key === 'flag_country_id') return ((row) => (row ? row.name_vi || row.name_en : String(value)))(countries.data?.find((item) => item.id === value))
    if (key === 'port_of_registry_id') return ports.data?.find((row) => row.id === value)?.name || String(value)
    if (key === 'ship_owner_id') return ownerOptions.find((option) => option.value === value)?.label || ownerNames.current[value] || String(value)
    if (key === 'class_status') return CLASS_STATUS_OPTIONS.find((option) => option.value === value)?.label || String(value)
    if (key === 'status') return VESSEL_STATUS_OPTIONS.find((option) => option.value === value)?.label || String(value)
    if (key === 'dp_class') return DP_CLASS_OPTIONS.find((option) => option.value === value)?.label || String(value)
    if (typeof value === 'boolean') return value ? 'Có' : 'Không'
    if (DATE_FIELDS.includes(key)) return showDate(value)
    if (typeof value === 'number' && key !== 'year_built') return value.toLocaleString('vi-VN')
    return String(value)
  }

  // Lấy thông tin thông minh: Thêm tàu chỉ điền ô trống; Sửa tàu hiện bảng so sánh để người dùng chọn, không ghi đè.
  async function smartFetch() {
    let result
    try {
      result = await lookup.mutateAsync(imo)
    } catch (error) {
      toast.error('Không lấy được thông tin thông minh', { description: errorText(error, 'Nguồn bên ngoài không phản hồi. Thử lại sau ít phút.') })
      return
    }
    if (!result.found) {
      setNotice({ key: 'smart', tone: 'warning', title: `Nguồn bên ngoài không có tàu IMO ${imo}`, description: 'Các trường còn lại nhập tay.' })
      return
    }
    const current = form.getFieldsValue()
    if (result.proposal?.ship_owner_id && result.extra?.ship_owner_name) {
      ownerNames.current[result.proposal.ship_owner_id] = result.extra.ship_owner_name
      setExtraOwner({ id: result.proposal.ship_owner_id, company_name: result.extra.ship_owner_name })
    }
    if (result.source) setLookedSource({ ...result.source, found: true, fetched_at: result.fetched_at })
    const photoTaken = takeSourcePhoto(result.photo_url)
    if (isEdit) {
      const rows = compareRows(current, result.proposal, { labels: FIELD_LABELS, display })
      if (photoTaken) setNotice({ key: 'photo', tone: 'neutral', title: 'Đã lấy ảnh tàu từ nguồn ngoài', description: 'Ảnh được tải về Catoro khi bấm Lưu thay đổi.' })
      if (!rows.length) {
        if (!photoTaken) setNotice({ key: 'smart', tone: 'neutral', title: 'Không có thông tin nào mới hơn dữ liệu hiện tại', description: `Lấy lúc ${fetchedAt(result.fetched_at)}.` })
        return
      }
      setCompare({ rows, at: fetchedAt(result.fetched_at), unmatched: result.unmatched })
      return
    }
    const patch = fillBlanks(current, result.proposal, DEFAULTED_FIELDS.filter((key) => !form.isFieldTouched(key)))
    form.setFieldsValue(patch)
    setSources((previous) => ({ ...previous, ...Object.fromEntries(Object.keys(patch).map((key) => [key, 'smart'])) }))
    setUnmatched((previous) => ({ ...previous, ...result.unmatched }))
    setNotice({ key: 'smart', tone: 'neutral', title: `Đã lấy thêm ${Object.keys(patch).length + (photoTaken ? 1 : 0)} trường bằng Lấy thông minh (lúc ${fetchedAt(result.fetched_at)})`, description: `Ô đã có giá trị được giữ nguyên.${photoTaken ? ' Ảnh tàu được tải về Catoro khi bấm Thêm tàu.' : ''}` })
  }
  function applyCompare(rows) {
    form.setFieldsValue(Object.fromEntries(rows.map((row) => [row.key, row.value])))
    setSources((previous) => ({ ...previous, ...Object.fromEntries(rows.map((row) => [row.key, 'smart'])) }))
    setUnmatched((previous) => ({ ...previous, ...compare.unmatched }))
    setNotice({ key: 'smart', tone: 'neutral', title: `Đã áp dụng ${rows.length} trường từ Lấy thông minh`, description: 'Bấm Lưu thay đổi để ghi vào tàu.' })
    setCompare(null)
  }
  // Người dùng tự sửa một trường thì không còn là "Từ danh mục / Thông minh" nữa.
  function dropSources(changedValues) {
    setSources((previous) => {
      const keys = Object.keys(changedValues).filter((key) => previous[key])
      if (!keys.length) return previous
      const next = { ...previous }
      keys.forEach((key) => delete next[key])
      return next
    })
  }
  // Thêm nhanh đối tác chỉ có tên (theo tên nguồn ghi), rồi chọn làm chủ tàu. Thông tin khác bổ sung sau ở trang đối tác.
  async function addOwnerFromSource(name) {
    setAddingOwner(true)
    try {
      const row = await shipOwnerApi.create({ company_name: name })
      setExtraOwner(row)
      await queryClient.invalidateQueries({ queryKey: ['fleet', 'owner-options'] })
      form.setFieldValue('ship_owner_id', row.id)
      setSources((previous) => ({ ...previous, ship_owner_id: 'created' }))
      toast.success(`Đã thêm đối tác "${row.company_name}"`, { description: 'Bổ sung địa chỉ, liên hệ… ở trang Đối tác khi cần.' })
    } catch (error) {
      toast.error('Không thêm được đối tác', { description: errorText(error, 'Thử lại sau ít phút.') })
    } finally {
      setAddingOwner(false)
    }
  }
  async function typeCreated(row) {
    await queryClient.invalidateQueries({ queryKey: ['lookup', 'vessel-types'] })
    form.setFieldValue('vessel_type_id', row.id)
    setSources((previous) => ({ ...previous, vessel_type_id: 'created' }))
    setQuickType(false)
    toast.success(`Đã thêm loại tàu "${row.name_vi}"`)
  }

  const requestKey = useRef(newRequestKey())
  const conflict = useEditConflict({
    form,
    initial,
    labels: FIELD_LABELS,
    reload: async () => {
      const latest = await vesselApi.get(vessel.id)
      queryClient.setQueryData(['fleet', 'vessels', 'item', String(vessel.id)], latest)
      return vesselToFormValues(latest)
    },
  })

  async function submit(formValues) {
    const payload = vesselToPayload(formValues)
    try {
      const row = await save.mutateAsync(isEdit ? { id: vessel.id, ...payload, version: vessel.version } : { ...payload, requestKey: requestKey.current })
      // Ảnh lưu sau khi có tàu. Lỗi ảnh không làm hỏng việc lưu tàu: báo riêng để thử lại ở form Sửa.
      let photoFailed = ''
      try {
        if (photoFile) await vesselPhotoApi.upload(row.id, photoFile)
        else if (sourcePhoto) await vesselPhotoApi.fromSource(row.id)
        else if (photoRemoved && vessel?.has_photo) await vesselPhotoApi.remove(row.id)
        if (photoChanged) await queryClient.invalidateQueries({ queryKey: ['fleet', 'vessels'] })
      } catch (error) {
        photoFailed = errorText(error, 'Không lưu được ảnh tàu')
      }
      const saved = isEdit ? `Đã lưu ${row.vessel_name}` : `Đã thêm ${row.vessel_name}`
      if (photoFailed) toast.warning(saved, { description: `Chưa lưu được ảnh tàu: ${photoFailed}` })
      else toast.success(saved)
      if (againRef.current) {
        requestKey.current = newRequestKey()
        // Về form trống thật sự: bỏ cả giá trị điền sẵn từ danh mục và các nguồn, gợi ý, thông báo.
        form.resetFields()
        form.setFieldsValue({ ...Object.fromEntries(Object.keys(initial).map((key) => [key, null])), ...vesselToFormValues(null) })
        setSources({})
        setUnmatched({})
        setNotices([])
        setCompare(null)
        setQuickType(false)
        setPhotoFile(null)
        setPickedPhoto(null)
        setSourcePhoto(null)
        setPhotoRemoved(false)
        setPhotoError('')
        setLookedSource(null)
        navigate(location.pathname, { replace: true, state: null })
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else {
        leave.allow()
        navigate(`/vessels/${row.id}`)
      }
    } catch (error) {
      if (await conflict.handleError(error)) return
      toast.error(isEdit ? 'Không lưu được tàu' : 'Không thêm được tàu', { description: errorText(error, 'Thử lại sau ít phút.') })
    }
  }

  const sectionMeta = (index) => (SECTIONS[index].fields.length ? `${stats[index]}/${SECTIONS[index].fields.length}` : 'Chỉ xem')
  const cancelTo = isEdit ? `/vessels/${vessel.id}` : '/vessels'
  const shortcuts = useFormShortcuts({ autoFocus: !isEdit, onCancel: () => navigate(cancelTo) })
  const changeLabels = [...changed].map((key) => FIELD_LABELS[key] || key)

  const imoHint = smartOn ? (!imo ? 'Nhập số IMO để dùng Lấy thông minh.' : !imoValid ? 'IMO sai số kiểm tra nên không lấy thông minh được.' : cooldown > 0 ? 'Hệ thống chỉ lấy thông minh 1 lần mỗi 2 phút. Có thể lấy sau khi hết giờ.' : 'Điền thêm năm đóng, tải trọng, quản lý… từ nguồn bên ngoài. Toàn hệ thống chỉ 1 lần mỗi 2 phút.') : 'Để trống nếu tàu không có IMO.'
  return (
    <FormFrame
      crumbs={isEdit ? [{ label: 'Tàu', to: '/vessels' }, { label: vessel.vessel_name, to: `/vessels/${vessel.id}` }, { label: 'Sửa' }] : [{ label: 'Tàu', to: '/vessels' }, { label: 'Thêm tàu' }]}
      title={isEdit ? 'Sửa thông tin tàu' : 'Thêm tàu'}
      description="Thông tin tàu dùng để đối chiếu chuyến đi tàu và điền vùng SERVICE RECORDS khi xuất CV."
      tile={<FleetTile large src={photoSrc} />}
      name={values.vessel_name || (isEdit ? vessel.vessel_name : 'Tàu mới')}
      sub={[types.data?.find((t) => t.id === values.vessel_type_id)?.name_vi, ((country) => country ? withFlag(country.code, country.name_vi || country.name_en, country.flag_emoji) : null)(countries.data?.find((c) => c.id === values.flag_country_id))].filter(Boolean).join(' · ')}
      sections={SECTIONS}
      stats={SECTIONS.map((_, index) => sectionMeta(index))}
      done={done}
      total={total}
    >
      <Form ref={shortcuts} form={form} layout="vertical" requiredMark className="sf-sections" initialValues={initial} onFinish={submit} onValuesChange={dropSources} scrollToFirstError={{ behavior: 'smooth', block: 'center' }}>
        {notices.length || compare ? (
          <div className="fl-notes">
            {notices.map((notice) => (
              <Banner
                key={notice.key}
                tone={notice.tone === 'warning' ? 'warning' : 'neutral'}
                icon={notice.tone === 'warning' ? undefined : InfoCircleOutlined}
                title={notice.title}
                description={notice.description}
                action={notice.vesselId ? <Link to={`/vessels/${notice.vesselId}`}><Button>Mở tàu</Button></Link> : null}
              />
            ))}
            {compare ? <SmartCompareCard compare={compare} onApply={applyCompare} onClose={() => setCompare(null)} /> : null}
          </div>
        ) : null}

        <FormSection index={0} section={SECTIONS[0]} meta={sectionMeta(0)}>
          <div className="sf-grid">
            <Form.Item name="vessel_name" label={label('vessel_name', 'Tên tàu')} className={cn('vessel_name', 'sf-c6')} rules={[{ required: true, whitespace: true, message: 'Nhập tên tàu, ví dụ GEIYO K' }]}>
              <Input maxLength={150} autoFocus={!isEdit} />
            </Form.Item>
            <Form.Item name="vessel_name_prev" label={label('vessel_name_prev', <>Tên cũ<span className="sf-opt">Nếu tàu đã đổi tên</span></>)} className={cn('vessel_name_prev', 'sf-c6')}>
              <Input maxLength={150} placeholder="Ví dụ Fortune Island" />
            </Form.Item>
            <Form.Item
              label={label('imo_number', 'Số IMO')}
              htmlFor="imo_number"
              className={cn('imo_number', 'sf-c6')}
              extra={imoHint}
              tooltip={imoHint}
            >
              <Space.Compact block>
                <Form.Item name="imo_number" noStyle rules={[imoRule]} normalize={digitsOnly}>
                  <Input inputMode="numeric" maxLength={7} placeholder="7 chữ số" />
                </Form.Item>
                {smartOn ? (
                  <CooldownButton icon={<SparkIcon />} seconds={cooldown} loading={lookup.isPending} disabled={!imoValid} onClick={smartFetch}>
                    Lấy thông minh
                  </CooldownButton>
                ) : null}
              </Space.Compact>
            </Form.Item>
            <Form.Item name="call_sign" label={label('call_sign', 'Call Sign')} className={cn('call_sign', 'sf-c3')} normalize={upperAlnum} rules={vesselRules.callSign}>
              <Input maxLength={10} placeholder="Hô hiệu" />
            </Form.Item>
            <Form.Item name="mmsi" label={label('mmsi', 'MMSI')} className={cn('mmsi', 'sf-c3')} normalize={digitsOnly} rules={vesselRules.mmsi}>
              <Input inputMode="numeric" maxLength={9} placeholder="9 chữ số" />
            </Form.Item>
            <Form.Item name="official_number" label={label('official_number', <>Số đăng ký quốc gia<span className="sf-opt">Official No.</span></>)} className={cn('official_number', 'sf-c6')}>
              <Input maxLength={30} />
            </Form.Item>
            <Form.Item name="inmarsat_number" label={label('inmarsat_number', 'Số Inmarsat')} className={cn('inmarsat_number', 'sf-c6')}>
              <Input maxLength={30} />
            </Form.Item>
            <div className={cn('photo', 'sf-field sf-c12')}>
              <div className="ant-form-item-label"><label>{label('photo', 'Ảnh tàu')}</label></div>
              <LogoField
                wide
                noun="ảnh tàu"
                hint="JPG, PNG hoặc WebP, tối đa 5 MB."
                accept="image/jpeg,image/png,image/webp"
                src={photoSrc}
                error={photoError}
                onPick={choosePhoto}
                onRemove={removePhoto}
                caption={photoFile ? photoSourceLabel('upload') : sourcePhoto ? 'Nguồn: VesselFinder (từ Lấy thông minh). Được tải về Catoro khi bấm lưu.' : !photoRemoved && vessel?.has_photo ? photoSourceLabel(vessel.photo_source) : null}
              />
            </div>
          </div>
        </FormSection>

        <FormSection index={1} section={SECTIONS[1]} meta={sectionMeta(1)}>
          <div className="sf-grid">
            <Form.Item name="vessel_type_id" label={label('vessel_type_id', 'Loại tàu')} className={cn('vessel_type_id', 'sf-c4')} extra={
              hints.vessel_type ? (
                  quickType ? (
                    <QuickAddVesselType nameEn={hints.vessel_type} existingCodes={(types.data || []).map((row) => row.code)} onCreated={typeCreated} onCancel={() => setQuickType(false)} />
                  ) : (
                    <>
                      <p className="fl-fieldhint">Nguồn ghi loại tàu: {hints.vessel_type}. Catoro chưa có loại tương ứng.</p>
                      {can('catalog.update') ? (
                        <span className="fl-quick__link">Chọn loại gần nhất ở ô trên, hoặc <Button size="small" icon={<PlusOutlined />} onClick={() => setQuickType(true)}>Thêm nhanh loại tàu</Button></span>
                      ) : null}
                    </>
                  )
              ) : null
            }>
              <Select {...selectProps} loading={types.isLoading} options={toOptions(types.data, (row) => row.name_vi)} placeholder="Chọn loại tàu" />
            </Form.Item>
            <Form.Item name="flag_country_id" label={label('flag_country_id', 'Cờ quốc gia')} className={cn('flag_country_id', 'sf-c4')} extra={hints.flag ? <p className="fl-fieldhint">Nguồn ghi cờ: {hints.flag}. Catoro chưa có quốc gia tương ứng.</p> : null}>
              <Select {...selectProps} loading={countries.isLoading} options={toOptions(countries.data, (row) => withFlag(row.code, row.name_vi || row.name_en, row.flag_emoji))} placeholder="Chọn quốc gia" />
            </Form.Item>
            <Form.Item name="year_built" label={label('year_built', 'Năm đóng')} className={cn('year_built', 'sf-c4')}>
              <InputNumber min={1900} max={new Date().getFullYear() + 10} precision={0} controls={false} style={{ width: '100%' }} placeholder="2016" />
            </Form.Item>
            <Form.Item name="port_of_registry_id" label={label('port_of_registry_id', 'Cảng đăng ký')} className={cn('port_of_registry_id', 'sf-c6')} extra={hints.port_of_registry ? <p className="fl-fieldhint">Nguồn ghi cảng đăng ký: {hints.port_of_registry}. Catoro chưa có cảng tương ứng.</p> : null}>
              <Select {...selectProps} loading={ports.isLoading} options={toOptions(ports.data, (row) => `${row.name}${row.country_name ? ` (${withFlag(row.country_code, row.country_name, row.country_flag_emoji)})` : ''}`)} placeholder="Chọn cảng" />
            </Form.Item>
            <Form.Item name="classification_society" label={label('classification_society', 'Tổ chức đăng kiểm')} className={cn('classification_society', 'sf-c6')}>
              <Input maxLength={50} placeholder="Ví dụ ClassNK" />
            </Form.Item>
            <Form.Item name="class_number" label={label('class_number', 'Số đăng kiểm')} className={cn('class_number', 'sf-c4')}>
              <Input maxLength={50} />
            </Form.Item>
            <Form.Item name="class_notation" label={label('class_notation', 'Ký hiệu cấp tàu')} className={cn('class_notation', 'sf-c8')}>
              <Input maxLength={200} placeholder="Ví dụ NS*(BC-XII, GRAB 20)(ESP)" />
            </Form.Item>
            <Form.Item name="solas_category" label={label('solas_category', 'Loại tàu theo SOLAS')} className={cn('solas_category', 'sf-c4')}>
              <Input maxLength={50} />
            </Form.Item>
            <Form.Item name="trade_area" label={label('trade_area', 'Vùng hoạt động')} className={cn('trade_area', 'sf-c4')}>
              <Input maxLength={100} placeholder="Ví dụ Unrestricted" />
            </Form.Item>
            <Form.Item name="ice_class" label={label('ice_class', 'Cấp băng')} className={cn('ice_class', 'sf-c4')}>
              <Input maxLength={30} placeholder="Ví dụ 1A Super" />
            </Form.Item>
            <Form.Item name="status" className={cn('status')} label={label('status', 'Trạng thái')}>
              <SegmentedPick options={VESSEL_STATUS_OPTIONS} label="Trạng thái" />
            </Form.Item>
            <Form.Item name="class_status" className={cn('class_status')} label={label('class_status', 'Trạng thái đăng kiểm')}>
              <ChoiceGroup options={CLASS_STATUS_OPTIONS} label="Trạng thái đăng kiểm" />
            </Form.Item>
            <Form.Item name="service_note" label={label('service_note', <>Ghi chú hoạt động<span className="sf-opt">Ví dụ ngừng hoạt động từ năm nào</span></>)} className={cn('service_note', 'sf-c12')}>
              <Input maxLength={200} />
            </Form.Item>
          </div>
        </FormSection>

        <FormSection index={2} section={SECTIONS[2]} meta={sectionMeta(2)}>
          <div className="sf-grid">
            <Form.Item name="shipyard" label={label('shipyard', 'Nhà máy đóng')} className={cn('shipyard', 'sf-c6')}>
              <Input maxLength={200} placeholder="Ví dụ Hyundai Mipo Dockyard" />
            </Form.Item>
            <Form.Item name="hull_number" label={label('hull_number', 'Số thân tàu')} className={cn('hull_number', 'sf-c3')}>
              <Input maxLength={30} />
            </Form.Item>
            <Form.Item name="ship_design" label={label('ship_design', 'Mẫu thiết kế')} className={cn('ship_design', 'sf-c3')}>
              <Input maxLength={100} placeholder="Ví dụ Triple-E" />
            </Form.Item>
            {DATE_FIELDS.map((name) => (
              <Form.Item key={name} name={name} label={label(name, FIELD_LABELS[name])} className={cn(name, 'sf-c4')} {...dateItemProps}>
                <DateField format="DD/MM/YYYY" placeholder="DD/MM/YYYY" style={{ width: '100%' }} />
              </Form.Item>
            ))}
          </div>
        </FormSection>

        <FormSection index={3} section={SECTIONS[3]} meta={sectionMeta(3)}>
          <div className="sf-grid">
            <Form.Item name="gross_tonnage" label={label('gross_tonnage', <>GRT<span className="sf-opt">Tổng dung tích đăng ký</span></>)} className={cn('gross_tonnage', 'sf-c4')} rules={vesselRules.positive('GRT', 1000000)}>
              <NumberInput min={0} controls={false} style={{ width: '100%' }} suffix="GT" />
            </Form.Item>
            <Form.Item name="net_tonnage" label={label('net_tonnage', <>NT<span className="sf-opt">Dung tích thực</span></>)} className={cn('net_tonnage', 'sf-c4')} dependencies={['gross_tonnage']} rules={[...vesselRules.positive('NT', 1000000), vesselRules.netNotOverGross]}>
              <NumberInput min={0} controls={false} style={{ width: '100%' }} suffix="NT" />
            </Form.Item>
            <Form.Item name="deadweight" label={label('deadweight', <>DWT<span className="sf-opt">Trọng tải toàn phần</span></>)} className={cn('deadweight', 'sf-c4')} rules={vesselRules.positive('DWT', 1000000)}>
              <NumberInput min={0} controls={false} style={{ width: '100%' }} suffix="tấn" />
            </Form.Item>
            <Form.Item name="length_overall" label={label('length_overall', <>LOA<span className="sf-opt">Chiều dài toàn bộ</span></>)} className={cn('length_overall', 'sf-c4')} rules={vesselRules.positive('LOA', 600, false)}>
              <NumberInput changeOnBlur={false} controls={false} style={{ width: '100%' }} suffix="m" />
            </Form.Item>
            <Form.Item name="breadth" label={label('breadth', <>B<span className="sf-opt">Chiều rộng</span></>)} className={cn('breadth', 'sf-c4')} rules={vesselRules.positive('Chiều rộng', 200, false)}>
              <NumberInput changeOnBlur={false} controls={false} style={{ width: '100%' }} suffix="m" />
            </Form.Item>
            <Form.Item name="depth" label={label('depth', <>D<span className="sf-opt">Chiều cao mạn</span></>)} className={cn('depth', 'sf-c4')} rules={vesselRules.positive('Chiều cao mạn', 200, false)}>
              <NumberInput changeOnBlur={false} controls={false} style={{ width: '100%' }} suffix="m" />
            </Form.Item>
            <Form.Item name="draft" label={label('draft', 'Mớn nước')} className={cn('draft', 'sf-c4')} rules={vesselRules.positive('Mớn nước', 100, false)}>
              <NumberInput changeOnBlur={false} controls={false} style={{ width: '100%' }} suffix="m" />
            </Form.Item>
            <Form.Item name="service_speed" label={label('service_speed', <>Tốc độ<span className="sf-opt">Tốc độ thiết kế</span></>)} className={cn('service_speed', 'sf-c4')} rules={vesselRules.positive('Tốc độ', 60)}>
              <NumberInput changeOnBlur={false} controls={false} style={{ width: '100%' }} suffix="hải lý/giờ" />
            </Form.Item>
            <Form.Item name="passenger_capacity" label={label('passenger_capacity', 'Sức chứa hành khách')} className={cn('passenger_capacity', 'sf-c4')}>
              <NumberInput min={0} max={20000} precision={0} controls={false} style={{ width: '100%' }} suffix="người" />
            </Form.Item>
            <Form.Item name="crew_capacity" label={label('crew_capacity', 'Định biên thuyền viên')} className={cn('crew_capacity', 'sf-c4')}>
              <NumberInput min={0} max={10000} precision={0} controls={false} style={{ width: '100%' }} suffix="người" />
            </Form.Item>
          </div>
        </FormSection>

        <FormSection index={4} section={SECTIONS[4]} meta={sectionMeta(4)}>
          <div className="sf-grid">
            <Form.Item name="teu" label={label('teu', <>Sức chở container<span className="sf-opt">Tàu container</span></>)} className={cn('teu', 'sf-c4')}>
              <NumberInput min={0} max={30000} precision={0} controls={false} style={{ width: '100%' }} suffix="TEU" />
            </Form.Item>
            <Form.Item name="teu_14" label={label('teu_14', <>TEU ở 14 tấn<span className="sf-opt">Container nặng 14 tấn</span></>)} className={cn('teu_14', 'sf-c4')}>
              <NumberInput min={0} max={30000} precision={0} controls={false} style={{ width: '100%' }} suffix="TEU" />
            </Form.Item>
            <Form.Item name="reefer_capacity" label={label('reefer_capacity', 'Chỗ container lạnh')} className={cn('reefer_capacity', 'sf-c4')}>
              <NumberInput min={0} max={30000} precision={0} controls={false} style={{ width: '100%' }} suffix="TEU" />
            </Form.Item>
            <Form.Item name="liquid_capacity" label={label('liquid_capacity', <>Sức chở hàng lỏng<span className="sf-opt">Tàu dầu, hoá chất</span></>)} className={cn('liquid_capacity', 'sf-c6')} rules={vesselRules.positive('Sức chở hàng lỏng', 5000000)}>
              <NumberInput min={0} controls={false} style={{ width: '100%' }} suffix="m³" />
            </Form.Item>
            <Form.Item name="hold_count" label={label('hold_count', 'Số hầm hàng')} className={cn('hold_count', 'sf-c6')}>
              <NumberInput min={0} max={100} precision={0} controls={false} style={{ width: '100%' }} suffix="hầm" />
            </Form.Item>
            <Form.Item name="grain_capacity" label={label('grain_capacity', <>Sức chở hạt<span className="sf-opt">Grain</span></>)} className={cn('grain_capacity', 'sf-c4')}>
              <Input maxLength={100} placeholder="Ví dụ 65.000 m³" />
            </Form.Item>
            <Form.Item name="ore_capacity" label={label('ore_capacity', <>Sức chở quặng<span className="sf-opt">Ore</span></>)} className={cn('ore_capacity', 'sf-c4')}>
              <Input maxLength={100} placeholder="Ví dụ 58.000 t" />
            </Form.Item>
            <Form.Item name="reefer_cargo_capacity" label={label('reefer_cargo_capacity', <>Sức chở hàng lạnh<span className="sf-opt">Hầm lạnh</span></>)} className={cn('reefer_cargo_capacity', 'sf-c4')}>
              <Input maxLength={100} placeholder="Ví dụ 4.500 m³" />
            </Form.Item>
            <Form.Item name="car_capacity" label={label('car_capacity', <>Sức chở ô tô<span className="sf-opt">Tàu Ro-Ro, PCTC</span></>)} className={cn('car_capacity', 'sf-c6')}>
              <Input maxLength={100} placeholder="Ví dụ 6.500 xe" />
            </Form.Item>
            <Form.Item name="truck_capacity" label={label('truck_capacity', <>Sức chở xe tải<span className="sf-opt">Tàu Ro-Ro</span></>)} className={cn('truck_capacity', 'sf-c6')}>
              <Input maxLength={100} placeholder="Ví dụ 200 xe" />
            </Form.Item>
            <Form.Item name="tank_capacity" label={label('tank_capacity', <>Dung tích két<span className="sf-opt">Mỗi loại két một dòng</span></>)} className={cn('tank_capacity', 'sf-c12')}>
              <Input.TextArea autoSize={{ minRows: 2, maxRows: 6 }} maxLength={500} placeholder={'Ví dụ\nFuel oil: 14.017,90 m³\nFresh water: 1.052,10 m³'} />
            </Form.Item>
            <Form.Item name="fuel_capacity" label={label('fuel_capacity', <>Dung tích nhiên liệu<span className="sf-opt">Mỗi loại một dòng</span></>)} className={cn('fuel_capacity', 'sf-c12')}>
              <Input.TextArea autoSize={{ minRows: 1, maxRows: 4 }} maxLength={300} placeholder={'Ví dụ\nHFO: 3.200 m³\nMDO: 450 m³'} />
            </Form.Item>
            <Form.Item name="cargo_gear" label={label('cargo_gear', 'Cẩu và thiết bị làm hàng')} className={cn('cargo_gear', 'sf-c12')}>
              <Input.TextArea autoSize={{ minRows: 2, maxRows: 6 }} maxLength={500} placeholder="Ví dụ 4x cẩu SWL 30 t" />
            </Form.Item>
          </div>
        </FormSection>

        <FormSection index={5} section={SECTIONS[5]} meta={sectionMeta(5)}>
          <div className="sf-grid">
            <Form.Item name="engine_power_kw" label={label('engine_power_kw', 'Công suất máy')} className={cn('engine_power_kw', 'sf-c4')} rules={vesselRules.positive('Công suất máy', 500000)}>
              <NumberInput min={0} controls={false} style={{ width: '100%' }} suffix="kW" />
            </Form.Item>
            <Form.Item name="engine_type" label={label('engine_type', 'Loại động cơ')} className={cn('engine_type', 'sf-c4')}>
              <Input maxLength={100} placeholder="Ví dụ MAN B&W 6S50MC-C" />
            </Form.Item>
            <Form.Item name="dp_class" label={label('dp_class', <>DP Class<span className="sf-opt">Cấp định vị động học</span></>)} className={cn('dp_class', 'sf-c4')}>
              <Select allowClear options={DP_CLASS_OPTIONS} placeholder="Chọn cấp" />
            </Form.Item>
            <Form.Item name="engine_maker" label={label('engine_maker', 'Hãng máy chính')} className={cn('engine_maker', 'sf-c4')}>
              <Input maxLength={100} placeholder="Ví dụ MAN, Wärtsilä" />
            </Form.Item>
            <Form.Item name="engine_model" label={label('engine_model', 'Model máy chính')} className={cn('engine_model', 'sf-c4')}>
              <Input maxLength={100} placeholder="Ví dụ 6S50MC-C" />
            </Form.Item>
            <Form.Item name="engine_rpm" label={label('engine_rpm', 'Vòng quay máy chính')} className={cn('engine_rpm', 'sf-c4')}>
              <NumberInput min={0} max={30000} precision={0} controls={false} style={{ width: '100%' }} suffix="v/ph" />
            </Form.Item>
            <Form.Item name="propulsion_type" label={label('propulsion_type', 'Kiểu chân vịt')} className={cn('propulsion_type', 'sf-c12')}>
              <Input maxLength={300} placeholder="Ví dụ 1 FIXED PITCH" />
            </Form.Item>
            <Form.Item name="thruster_power_kw" label={label('thruster_power_kw', <>Công suất chân vịt mũi<span className="sf-opt">Thruster</span></>)} className={cn('thruster_power_kw', 'sf-c6')} rules={vesselRules.positive('Công suất chân vịt mũi', 100000)}>
              <NumberInput min={0} controls={false} style={{ width: '100%' }} suffix="kW" />
            </Form.Item>
            <Form.Item name="stern_thruster" label={label('stern_thruster', <>Chân vịt đuôi<span className="sf-opt">Stern thruster</span></>)} className={cn('stern_thruster', 'sf-c6')}>
              <Input maxLength={200} placeholder="Ví dụ 1x 1.500 kW" />
            </Form.Item>
            <Form.Item name="aux_engine_count" label={label('aux_engine_count', 'Số máy phụ')} className={cn('aux_engine_count', 'sf-c4')}>
              <NumberInput min={0} max={50} precision={0} controls={false} style={{ width: '100%' }} suffix="máy" />
            </Form.Item>
            <Form.Item name="aux_engine_power_kw" label={label('aux_engine_power_kw', 'Công suất máy phụ')} className={cn('aux_engine_power_kw', 'sf-c4')} rules={vesselRules.positive('Công suất máy phụ', 500000)}>
              <NumberInput min={0} controls={false} style={{ width: '100%' }} suffix="kW" />
            </Form.Item>
            <Form.Item name="voltage_system" label={label('voltage_system', 'Hệ điện')} className={cn('voltage_system', 'sf-c4')}>
              <Input maxLength={50} placeholder="Ví dụ 440V 60Hz" />
            </Form.Item>
            <Form.Item name="aux_engine_info" label={label('aux_engine_info', 'Mô tả máy phụ')} className={cn('aux_engine_info', 'sf-c12')}>
              <Input.TextArea autoSize={{ minRows: 1, maxRows: 4 }} maxLength={500} />
            </Form.Item>
            <Form.Item name="has_boiler" className="sf-c4">
              <ToggleRow label="Nồi hơi" />
            </Form.Item>
            <Form.Item name="has_refrigeration" className="sf-c4">
              <ToggleRow label="Lạnh (Refrigeration)" />
            </Form.Item>
            <Form.Item name="has_scrubber" className="sf-c4">
              <ToggleRow label="Scrubber" />
            </Form.Item>
            <Form.Item name="boiler_info" label={label('boiler_info', 'Mô tả nồi hơi')} className={cn('boiler_info', 'sf-c12')}>
              <Input.TextArea autoSize={{ minRows: 1, maxRows: 6 }} maxLength={500} />
            </Form.Item>
          </div>
        </FormSection>

        <FormSection index={6} section={SECTIONS[6]} meta={sectionMeta(6)}>
          <div className="sf-grid">
            <Form.Item name="ship_owner_id" label={label('ship_owner_id', 'Chủ tàu')} className={cn('ship_owner_id')} extra={hints.ship_owner ? (
              <>
                <p className="fl-fieldhint">Nguồn ghi chủ tàu: {hints.ship_owner}. Catoro chưa có đối tác tên này.</p>
                {can('partner.create') ? (
                  <span className="fl-quick__link">Chọn đối tác ở ô trên, hoặc <Button size="small" icon={<PlusOutlined />} loading={addingOwner} onClick={() => addOwnerFromSource(hints.ship_owner)}>Thêm đối tác này</Button></span>
                ) : null}
              </>
            ) : <Link to="/partners/new" target="_blank">Chưa có trong danh sách? Thêm đối tác mới</Link>}>
              <Select {...selectProps} loading={owners.isLoading} options={ownerOptions} placeholder="Chọn chủ tàu" />
            </Form.Item>
            <Form.Item name="technical_manager" label={label('technical_manager', 'Quản lý kỹ thuật')} className={cn('technical_manager', 'sf-c6')}>
              <Input maxLength={200} placeholder="Công ty quản lý kỹ thuật" />
            </Form.Item>
            <Form.Item name="commercial_manager" label={label('commercial_manager', 'Quản lý thương mại')} className={cn('commercial_manager', 'sf-c6')}>
              <Input maxLength={200} placeholder="Công ty quản lý thương mại" />
            </Form.Item>
            <Form.Item name="estimated_value" label={label('estimated_value', 'Giá trị ước tính')} className={cn('estimated_value', 'sf-c6')} rules={vesselRules.positive('Giá trị ước tính', 1000000000000)}>
              <NumberInput min={0} controls={false} style={{ width: '100%' }} suffix="USD" />
            </Form.Item>
            <Form.Item name="newbuild_price" label={label('newbuild_price', 'Giá đóng mới')} className={cn('newbuild_price', 'sf-c6')} rules={vesselRules.positive('Giá đóng mới', 1000000000000)}>
              <NumberInput min={0} controls={false} style={{ width: '100%' }} suffix="USD" />
            </Form.Item>
            <Form.Item name="crew_nationality" label={label('crew_nationality', <>Quốc tịch thuyền viên trên tàu<span className="sf-opt">Theo nguồn ngoài</span></>)} className={cn('crew_nationality', 'sf-c12')}>
              <Input maxLength={300} placeholder="Ví dụ Filipino, Indian" />
            </Form.Item>
          </div>
        </FormSection>

        <FormSection index={7} section={SECTIONS[7]} meta={sectionMeta(7)}>
          <div className="sf-grid">
            <Form.Item name="notes" className={cn('notes')} label={label('notes', 'Ghi chú')} style={{ marginBottom: 0 }}>
              <Input.TextArea rows={3} maxLength={500} showCount />
            </Form.Item>
          </div>
        </FormSection>

        <FormSection index={8} section={SECTIONS[8]} meta={sectionMeta(8)}>
          <p className="fl-note fl-note--top">
            {sourceData ? `Lấy từ nguồn ngoài lúc ${sourceTime(sourceData.fetched_at)}.` : imo ? `Chưa tra IMO ${imo}. Bấm Lấy thông minh ở ô Số IMO.` : 'Nhập Số IMO rồi bấm Lấy thông minh để có các mục này.'}
          </p>
          <div className="fl-source">
            {sourceSections(sourceData).map((section) => <Panel key={section.key} section={section} />)}
          </div>
        </FormSection>

        <div className="sf-savebar">
          {isEdit ? (
            <div className="sf-savebar__count">
              <b>{changeLabels.length ? `${changeLabels.length} thay đổi` : 'Chưa có thay đổi'}</b>
              {changeLabels.length ? <span title={changeLabels.join(', ')}>{changeLabels.join(', ')}</span> : null}
            </div>
          ) : (
            <div className={`sf-savebar__msg${hasName ? ' sf-savebar__msg--ok' : ''}`}>
              {hasName ? <CheckCircleFilled aria-hidden /> : <InfoCircleOutlined aria-hidden />}
              <span>{hasName ? 'Đã đủ thông tin bắt buộc. Các mục khác điền sau cũng được.' : 'Nhập tên tàu để thêm tàu.'}</span>
            </div>
          )}
          <div className="sf-savebar__actions">
            <Button className="sf-savebar__cancel" onClick={() => navigate(cancelTo)}>Huỷ</Button>
            {isEdit ? null : (
              <Button
                loading={save.isPending && again}
                disabled={save.isPending}
                onClick={() => {
                  againRef.current = true
                  setAgain(true)
                  form.submit()
                }}
              >
                <AddAnotherLabel noun="tàu" />
              </Button>
            )}
            <Button
              type="primary"
              htmlType="submit"
              icon={isEdit ? undefined : <PlusOutlined />}
              loading={save.isPending && !again}
              disabled={isEdit && !changed.size}
              onClick={() => {
                againRef.current = false
                setAgain(false)
              }}
            >
              {isEdit ? 'Lưu thay đổi' : 'Thêm tàu'}
            </Button>
          </div>
        </div>
      </Form>
      {conflict.dialog}
    </FormFrame>
  )
}

export default function VesselFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data, isLoading, isError, refetch } = useFleetItem('vessels', vesselApi, id)

  if (id && isLoading) {
    return (
      <div className="ds-page">
        <div className="crew-panel crew-panel__body"><Skeleton active paragraph={{ rows: 8 }} /></div>
      </div>
    )
  }
  if (id && (isError || !data)) {
    return (
      <EmptyState
        isError={isError}
        title={isError ? 'Không tải được thông tin tàu' : 'Không tìm thấy tàu'}
        action={isError ? <Button onClick={() => refetch()}>Thử lại</Button> : <Button onClick={() => navigate('/vessels')}>Về danh sách</Button>}
      />
    )
  }
  return <VesselForm key={data?.id || 'new'} vessel={id ? data : null} />
}
