// Gỡ Catoro khỏi máy ngay trong app (Cài đặt trên máy này): chỉ gỡ chương trình, dữ liệu giữ nguyên để cài lại là dùng tiếp.
// Dữ liệu nằm ngoài thư mục cài: userData (cơ sở dữ liệu pgdata, tệp tải lên, cài đặt, khoá máy) và thư mục hồ sơ.
// - Windows: mở bộ gỡ của bộ cài (Uninstall Catoro.exe). Bộ gỡ hỏi có xoá dữ liệu không, mặc định GIỮ (build/installer.nsh).
// - macOS: chuyển Catoro.app vào Thùng rác. Không đụng ~/Library/Application Support/MCAH.
// - Ubuntu: pkexec dpkg -r <gói> (hỏi mật khẩu máy). dpkg không đụng thư mục nhà (~/.config/MCAH).
// Cơ sở dữ liệu tắt hẳn trước khi gỡ để không hỏng dữ liệu; gỡ không được thì mở lại app.
const fs = require('fs')
const path = require('path')
const { execFile, spawn } = require('child_process')

const UNINSTALLER = (productName) => `Uninstall ${productName}.exe`

// Cách gỡ theo hệ điều hành, hoặc { kind: null, reason } khi không gỡ trong app được (chạy dev, cài kiểu khác).
// execPath: đường dẫn tệp chạy của app; packageOf(file): tên gói deb chứa tệp (Ubuntu) hoặc null.
async function plan({ platform, packaged, execPath, productName = 'Catoro', exists = fs.existsSync, packageOf = dpkgPackageOf }) {
  if (!packaged) return { kind: null, reason: 'Bản chạy thử (dev) không gỡ trong app được.' }
  if (platform === 'win32') {
    const file = path.win32.join(path.win32.dirname(execPath), UNINSTALLER(productName))
    return exists(file) ? { kind: 'win', file } : { kind: null, reason: 'Không thấy bộ gỡ. Gỡ trong Cài đặt Windows → Ứng dụng → Catoro.' }
  }
  if (platform === 'darwin') {
    const bundle = path.posix.resolve(execPath, '../../..')
    return bundle.endsWith('.app') ? { kind: 'mac', bundle } : { kind: null, reason: 'Kéo Catoro từ thư mục Applications vào Thùng rác.' }
  }
  if (platform === 'linux') {
    const pkg = await packageOf(execPath)
    return pkg ? { kind: 'deb', pkg } : { kind: null, reason: 'Catoro không cài bằng tệp .deb, xoá thư mục chương trình bằng tay.' }
  }
  return { kind: null, reason: 'Hệ điều hành này chưa hỗ trợ gỡ trong app.' }
}

// "catoro-desktop: /opt/Catoro/catoro" → "catoro-desktop". Tên gói chỉ gồm chữ thường, số, + - . (Debian policy 5.6.1).
function parseDpkgSearch(stdout) {
  const m = /^([a-z0-9][a-z0-9+.-]+)(?::[a-z0-9]+)?: /m.exec(stdout || '')
  return m ? m[1] : null
}

function dpkgPackageOf(file) {
  return new Promise((resolve) => {
    let real = file
    try { real = fs.realpathSync(file) } catch { /* giữ đường dẫn gốc */ }
    execFile('dpkg', ['-S', real], { timeout: 10000 }, (error, stdout) => resolve(error ? null : parseDpkgSearch(stdout)))
  })
}

// Chạy bước gỡ sau khi đã tắt cơ sở dữ liệu. Trả về khi xong (Windows: khi đã mở bộ gỡ); lỗi thì ném để mở lại app.
async function run(p, { shell }) {
  if (p.kind === 'win') {
    // Chờ app thoát hẳn rồi mới mở bộ gỡ, để bộ gỡ không báo "Catoro đang chạy".
    // Lệnh cmd viết nguyên văn (/s bỏ cặp nháy ngoài cùng) vì Node thoát dấu nháy kiểu mà cmd không hiểu.
    const command = `/d /s /c "ping -n 4 127.0.0.1 >nul & start "" "${p.file}""`
    const child = spawn('cmd.exe', [command], { detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true })
    child.unref()
    return
  }
  if (p.kind === 'mac') {
    await shell.trashItem(p.bundle)
    return
  }
  if (p.kind === 'deb') {
    await new Promise((resolve, reject) => {
      execFile('pkexec', ['dpkg', '-r', p.pkg], { timeout: 10 * 60 * 1000 }, (error, _stdout, stderr) => {
        if (!error) return resolve()
        // 126: người dùng bấm Huỷ ở hộp hỏi mật khẩu; 127: không xác thực được.
        if (error.code === 126 || error.code === 127) return reject(new Error('Chưa gỡ: chưa nhập mật khẩu máy.'))
        if (error.code === 'ENOENT') return reject(new Error(`Máy không có pkexec. Mở Terminal và gõ: sudo apt remove ${p.pkg}`))
        reject(new Error(`Chưa gỡ được (${String(stderr || error.message).trim().slice(0, 300)}). Mở Terminal và gõ: sudo apt remove ${p.pkg}`))
      })
    })
    return
  }
  throw new Error('Không gỡ trong app được.')
}

module.exports = { plan, run, parseDpkgSearch }
