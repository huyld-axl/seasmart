import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, App, Button, Card, Select } from 'antd'
import { SegmentedPick } from '../fleet/FleetParts'
import useToast from '../../../components/ds/useToast'
import { bridgeError, desktop, isDesktop } from '../../../lib/desktop'
import { formatDateTime } from '../../../utils/format'

const KEEP_OPTIONS = [3, 5, 10, 20, 30].map((n) => ({ value: n, label: `${n} bản gần nhất` }))
const SCHEDULE_OPTIONS = [
  { value: 'off', label: 'Tự tay' },
  { value: 'daily', label: 'Hằng ngày' },
  { value: 'weekly', label: 'Hằng tuần' },
  { value: 'monthly', label: 'Hằng tháng' },
]
const SCHEDULE_LABEL = Object.fromEntries(SCHEDULE_OPTIONS.map((o) => [o.value, o.label]))
// Một dòng lịch sử đổi cài đặt: ai, lúc nào, đổi gì.
const historyText = (h) =>
  h.kind === 'dir'
    ? h.from
      ? `Đổi nơi lưu từ ${h.from} sang ${h.to}`
      : `Chọn nơi lưu ${h.to}`
    : `Đổi lịch tự sao lưu: ${SCHEDULE_LABEL[h.from] || h.from} → ${SCHEDULE_LABEL[h.to] || h.to}`

const formatBytes = (n) => {
  if (!Number.isFinite(n)) return ''
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`
}

// Thẻ "Sao lưu dữ liệu" ở Cài đặt trên máy này (desktop/src/user-backup.js). Chỉ hiện trên máy chính.
// Quản trị viên chọn nơi lưu (USB, ổ cứng rời, Google Drive trên máy…), lịch tự sao lưu, số bản giữ lại, bấm sao lưu ngay.
// Người khác chỉ xem lần sao lưu gần nhất.
export default function BackupCard() {
  const toast = useToast()
  const { modal } = App.useApp()
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  const status = useQuery({
    queryKey: ['backup-status'],
    queryFn: desktop.backupStatus,
    enabled: isDesktop(),
    // Đang sao lưu (tự động hoặc từ lần bấm trước): xem lại mỗi 3 giây cho tới khi xong.
    refetchInterval: (query) => (query.state.data?.running ? 3000 : false),
  })
  const s = status.data
  if (!s) return null
  const setData = (data) => client.setQueryData(['backup-status'], (old) => ({ ...old, ...data }))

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

  const last = s.last
  const manage = s.canManage
  const driveSuggest = (s.googleDriveDirs || []).filter((d) => d !== s.dir)

  return (
    <Card title="Sao lưu dữ liệu">
      <p style={{ marginTop: 0 }}>
        Chép toàn bộ dữ liệu của văn phòng (hồ sơ, giấy tờ, hợp đồng, tài khoản…) ra một tệp .zip ở nơi khác máy này. Máy hỏng, mất hay
        dính mã độc thì hỗ trợ Catoro khôi phục được từ tệp này sang máy mới.
      </p>

      <p className="sf-label" style={{ marginBottom: 6 }}>Nơi sao lưu</p>
      {s.dir ? (
        <p style={{ marginTop: 0, wordBreak: 'break-all' }}>
          <b>{s.folder}</b>
        </p>
      ) : (
        <p className="muted" style={{ marginTop: 0 }}>Chưa chọn. Nên chọn USB, ổ cứng rời hoặc thư mục Google Drive.</p>
      )}
      {s.dir && !s.reachable ? (
        <Alert style={{ marginBottom: 12 }} type="warning" showIcon message="Không thấy nơi sao lưu. USB / ổ cứng rời chưa cắm?" description="Cắm lại là Catoro tự sao lưu tiếp theo lịch." />
      ) : null}
      {s.overdue ? (
        <Alert
          style={{ marginBottom: 12 }}
          type="error"
          showIcon
          message="Đã lâu chưa sao lưu được"
          description={s.lastOkAt ? `Lần thành công gần nhất: ${formatDateTime(s.lastOkAt)}. Kiểm nơi sao lưu (USB đã cắm chưa) rồi bấm Sao lưu ngay.` : 'Chưa có bản sao lưu nào thành công. Kiểm nơi sao lưu rồi bấm Sao lưu ngay.'}
        />
      ) : null}
      {s.sameDisk ? (
        <Alert style={{ marginBottom: 12 }} type="warning" showIcon message="Nơi này nằm cùng ổ đĩa với dữ liệu Catoro." description="Ổ đĩa hỏng là mất cả dữ liệu lẫn bản sao lưu. Nên chọn USB, ổ cứng rời hoặc Google Drive." />
      ) : null}
      {manage ? (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          <Button onClick={chooseDir} disabled={busy}>{s.dir ? 'Đổi nơi sao lưu' : 'Chọn nơi sao lưu'}</Button>
          {driveSuggest.length ? (
            <Button onClick={() => configure({ googleDrive: driveSuggest[0] }, 'Đã chọn Google Drive')} disabled={busy}>Lưu vào Google Drive</Button>
          ) : null}
          {s.reachable ? <Button onClick={() => desktop.backupOpenDir().catch((e) => toast.error('Chưa mở được', { description: bridgeError(e) }))}>Mở thư mục</Button> : null}
        </div>
      ) : null}

      {manage ? (
        <>
          <p className="sf-label" style={{ marginBottom: 6 }}>Tự sao lưu</p>
          <SegmentedPick
            label="Tự sao lưu"
            value={s.schedule}
            onChange={(schedule) => configure({ schedule }, schedule === 'off' ? 'Đã tắt tự sao lưu' : 'Đã bật tự sao lưu')}
            options={SCHEDULE_OPTIONS}
          />
          <p className="muted" style={{ marginTop: 6 }}>
            {s.schedule === 'off'
              ? 'Chỉ sao lưu khi bấm "Sao lưu ngay".'
              : `Catoro tự sao lưu khi đang mở trên máy chính. Lỡ lịch (máy tắt, chưa cắm USB) thì làm bù ngay khi có thể.${s.nextAt ? ` Lần tới: khoảng ${formatDateTime(s.nextAt)}.` : ''}`}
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
        <p className="muted">Chỉ Quản trị viên đổi được cài đặt sao lưu.</p>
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
            description={s.lastOkAt ? `Lần thành công gần nhất: ${formatDateTime(s.lastOkAt)}` : 'Chưa có bản sao lưu nào thành công.'}
          />
        )
      ) : (
        <p className="muted" style={{ marginTop: 0 }}>Chưa sao lưu lần nào.</p>
      )}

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
    </Card>
  )
}
