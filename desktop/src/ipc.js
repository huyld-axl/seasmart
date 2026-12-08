// Các việc giao diện nhờ app làm (GĐ1 mục 3.1). Mỗi kênh kiểm dữ liệu vào: kiểu, độ dài; tệp chỉ nhận tên trong
// thư mục gửi thư; địa chỉ ngoài chỉ nhận vài trang cố định.
const path = require('path')
const { app, ipcMain, shell } = require('electron')
const { openMail, attachmentDir, defaultMailApp } = require('./mail')
const { getSettings, saveSettings } = require('./settings')
const session = require('./session')
const pin = require('./pin')

const EXTERNAL = {
  thunderbird: 'https://www.thunderbird.net/vi/download/',
}
const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+$/

function str(v, max, name) {
  if (typeof v !== 'string' || v.length > max) throw new Error(`${name} không hợp lệ`)
  return v
}

function emails(list, name) {
  if (list === undefined) return []
  if (!Array.isArray(list) || list.length > 50 || !list.every((a) => typeof a === 'string' && EMAIL.test(a))) throw new Error(`${name} không hợp lệ`)
  return list
}

function checkMail(m) {
  if (!m || typeof m !== 'object') throw new Error('Thư không hợp lệ')
  const files = m.files || []
  if (!Array.isArray(files) || files.length > 50 || !files.every((f) => typeof f === 'string' && f.length < 255 && !/[\\/]/.test(f) && f !== '..' && path.basename(f) === f)) {
    throw new Error('Tệp đính kèm không hợp lệ')
  }
  return {
    to: emails(m.to, 'Người nhận'),
    cc: emails(m.cc, 'CC'),
    bcc: emails(m.bcc, 'BCC'),
    subject: str(m.subject ?? '', 500, 'Tiêu đề'),
    body: str(m.body ?? '', 20000, 'Nội dung'),
    files,
  }
}

function checkSettings(s) {
  if (!s || typeof s !== 'object') throw new Error('Cài đặt không hợp lệ')
  const out = {}
  if (s.mailMode !== undefined) {
    if (!['app', 'smtp'].includes(s.mailMode)) throw new Error('Cách gửi email không hợp lệ')
    out.mailMode = s.mailMode
  }
  if (s.smtp !== undefined) {
    const { provider, user, host, port, secure } = s.smtp || {}
    if (!['gmail', 'outlook', 'other'].includes(provider)) throw new Error('Loại email không hợp lệ')
    if (typeof user !== 'string' || !EMAIL.test(user)) throw new Error('Email gửi không hợp lệ')
    out.smtp = { provider, user }
    if (provider === 'other') {
      out.smtp.host = str(host, 255, 'Máy chủ')
      if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Cổng không hợp lệ')
      out.smtp.port = port
      out.smtp.secure = Boolean(secure)
    }
  }
  if (s.smtpPassword !== undefined) out.smtpPassword = str(s.smtpPassword, 256, 'Mật khẩu')
  if (s.updateChannel !== undefined) {
    if (!['stable', 'beta'].includes(s.updateChannel)) throw new Error('Kênh cập nhật không hợp lệ')
    out.updateChannel = s.updateChannel
  }
  if (s.lockMinutes !== undefined) {
    if (!Number.isInteger(s.lockMinutes) || s.lockMinutes < 5 || s.lockMinutes > 60) throw new Error('Thời gian tự khoá từ 5 đến 60 phút')
    out.lockMinutes = s.lockMinutes
  }
  return out
}

