// Gỡ Catoro trong app (src/uninstall.js): chọn đúng cách gỡ theo hệ điều hành, chỉ gỡ chương trình.
const test = require('node:test')
const assert = require('node:assert')
const { plan, parseDpkgSearch } = require('../src/uninstall')

test('gỡ: bản dev không gỡ trong app', async () => {
  const p = await plan({ platform: 'linux', packaged: false, execPath: '/x/electron' })
  assert.strictEqual(p.kind, null)
})

test('gỡ: Windows mở Uninstall Catoro.exe cạnh Catoro.exe', async () => {
  const execPath = 'C:\\Users\\a\\AppData\\Local\\Programs\\Catoro\\Catoro.exe'
  const file = 'C:\\Users\\a\\AppData\\Local\\Programs\\Catoro\\Uninstall Catoro.exe'
  assert.deepStrictEqual(await plan({ platform: 'win32', packaged: true, execPath, exists: (f) => f === file }), { kind: 'win', file })
  assert.strictEqual((await plan({ platform: 'win32', packaged: true, execPath, exists: () => false })).kind, null)
})

test('gỡ: macOS chuyển gói .app vào Thùng rác', async () => {
  const p = await plan({ platform: 'darwin', packaged: true, execPath: '/Applications/Catoro.app/Contents/MacOS/Catoro' })
  assert.deepStrictEqual(p, { kind: 'mac', bundle: '/Applications/Catoro.app' })
})

test('gỡ: Ubuntu gỡ gói deb chứa tệp chạy', async () => {
  const p = await plan({ platform: 'linux', packaged: true, execPath: '/opt/Catoro/catoro', packageOf: async () => 'catoro-desktop' })
  assert.deepStrictEqual(p, { kind: 'deb', pkg: 'catoro-desktop' })
  assert.strictEqual((await plan({ platform: 'linux', packaged: true, execPath: '/tmp/x', packageOf: async () => null })).kind, null)
})

test('gỡ: đọc tên gói từ dpkg -S', () => {
  assert.strictEqual(parseDpkgSearch('catoro-desktop: /opt/Catoro/catoro\n'), 'catoro-desktop')
  assert.strictEqual(parseDpkgSearch('catoro-desktop:amd64: /opt/Catoro/catoro\n'), 'catoro-desktop')
  assert.strictEqual(parseDpkgSearch(''), null)
})
