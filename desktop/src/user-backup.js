// Sao lưu dữ liệu của máy chính do văn phòng tự đặt (thay quyết định Q15 cũ "không có sao lưu cho người dùng", 2026-12-08).
// Quản trị chọn nơi lưu (thư mục bất kỳ, USB, ổ cứng rời, hoặc thư mục Google Drive trên máy nếu đã cài Google Drive cho máy tính),
// bấm "Sao lưu ngay" hoặc bật tự sao lưu hằng ngày / hằng tuần. Mỗi lần là một tệp .zip của backup.js (DB + thư mục hồ sơ + kho
// nội bộ, kiểm toàn vẹn rồi mới đặt tên thật) trong thư mục con "Catoro - Sao lưu"; giữ N bản mới nhất, bản cũ hơn tự xoá.
// Khôi phục: hỗ trợ Catoro chạy lệnh --restore trên máy mới (main.js), như trước.
// Cấu hình và kết quả lần chạy ở <userData>/backup.json (theo máy, không nằm trong dữ liệu văn phòng).
const fs = require('fs')
const os = require('os')
const path = require('path')

const SUBDIR = 'Catoro - Sao lưu'
const FILE_RE = /^catoro-sao-luu-\d{4}-\d{2}-\d{2}-\d{4}(-\d+)?\.zip$/
const DAY = 24 * 3600 * 1000
// Hằng tháng tính theo lịch (cùng ngày tháng sau), các lịch khác tính theo khoảng cách.
const SCHEDULES = { off: 0, daily: DAY, weekly: 7 * DAY, monthly: 30 * DAY }
const HISTORY_MAX = 20
// Lịch hằng ngày chạy lại khi lần thành công gần nhất đã quá (khoảng cách − 1 giờ): mở máy giờ khác nhau vẫn đủ mỗi ngày một bản.
const SLACK = 3600 * 1000
const KEEP_DEFAULT = 10
const KEEP_MIN = 1
const KEEP_MAX = 100

const pad = (n) => String(n).padStart(2, '0')
// Tên tệp theo giờ máy: catoro-sao-luu-2026-12-08-0930.zip (trùng phút thì thêm -2, -3…).
function backupFileName(date, exists = () => false) {
  const base = `catoro-sao-luu-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`
  let name = `${base}.zip`
  for (let i = 2; exists(name); i++) name = `${base}-${i}.zip`
  return name
}

// Xếp cũ → mới theo tên: "…-0905.zip" trước "…-0905-2.zip" (so chữ thường thì "-" đứng trước ".", sai thứ tự).
const sortKey = (n) => {
  const m = /^(.*-\d{4})(?:-(\d+))?\.zip$/.exec(n)
  return `${m[1]}-${String(m[2] || 1).padStart(4, '0')}`
}
const oldestFirst = (names) => names.filter((n) => FILE_RE.test(n)).sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1))

// Tệp sao lưu cần xoá để còn `keep` bản mới nhất. Chỉ xét tệp đúng mẫu tên do Catoro tạo, không đụng tệp khác trong thư mục.
function filesToPrune(names, keep) {
  const ours = oldestFirst(names)
  return ours.slice(0, Math.max(0, ours.length - keep))
}

// Đến hạn tự sao lưu chưa.
// Lần tới đến hạn (ms), tính từ lần thành công gần nhất.
function nextDueAt(schedule, lastOkAt) {
  const last = new Date(lastOkAt)
  if (schedule === 'monthly') {
    const next = new Date(last)
    next.setMonth(next.getMonth() + 1)
    // 31/1 + 1 tháng: JS nhảy sang đầu tháng 3, lùi về cuối tháng 2.
    if (next.getDate() !== last.getDate()) next.setDate(0)
    return next.getTime()
  }
  return last.getTime() + SCHEDULES[schedule]
}

function isDue({ schedule, lastOkAt, now }) {
  if (!SCHEDULES[schedule]) return false
  if (!lastOkAt) return true
  return now >= nextDueAt(schedule, lastOkAt) - SLACK
}

// Quá hạn lâu (đã qua thêm một kỳ nữa mà chưa có bản nào thành công): giao diện báo đỏ.
function isOverdue({ schedule, lastOkAt, since, now }) {
  if (!SCHEDULES[schedule]) return false
  if (!lastOkAt) return Boolean(since) && now - new Date(since).getTime() > Math.min(SCHEDULES[schedule], 2 * DAY)
  return now > nextDueAt(schedule, lastOkAt) + Math.min(SCHEDULES[schedule], 7 * DAY)
}

