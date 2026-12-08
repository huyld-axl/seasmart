import { useQuery } from '@tanstack/react-query'
import { Alert, App, Button, Card } from 'antd'
import useToast from '../../../components/ds/useToast'
import { bridgeError, desktop, isDesktop } from '../../../lib/desktop'

// Gỡ Catoro khỏi máy này (desktop/src/uninstall.js): chỉ gỡ chương trình, dữ liệu văn phòng giữ nguyên để cài lại là dùng tiếp.
const STEPS = {
  win32: 'Catoro đóng lại rồi mở bộ gỡ của Windows. Ở câu hỏi "Xoá cả dữ liệu?" chọn Không để giữ dữ liệu.',
  darwin: 'Catoro đóng lại và chuyển vào Thùng rác.',
  linux: 'Catoro đóng lại, máy hỏi mật khẩu rồi gỡ chương trình.',
}

export default function UninstallCard() {
  const toast = useToast()
  const { modal } = App.useApp()
  const info = useQuery({ queryKey: ['uninstall-info'], queryFn: desktop.uninstallInfo, enabled: isDesktop(), staleTime: Infinity })
  if (!info.data) return null
  const data = info.data
  const keep = [data.dataDir, data.filesDir].filter(Boolean)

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
    <Card title="Gỡ Catoro khỏi máy này">
      <p style={{ marginTop: 0 }}>Chỉ gỡ chương trình. Dữ liệu (cơ sở dữ liệu, tệp, thư mục hồ sơ) vẫn nằm trên máy:</p>
      <ul style={{ marginTop: 0, paddingLeft: 20, overflowWrap: 'anywhere' }}>
        {keep.map((dir) => <li key={dir}><b>{dir}</b></li>)}
      </ul>
      {data.supported ? null : <Alert type="info" showIcon message={data.reason} style={{ marginBottom: 12 }} />}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button danger disabled={!data.supported} onClick={onUninstall}>Gỡ Catoro</Button>
      </div>
    </Card>
  )
}
