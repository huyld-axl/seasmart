// Sao lưu dữ liệu của máy chính do văn phòng tự đặt (thay quyết định Q15 cũ "không có sao lưu cho người dùng", 2026-12-08).
// Quản trị chọn nơi lưu (thư mục bất kỳ, USB, ổ cứng rời), bấm "Sao lưu ngay" hoặc đặt lịch tự sao lưu:
//   hằng ngày lúc HH:MM · hằng tuần thứ … lúc HH:MM · hằng tháng mùng 1 / mùng 10 / ngày 15 / cuối tháng lúc HH:MM.
// Lỡ giờ (máy tắt, app đóng) thì làm bù ngay khi app mở lại. Lỗi: báo lỗi, thử lại đúng một lần sau 5 phút; lỗi tiếp thì dừng,
// chờ lịch kế tiếp hoặc người dùng bấm "Sao lưu ngay" (nhật ký có hai dòng lỗi).
// Lưu lên Google Drive / cloud: không tự làm, văn phòng gửi yêu cầu cho hỗ trợ Catoro (main.js, cloud/src/routes/support.js).
// Mỗi lần là một tệp .zip của backup.js (DB + thư mục hồ sơ + kho nội bộ, kiểm toàn vẹn rồi mới đặt tên thật) trong thư mục
// con "Catoro - Sao lưu"; giữ N bản mới nhất, bản cũ hơn tự xoá. Khôi phục: hỗ trợ Catoro chạy lệnh --restore (main.js).
// Cấu hình, lịch sử đổi cài đặt và nhật ký ở <userData>/backup.json (theo máy, không nằm trong dữ liệu văn phòng).
const fs = require('fs')
const path = require('path')

const SUBDIR = 'Catoro - Sao lưu'
const FILE_RE = /^catoro-sao-luu-\d{4}-\d{2}-\d{2}-\d{4}(-\d+)?\.zip$/
const SCHEDULES = ['off', 'daily', 'weekly', 'monthly']
const MONTH_DAYS = [1, 10, 15, 'last']
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const DEFAULTS = { time: '12:00', weekday: 5, monthDay: 1 }
const RETRY_MS = 5 * 60 * 1000
const KEEP_DEFAULT = 10
const KEEP_MIN = 1
const KEEP_MAX = 100
const HISTORY_MAX = 20
const LOG_MAX = 50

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

// ---- Lịch (giờ của máy) ----
const lastDayOf = (y, m) => new Date(y, m + 1, 0).getDate()
const at = (y, m, d, time) => {
  const [h, min] = time.split(':').map(Number)
  return new Date(y, m, d, h, min, 0, 0)
}
const monthSlot = (y, m, plan) => {
  const first = new Date(y, m, 1)
  const day = plan.monthDay === 'last' ? lastDayOf(first.getFullYear(), first.getMonth()) : plan.monthDay
  return at(first.getFullYear(), first.getMonth(), day, plan.time)
}

// Mốc theo lịch gần nhất đã qua (≤ now), hoặc null khi tắt lịch.
function prevSlot(plan, now) {
  const n = new Date(now)
  if (plan.schedule === 'daily') {
    const t = at(n.getFullYear(), n.getMonth(), n.getDate(), plan.time)
    if (t > n) t.setDate(t.getDate() - 1)
    return t
  }
  if (plan.schedule === 'weekly') {
    const back = (n.getDay() - plan.weekday + 7) % 7
    const t = at(n.getFullYear(), n.getMonth(), n.getDate() - back, plan.time)
    if (t > n) t.setDate(t.getDate() - 7)
    return t
  }
  if (plan.schedule === 'monthly') {
    const t = monthSlot(n.getFullYear(), n.getMonth(), plan)
    return t > n ? monthSlot(n.getFullYear(), n.getMonth() - 1, plan) : t
  }
  return null
}

// Mốc kế tiếp (> now).
function nextSlot(plan, now) {
  const n = new Date(now)
  if (plan.schedule === 'daily') {
    const t = at(n.getFullYear(), n.getMonth(), n.getDate(), plan.time)
    if (t <= n) t.setDate(t.getDate() + 1)
    return t
  }
  if (plan.schedule === 'weekly') {
    const ahead = (plan.weekday - n.getDay() + 7) % 7
    const t = at(n.getFullYear(), n.getMonth(), n.getDate() + ahead, plan.time)
    if (t <= n) t.setDate(t.getDate() + 7)
    return t
  }
  if (plan.schedule === 'monthly') {
    const t = monthSlot(n.getFullYear(), n.getMonth(), plan)
    return t <= n ? monthSlot(n.getFullYear(), n.getMonth() + 1, plan) : t
  }
  return null
}

