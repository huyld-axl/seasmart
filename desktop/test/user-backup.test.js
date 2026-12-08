require('./fake-electron')
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { createUserBackup, backupFileName, filesToPrune, prevSlot, nextSlot, dueSlot, isOverdue, isGoogleDrivePath, SUBDIR } = require('../src/user-backup')
const { checkBackupConfig, checkCloudRequest } = require('../src/ipc')

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'catoro-sao-luu-'))

test('sao lưu: tên tệp theo giờ máy, trùng phút thì thêm số', () => {
  const d = new Date(2026, 11, 8, 9, 5)
  assert.strictEqual(backupFileName(d), 'catoro-sao-luu-2026-12-08-0905.zip')
  const taken = new Set(['catoro-sao-luu-2026-12-08-0905.zip', 'catoro-sao-luu-2026-12-08-0905-2.zip'])
  assert.strictEqual(backupFileName(d, (n) => taken.has(n)), 'catoro-sao-luu-2026-12-08-0905-3.zip')
})

test('sao lưu: chỉ xoá bản cũ do Catoro tạo, giữ đủ số bản mới nhất', () => {
  const names = ['catoro-sao-luu-2026-12-01-0900.zip', 'catoro-sao-luu-2026-12-03-0900.zip', 'catoro-sao-luu-2026-12-02-0900.zip', 'ghi-chu.txt', 'catoro-sao-luu-2026-12-03-0900.zip.part']
  assert.deepStrictEqual(filesToPrune(names, 2), ['catoro-sao-luu-2026-12-01-0900.zip'])
  assert.deepStrictEqual(filesToPrune(names, 10), [])
  const sameMinute = ['catoro-sao-luu-2026-12-08-0905-2.zip', 'catoro-sao-luu-2026-12-08-0905.zip', 'catoro-sao-luu-2026-12-08-0905-10.zip', 'catoro-sao-luu-2026-12-08-0905-3.zip']
  assert.deepStrictEqual(filesToPrune(sameMinute, 2), ['catoro-sao-luu-2026-12-08-0905.zip', 'catoro-sao-luu-2026-12-08-0905-2.zip'])
})

test('sao lưu: chạy, ghi vào "Catoro - Sao lưu", xoá bản vượt số giữ lại, ghi kết quả', async () => {
  const data = tmp()
  const usb = tmp()
  const ub = createUserBackup({
    stateFile: path.join(data, 'backup.json'),
    dataDir: data,
    snapshot: async (out) => {
      fs.writeFileSync(out, 'zip')
      return { files: 3, missing: 0, bytes: 3 }
    },
    log: {},
  })
  await assert.rejects(() => ub.run(), /Chưa chọn nơi sao lưu/)
  ub.configure({ dir: usb, keep: 2 })
  const folder = path.join(usb, SUBDIR)
  fs.mkdirSync(folder, { recursive: true })
  for (const n of ['catoro-sao-luu-2020-01-01-0000.zip', 'catoro-sao-luu-2020-01-02-0000.zip', 'cua-van-phong.txt']) fs.writeFileSync(path.join(folder, n), 'x')
  const r = await ub.run()
  assert.ok(r.ok)
  const left = fs.readdirSync(folder).filter((n) => !n.startsWith('.')).sort()
  assert.deepStrictEqual(left, ['catoro-sao-luu-2020-01-02-0000.zip', r.file, 'cua-van-phong.txt'].sort())
  const s = ub.status()
  assert.strictEqual(s.last.ok, true)
  assert.strictEqual(s.lastOkAt, s.last.at)
})

test('sao lưu: không nhận nơi lưu không có, hoặc nằm trong thư mục dữ liệu của app', () => {
  const data = tmp()
  const ub = createUserBackup({ stateFile: path.join(data, 'backup.json'), dataDir: data, snapshot: async () => ({}), log: {} })
  assert.throws(() => ub.configure({ dir: path.join(data, 'khong-co') }), /Không thấy thư mục/)
  fs.mkdirSync(path.join(data, 'con'))
  assert.throws(() => ub.configure({ dir: path.join(data, 'con') }), /thư mục dữ liệu của Catoro/)
  assert.throws(() => ub.configure({ dir: 'tuong-doi' }), /không hợp lệ/)
  assert.throws(() => ub.configure({ schedule: 'daily' }), /Chọn nơi sao lưu trước/)
})


