import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, App, Button, Card, Form, Input, Modal, Select } from 'antd'
import { SegmentedPick } from '../fleet/FleetParts'
import useToast from '../../../components/ds/useToast'
import useAuthStore from '../../../stores/authStore'
import { bridgeError, desktop, isDesktop } from '../../../lib/desktop'
import { formatDateTime } from '../../../utils/format'

const KEEP_OPTIONS = [3, 5, 10, 20, 30].map((n) => ({ value: n, label: `${n} bản gần nhất` }))
const SCHEDULE_OPTIONS = [
  { value: 'off', label: 'Tự tay' },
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

// Lịch dạng câu: "Hằng tuần, Thứ Sáu lúc 12:00".
function planText(p) {
  if (!p || p.schedule === 'off') return 'Tự tay'
  const day = p.monthDay === 'last' ? 'cuối tháng' : p.monthDay === 1 ? 'mùng 1' : p.monthDay === 10 ? 'mùng 10' : `ngày ${p.monthDay}`
  if (p.schedule === 'daily') return `Hằng ngày lúc ${p.time}`
  if (p.schedule === 'weekly') return `Hằng tuần, ${WEEKDAY_NAME[p.weekday]} lúc ${p.time}`
  return `Hằng tháng, ${day} lúc ${p.time}`
}

// Một dòng lịch sử đổi cài đặt: ai, lúc nào, đổi gì.
function historyText(h) {
  if (h.kind === 'dir') return h.from ? `Đổi nơi lưu từ ${h.from} sang ${h.to}` : `Chọn nơi lưu ${h.to}`
  if (h.kind === 'cloud_request') return 'Gửi yêu cầu lưu lên Google Drive / cloud cho hỗ trợ Catoro'
  return `Đổi lịch: ${planText(h.from)} → ${planText(h.to)}`
}

// Thẻ "Sao lưu dữ liệu" ở Cài đặt trên máy này (desktop/src/user-backup.js). Chỉ hiện trên máy chính.
// Quản trị viên chọn nơi lưu (USB, ổ cứng rời, thư mục), lịch tự sao lưu (ngày / tuần / tháng + giờ), số bản giữ lại, bấm
// sao lưu ngay. Lưu lên Google Drive / cloud: gửi yêu cầu cho hỗ trợ Catoro. Người khác chỉ xem.
export default function BackupCard() {
  const toast = useToast()
  const { modal } = App.useApp()
  const client = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const [busy, setBusy] = useState(false)
  const [place, setPlace] = useState(null)
  const [cloudOpen, setCloudOpen] = useState(false)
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
  const where = place || (!s.dir && s.cloudRequestAt ? 'cloud' : 'disk')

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
        content: `Các bản sao lưu đã có vẫn nằm ở ${s.folder}, không bị chuyển hay xoá. Từ lần sau, bản mới lưu vào nơi mới. Việc đổi được ghi lại kèm tên người đổi.`,
        okText: 'Chọn nơi mới',
        cancelText: 'Huỷ',
      })
      if (!ok) return
    }
    const data = await act(desktop.backupChooseDir)
    if (data) setData(data)
  }

  async function configure(opts, success) {
    const data = await act(() => desktop.backupConfigure(opts), success)
    if (data) setData(data)
  }

  async function runNow() {
    setData({ running: true })
    const result = await act(desktop.backupRun)
    if (result) toast.success('Đã sao lưu xong', { description: `${result.file} · ${formatBytes(result.bytes)}` })
    status.refetch()
  }

  async function sendCloudRequest() {
    let values
    try {
      values = await form.validateFields()
    } catch {
      return
    }
    const data = await act(() => desktop.backupCloudRequest(values), 'Đã gửi yêu cầu. Hỗ trợ Catoro sẽ liên hệ lại.')
    if (data) {
      setData(data)
      setCloudOpen(false)
    }
  }

  const last = s.last
  const manage = s.canManage

  return (
    <Card title="Sao lưu dữ liệu">
      <p style={{ marginTop: 0 }}>
        Chép toàn bộ dữ liệu của văn phòng (hồ sơ, giấy tờ, hợp đồng, tài khoản…) ra một tệp .zip ở nơi khác máy này. Máy hỏng, mất hay
        dính mã độc thì hỗ trợ Catoro khôi phục được từ tệp này sang máy mới.
      </p>

      {s.overdue ? (
        <Alert
          style={{ marginBottom: 12 }}
          type="error"
          showIcon
          message="Đã lỡ hai lần sao lưu theo lịch"
          description={s.lastOkAt ? `Lần thành công gần nhất: ${formatDateTime(s.lastOkAt)}. Kiểm nơi sao lưu (USB đã cắm chưa) rồi bấm Sao lưu ngay.` : 'Chưa có bản sao lưu nào thành công. Kiểm nơi sao lưu rồi bấm Sao lưu ngay.'}
        />
      ) : null}

      <p className="sf-label" style={{ marginBottom: 6 }}>Nơi sao lưu</p>
      {manage ? (
        <SegmentedPick
          label="Nơi sao lưu"
          value={where}
          onChange={setPlace}
          options={[{ value: 'disk', label: 'USB, ổ cứng rời, thư mục' }, { value: 'cloud', label: 'Google Drive, cloud…' }]}
        />
      ) : null}

      {where === 'cloud' ? (
        <div style={{ marginTop: 12 }}>
          <p style={{ marginTop: 0, marginBottom: 4 }}>
            <b>Muốn sao lưu lên Google Drive, OneDrive, Dropbox…?</b>
          </p>
          <p className="muted" style={{ marginTop: 0 }}>Gửi yêu cầu, Catoro sẽ liên hệ để thiết lập riêng cho văn phòng.</p>
          {s.cloudRequestAt ? (
            <Alert style={{ marginBottom: 12 }} type="success" showIcon message={`Đã gửi yêu cầu lúc ${formatDateTime(s.cloudRequestAt)}. Hỗ trợ Catoro sẽ liên hệ lại.`} />
          ) : null}
          {s.dir ? null : <p className="muted">Trong lúc chờ, nên sao lưu ra USB hoặc ổ cứng rời.</p>}
          {manage ? (
            <Button
              onClick={() => {
                form.setFieldsValue({ provider: 'google_drive', contactName: user?.full_name || '', contact: '', note: '' })
                setCloudOpen(true)
              }}
            >
              Yêu cầu hỗ trợ
            </Button>
          ) : null}
        </div>
      ) : (
        <div style={{ marginTop: manage ? 12 : 0 }}>
          {s.dir ? (
            <p style={{ marginTop: 0, wordBreak: 'break-all' }}>
              <b>{s.folder}</b>
            </p>
          ) : (
            <p className="muted" style={{ marginTop: 0 }}>Chưa chọn. Nên chọn USB hoặc ổ cứng rời.</p>
          )}
          {s.dir && !s.reachable ? (
            <Alert style={{ marginBottom: 12 }} type="warning" showIcon message="Không thấy nơi sao lưu. USB / ổ cứng rời chưa cắm?" />
          ) : null}
          {s.sameDisk ? (
            <Alert style={{ marginBottom: 12 }} type="warning" showIcon message="Nơi này nằm cùng ổ đĩa với dữ liệu Catoro." description="Ổ đĩa hỏng là mất cả dữ liệu lẫn bản sao lưu. Nên chọn USB hoặc ổ cứng rời." />
          ) : null}
          {manage ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button onClick={chooseDir} disabled={busy}>{s.dir ? 'Đổi nơi sao lưu' : 'Chọn nơi sao lưu'}</Button>
              {s.reachable ? <Button onClick={() => desktop.backupOpenDir().catch((e) => toast.error('Chưa mở được', { description: bridgeError(e) }))}>Mở thư mục</Button> : null}
            </div>
          ) : null}
        </div>
      )}

      {manage ? (
        <>
          <p className="sf-label" style={{ marginBottom: 6, marginTop: 16 }}>Tự sao lưu</p>
          <SegmentedPick label="Tự sao lưu" value={s.schedule} onChange={(schedule) => configure({ schedule }, schedule === 'off' ? 'Đã tắt tự sao lưu' : 'Đã bật tự sao lưu')} options={SCHEDULE_OPTIONS} />
          {s.schedule === 'weekly' ? (
            <div style={{ marginTop: 8 }}>
              <SegmentedPick label="Thứ" size="small" value={s.weekday} onChange={(weekday) => configure({ weekday }, 'Đã lưu lịch')} options={WEEKDAY_OPTIONS} />
            </div>
          ) : null}
          {s.schedule === 'monthly' ? (
            <div style={{ marginTop: 8 }}>
              <SegmentedPick label="Ngày trong tháng" size="small" value={s.monthDay} onChange={(monthDay) => configure({ monthDay }, 'Đã lưu lịch')} options={MONTH_DAY_OPTIONS} />
            </div>
          ) : null}
          {s.schedule !== 'off' ? (
            <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>Lúc</span>
              <Select
                aria-label="Giờ sao lưu"
                showSearch
                style={{ width: 110 }}
                value={s.time}
                options={TIME_OPTIONS.some((o) => o.value === s.time) ? TIME_OPTIONS : [{ value: s.time, label: s.time }, ...TIME_OPTIONS]}
                onChange={(time) => configure({ time }, 'Đã lưu lịch')}
                disabled={busy}
              />
            </div>
          ) : null}
          <p className="muted" style={{ marginTop: 6 }}>
            {s.schedule === 'off'
              ? 'Chỉ sao lưu khi bấm "Sao lưu ngay".'
              : `${planText(s)}${s.nextAt ? `. Lần tới: ${formatDateTime(s.nextAt)}` : ''}. Catoro phải đang mở trên máy chính; lỡ giờ thì làm bù khi mở lại. Lỗi thì tự thử lại một lần sau 5 phút, vẫn lỗi thì dừng tới lần sau.`}
          </p>
          <p className="sf-label" style={{ marginBottom: 6 }}>Giữ lại</p>
          <Select
            style={{ width: 220, maxWidth: '100%' }}
            value={s.keep}
            options={KEEP_OPTIONS.some((o) => o.value === s.keep) ? KEEP_OPTIONS : [...KEEP_OPTIONS, { value: s.keep, label: `${s.keep} bản gần nhất` }]}
            onChange={(keep) => configure({ keep }, 'Đã lưu')}
            disabled={busy}
          />
          <p className="muted" style={{ marginTop: 6 }}>Bản cũ hơn tự xoá để không đầy ổ.</p>
        </>
      ) : (
        <p className="muted">Tự sao lưu: {planText(s)}. Chỉ Quản trị viên đổi được cài đặt sao lưu.</p>
      )}

      <p className="sf-label" style={{ marginBottom: 6, marginTop: 16 }}>Lần sao lưu gần nhất</p>
      {s.running ? (
        <Alert type="info" showIcon message="Đang sao lưu… Dữ liệu nhiều có thể mất vài phút. Vẫn dùng app bình thường được." />
      ) : last ? (
        last.ok ? (
          <Alert type="success" showIcon message={`${formatDateTime(last.at)} · ${formatBytes(last.bytes)}`} description={last.missing ? `Thiếu ${last.missing} tệp trong thư mục hồ sơ (đã bị xoá hoặc đổi tên bằng tay).` : last.file} />
        ) : (
          <Alert
            type="error"
            showIcon
            message={`Lỗi lúc ${formatDateTime(last.at)}: ${last.error}`}
            description={
              s.retryAt
                ? `Tự thử lại lúc ${formatDateTime(s.retryAt)}.`
                : last.reason === 'retry'
                  ? 'Đã thử lại một lần vẫn lỗi, đã dừng. Sửa lỗi rồi bấm Sao lưu ngay, hoặc chờ lịch lần sau.'
                  : s.lastOkAt
                    ? `Lần thành công gần nhất: ${formatDateTime(s.lastOkAt)}`
                    : 'Chưa có bản sao lưu nào thành công.'
            }
          />
        )
      ) : (
        <p className="muted" style={{ marginTop: 0 }}>Chưa sao lưu lần nào.</p>
      )}

      {s.log?.length ? (
        <>
          <p className="sf-label" style={{ marginBottom: 6, marginTop: 16 }}>Nhật ký sao lưu</p>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {s.log.map((l, i) => (
              <li key={i} style={{ wordBreak: 'break-word' }}>
                <span className="muted">{formatDateTime(l.at)} · {REASON[l.reason] || l.reason}:</span> {l.ok ? `Xong, ${formatBytes(l.bytes)}` : `Lỗi: ${l.error}`}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {s.history?.length ? (
        <>
          <p className="sf-label" style={{ marginBottom: 6, marginTop: 16 }}>Lịch sử thay đổi</p>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {s.history.slice(0, 5).map((h, i) => (
              <li key={i} style={{ wordBreak: 'break-all' }}>
                <span className="muted">{formatDateTime(h.at)}{h.by ? ` · ${h.by}` : ''}:</span> {historyText(h)}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <p className="muted" style={{ marginBottom: 0, marginTop: 12 }}>
        Tệp sao lưu không mã hoá: ai cầm được USB / ổ cứng là đọc được giấy tờ. Cất ở nơi an toàn.
      </p>
      {manage ? (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
          <Button type="primary" loading={s.running} disabled={!s.dir || !s.reachable || busy} onClick={runNow}>Sao lưu ngay</Button>
        </div>
      ) : null}

      <Modal open={cloudOpen} title="Yêu cầu sao lưu lên cloud" okText="Gửi yêu cầu" cancelText="Huỷ" onOk={sendCloudRequest} confirmLoading={busy} onCancel={() => setCloudOpen(false)}>
        <p style={{ marginTop: 0 }}>Catoro sẽ gọi hoặc email lại để thiết lập.</p>
        <Form form={form} layout="vertical" requiredMark={false}>
          <Form.Item name="provider" label="Muốn sao lưu lên" rules={[{ required: true, message: 'Chọn dịch vụ' }]}>
            <Select options={PROVIDER_OPTIONS} />
          </Form.Item>
          <Form.Item name="contactName" label="Người liên hệ" rules={[{ required: true, whitespace: true, message: 'Nhập tên người liên hệ' }]}>
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item name="contact" label="Số điện thoại hoặc email" rules={[{ required: true, whitespace: true, message: 'Nhập số điện thoại hoặc email' }]}>
            <Input maxLength={120} placeholder="0901 234 567" />
          </Form.Item>
          <Form.Item name="note" label="Ghi chú (không bắt buộc)">
            <Input.TextArea rows={3} maxLength={2000} placeholder="Ví dụ: văn phòng đã có tài khoản Google Workspace" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  )
}
