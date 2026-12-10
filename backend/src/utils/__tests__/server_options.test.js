import { afterEach, describe, expect, it } from 'vitest'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const Fastify = require('fastify')
const rateLimit = require('@fastify/rate-limit')

// desktop_smtp đọc config.desktop lúc chạy: thay config bằng bản giả để đổi qua lại giữa bản web và app máy tính.
const fakeConfig = { desktop: false }
const configId = require.resolve('../../config')
require.cache[configId] = { id: configId, filename: configId, loaded: true, exports: fakeConfig }

const { serverOptions } = require('../server_options')
const { desktopSmtp } = require('../desktop_smtp')

const NGINX = '172.18.0.5'
const SMTP = Buffer.from(JSON.stringify({ host: 'smtp.example.com', port: 587, user: 'u', password: 'p' })).toString('base64')

let app
async function build(desktop) {
  fakeConfig.desktop = desktop
  app = Fastify({ ...serverOptions({ desktop }), logger: false })
  await app.register(rateLimit, { global: false })
  app.get('/ip', async (request) => ({ ip: request.ip, smtp: desktopSmtp(request) !== null }))
  app.post('/login', { config: { rateLimit: { max: 1, timeWindow: '1 minute' } } }, async () => ({ ok: true }))
  await app.ready()
}
afterEach(async () => app?.close())

// Như nginx của frontend: nối IP nó thấy (gateway Docker) vào X-Forwarded-For mà proxy ngoài cùng (Traefik / Caddy) đã ghi.
const viaNginx = (client) => ({ remoteAddress: NGINX, headers: { 'x-forwarded-for': `${client}, 172.18.0.1` } })

describe('bản web, sau nginx của frontend', () => {
  it('request.ip là IP khách, không phải IP container nginx', async () => {
    await build(false)
    const response = await app.inject({ url: '/ip', ...viaNginx('203.0.113.7') })
    expect(response.json().ip).toBe('203.0.113.7')
  })

  it('rate limit tính riêng từng khách dù cùng đi qua một nginx', async () => {
    await build(false)
    const login = (client) => app.inject({ method: 'POST', url: '/login', ...viaNginx(client) })
    expect((await login('203.0.113.7')).statusCode).toBe(200)
    expect((await login('198.51.100.20')).statusCode).toBe(200)
    expect((await login('203.0.113.7')).statusCode).toBe(429)
  })

  it('kết nối thẳng từ IP công khai không đổi được IP bằng X-Forwarded-For', async () => {
    await build(false)
    const response = await app.inject({ url: '/ip', remoteAddress: '198.51.100.9', headers: { 'x-forwarded-for': '127.0.0.1' } })
    expect(response.json().ip).toBe('198.51.100.9')
  })
})

describe('app máy tính', () => {
  it('không tin proxy, giữ log mức warn', () => {
    expect(serverOptions({ desktop: true })).toEqual({ logger: { level: 'warn' }, trustProxy: false })
  })

  it('máy trong LAN gửi X-Forwarded-For: 127.0.0.1 vẫn là IP LAN, không lấy được SMTP của máy này', async () => {
    await build(true)
    const response = await app.inject({
      url: '/ip',
      remoteAddress: '192.168.1.20',
      headers: { 'x-forwarded-for': '127.0.0.1', 'x-mcah-smtp': SMTP },
    })
    expect(response.json()).toEqual({ ip: '192.168.1.20', smtp: false })
  })

  it('yêu cầu từ chính máy này vẫn nhận SMTP', async () => {
    await build(true)
    const response = await app.inject({ url: '/ip', remoteAddress: '127.0.0.1', headers: { 'x-mcah-smtp': SMTP } })
    expect(response.json()).toEqual({ ip: '127.0.0.1', smtp: true })
  })
})
