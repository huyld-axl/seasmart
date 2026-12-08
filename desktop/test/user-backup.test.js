require('./fake-electron')
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { createUserBackup, backupFileName, filesToPrune, isDue, findGoogleDrive, isGoogleDrivePath, SUBDIR } = require('../src/user-backup')
const { checkBackupConfig } = require('../src/ipc')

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

test('sao lưu: lịch hằng ngày / hằng tuần, tắt thì không chạy', () => {
  const now = Date.parse('2026-12-08T10:00:00Z')
  assert.strictEqual(isDue({ schedule: 'off', lastOkAt: null, now }), false)
  assert.strictEqual(isDue({ schedule: 'daily', lastOkAt: null, now }), true)
  assert.strictEqual(isDue({ schedule: 'daily', lastOkAt: '2026-12-07T09:30:00Z', now }), true)
  assert.strictEqual(isDue({ schedule: 'daily', lastOkAt: '2026-12-08T02:00:00Z', now }), false)
  assert.strictEqual(isDue({ schedule: 'weekly', lastOkAt: '2026-12-05T10:00:00Z', now }), false)
  assert.strictEqual(isDue({ schedule: 'weekly', lastOkAt: '2026-12-01T09:00:00Z', now }), true)
})

test('sao lưu: tìm thư mục Google Drive trên máy (không gọi mạng)', () => {
  const win = findGoogleDrive({ platform: 'win32', home: 'C:\\Users\\a', exists: (p) => p === 'G:\\My Drive' })
  assert.deepStrictEqual(win, ['G:\\My Drive'])
  const mac = findGoogleDrive({
    platform: 'darwin',
    home: '/Users/a',
    readdir: () => ['GoogleDrive-a@x.vn', 'OneDrive'],
    exists: (p) => p === '/Users/a/Library/CloudStorage/GoogleDrive-a@x.vn/Drive của tôi',
  })
  assert.deepStrictEqual(mac, ['/Users/a/Library/CloudStorage/GoogleDrive-a@x.vn/Drive của tôi'])
  assert.deepStrictEqual(findGoogleDrive({ platform: 'linux', home: '/home/a', exists: () => false }), [])
  assert.ok(isGoogleDrivePath('G:\\My Drive'))
  assert.ok(!isGoogleDrivePath('/media/a/USB'))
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
  fs.mkdirSync(folder)
  for (const n of ['catoro-sao-luu-2020-01-01-0000.zip', 'catoro-sao-luu-2020-01-02-0000.zip', 'cua-van-phong.txt']) fs.writeFileSync(path.join(folder, n), 'x')
  const r = await ub.run()
  assert.ok(r.ok)
  const left = fs.readdirSync(folder).sort()
  assert.deepStrictEqual(left, ['catoro-sao-luu-2020-01-02-0000.zip', r.file, 'cua-van-phong.txt'].sort())
  const s = ub.status()
  assert.strictEqual(s.last.ok, true)
  assert.strictEqual(s.lastOkAt, s.last.at)
})

test('sao lưu: lỗi thì ghi lại, giữ lần thành công trước', async () => {
  const data = tmp()
  const usb = tmp()
  let fail = false
  const ub = createUserBackup({
    stateFile: path.join(data, 'backup.json'),
    dataDir: data,
    snapshot: async (out) => {
      if (fail) throw new Error('Ổ đĩa đầy, không chụp được dữ liệu')
      fs.writeFileSync(out, 'zip')
      return { files: 1, missing: 0, bytes: 3 }
    },
    log: {},
  })
  ub.configure({ dir: usb })
  await ub.run()
  const okAt = ub.status().lastOkAt
  fail = true
  await assert.rejects(() => ub.run(), /Ổ đĩa đầy/)
  const s = ub.status()
  assert.strictEqual(s.last.ok, false)
  assert.strictEqual(s.lastOkAt, okAt)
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

test('sao lưu: giao diện không gửi được thư mục tuỳ ý, chỉ lịch / số bản / Google Drive app tìm thấy', () => {
  assert.deepStrictEqual(checkBackupConfig({ schedule: 'weekly', keep: 5 }), { schedule: 'weekly', keep: 5 })
  assert.deepStrictEqual(checkBackupConfig({ dir: '/etc' }), {})
  assert.throws(() => checkBackupConfig({ schedule: 'hourly' }), /Lịch/)
  assert.throws(() => checkBackupConfig({ keep: 0 }), /Số bản/)
  assert.throws(() => checkBackupConfig({ googleDrive: '/tmp' }), /Google Drive/)
})

test('sao lưu: hằng tháng tính theo lịch, 31/1 sang cuối tháng 2', () => {
  const { nextDueAt, isOverdue } = require('../src/user-backup')
  const last = new Date(2026, 0, 31, 9, 0).toISOString()
  assert.strictEqual(new Date(nextDueAt('monthly', last)).getDate(), 28)
  assert.strictEqual(new Date(nextDueAt('monthly', last)).getMonth(), 1)
  const mid = new Date(2026, 4, 15, 9, 0).toISOString()
  assert.strictEqual(isDue({ schedule: 'monthly', lastOkAt: mid, now: new Date(2026, 5, 10).getTime() }), false)
  assert.strictEqual(isDue({ schedule: 'monthly', lastOkAt: mid, now: new Date(2026, 5, 15, 9, 0).getTime() }), true)
  // Quá hạn: qua hạn thêm 7 ngày (lịch tháng) mà chưa có bản nào.
  assert.strictEqual(isOverdue({ schedule: 'monthly', lastOkAt: mid, now: new Date(2026, 5, 20).getTime() }), false)
  assert.strictEqual(isOverdue({ schedule: 'monthly', lastOkAt: mid, now: new Date(2026, 5, 23).getTime() }), true)
  assert.strictEqual(isOverdue({ schedule: 'off', lastOkAt: null, now: Date.now() }), false)
})

test('sao lưu: đổi nơi lưu / lịch ghi lịch sử ai đổi, bản cũ ở nơi cũ để nguyên', async () => {
  const data = tmp()
  const usb1 = tmp()
  const usb2 = tmp()
  const ub = createUserBackup({
    stateFile: path.join(data, 'backup.json'),
    dataDir: data,
    snapshot: async (out) => {
      fs.writeFileSync(out, 'zip')
      return { files: 1, missing: 0, bytes: 3 }
    },
    log: {},
  })
  ub.configure({ dir: usb1, schedule: 'monthly' }, 'Huy')
  await ub.run()
  ub.configure({ dir: usb2 }, 'Lan')
  ub.configure({ dir: usb2 }, 'Lan')
  const s = ub.status()
  assert.strictEqual(s.changedBy, 'Lan')
  assert.deepStrictEqual(s.history.map((h) => [h.kind, h.by, h.to]), [['dir', 'Lan', usb2], ['dir', 'Huy', usb1], ['schedule', 'Huy', 'monthly']])
  assert.strictEqual(s.history[0].from, usb1)
  assert.strictEqual(fs.readdirSync(path.join(usb1, SUBDIR)).length, 1)
  assert.ok(s.nextAt)
})
