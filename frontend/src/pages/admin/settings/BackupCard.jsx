import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { App, Button, Card, Form, Input, Modal, Select } from 'antd'
import { SegmentedPick } from '../fleet/FleetParts'
import Banner from '../../../components/ds/Banner'
import DescriptionList from '../../../components/ds/DescriptionList'
import useToast from '../../../components/ds/useToast'
import useAuthStore from '../../../stores/authStore'
import { bridgeError, desktop, isDesktop } from '../../../lib/desktop'
import { formatDateTime } from '../../../utils/format'

const KEEP_OPTIONS = [3, 5, 10, 20, 30].map((n) => ({ value: n, label: `${n} bản gần nhất` }))
const SCHEDULE_OPTIONS = [
  { value: 'off', label: 'Tắt' },
  { value: 'daily', label: 'Hằng ngày' },
  { value: 'weekly', label: 'Hằng tuần' },
  { value: 'monthly', label: 'Hằng tháng' },
]
// Thứ theo getDay() của JS: 0 là Chủ nhật.
const WEEKDAY_OPTIONS = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ value: d, label: d === 0 ? 'CN' : `T${d + 1}` }))
const WEEKDAY_NAME = { 0: 'Chủ nhật', 1: 'Thứ Hai', 2: 'Thứ Ba', 3: 'Thứ Tư', 4: 'Thứ Năm', 5: 'Thứ Sáu', 6: 'Thứ Bảy' }
const MONTH_DAY_OPTIONS = [
  { value: 1, label: 'Mùng 1' },
  { value: 10, label: 'Mùng 10' },
  { value: 15, label: 'Ngày 15' },
  { value: 'last', label: 'Cuối tháng' },
]
const MONTH_DAY_NAME = { 1: 'Mùng 1', 10: 'Mùng 10', 15: 'Ngày 15', last: 'Cuối tháng' }
const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const t = `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`
  return { value: t, label: t }
})
const PROVIDER_OPTIONS = [
  { value: 'google_drive', label: 'Google Drive' },
  { value: 'onedrive', label: 'OneDrive' },
  { value: 'dropbox', label: 'Dropbox' },
  { value: 'other', label: 'Khác' },
]
const REASON = { manual: 'Bấm tay', auto: 'Theo lịch', retry: 'Thử lại' }