const planOf = (s) => ({
  schedule: SCHEDULES.includes(s.schedule) ? s.schedule : 'off',
  time: TIME_RE.test(s.time || '') ? s.time : DEFAULTS.time,
  weekday: Number.isInteger(s.weekday) && s.weekday >= 0 && s.weekday <= 6 ? s.weekday : DEFAULTS.weekday,
  monthDay: MONTH_DAYS.includes(s.monthDay) ? s.monthDay : DEFAULTS.monthDay,
})

// Mốc lịch cần chạy lúc này (ISO), hoặc null. Mốc đã qua trước khi đặt lịch thì không chạy bù; mốc đã thử (dù lỗi) thì không
// chạy lại ở đây (lần thử lại duy nhất do bộ hẹn giờ sau lỗi lo).
function dueSlot(s, now) {
  const slot = prevSlot(planOf(s), now)
  if (!slot) return null
  const iso = slot.toISOString()
  if (s.scheduleSince && slot < new Date(s.scheduleSince)) return null
  if (s.lastOkAt && new Date(s.lastOkAt) >= slot) return null
  if (s.slotTried === iso) return null
  return iso
}

// Lỡ hai mốc liên tiếp mà chưa có bản nào thành công: giao diện báo đỏ.
function isOverdue(s, now) {
  const plan = planOf(s)
  const slot = prevSlot(plan, now)
  if (!slot) return false
  const before = prevSlot(plan, slot.getTime() - 1000)
  const since = s.lastOkAt || s.scheduleSince
  return Boolean(since) && new Date(since) < before
}

// ---- USB rút ra cắm lại ----
// Windows có thể đổi ký tự ổ (E: thành F:), Ubuntu / macOS có thể đổi tên chỗ gắn (USB thành USB1). Mỗi nơi lưu có một tệp
// đánh dấu (mã ngẫu nhiên) trong "Catoro - Sao lưu"; không thấy đường dẫn cũ thì tìm cùng đường dẫn ở các ổ khác, thấy đúng
// mã thì dùng chỗ mới (ghi vào lịch sử).
const MARKER = '.catoro-sao-luu-id'

function moveCandidates(dir, { platform = process.platform, readdir = (d) => fs.readdirSync(d) } = {}) {
  if (platform === 'win32') {
    const m = /^([A-Za-z]):(\\.*)?$/.exec(dir)
    if (!m) return []
    return [...'DEFGHIJKLMNOPQRSTUVWXYZ'].filter((l) => l !== m[1].toUpperCase()).map((l) => `${l}:${m[2] || '\\'}`)
  }
  const m = /^(\/Volumes|\/media\/[^/]+|\/run\/media\/[^/]+|\/media)\/([^/]+)(\/.*)?$/.exec(dir)
  if (!m) return []
  let names = []
  try {
    names = readdir(m[1])
  } catch {
    return []
  }
  return names.filter((n) => n !== m[2]).map((n) => `${m[1]}/${n}${m[3] || ''}`)
}

const isGoogleDrivePath = (dir) => /(^|[\\/])(My Drive|Drive của tôi|Google Drive)([\\/]|$)/.test(dir) || /GoogleDrive-/.test(dir)

