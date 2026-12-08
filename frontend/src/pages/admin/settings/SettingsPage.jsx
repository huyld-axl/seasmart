import { Navigate } from 'react-router-dom'
import { isDesktop } from '../../../lib/desktop'
import ThemeSettingsCard from './ThemeSettingsCard'

// Cài đặt của bản web: hiện có Giao diện. App máy tính gộp vào "Cài đặt trên máy này" (DeviceSettingsPage).
export default function SettingsPage() {
  if (isDesktop()) return <Navigate to="/device-settings" replace />
  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 760 }}>
      <ThemeSettingsCard />
    </div>
  )
}
