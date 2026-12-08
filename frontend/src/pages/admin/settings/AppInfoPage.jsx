import { Link, Navigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { App, Button, Card, Skeleton } from 'antd'
import useToast from '../../../components/ds/useToast'
import { bridgeError, desktop, isDesktop } from '../../../lib/desktop'

// Thông tin app trên máy này: phiên bản, chỗ để dữ liệu. Trang ít người vào (link nhỏ ở khung Cập nhật của Cài đặt trên máy này),
// nên nút gỡ Catoro để ở đây, nhỏ và mờ ở cuối trang cho khó bấm nhầm. Gỡ chỉ gỡ chương trình, dữ liệu giữ nguyên
// (desktop/src/uninstall.js).
const STEPS = {
  win32: 'Catoro đóng lại rồi mở bộ gỡ của Windows. Ở câu hỏi "Xoá cả dữ liệu?" chọn Không để giữ dữ liệu.',
  darwin: 'Catoro đóng lại và chuyển vào Thùng rác.',
  linux: 'Catoro đóng lại, máy hỏi mật khẩu rồi gỡ chương trình.',
}

export default function AppInfoPage() {
  const toast = useToast()
  const { modal } = App.useApp()
  const release = useQuery({ queryKey: ['whats-new'], queryFn: desktop.whatsNew, enabled: isDesktop() })
  const info = useQuery({ queryKey: ['uninstall-info'], queryFn: desktop.uninstallInfo, enabled: isDesktop(), staleTime: Infinity })

  if (!isDesktop()) return <Navigate to="/dashboard" replace />
  if (!info.data) return <Skeleton active />
  const data = info.data

  function onUninstall() {
    modal.confirm({
      title: 'Gỡ Catoro khỏi máy này?',
      content: (
        <>
          <p style={{ marginTop: 0 }}>{STEPS[data.platform]}</p>
          <p style={{ marginBottom: 0 }}>Dữ liệu văn phòng trên máy giữ nguyên. Cài lại Catoro là dùng tiếp như cũ.</p>
          {data.mainMachine ? <p style={{ marginBottom: 0 }}><b>Máy này là máy chính:</b> máy nhân viên sẽ không dùng được Catoro tới khi cài lại.</p> : null}
        </>
      ),
      okText: 'Gỡ Catoro',
      okType: 'danger',
      cancelText: 'Huỷ',
      onOk: async () => {
        try {
          await desktop.uninstall()
        } catch (error) {
          toast.error('Chưa gỡ được', { description: bridgeError(error) })
        }
      },
    })
  }

  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 760 }}>
      <div><Link to="/device-settings">← Cài đặt trên máy này</Link></div>
      <Card title="Thông tin app">
        {release.data ? <p style={{ marginTop: 0 }}>Phiên bản: <b>Catoro {release.data.version}</b></p> : null}
        <p style={{ marginBottom: 6 }}>Dữ liệu trên máy này:</p>
        <ul style={{ marginTop: 0, marginBottom: 0, paddingLeft: 20, overflowWrap: 'anywhere' }}>
          <li>Cơ sở dữ liệu và cài đặt: <b>{data.dataDir}</b></li>
          {data.filesDir ? <li>Thư mục hồ sơ: <b>{data.filesDir}</b></li> : null}
        </ul>
      </Card>

      {/* Cố ý nhỏ và mờ: ít khi cần, tránh bấm nhầm. */}
      <div style={{ textAlign: 'right', marginTop: 48, opacity: 0.55 }}>
        <Button type="link" size="small" className="muted" style={{ color: 'inherit', fontSize: 12, padding: 0 }} disabled={!data.supported} onClick={onUninstall}>
          Gỡ Catoro khỏi máy này
        </Button>
        {data.supported ? null : <div className="muted" style={{ fontSize: 12 }}>{data.reason}</div>}
      </div>
    </div>
  )
}