function createUserBackup({ stateFile, dataDir, snapshot, notify = () => {}, log = console, retryMs = RETRY_MS, now = () => Date.now(), candidates = moveCandidates }) {
  let running = null
  let retryTimer = null
  let retryAt = null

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

  const markerOf = (dir) => {
    try {
      return fs.readFileSync(path.join(dir, SUBDIR, MARKER), 'utf8').trim()
    } catch {
      return null
    }
  }
  // Ghi tệp đánh dấu cho nơi lưu (giữ mã cũ nếu đã có).
  function ensureMarker(dir, id) {
    const target = path.join(dir, SUBDIR)
    fs.mkdirSync(target, { recursive: true })
    const have = markerOf(dir)
    if (have) return have
    const fresh = id || require('crypto').randomBytes(12).toString('hex')
    fs.writeFileSync(path.join(target, MARKER), fresh)
    return fresh
  }
  // Nơi lưu hiện tại: đường dẫn cũ nếu còn thấy, không thì chỗ mới của cùng USB (cùng mã đánh dấu), không thì null.
  function locate(s) {
    if (!s.dir) return null
    if (reachable(s.dir)) return s.dir
    if (!s.markerId) return null
    return candidates(s.dir).find((c) => reachable(c) && markerOf(c) === s.markerId) || null
  }
  // Thấy USB ở chỗ mới: đổi nơi lưu sang đó, ghi lịch sử.
  function followMove(s) {
    const found = locate(s)
    if (!found || found === s.dir) return s
    const stamp = new Date(now()).toISOString()
    const next = { ...s, dir: found, history: [{ kind: 'dir_moved', from: s.dir, to: found, at: stamp, by: null }, ...(s.history || [])].slice(0, HISTORY_MAX) }
    write(next)
    log.log?.(`Sao lưu: USB đổi chỗ ${s.dir} → ${found}`)
    return next
  }

  // Nơi lưu nằm cùng ổ với dữ liệu của app: ổ hỏng là mất cả hai. Thư mục Google Drive thì không tính (tệp được tải lên mạng).
  function sameDisk(dir) {
    try {
      return !isGoogleDrivePath(dir) && fs.statSync(dir).dev === fs.statSync(dataDir).dev
    } catch {
      return false
    }
  }

  function status() {
    const s = followMove(read())
    const dir = s.dir || null
    const ok = reachable(dir)
    const plan = planOf(s)
    const next = plan.schedule === 'off' ? null : nextSlot(plan, now())
    return {
      dir,
      folder: dir ? path.join(dir, SUBDIR) : null,
      reachable: ok,
      sameDisk: ok && sameDisk(dir),
      ...plan,
      keep: s.keep || KEEP_DEFAULT,
      nextAt: next ? next.toISOString() : null,
      overdue: isOverdue(s, now()),
      last: s.last || null,
      lastOkAt: s.lastOkAt || null,
      running: Boolean(running),
      retryAt,
      history: s.history || [],
      log: (s.log || []).slice(0, 10),
      cloudRequestAt: s.cloudRequestAt || null,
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
  function configure({ dir, schedule, time, weekday, monthDay, keep }, by = null) {
    const next = { ...read() }
    const stamp = new Date(now()).toISOString()
    const changes = []
    if (dir !== undefined) {
      checkDir(dir)
      const resolved = path.resolve(dir)
      if (resolved !== next.dir) {
        changes.push({ kind: 'dir', from: next.dir || null, to: resolved })
        next.dir = resolved
        next.markerId = ensureMarker(resolved)
      }
    }
    const before = planOf(next)
    if (schedule !== undefined) {
      if (!SCHEDULES.includes(schedule)) throw new Error('Lịch sao lưu không hợp lệ')
      if (schedule !== 'off' && !next.dir) throw new Error('Chọn nơi sao lưu trước')
      next.schedule = schedule
    }
    if (time !== undefined) {
      if (!TIME_RE.test(String(time))) throw new Error('Giờ sao lưu không hợp lệ')
      next.time = time
    }
    if (weekday !== undefined) {
      if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) throw new Error('Thứ trong tuần không hợp lệ')
      next.weekday = weekday
    }
    if (monthDay !== undefined) {
      if (!MONTH_DAYS.includes(monthDay)) throw new Error('Ngày trong tháng không hợp lệ')
      next.monthDay = monthDay
    }
    const after = planOf(next)
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      changes.push({ kind: 'schedule', from: before, to: after })
      // Lịch mới tính từ bây giờ: mốc đã qua trước lúc đổi không chạy bù.
      next.scheduleSince = stamp
      delete next.slotTried
    }
    if (keep !== undefined) {
      if (!Number.isInteger(keep) || keep < KEEP_MIN || keep > KEEP_MAX) throw new Error(`Số bản giữ lại từ ${KEEP_MIN} đến ${KEEP_MAX}`)
      next.keep = keep
    }
    if (changes.length) {
      next.changedAt = stamp
      next.changedBy = by
      next.history = [...changes.map((c) => ({ ...c, at: stamp, by })), ...(next.history || [])].slice(0, HISTORY_MAX)
    }
    write(next)
    return status()
  }

  async function doRun(reason) {
    const s = followMove(read())
    const started = new Date(now())
    let result
    try {
      if (!s.dir) throw new Error('Chưa chọn nơi sao lưu')
      if (!reachable(s.dir)) throw new Error('Không thấy nơi sao lưu. Cắm USB / ổ cứng rời rồi thử lại.')
      const target = path.join(s.dir, SUBDIR)
      fs.mkdirSync(target, { recursive: true })
      const markerId = ensureMarker(s.dir, s.markerId)
      if (markerId !== s.markerId) write({ ...read(), markerId })
      // Tệp dở của lần trước (USB rút ra giữa chừng thì không kịp dọn): bỏ đi.
      for (const n of fs.readdirSync(target)) {
        if (/^catoro-sao-luu-.*\.zip\.part$/.test(n)) fs.rmSync(path.join(target, n), { force: true })
      }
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
      result = { at: started.toISOString(), ok: true, reason, file: name, bytes: r.bytes, files: r.files, missing: r.missing, ms: now() - started.getTime() }
    } catch (error) {
      result = { at: started.toISOString(), ok: false, reason, error: error.message }
    }
    const next = { ...read() }
    next.log = [result, ...(next.log || [])].slice(0, LOG_MAX)
    next.last = result
    if (result.ok) next.lastOkAt = result.at
    write(next)
    if (result.ok) {
      log.log?.(`Sao lưu (${reason}): ${result.file}, ${result.bytes} byte`)
      return result
    }
    log.error?.(`Sao lưu (${reason}) lỗi: ${result.error}`)
    if (reason === 'retry') {
      notify('Catoro đã dừng sao lưu', `Thử lại vẫn lỗi: ${result.error}. Kiểm nơi sao lưu rồi bấm "Sao lưu ngay".`)
    } else {
      scheduleRetry()
      notify('Catoro chưa sao lưu được', `${result.error}. Tự thử lại sau ${Math.round(retryMs / 60000)} phút.`)
    }
    throw new Error(result.error)
  }

  // Thử lại đúng một lần. Lần thử lại lỗi thì dừng (không hẹn thêm).
  function scheduleRetry() {
    clearTimeout(retryTimer)
    retryAt = new Date(now() + retryMs).toISOString()
    retryTimer = setTimeout(() => {
      retryTimer = null
      retryAt = null
      if (!running) run('retry').catch(() => {})
    }, retryMs)
    retryTimer.unref?.()
  }

  function run(reason = 'manual') {
    if (running) return Promise.reject(new Error('Đang sao lưu, chờ xong lần này'))
    // Bấm sao lưu tay khi đang chờ thử lại: bỏ lần thử lại đang hẹn, tính như lần đầu.
    if (reason !== 'retry' && retryTimer) {
      clearTimeout(retryTimer)
      retryTimer = null
      retryAt = null
    }
    running = doRun(reason).finally(() => {
      running = null
    })
    return running
  }

  // Chờ lần sao lưu đang chạy (nếu có) xong, trước khi dừng cơ sở dữ liệu để cập nhật.
  const whenIdle = () => (running ? running.catch(() => {}) : Promise.resolve())

  // Kiểm lịch mỗi phút. canRun(): máy chính đang chạy cơ sở dữ liệu.
  function tick(canRun) {
    if (running || retryTimer || !canRun()) return null
    const s = read()
    const slot = dueSlot(s, now())
    if (!slot) return null
    write({ ...s, slotTried: slot })
    return run('auto').catch(() => {})
  }

  function startScheduler(canRun) {
    const every = setInterval(() => tick(canRun), 60 * 1000)
    every.unref?.()
  }

  // Đã gửi yêu cầu lưu lên Google Drive / cloud cho hỗ trợ Catoro (hiện trên thẻ, ghi vào lịch sử).
  function markCloudRequest(by) {
    const s = read()
    const stamp = new Date(now()).toISOString()
    write({ ...s, cloudRequestAt: stamp, history: [{ kind: 'cloud_request', at: stamp, by }, ...(s.history || [])].slice(0, HISTORY_MAX) })
    return status()
  }

  return { status, configure, run, whenIdle, tick, startScheduler, checkDir, markCloudRequest }
}

module.exports = { moveCandidates, createUserBackup, backupFileName, filesToPrune, prevSlot, nextSlot, dueSlot, isOverdue, isGoogleDrivePath, planOf, SUBDIR, SCHEDULES, MONTH_DAYS }