// Cấu hình sao lưu từ giao diện: lịch (giờ, thứ, ngày trong tháng), số bản giữ lại. Thư mục lưu chỉ chọn qua hộp chọn thư mục
// của hệ điều hành ở tiến trình chính, giao diện không gửi đường dẫn được.
function checkBackupConfig(o) {
  if (!o || typeof o !== 'object') throw new Error('Cài đặt sao lưu không hợp lệ')
  const out = {}
  if (o.schedule !== undefined) {
    if (!['off', 'daily', 'weekly', 'monthly'].includes(o.schedule)) throw new Error('Lịch sao lưu không hợp lệ')
    out.schedule = o.schedule
  }
  if (o.time !== undefined) {
    if (typeof o.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(o.time)) throw new Error('Giờ sao lưu không hợp lệ')
    out.time = o.time
  }
  if (o.weekday !== undefined) {
    if (!Number.isInteger(o.weekday) || o.weekday < 0 || o.weekday > 6) throw new Error('Thứ trong tuần không hợp lệ')
    out.weekday = o.weekday
  }
  if (o.monthDay !== undefined) {
    if (![1, 10, 15, 'last'].includes(o.monthDay)) throw new Error('Ngày trong tháng không hợp lệ')
    out.monthDay = o.monthDay
  }
  if (o.keep !== undefined) {
    if (!Number.isInteger(o.keep) || o.keep < 1 || o.keep > 100) throw new Error('Số bản giữ lại từ 1 đến 100')
    out.keep = o.keep
  }
  return out
}

const PHONE = /^(\+?84|0)\d{9,10}$/
// Yêu cầu lưu lên Google Drive / cloud gửi hỗ trợ Catoro (cloud/src/routes/support.js kiểm lại).
function checkCloudRequest(o) {
  if (!o || typeof o !== 'object') throw new Error('Yêu cầu không hợp lệ')
  if (!['google_drive', 'onedrive', 'dropbox', 'other'].includes(o.provider)) throw new Error('Chọn dịch vụ lưu trữ')
  const contactName = str(String(o.contactName ?? '').trim(), 120, 'Tên người liên hệ')
  if (!contactName) throw new Error('Nhập tên người liên hệ')
  const contact = str(String(o.contact ?? '').trim(), 120, 'Số điện thoại hoặc email')
  if (!(PHONE.test(contact.replace(/[\s.-]/g, '')) || EMAIL.test(contact))) throw new Error('Số điện thoại hoặc email chưa đúng')
  return { provider: o.provider, contactName, contact, note: str(String(o.note ?? '').trim(), 2000, 'Ghi chú') }
}

