// Bản mới không bật hộp thoại khi app tự kiểm: chỉ ghi nhận để giao diện hiện mục "Có bản cập nhật" (updater.js).
require('./fake-electron')
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const http = require('http')
const crypto = require('crypto')
const electron = require('electron')
const { canonical } = require('../src/manifest')

const keyFile = path.join(__dirname, '../dist/stage/release-public-key.pem')

test('tự kiểm: có bản mới thì báo sự kiện, không hỏi; bấm "Kiểm tra bản mới" thì vẫn hỏi', async (t) => {
  if (fs.existsSync(keyFile)) return t.skip('máy này đã có khoá phát hành thật trong dist/stage')
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519')
  fs.mkdirSync(path.dirname(keyFile), { recursive: true })
  fs.writeFileSync(keyFile, publicKey.export({ type: 'spki', format: 'pem' }))
  t.after(() => fs.rmSync(keyFile, { force: true }))

  const PLATFORM = process.platform === 'win32' ? 'win' : process.platform === 'darwin' ? `mac-${process.arch}` : 'linux'
  let version = '9.9.9'
  const manifest = () => {
    const signed = { version, files: { [PLATFORM]: { name: 'catoro.deb', sha256: 'a'.repeat(64), size: 5 * 1024 * 1024 } }, notes: '- Sửa lỗi' }
    return { ...signed, signature: crypto.sign(null, Buffer.from(canonical(signed)), privateKey).toString('base64') }
  }
  const server = http.createServer((_req, res) => res.end(JSON.stringify(manifest())))
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  t.after(() => server.close())
  process.env.CATORO_UPDATE_URL = `http://127.0.0.1:${server.address().port}`

  const asked = []
  electron.dialog = {
    showMessageBox: async (_w, opts) => {
      asked.push(opts)
      return { response: 1 }
    },
    showErrorBox: (title, message) => asked.push({ title, message }),
  }
  const updater = require('../src/updater')
  const seen = []
  updater.events.on('available', (info) => seen.push(info))

  assert.equal(await updater.runUpdate(null, { quiet: true }), false)
  assert.equal(asked.length, 0, 'tự kiểm không được bật hộp thoại')
  assert.equal(seen.length, 1)
  assert.equal(seen[0].version, '9.9.9')
  assert.deepEqual(updater.availableInfo(), seen[0])

  // Kiểm lại cùng bản: không báo lại.
  await updater.runUpdate(null, { quiet: true })
  assert.equal(seen.length, 1)

  // Người dùng tự bấm "Kiểm tra bản mới": hỏi như trước (chọn Để sau).
  await updater.runUpdate(null, {})
  assert.equal(asked.length, 1)
  assert.match(asked[0].message, /Catoro 9\.9\.9/)

  // Máy đã lên bản mới nhất: mục biến mất.
  version = '0.0.0'
  await updater.runUpdate(null, { quiet: true })
  assert.equal(updater.availableInfo(), null)
  assert.equal(seen.at(-1), null)
})