const D = (y, m, d, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime()
const iso = (y, m, d, h = 0, min = 0) => new Date(y, m - 1, d, h, min).toISOString()

test('lịch: hằng ngày theo giờ, hằng tuần theo thứ + giờ', () => {
  const daily = { schedule: 'daily', time: '17:30' }
  assert.strictEqual(prevSlot(daily, D(2026, 12, 8, 18)).getTime(), D(2026, 12, 8, 17, 30))
  assert.strictEqual(prevSlot(daily, D(2026, 12, 8, 9)).getTime(), D(2026, 12, 7, 17, 30))
  assert.strictEqual(nextSlot(daily, D(2026, 12, 8, 9)).getTime(), D(2026, 12, 8, 17, 30))
  // 8/12/2026 là thứ Ba. Thứ Sáu (5) lúc 12:00.
  const weekly = { schedule: 'weekly', time: '12:00', weekday: 5 }
  assert.strictEqual(prevSlot(weekly, D(2026, 12, 8, 9)).getTime(), D(2026, 12, 4, 12))
  assert.strictEqual(nextSlot(weekly, D(2026, 12, 8, 9)).getTime(), D(2026, 12, 11, 12))
  assert.strictEqual(prevSlot(weekly, D(2026, 12, 11, 12)).getTime(), D(2026, 12, 11, 12))
  assert.strictEqual(prevSlot({ schedule: 'off' }, D(2026, 12, 8)), null)
})

test('lịch: hằng tháng mùng 1 / 10 / 15 / cuối tháng + giờ', () => {
  const m = (monthDay) => ({ schedule: 'monthly', time: '08:00', monthDay })
  assert.strictEqual(nextSlot(m(1), D(2026, 12, 8)).getTime(), D(2027, 1, 1, 8))
  assert.strictEqual(prevSlot(m(10), D(2026, 12, 8)).getTime(), D(2026, 11, 10, 8))
  assert.strictEqual(nextSlot(m(15), D(2026, 12, 8)).getTime(), D(2026, 12, 15, 8))
  assert.strictEqual(nextSlot(m('last'), D(2027, 2, 3)).getTime(), D(2027, 2, 28, 8))
  assert.strictEqual(prevSlot(m('last'), D(2027, 3, 5)).getTime(), D(2027, 2, 28, 8))
  assert.strictEqual(nextSlot(m('last'), D(2026, 12, 31, 9)).getTime(), D(2027, 1, 31, 8))
})

test('lịch: lỡ giờ thì làm bù khi mở app; mốc trước lúc đặt lịch / đã thử thì không chạy', () => {
  const s = { schedule: 'daily', time: '17:00', scheduleSince: iso(2026, 12, 1) }
  assert.strictEqual(dueSlot({ ...s, lastOkAt: iso(2026, 12, 6, 17) }, D(2026, 12, 8, 9)), iso(2026, 12, 7, 17))
  assert.strictEqual(dueSlot({ ...s, lastOkAt: iso(2026, 12, 7, 17, 1) }, D(2026, 12, 8, 9)), null)
  assert.strictEqual(dueSlot({ ...s, scheduleSince: iso(2026, 12, 8, 8) }, D(2026, 12, 8, 9)), null)
  assert.strictEqual(dueSlot({ ...s, slotTried: iso(2026, 12, 7, 17) }, D(2026, 12, 8, 9)), null)
  assert.strictEqual(isOverdue({ ...s, lastOkAt: iso(2026, 12, 6, 17) }, D(2026, 12, 8, 9)), false)
  assert.strictEqual(isOverdue({ ...s, lastOkAt: iso(2026, 12, 5, 17) }, D(2026, 12, 8, 9)), true)
})

function make({ fail = () => false, retryMs = 20, clock } = {}) {
  const data = tmp()
  const usb = tmp()
  const notes = []
  const ub = createUserBackup({
    stateFile: path.join(data, 'backup.json'),
    dataDir: data,
    retryMs,
    now: clock || (() => Date.now()),
    notify: (title, body) => notes.push(title + ': ' + body),
    snapshot: async (out) => {
      if (fail()) throw new Error('Ổ đĩa đầy, không chụp được dữ liệu')
      fs.writeFileSync(out, 'zip')
      return { files: 1, missing: 0, bytes: 3 }
    },
    log: {},
  })
  return { ub, usb, data, notes }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

test('lỗi: báo lỗi, thử lại đúng 1 lần, lỗi tiếp thì dừng (nhật ký có 2 dòng lỗi)', async () => {
  const { ub, usb, notes } = make({ fail: () => true })
  ub.configure({ dir: usb })
  await assert.rejects(() => ub.run(), /Ổ đĩa đầy/)
  assert.ok(ub.status().retryAt)
  await wait(80)
  await ub.whenIdle()
  await wait(80)
  const s = ub.status()
  assert.deepStrictEqual(s.log.map((l) => [l.ok, l.reason]), [[false, 'retry'], [false, 'manual']])
  assert.strictEqual(s.retryAt, null)
  assert.strictEqual(notes.length, 2)
  assert.match(notes[1], /đã dừng/)
})

test('lỗi rồi thử lại thành công: một dòng lỗi, một dòng xong', async () => {
  let n = 0
  const { ub, usb } = make({ fail: () => n++ === 0 })
  ub.configure({ dir: usb })
  await assert.rejects(() => ub.run())
  await wait(80)
  await ub.whenIdle()
  assert.deepStrictEqual(ub.status().log.map((l) => [l.ok, l.reason]), [[true, 'retry'], [false, 'manual']])
})

test('tự sao lưu theo lịch: chạy một lần cho mỗi mốc, USB chưa cắm cũng tính là lỗi', async () => {
  let now = D(2026, 12, 8, 9)
  const { ub, usb } = make({ clock: () => now })
  ub.configure({ dir: usb, schedule: 'daily', time: '10:00' }, 'Huy')
  assert.strictEqual(ub.tick(() => true), null)
  now = D(2026, 12, 8, 10, 1)
  await ub.tick(() => true)
  assert.strictEqual(ub.status().log[0].ok, true)
  assert.strictEqual(ub.tick(() => true), null)
  fs.rmSync(usb, { recursive: true })
  now = D(2026, 12, 9, 10, 1)
  await ub.tick(() => true)
  assert.match(ub.status().log[0].error, /Không thấy nơi sao lưu/)
  assert.strictEqual(ub.tick(() => true), null)
})

test('đổi nơi lưu / lịch: ghi lịch sử ai đổi, bản cũ ở nơi cũ để nguyên', async () => {
  const { ub, usb } = make()
  const usb2 = tmp()
  ub.configure({ dir: usb, schedule: 'monthly', monthDay: 'last', time: '17:00' }, 'Huy')
  await ub.run()
  ub.configure({ dir: usb2 }, 'Lan')
  ub.configure({ dir: usb2 }, 'Lan')
  const s = ub.status()
  assert.deepStrictEqual(s.history.map((h) => [h.kind, h.by]), [['dir', 'Lan'], ['dir', 'Huy'], ['schedule', 'Huy']])
  assert.strictEqual(s.history[0].from, usb)
  assert.deepStrictEqual(s.history[2].to, { schedule: 'monthly', time: '17:00', weekday: 5, monthDay: 'last' })
  assert.strictEqual(fs.readdirSync(path.join(usb, SUBDIR)).filter((n) => n.endsWith('.zip')).length, 1)
  assert.ok(s.nextAt)
  assert.throws(() => ub.configure({ monthDay: 20 }), /Ngày trong tháng/)
  assert.throws(() => ub.configure({ time: '25:00' }), /Giờ/)
})

test('giao diện: không gửi được thư mục; kiểm lịch và yêu cầu lưu lên cloud', () => {
  assert.deepStrictEqual(checkBackupConfig({ schedule: 'monthly', monthDay: 'last', time: '08:30', keep: 5 }), { schedule: 'monthly', monthDay: 'last', time: '08:30', keep: 5 })
  assert.deepStrictEqual(checkBackupConfig({ dir: '/etc' }), {})
  assert.throws(() => checkBackupConfig({ schedule: 'hourly' }), /Lịch/)
  assert.throws(() => checkBackupConfig({ weekday: 7 }), /Thứ/)
  assert.throws(() => checkBackupConfig({ monthDay: 20 }), /Ngày/)
  assert.deepStrictEqual(checkCloudRequest({ provider: 'google_drive', contactName: ' Lan ', contact: '0901 234 567' }), { provider: 'google_drive', contactName: 'Lan', contact: '0901 234 567', note: '' })
  assert.throws(() => checkCloudRequest({ provider: 'x', contactName: 'Lan', contact: '0901234567' }), /dịch vụ/)
  assert.throws(() => checkCloudRequest({ provider: 'onedrive', contactName: 'Lan', contact: 'abc' }), /điện thoại/)
  assert.ok(isGoogleDrivePath('G:\\My Drive'))
})

test('USB rút ra cắm lại ở chỗ khác (đổi ký tự ổ / tên chỗ gắn): tự nhận đúng USB nhờ tệp đánh dấu', async () => {
  const root = tmp()
  const e = path.join(root, 'E')
  const f = path.join(root, 'F')
  const g = path.join(root, 'G')
  fs.mkdirSync(e)
  const data = tmp()
  const ub = createUserBackup({
    stateFile: path.join(data, 'backup.json'),
    dataDir: data,
    candidates: () => [g, f],
    snapshot: async (out) => {
      fs.writeFileSync(out, 'zip')
      return { files: 1, missing: 0, bytes: 3 }
    },
    log: {},
  })
  ub.configure({ dir: e }, 'Huy')
  await ub.run()
  // Rút ra, cắm lại thành F; G là một USB khác không có tệp đánh dấu.
  fs.renameSync(e, f)
  fs.mkdirSync(g)
  const s = ub.status()
  assert.strictEqual(s.dir, f)
  assert.strictEqual(s.reachable, true)
  assert.strictEqual(s.history[0].kind, 'dir_moved')
  await ub.run()
  assert.strictEqual(fs.readdirSync(path.join(f, SUBDIR)).filter((n) => n.endsWith('.zip')).length, 2)
})

test('USB rút ra giữa chừng: tệp dở .part của lần trước được dọn ở lần sau', async () => {
  const { ub, usb } = make()
  ub.configure({ dir: usb })
  fs.writeFileSync(path.join(usb, SUBDIR, 'catoro-sao-luu-2026-12-01-0900.zip.part'), 'do')
  await ub.run()
  assert.ok(!fs.readdirSync(path.join(usb, SUBDIR)).some((n) => n.endsWith('.part')))
})
