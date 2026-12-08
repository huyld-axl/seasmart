import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRightOutlined, CloudDownloadOutlined, LoadingOutlined } from '@ant-design/icons'
import { desktop, isDesktop } from '../../lib/desktop'
import './UpdateAvailable.css'

const KEY = ['update-available']

// Bản mới app máy tính đã thấy (null: không có). App tự kiểm lúc mở và mỗi 6 giờ rồi báo qua onUpdateAvailable.
function useUpdateAvailable() {
  const client = useQueryClient()
  const query = useQuery({ queryKey: KEY, queryFn: desktop.updateStatus, enabled: isDesktop(), staleTime: Infinity })
  useEffect(() => {
    if (!isDesktop()) return undefined
    return desktop.onUpdateAvailable((info) => client.setQueryData(KEY, info))
  }, [client])
  return query.data || null
}

// Mục nhỏ "Có bản cập nhật" ở chân sidebar (kiểu app Claude Code): không chặn việc đang làm, bấm vào mới tải và cài.
// collapsed: sidebar thu gọn, chỉ còn biểu tượng có chấm báo.
export default function UpdateAvailable({ collapsed = false }) {
  const update = useUpdateAvailable()
  const [busy, setBusy] = useState(false)
  if (!update) return null
  const label = `Có bản cập nhật · Catoro ${update.version}`
  const start = async () => {
    setBusy(true)
    try {
      await desktop.installUpdate()
    } finally {
      // Cài xong app tự đóng; tới đây là người dùng đã huỷ hoặc lỗi (app đã báo lỗi).
      setBusy(false)
    }
  }
  return (
    <button
      type="button"
      className={collapsed ? 'update-available update-available--collapsed' : 'update-available'}
      onClick={start}
      disabled={busy}
      title={collapsed ? label : `Bấm để tải và cài Catoro ${update.version}`}
      aria-label={label}
    >
      <span className="update-available__icon">
        {busy ? <LoadingOutlined /> : <CloudDownloadOutlined />}
        {collapsed && <span className="update-available__dot" />}
      </span>
      {!collapsed && (
        <>
          <span className="update-available__text">
            <span className="update-available__title">{busy ? 'Đang chuẩn bị cập nhật…' : 'Có bản cập nhật'}</span>
            <span className="update-available__version">Catoro {update.version}</span>
          </span>
          {!busy && <ArrowRightOutlined className="update-available__arrow" />}
        </>
      )}
    </button>
  )
}
