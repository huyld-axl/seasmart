// Tuỳ chọn tạo Fastify (server.js), tách ra để test.
//
// Bản web chạy sau nginx của frontend (và Traefik / Caddy phía trước): không tin proxy thì request.ip là IP container
// nginx, mọi người dùng chung một hạn mức rate limit (đăng nhập 5 lần / phút cho cả hệ thống). Tin các proxy ở dải IP
// nội bộ như máy chủ dịch vụ (cloud/server.js) để request.ip là IP khách do proxy ngoài cùng ghi vào X-Forwarded-For.
//
// App máy tính không tin proxy: máy trong LAN có IP nội bộ, tin thì máy đó gửi X-Forwarded-For: 127.0.0.1 là thành
// "yêu cầu từ chính máy này" (utils/desktop_smtp.js).
function serverOptions(config) {
  return {
    // App máy tính: không ghi log từng request (đường dẫn có thể chứa tên, số giấy tờ trong ô tìm kiếm).
    logger: config.desktop ? { level: 'warn' } : true,
    trustProxy: config.desktop ? false : 'loopback, linklocal, uniquelocal',
  }
}

module.exports = { serverOptions }
