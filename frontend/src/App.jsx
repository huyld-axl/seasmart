import { useEffect, useMemo } from 'react'
import { createBrowserRouter, RouterProvider, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ConfigProvider, App as AntApp } from 'antd'
// Bản ESM: bản CommonJS 'antd/locale/vi_VN' qua Vite thành { default: … }, ConfigProvider rơi về tiếng Anh.
import viVN from 'antd/es/locale/vi_VN'
import { makeAntTheme, makeAntThemePhone } from './theme/tokens'
import useThemeStore from './stores/themeStore'
import useViewport from './hooks/useViewport'

import ProtectedRoute from './components/common/ProtectedRoute'
import useAuthStore from './stores/authStore'
import { sectionsFor } from './layouts/navConfig'
import AdminLayout from './layouts/AdminLayout'
import LoginPage from './pages/admin/LoginPage'
import SetPasswordPage from './pages/admin/SetPasswordPage'
import DashboardPage from './pages/admin/dashboard/DashboardPage'
import SeafarerListPage from './pages/admin/SeafarerListPage'
import SeafarerDetailPage from './pages/admin/SeafarerDetailPage'
import SeafarerImportPage from './pages/admin/SeafarerImportPage'
import SeafarerFormPage from './pages/admin/SeafarerFormPage'
import MasterSubPage from './pages/admin/MasterSubPage'
import VesselListPage from './pages/admin/fleet/VesselListPage'
import VesselDetailPage from './pages/admin/fleet/VesselDetailPage'
import VesselFormPage from './pages/admin/fleet/VesselFormPage'
import PartnerListPage from './pages/admin/fleet/PartnerListPage'
import PartnerDetailPage from './pages/admin/fleet/PartnerDetailPage'
import PartnerFormPage from './pages/admin/fleet/PartnerFormPage'
import OpportunityListPage from './pages/admin/opportunities/OpportunityListPage'
import OpportunityFormPage from './pages/admin/opportunities/OpportunityFormPage'
import OpportunityDetailPage from './pages/admin/opportunities/OpportunityDetailPage'
import VoyageListPage from './pages/admin/voyages/VoyageListPage'
import VoyageFormPage from './pages/admin/voyages/VoyageFormPage'
import VoyageDetailPage from './pages/admin/voyages/VoyageDetailPage'
import ContractListPage from './pages/admin/contracts/ContractListPage'
import ContractFormPage from './pages/admin/contracts/ContractFormPage'
import ContractDetailPage from './pages/admin/contracts/ContractDetailPage'
import BillListPage from './pages/admin/bills/BillListPage'
import BillDetailPage from './pages/admin/bills/BillDetailPage'
import BillFormPage from './pages/admin/bills/BillFormPage'
import PayoutListPage from './pages/admin/payouts/PayoutListPage'
import ReportPage from './pages/admin/reports/ReportPage'
import UserListPage from './pages/admin/users/UserListPage'
import UserDetailPage from './pages/admin/users/UserDetailPage'
import ReviewPage from './pages/admin/review/ReviewPage'
import UploadPage from './pages/admin/UploadPage'
import StandaloneError from './pages/errors/StandaloneError'
import NoRolePage from './pages/errors/NoRolePage'
import RoleMatrixPage from './pages/admin/roles/RoleMatrixPage'
import KpiTargetPage from './pages/admin/settings/KpiTargetPage'
import DeviceSettingsPage from './pages/admin/settings/DeviceSettingsPage'
import AppInfoPage from './pages/admin/settings/AppInfoPage'
import SettingsPage from './pages/admin/settings/SettingsPage'
import DevicesPage from './pages/admin/devices/DevicesPage'
import FirstRunPage from './pages/desktop/FirstRunPage'
import { isDesktop } from './lib/desktop'
import ToastHost from './components/ds/ToastHost'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30000 } },
})

// Vào `/`: tới mục đầu tiên người dùng xem được; không có mục nào thì sang /no-role.
function HomeRedirect() {
  const { user, ready } = useAuthStore()
  if (!ready) return null
  return <Navigate to={sectionsFor(user)[0]?.to || '/no-role'} replace />
}

