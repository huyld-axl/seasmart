// App máy tính (docs/catoro-ke-hoach-desktop-gd1.md 3.1): preload của app đặt window.catoro. Không có thì là bản web.
// Mọi chỗ cần việc của máy (mở thư, mã PIN, cài đặt máy) gọi qua đây, không dùng window.catoro trực tiếp.
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'

const bridge = () => (typeof window !== 'undefined' ? window.catoro : undefined)

export const isDesktop = () => Boolean(bridge())

export const desktop = {
  openMail: (mail) => bridge().openMail(mail),
  openMailFolder: () => bridge().openMailFolder(),
  openExternal: (kind) => bridge().openExternal(kind),
  getSettings: () => bridge().getSettings(),
  saveSettings: (settings) => bridge().saveSettings(settings),
  checkUpdate: () => bridge().checkUpdate(),
  // Bản mới đã thấy khi app tự kiểm ({ version, notes, size, has_migrations } hoặc null); bấm mục "Có bản cập nhật" thì cài.
  // App bản cũ chưa có các hàm này: coi như không có bản mới.
  updateStatus: () => bridge().updateStatus?.() ?? Promise.resolve(null),
  installUpdate: () => bridge().installUpdate(),
  onUpdateAvailable: (fn) => bridge().onUpdateAvailable?.(fn) ?? (() => {}),
  // Phiên (docs/catoro-ke-hoach-desktop-gd2.md 4.1): giao diện không giữ token; app gắn token khi chuyển tiếp /api.
  session: () => bridge().session(),
  onSessionChanged: (fn) => bridge().onSessionChanged(fn),
  login: (opts) => bridge().login(opts),
  loginWithCode: (code) => bridge().loginWithCode(code),
  cancelLogin: () => bridge().cancelLogin(),
  reopenBrowser: () => bridge().reopenBrowser(),
  logout: () => bridge().logout(),
  refreshSession: () => bridge().refreshSession(),
  lockState: () => bridge().lockState(),
  setPin: (value) => bridge().setPin(value),
  unlock: (value) => bridge().unlock(value),
  changePin: (current, next) => bridge().changePin({ current, next }),
  onLockChanged: (fn) => bridge().onLockChanged(fn),
  setupMainMachine: () => bridge().setupMainMachine(),
  recheckOffice: () => bridge().recheckOffice(),
  // Giai đoạn 3: máy chính / máy nhân viên (docs/catoro-ke-hoach-desktop-gd3.md).
  lanStatus: () => bridge().lanStatus(),
  lanFind: () => bridge().lanFind(),
  lanPair: (host) => bridge().lanPair(host),
  lanPairStatus: () => bridge().lanPairStatus(),
  lanInfo: () => bridge().lanInfo(),
  lanRetry: () => bridge().lanRetry(),
  onLanOnline: (fn) => bridge().onLanOnline(fn),
  // Giai đoạn 6: có gì mới.
  whatsNew: () => bridge().whatsNew(),
  whatsNewSeen: () => bridge().whatsNewSeen(),
  // Gỡ Catoro khỏi máy (chỉ gỡ chương trình, giữ dữ liệu).
  uninstallInfo: () => bridge().uninstallInfo(),
  uninstall: () => bridge().uninstall(),
  // Giai đoạn 4: thư mục hồ sơ.
  openFolder: (seafarerId) => bridge().openFolder(seafarerId),
  exportFolder: (opts) => bridge().exportFolder(opts),
  onExportProgress: (fn) => bridge().onExportProgress(fn),
  // Sao lưu do văn phòng tự đặt (desktop/src/user-backup.js): chỉ máy chính.
  backupStatus: () => bridge().backupStatus(),
  backupChooseDir: () => bridge().backupChooseDir(),
  backupConfigure: (opts) => bridge().backupConfigure(opts),
  backupRun: () => bridge().backupRun(),
  backupOpenDir: () => bridge().backupOpenDir(),
  backupCloudRequest: (request) => bridge().backupCloudRequest(request),
}

// Lỗi từ app (ipcRenderer.invoke) kèm tiền tố kỹ thuật; bỏ đi cho người dùng đọc.
export const bridgeError = (error) => String(error?.message || error).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

// Giá trị đánh dấu "đã đăng nhập" trong authStore của app máy tính (token thật ở tiến trình chính).
export const DESKTOP_TOKEN = 'desktop'

// Cài đặt trên máy này: { mailMode, mailApp, smtp, smtpPasswordSaved, secretStore }. Bản web: null.
export function useDeviceSettings() {
  return useQuery({ queryKey: ['device-settings'], queryFn: desktop.getSettings, enabled: isDesktop(), staleTime: Infinity })
}

export function useSaveDeviceSettings() {
  const client = useQueryClient()
  return useMutation({ mutationFn: desktop.saveSettings, onSuccess: (data) => client.setQueryData(['device-settings'], data) })
}