// Thư mục "Drive của tôi" của Google Drive cho máy tính, nếu máy đã cài và đăng nhập. Không gọi mạng, chỉ xem ổ đĩa.
function findGoogleDrive({ platform = process.platform, home = os.homedir(), exists = fs.existsSync, readdir = (d) => fs.readdirSync(d) } = {}) {
  const names = ['My Drive', 'Drive của tôi']
  const p = platform === 'win32' ? path.win32 : path.posix
  const found = []
  const tryDir = (dir) => {
    for (const n of names) if (exists(p.join(dir, n))) found.push(p.join(dir, n))
  }
  if (platform === 'win32') {
    for (const letter of 'DEFGHIJKLMNOPQRSTUVWXYZ') tryDir(`${letter}:\\`)
  } else if (platform === 'darwin') {
    const cloud = p.join(home, 'Library', 'CloudStorage')
    try {
      for (const d of readdir(cloud)) if (d.startsWith('GoogleDrive-')) tryDir(p.join(cloud, d))
    } catch {
      // chưa có CloudStorage: máy chưa cài Google Drive
    }
  }
  // Bản cũ "Sao lưu và đồng bộ hoá" (Windows / macOS) và app bên thứ ba trên Ubuntu (Insync…) để thư mục trong thư mục nhà.
  const legacy = p.join(home, 'Google Drive')
  if (exists(legacy)) {
    const inner = names.map((n) => p.join(legacy, n)).find((p) => exists(p))
    found.push(inner || legacy)
  }
  return [...new Set(found)]
}

const isGoogleDrivePath = (dir) => /(^|[\\/])(My Drive|Drive của tôi|Google Drive)([\\/]|$)/.test(dir) || /GoogleDrive-/.test(dir)