const formatBytes = (n) => {
  if (!Number.isFinite(n)) return ''
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`
}

// Lịch dạng ngắn: "Thứ Sáu hằng tuần, 17:30".
function planText(p) {
  if (!p || p.schedule === 'off') return 'Tắt'
  if (p.schedule === 'daily') return `Hằng ngày, ${p.time}`
  if (p.schedule === 'weekly') return `${WEEKDAY_NAME[p.weekday]} hằng tuần, ${p.time}`
  return `${MONTH_DAY_NAME[p.monthDay] || `Ngày ${p.monthDay}`} hằng tháng, ${p.time}`
}

// Một dòng lịch sử đổi cài đặt.
function historyText(h) {
  if (h.kind === 'dir') return h.from ? `Đổi nơi lưu: ${h.from} → ${h.to}` : `Chọn nơi lưu ${h.to}`
  if (h.kind === 'dir_moved') return `USB đổi chỗ, tự nhận: ${h.from} → ${h.to}`
  if (h.kind === 'cloud_request') return 'Gửi yêu cầu sao lưu lên cloud'
  return `Đổi lịch: ${planText(h.from)} → ${planText(h.to)}`
}

// Một thông báo quan trọng nhất (nếu có) ở đầu thẻ.
function alertOf(s) {
  const last = s.last
  if (s.running) return { tone: 'neutral', title: 'Đang sao lưu…' }
  if (last && !last.ok) {
    if (s.retryAt) return { tone: 'warning', title: `Lỗi: ${last.error}`, description: `Tự thử lại lúc ${formatDateTime(s.retryAt)}.` }
    if (last.reason === 'retry') return { tone: 'error', title: `Lỗi: ${last.error}`, description: 'Đã thử lại vẫn lỗi, đã dừng.' }
    return { tone: 'error', title: `Lỗi: ${last.error}` }
  }
  if (s.overdue) return { tone: 'error', title: 'Đã lỡ hai lần sao lưu theo lịch' }
  if (s.dir && !s.reachable) return { tone: 'warning', title: 'Không thấy nơi sao lưu. USB chưa cắm?' }
  if (s.sameDisk) return { tone: 'warning', title: 'Nơi lưu cùng ổ đĩa với dữ liệu. Nên chọn USB hoặc ổ cứng rời.' }
  return null
}

// Thẻ "Sao lưu dữ liệu" ở Cài đặt trên máy này (desktop/src/user-backup.js). Chỉ hiện trên máy chính.
// Thẻ chỉ có trạng thái và ba dòng (lần gần nhất, nơi lưu, lịch); đặt lịch, nhật ký, yêu cầu lưu lên cloud mở trong hộp riêng.
// Quản trị viên mới thấy nút; người khác chỉ xem.
export default function BackupCard() {
  const toast = useToast()
  const { modal } = App.useApp()
  const client = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState(null) // 'schedule' | 'log' | 'cloud'
  const [plan, setPlan] = useState(null)
  const [form] = Form.useForm()
  const status = useQuery({
    queryKey: ['backup-status'],
    queryFn: desktop.backupStatus,
    enabled: isDesktop(),
    // Đang sao lưu hoặc chờ thử lại: xem lại mỗi 3 giây cho tới khi xong.
    refetchInterval: (query) => (query.state.data?.running || query.state.data?.retryAt ? 3000 : false),
  })
  const s = status.data
  if (!s) return null
  const setData = (data) => client.setQueryData(['backup-status'], (old) => ({ ...old, ...data }))
  const manage = s.canManage

  async function act(fn, success) {
    setBusy(true)
    try {
      const data = await fn()
      if (success) toast.success(success)
      return data
    } catch (error) {
      toast.error('Chưa làm được', { description: bridgeError(error) })
      return null
    } finally {
      setBusy(false)
    }
  }

  // Đã có nơi lưu: hỏi trước, nói rõ bản cũ ở lại nơi cũ.
  async function chooseDir() {
    if (s.dir) {
      const ok = await modal.confirm({
        title: 'Đổi nơi sao lưu?',
        content: 'Bản cũ vẫn nằm ở nơi cũ. Bản mới lưu vào nơi mới.',
        okText: 'Chọn nơi mới',
        cancelText: 'Huỷ',
      })
      if (!ok) return
    }
    const data = await act(desktop.backupChooseDir)
    if (data) setData(data)
  }

  async function runNow() {
    setData({ running: true })
    const result = await act(desktop.backupRun)
    if (result) toast.success('Đã sao lưu xong', { description: formatBytes(result.bytes) })
    status.refetch()
  }

  function openSchedule() {
    setPlan({ schedule: s.schedule === 'off' ? 'weekly' : s.schedule, time: s.time, weekday: s.weekday, monthDay: s.monthDay, keep: s.keep })
    setDialog('schedule')
  }

  async function saveSchedule() {
    const data = await act(() => desktop.backupConfigure(plan), plan.schedule === 'off' ? 'Đã tắt tự sao lưu' : 'Đã lưu lịch sao lưu')
    if (data) {
      setData(data)
      setDialog(null)
    }
  }

  function openCloud() {
    form.setFieldsValue({ provider: 'google_drive', contactName: user?.full_name || '', contact: '', note: '' })
    setDialog('cloud')
  }

  async function sendCloudRequest() {
    let values
    try {
      values = await form.validateFields()
    } catch {
      return
    }
    const data = await act(() => desktop.backupCloudRequest(values), 'Đã gửi. Catoro sẽ liên hệ lại.')
    if (data) {
      setData(data)
      setDialog(null)
    }
  }

  const alert = alertOf(s)
  const lastOk = s.log?.find((l) => l.ok) || (s.last?.ok ? s.last : null)
  const edit = (label, aria, onClick) => (manage ? <Button type="link" size="small" aria-label={aria} onClick={onClick} disabled={busy} style={{ paddingInline: 4 }}>{label}</Button> : null)

  return (
    <Card
      title="Sao lưu dữ liệu"
      extra={manage ? <Button type="primary" loading={s.running} disabled={!s.dir || !s.reachable || busy} onClick={runNow}>Sao lưu ngay</Button> : null}
    >
      {alert ? (
        <div style={{ marginBottom: 16 }}>
          <Banner tone={alert.tone} title={alert.title} description={alert.description} />
        </div>
      ) : null}

      <DescriptionList
        items={[
          { label: 'Lần gần nhất', value: s.lastOkAt ? `${formatDateTime(s.lastOkAt)}${lastOk?.bytes ? ` · ${formatBytes(lastOk.bytes)}` : ''}` : 'Chưa có' },
          {
            label: 'Nơi lưu',
            value: (
              <span>
                <span style={{ wordBreak: 'break-all' }}>{s.folder || 'Chưa chọn'}</span> {edit(s.dir ? 'Đổi' : 'Chọn', s.dir ? 'Đổi nơi lưu' : 'Chọn nơi lưu', chooseDir)}
              </span>
            ),
          },
          {
            label: 'Tự sao lưu',
            value: (
              <span>
                {planText(s)}
                {s.nextAt ? <span className="muted"> · lần tới {formatDateTime(s.nextAt)}</span> : null} {edit('Đổi', 'Đổi lịch', openSchedule)}
              </span>
            ),
          },
        ]}
      />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center', marginTop: 12, marginLeft: -4 }}>
        {s.log?.length || s.history?.length ? <Button type="link" size="small" onClick={() => setDialog('log')}>Nhật ký</Button> : null}
        {s.reachable && manage ? <Button type="link" size="small" onClick={() => desktop.backupOpenDir().catch((e) => toast.error('Chưa mở được', { description: bridgeError(e) }))}>Mở thư mục</Button> : null}
        {manage ? (
          <Button type="link" size="small" onClick={openCloud}>
            {s.cloudRequestAt ? 'Đã gửi yêu cầu sao lưu lên cloud' : 'Sao lưu lên Google Drive, OneDrive…?'}
          </Button>
        ) : null}
      </div>

      <Modal open={dialog === 'schedule'} title="Tự sao lưu" okText="Lưu" cancelText="Huỷ" onOk={saveSchedule} confirmLoading={busy} onCancel={() => setDialog(null)}>
        {plan ? (
          <div style={{ display: 'grid', gap: 12 }}>
            <SegmentedPick label="Lịch" value={plan.schedule} onChange={(schedule) => setPlan({ ...plan, schedule })} options={SCHEDULE_OPTIONS} />
            {plan.schedule === 'weekly' ? <SegmentedPick label="Thứ" size="small" value={plan.weekday} onChange={(weekday) => setPlan({ ...plan, weekday })} options={WEEKDAY_OPTIONS} /> : null}
            {plan.schedule === 'monthly' ? <SegmentedPick label="Ngày trong tháng" size="small" value={plan.monthDay} onChange={(monthDay) => setPlan({ ...plan, monthDay })} options={MONTH_DAY_OPTIONS} /> : null}
            {plan.schedule !== 'off' ? (
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ display: 'grid', gap: 4 }}>
                  <span className="sf-label">Giờ</span>
                  <Select aria-label="Giờ" showSearch style={{ width: 110 }} value={plan.time} options={TIME_OPTIONS} onChange={(time) => setPlan({ ...plan, time })} />
                </div>
                <div style={{ display: 'grid', gap: 4 }}>
                  <span className="sf-label">Giữ lại</span>
                  <Select aria-label="Giữ lại" style={{ width: 180 }} value={plan.keep} options={KEEP_OPTIONS.some((o) => o.value === plan.keep) ? KEEP_OPTIONS : [...KEEP_OPTIONS, { value: plan.keep, label: `${plan.keep} bản gần nhất` }]} onChange={(keep) => setPlan({ ...plan, keep })} />
                </div>
              </div>
            ) : null}
            {plan.schedule !== 'off' ? <p className="muted" style={{ margin: 0 }}>Máy tắt lúc đến giờ thì sao lưu bù khi mở app. Lỗi thì thử lại một lần.</p> : null}
          </div>
        ) : null}
      </Modal>

      <Modal open={dialog === 'log'} title="Nhật ký sao lưu" footer={null} onCancel={() => setDialog(null)}>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {(s.log || []).map((l, i) => (
            <li key={i} style={{ wordBreak: 'break-word' }}>
              <span className="muted">{formatDateTime(l.at)} · {REASON[l.reason] || l.reason}:</span> {l.ok ? `Xong, ${formatBytes(l.bytes)}` : `Lỗi: ${l.error}`}
            </li>
          ))}
        </ul>
        {s.history?.length ? (
          <>
            <p className="sf-label" style={{ margin: '16px 0 6px' }}>Thay đổi cài đặt</p>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {s.history.slice(0, 10).map((h, i) => (
                <li key={i} style={{ wordBreak: 'break-all' }}>
                  <span className="muted">{formatDateTime(h.at)}{h.by ? ` · ${h.by}` : ''}:</span> {historyText(h)}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <p className="muted" style={{ margin: '16px 0 0' }}>Tệp sao lưu không mã hoá. Cất USB, ổ cứng ở nơi an toàn.</p>
      </Modal>

      <Modal open={dialog === 'cloud'} title="Sao lưu lên cloud" okText="Gửi yêu cầu" cancelText="Huỷ" onOk={sendCloudRequest} confirmLoading={busy} onCancel={() => setDialog(null)}>
        <p className="muted" style={{ marginTop: 0 }}>Catoro sẽ liên hệ để thiết lập.{s.cloudRequestAt ? ` Đã gửi lúc ${formatDateTime(s.cloudRequestAt)}.` : ''}</p>
        <Form form={form} layout="vertical" requiredMark={false}>
          <Form.Item name="provider" label="Lưu lên" rules={[{ required: true, message: 'Chọn dịch vụ' }]}>
            <Select options={PROVIDER_OPTIONS} />
          </Form.Item>
          <Form.Item name="contactName" label="Người liên hệ" rules={[{ required: true, whitespace: true, message: 'Nhập tên người liên hệ' }]}>
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item name="contact" label="Số điện thoại hoặc email" rules={[{ required: true, whitespace: true, message: 'Nhập số điện thoại hoặc email' }]}>
            <Input maxLength={120} placeholder="0901 234 567" />
          </Form.Item>
          <Form.Item name="note" label="Ghi chú" style={{ marginBottom: 0 }}>
            <Input.TextArea rows={2} maxLength={2000} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  )
}
