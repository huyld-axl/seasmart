// Thư hệ thống của bên mình (mã đăng nhập, báo chuyển máy chính). SMTP_HOST trống (máy dev) thì in thư ra log.
const nodemailer = require('nodemailer')
const config = require('../config')

let transport = null
const sent = []

async function send({ to, subject, text }) {
  const smtp = config.smtp
  if (!smtp.host) {
    sent.push({ to, subject, text })
    console.log(`[THƯ] Tới: ${to}\n[THƯ] Tiêu đề: ${subject}\n${text}\n[THƯ] ---`)
    return
  }
  // Cùng cách nối như backend/src/services/email.service.js: useSsl = TLS ngay (465), useTls = STARTTLS (587).
  if (!transport) {
    transport = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.useSsl,
      requireTLS: !smtp.useSsl && smtp.useTls,
      auth: smtp.username ? { user: smtp.username, pass: smtp.password } : undefined,
    })
  }
  await transport.sendMail({ from: { name: smtp.fromName, address: smtp.fromEmail }, to, subject, text })
}

const mailer = {
  send,
  sent, // chỉ để test đọc thư đã "gửi" khi chạy không SMTP
  // Không có liên kết: chỉ mã, để thư không giống thư lừa đảo và không ai bấm nhầm.
  loginCode: (to, code) =>
    send({ to, subject: `Mã đăng nhập Catoro: ${code}`, text: `Mã đăng nhập Catoro của bạn: ${code}\n\nMã có hạn 10 phút. Không phải bạn đang đăng nhập thì bỏ qua thư này.` }),
  // Tài khoản tra cứu tàu của trang giới thiệu (services/ldp_users.js).
  ldpCode: (to, code) =>
    send({ to, subject: `Mã xác nhận Catoro: ${code}`, text: `Mã xác nhận tra cứu tàu Catoro của anh chị: ${code}\n\nMã có hạn 10 phút. Không phải anh chị vừa đăng ký hoặc đăng nhập thì bỏ qua thư này.` }),
  ldpNoAccount: (to) =>
    send({
      to,
      subject: 'Email này chưa đăng ký tra cứu tàu Catoro',
      text: `Có người vừa đăng nhập tra cứu tàu Catoro bằng email này, nhưng email chưa có tài khoản.\n\nĐể tra thêm, anh chị mở trang Tra cứu tàu trên ${new URL(config.publicUrl).host}, bấm Đăng ký miễn phí rồi điền họ tên và email. Không phải anh chị thì bỏ qua thư này.`,
    }),
}

module.exports = mailer