// App máy tính: phiên ở tiến trình chính hết (quá 7 ngày, bị khoá, đăng xuất ở chỗ khác) → giao diện về đăng nhập.
function useDesktopSession() {
  useEffect(() => {
    if (!isDesktop()) return undefined
    return window.catoro.onSessionChanged((info) => {
      const { token } = useAuthStore.getState()
      if (!info.loggedIn && token) {
        localStorage.removeItem('user')
        useAuthStore.setState({ user: null, token: null, ready: true })
        window.location.href = info.needsOffice ? '/setup' : '/login'
      }
    })
  }, [])
}

// Lấy quyền mới từ máy chủ một lần khi mở app (đổi quyền có hiệu lực ở lần tải trang tới).
function useRefreshAccess() {
  const token = useAuthStore((state) => state.token)
  useEffect(() => {
    if (token)
      useAuthStore
        .getState()
        .refreshUser()
        .catch(() => {})
  }, [token])
}

const guard = (perm, element) => <ProtectedRoute perm={perm}>{element}</ProtectedRoute>

// Chuyển sang đường mới, giữ ?token=… và #mục.
function Moved({ to }) {
  const { search, hash } = useLocation()
  return <Navigate to={`${to}${search}${hash}`} replace />
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      {isDesktop() ? <Route path="/setup" element={<FirstRunPage />} /> : null}
      <Route path="/set-password" element={<SetPasswordPage />} />
      {/* Đường tiếng Việt cũ (docs/catoro-ke-hoach-khu-noi-bo.md mục 4): link trong thư mời đã gửi, bookmark, app bản cũ. */}
      <Route path="/dat-mat-khau" element={<Moved to="/set-password" />} />
      <Route path="/bat-dau" element={<Moved to="/setup" />} />
      <Route path="/cai-dat-may" element={<Moved to="/device-settings" />} />
      <Route path="/admin/may-trong-van-phong" element={<Moved to="/admin/devices" />} />
      <Route
        path="/"
        element={
          <ProtectedRoute allowNoRole>
            <HomeRedirect />
          </ProtectedRoute>
        }
      />
      {/* Trên server, "/" là trang giới thiệu (nginx). Lối vào app khi tải lại trang: /app, như "/" bên trong app. */}
      <Route
        path="/app"
        element={
          <ProtectedRoute allowNoRole>
            <HomeRedirect />
          </ProtectedRoute>
        }
      />
      <Route
        path="/no-role"
        element={
          <ProtectedRoute allowNoRole>
            <NoRolePage />
          </ProtectedRoute>
        }
      />

      <Route
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/device-settings" element={<DeviceSettingsPage />} />
        <Route path="/device-settings/app-info" element={<AppInfoPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/seafarers" element={guard('seafarer.view', <SeafarerListPage />)} />
        <Route path="/seafarers/new" element={guard('seafarer.create', <SeafarerFormPage />)} />
        <Route
          path="/seafarers/import"
          element={guard('seafarer.import', <SeafarerImportPage />)}
        />
        <Route path="/seafarers/:id" element={guard('seafarer.view', <SeafarerDetailPage />)} />
        <Route
          path="/seafarers/:id/edit"
          element={guard('seafarer.update', <SeafarerFormPage />)}
        />
        <Route path="/seafarers/:id/upload" element={guard('seafarer.docs', <UploadPage />)} />
        <Route path="/seafarers/:id/review" element={guard('seafarer.docs', <ReviewPage />)} />
        <Route path="/vessels" element={guard('vessel.view', <VesselListPage />)} />
        <Route path="/vessels/new" element={guard('vessel.create', <VesselFormPage />)} />
        <Route path="/vessels/:id" element={guard('vessel.view', <VesselDetailPage />)} />
        <Route path="/vessels/:id/edit" element={guard('vessel.update', <VesselFormPage />)} />
        <Route path="/partners" element={guard('partner.view', <PartnerListPage />)} />
        <Route path="/partners/new" element={guard('partner.create', <PartnerFormPage />)} />
        <Route path="/partners/:id" element={guard('partner.view', <PartnerDetailPage />)} />
        <Route path="/partners/:id/edit" element={guard('partner.update', <PartnerFormPage />)} />
        <Route path="/opportunities" element={guard('opportunity.view', <OpportunityListPage />)} />
        <Route path="/opportunities/new" element={guard('opportunity.create', <OpportunityFormPage />)} />
        <Route path="/opportunities/:id" element={guard('opportunity.view', <OpportunityDetailPage />)} />
        <Route path="/opportunities/:id/edit" element={guard('opportunity.update', <OpportunityFormPage />)} />
        <Route path="/voyages" element={guard('voyage.view', <VoyageListPage />)} />
        <Route path="/voyages/new" element={guard('voyage.create', <VoyageFormPage />)} />
        <Route path="/voyages/:id" element={guard('voyage.view', <VoyageDetailPage />)} />
        <Route path="/contracts" element={guard('contract.view', <ContractListPage />)} />
        <Route path="/contracts/new" element={guard('contract.create', <ContractFormPage />)} />
        <Route path="/contracts/:id" element={guard('contract.view', <ContractDetailPage />)} />
        <Route
          path="/contracts/:id/edit"
          element={guard('contract.update', <ContractFormPage />)}
        />
        <Route path="/bills" element={guard('bill.view', <BillListPage />)} />
        <Route path="/bills/:id" element={guard('bill.view', <BillDetailPage />)} />
        <Route path="/bills/:id/edit" element={guard('bill.update', <BillFormPage />)} />
        <Route path="/payouts" element={guard('payout.view', <PayoutListPage />)} />
        <Route path="/reports" element={guard('report.view', <ReportPage />)} />
        <Route path="/fleet" element={<Navigate to="/vessels" replace />} />
        <Route path="/fleet/vessels" element={<Navigate to="/vessels" replace />} />
        <Route path="/fleet/ship-owners" element={<Navigate to="/partners" replace />} />
        <Route path="/master-data" element={<Navigate to="/master-data/cert" replace />} />
        <Route path="/master-data/:tab" element={guard('catalog.view', <MasterSubPage />)} />
        <Route path="/admin/users" element={guard('account.view', <UserListPage />)} />
        <Route path="/admin/devices" element={guard('account.view', <DevicesPage />)} />
        <Route path="/admin/users/:id" element={guard('account.view', <UserDetailPage />)} />
        <Route path="/admin/roles" element={guard('role.manage', <RoleMatrixPage />)} />
        <Route path="/admin/kpi-targets" element={guard('kpi.manage', <KpiTargetPage />)} />
      </Route>

      <Route path="/403" element={<StandaloneError code={403} />} />

      <Route path="*" element={<StandaloneError code={404} />} />
    </Routes>
  )
}

// Router kiểu "data router" (không dùng <BrowserRouter>) để trang có thay đổi chưa lưu chặn được việc rời trang (useBlocker).
const router = createBrowserRouter([{ path: '*', element: <AppRoutes /> }])

// Điện thoại dùng theme có ô nhập 44px, chữ gõ 16px (theme/tokens.js); xoay máy / kéo cửa sổ qua mốc 640px thì đổi theo.
// Theme giao diện (Cài đặt > Giao diện) đổi cả token antd lẫn biến CSS (stores/themeStore.js).
function ThemeProvider({ children }) {
  const { isPhone } = useViewport()
  const themeKey = useThemeStore((state) => state.theme)
  const theme = useMemo(() => (isPhone ? makeAntThemePhone(themeKey) : makeAntTheme(themeKey)), [isPhone, themeKey])
  return (
    <ConfigProvider locale={viVN} theme={theme}>
      {children}
    </ConfigProvider>
  )
}

export default function App() {
  useRefreshAccess()
  useDesktopSession()
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AntApp notification={{ bottom: 96, maxCount: 3, stack: false }}>
          <ToastHost router={router} />
          <RouterProvider router={router} />
        </AntApp>
      </ThemeProvider>
    </QueryClientProvider>
  )
}