function createUserBackup({ stateFile, dataDir, snapshot, notify = () => {}, log = console }) {
  let running = null
  let lastWait = null

  function read() {
    try {
      return JSON.parse(fs.readFileSync(stateFile, 'utf8'))
    } catch {
      return {}
    }
  }
  function write(next) {
    fs.writeFileSync(stateFile, JSON.stringify(next, null, 2), { mode: 0o600 })
  }

  const reachable = (dir) => {
    try {
      return Boolean(dir) && fs.statSync(dir).isDirectory()
    } catch {
      return false
    }
  }

  // Nơi lưu nằm cùng ổ với dữ liệu của app: ổ hỏng là mất cả hai. Google Drive thì không tính (tệp được tải lên mạng).
  function sameDisk(dir) {
    try {
      return !isGoogleDrivePath(dir) && fs.statSync(dir).dev === fs.statSync(dataDir).dev
    } catch {
      return false
    }
  }

  function listBackups(dir) {
    const target = path.join(dir, SUBDIR)
    try {
      return oldestFirst(fs.readdirSync(target)).reverse().slice(0, 5).map((n) => {
        const st = fs.statSync(path.join(target, n))
        return { name: n, bytes: st.size, at: st.mtime.toISOString() }
      })
    } catch {
      return []
    }
  }

  function status() {
    const s = read()
    const dir = s.dir || null
    const ok = reachable(dir)
    return {
      dir,
      folder: dir ? path.join(dir, SUBDIR) : null,
      reachable: ok,
      sameDisk: ok && sameDisk(dir),
      googleDrive: dir ? isGoogleDrivePath(dir) : false,
      schedule: SCHEDULES[s.schedule] !== undefined ? s.schedule : 'off',
      nextAt: SCHEDULES[s.schedule] && s.lastOkAt ? new Date(nextDueAt(s.schedule, s.lastOkAt)).toISOString() : null,
      overdue: isOverdue({ schedule: s.schedule, lastOkAt: s.lastOkAt, since: s.scheduleSince, now: Date.now() }),
      changedAt: s.changedAt || null,
      changedBy: s.changedBy || null,
      history: s.history || [],
      keep: s.keep || KEEP_DEFAULT,
      last: s.last || null,
      lastOkAt: s.lastOkAt || null,
      running: Boolean(running),
      waitingForDir: Boolean(lastWait),
      recent: ok ? listBackups(dir) : [],
      googleDriveDirs: findGoogleDrive(),
    }
  }

  // Kiểm nơi lưu ghi được: ghi rồi xoá một tệp thử của chính lần kiểm này.
  function checkDir(dir) {
    if (typeof dir !== 'string' || !path.isAbsolute(dir) || dir.length > 1000) throw new Error('Nơi sao lưu không hợp lệ')
    if (!reachable(dir)) throw new Error('Không thấy thư mục này. USB / ổ cứng rời đã cắm chưa?')
    const resolved = path.resolve(dir)
    if (resolved === path.resolve(dataDir) || resolved.startsWith(path.resolve(dataDir) + path.sep)) {
      throw new Error('Không lưu vào thư mục dữ liệu của Catoro. Chọn USB, ổ cứng rời hoặc thư mục khác.')
    }
    const probe = path.join(dir, `.catoro-thu-ghi-${process.pid}`)
    try {
      fs.writeFileSync(probe, 'ok')
      fs.rmSync(probe, { force: true })
    } catch {
      throw new Error('Không ghi được vào thư mục này (ổ chỉ đọc hoặc thiếu quyền). Chọn nơi khác.')
    }
  }

  // by: tên người đổi (Quản trị viên đang đăng nhập). Mỗi lần đổi nơi lưu / lịch ghi vào lịch sử (tối đa 20 dòng).
  // Đổi nơi lưu: bản sao lưu cũ để nguyên ở nơi cũ (không chuyển, không xoá); bản mới ghi vào nơi mới.
  function configure({ dir, schedule, keep }, by = null) {
    const next = { ...read() }
    const now = new Date().toISOString()
    const changes = []
    if (dir !== undefined) {
      checkDir(dir)
      const resolved = path.resolve(dir)
      if (resolved !== next.dir) {
        changes.push({ kind: 'dir', from: next.dir || null, to: resolved })
        next.dir = resolved
      }
    }
    if (schedule !== undefined) {
      if (SCHEDULES[schedule] === undefined) throw new Error('Lịch sao lưu không hợp lệ')
      if (schedule !== 'off' && !next.dir) throw new Error('Chọn nơi sao lưu trước')
      if (schedule !== (next.schedule || 'off')) {
        changes.push({ kind: 'schedule', from: next.schedule || 'off', to: schedule })
        next.schedule = schedule
        next.scheduleSince = now
      }
    }
    if (keep !== undefined) {
      if (!Number.isInteger(keep) || keep < KEEP_MIN || keep > KEEP_MAX) throw new Error(`Số bản giữ lại từ ${KEEP_MIN} đến ${KEEP_MAX}`)
      next.keep = keep
    }
    if (changes.length) {
      next.changedAt = now
      next.changedBy = by
      next.history = [...changes.map((c) => ({ ...c, at: now, by })), ...(next.history || [])].slice(0, HISTORY_MAX)
    }
    write(next)
    return status()
  }

  async function doRun(reason) {
    const s = read()
    if (!s.dir) throw new Error('Chưa chọn nơi sao lưu')
    if (!reachable(s.dir)) throw new Error('Không thấy nơi sao lưu. Cắm USB / ổ cứng rời rồi thử lại.')
    const target = path.join(s.dir, SUBDIR)
    const started = new Date()
    let result
    try {
      fs.mkdirSync(target, { recursive: true })
      const name = backupFileName(started, (n) => fs.existsSync(path.join(target, n)))
      const r = await snapshot(path.join(target, name))
      const keep = s.keep || KEEP_DEFAULT
      for (const old of filesToPrune(fs.readdirSync(target), keep)) {
        // Bản sao lưu cũ do chính Catoro tạo, vượt số bản giữ lại: xoá hẳn (không phải tệp của văn phòng).
        try {
          fs.rmSync(path.join(target, old), { force: true })
        } catch (error) {
          log.warn?.(`Không xoá được bản sao lưu cũ ${old}: ${error.message}`)
        }
      }
      result = { at: started.toISOString(), ok: true, reason, file: name, bytes: r.bytes, files: r.files, missing: r.missing, ms: Date.now() - started.getTime() }
    } catch (error) {
      result = { at: started.toISOString(), ok: false, reason, error: error.message }
    }
    const next = { ...read(), last: result }
    if (result.ok) next.lastOkAt = result.at
    write(next)
    if (!result.ok) {
      log.error?.(`Sao lưu (${reason}) lỗi: ${result.error}`)
      if (reason === 'auto') notify('Catoro chưa sao lưu được', result.error)
      throw new Error(result.error)
    }
    log.log?.(`Sao lưu (${reason}): ${result.file}, ${result.bytes} byte`)
    return result
  }

  function run(reason = 'manual') {
    if (running) throw new Error('Đang sao lưu, chờ xong lần này')
    running = doRun(reason).finally(() => {
      running = null
    })
    return running
  }

  // Chờ lần sao lưu đang chạy (nếu có) xong, trước khi dừng cơ sở dữ liệu để cập nhật.
  const whenIdle = () => (running ? running.catch(() => {}) : Promise.resolve())

  // Kiểm lịch: mở app 3 phút sau và mỗi 30 phút. canRun(): máy chính đang chạy cơ sở dữ liệu.
  function tick(canRun) {
    const s = read()
    if (running || !canRun() || !isDue({ schedule: s.schedule, lastOkAt: s.lastOkAt, now: Date.now() })) return
    if (!reachable(s.dir)) {
      lastWait = new Date().toISOString()
      return
    }
    lastWait = null
    run('auto').catch(() => {})
  }

  function startScheduler(canRun) {
    const first = setTimeout(() => tick(canRun), 3 * 60 * 1000)
    const every = setInterval(() => tick(canRun), 30 * 60 * 1000)
    first.unref?.()
    every.unref?.()
  }

  return { status, configure, run, whenIdle, tick, startScheduler, checkDir }
}

module.exports = { createUserBackup, backupFileName, filesToPrune, isDue, isOverdue, nextDueAt, findGoogleDrive, isGoogleDrivePath, SUBDIR, SCHEDULES }