// hooks: { relaunch, openLogs, checkUpdate, lanStatus, lanFind, lanPair, lanPairStatus, lanInfo, lanRetry }
function registerIpc(hooks) {
  const handle = (channel, fn) => ipcMain.handle(`catoro:${channel}`, (event, arg) => fn(arg, event))
  handle('open-mail', (m) => openMail(checkMail(m)))
  handle('mail-status', () => ({ app: defaultMailApp() }))
  handle('open-mail-folder', () => shell.openPath(attachmentDir()))
  handle('open-external', (kind) => {
    if (!EXTERNAL[kind]) throw new Error('Địa chỉ không hợp lệ')
    return shell.openExternal(EXTERNAL[kind])
  })
  // Đăng nhập / văn phòng (docs/catoro-ke-hoach-desktop-gd2.md 4.1, 4.3).
  handle('session', () => session.info())
  handle('login', (opts) => session.login({ maxAge: opts?.reauth ? 0 : null }))
  handle('login-code', (code) => {
    if (typeof code !== 'string' || !/^[A-Za-z0-9-]{8,12}$/.test(code.trim())) throw new Error('Mã gồm 8 chữ và số, ví dụ K7P2-9QXM')
    return session.loginWithCode(code.trim())
  })
  handle('cancel-login', () => session.cancelLogin())
  handle('reopen-browser', () => session.reopenBrowser())
  handle('logout', () => session.logout())
  // Mã PIN và màn khoá (4.4).
  handle('lock-state', () => ({ locked: pin.isLocked(), hasPin: pin.hasPin(), required: pin.required() }))
  handle('set-pin', (value) => pin.setPin(str(String(value), 6, 'Mã PIN')))
  handle('unlock', (value) => {
    const result = pin.unlock(str(String(value ?? ''), 6, 'Mã PIN'))
    if (result.exhausted) session.expired('pin')
    return result
  })
  handle('change-pin', (arg) => {
    const result = pin.changePin(str(String(arg?.current ?? ''), 6, 'Mã PIN hiện tại'), str(String(arg?.next ?? ''), 6, 'Mã PIN mới'))
    if (result.exhausted) session.expired('pin')
    return result
  })
  handle('refresh-session', async () => {
    await session.refresh()
    return session.info()
  })
  handle('setup-main-machine', () => session.setupMainMachine())
  handle('recheck-office', () => session.recheckOffice())
  handle('get-settings', () => getSettings())
  handle('save-settings', (s) => saveSettings(checkSettings(s)))
  handle('check-update', () => hooks.checkUpdate())
  handle('update-status', () => hooks.updateStatus())
  handle('install-update', () => hooks.installUpdate())
  // Giai đoạn 3: trạng thái máy chính (thẻ trong Cài đặt trên máy này).
  handle('lan-status', () => hooks.lanStatus())
  handle('whats-new', () => hooks.whatsNew())
  handle('whats-new-seen', () => hooks.whatsNewSeen())
  // Máy nhân viên: tìm, ghép máy chính (wireframe màn 1), trạng thái nối (màn 3).
  handle('lan-find', () => hooks.lanFind())
  handle('lan-pair', (host) => {
    const clean = str(String(host ?? ''), 253, 'Tên / địa chỉ máy').trim()
    if (!/^[A-Za-z0-9.-]{1,253}$/.test(clean)) throw new Error('Gõ tên máy (vd. MAY-KE-TOAN) hoặc địa chỉ IP (vd. 192.168.1.20)')
    return hooks.lanPair(clean)
  })
  handle('lan-pair-status', () => hooks.lanPairStatus())
  handle('lan-info', () => hooks.lanInfo())
  handle('lan-retry', () => hooks.lanRetry())
  // Thư mục hồ sơ (giai đoạn 4): mở của một thuyền viên, xuất nhiều / toàn bộ.
  handle('open-folder', (id) => {
    if (!Number.isInteger(id) || id < 1) throw new Error('Thuyền viên không hợp lệ')
    return hooks.openFolder(id)
  })
  handle('export-folder', (opts) => {
    const ids = Array.isArray(opts?.seafarerIds) ? opts.seafarerIds.filter((n) => Number.isInteger(n) && n > 0).slice(0, 2000) : null
    if (!opts?.all && !ids?.length) throw new Error('Chưa chọn thuyền viên')
    return hooks.exportFolder({ seafarerIds: ids, all: Boolean(opts?.all) })
  })
  // Sao lưu do văn phòng tự đặt (user-backup.js); main.js kiểm Quản trị viên.
  handle('backup-status', () => hooks.backupStatus())
  handle('backup-choose-dir', () => hooks.backupChooseDir())
  handle('backup-configure', (opts) => hooks.backupConfigure(checkBackupConfig(opts)))
  handle('backup-run', () => hooks.backupRun())
  handle('backup-open-dir', () => hooks.backupOpenDir())
  handle('backup-cloud-request', (o) => hooks.backupCloudRequest(checkCloudRequest(o)))
  handle('startup-retry', () => hooks.relaunch())
  handle('open-logs', () => hooks.openLogs())
  // Báo lỗi khởi động: ghi chú của người dùng tối đa 2000 ký tự; app tự gom log, người dùng không chọn được tệp nào.
  handle('report-send', (note) => hooks.sendReport(str(note ?? '', 2000, 'Ghi chú')))
  handle('report-reveal', (file) => hooks.revealReport(str(file, 1000, 'Tệp')))
  handle('uninstall-info', () => hooks.uninstallInfo())
  handle('uninstall', () => hooks.uninstall())
  handle('quit', () => app.quit())
}

module.exports = { registerIpc, checkMail, checkSettings, checkBackupConfig, checkCloudRequest }
