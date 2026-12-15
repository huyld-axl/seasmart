-- Tài khoản tra cứu tàu của trang giới thiệu (LDP, repo catoro-ldp). Khách chưa đăng nhập tra 2 lượt mỗi ngày; muốn tra
-- thêm thì đăng ký bằng email (mã 6 số) hoặc Google. Tách khỏi bảng account (nhân viên dùng app): tài khoản này không vào
-- được app, không thuộc văn phòng nào. Phiên là cookie catoro_ldp ký bằng LDP_SESSION_SECRET (services/ldp_session.js),
-- API tra cứu của LDP kiểm cùng khoá đó.
CREATE TABLE ldp_user (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email CITEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT,
  google_sub TEXT UNIQUE,
  signup_method TEXT NOT NULL,                 -- email_code / google
  consent_at TIMESTAMPTZ NOT NULL,             -- đồng ý Điều khoản sử dụng và Chính sách bảo mật
  phone_asked_at TIMESTAMPTZ,                  -- đăng nhập Google: đã hỏi số điện thoại (nhập hoặc bỏ qua) một lần
  signup_ip TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ,
  last_login_method TEXT,
  disabled_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ
);

-- Mã 6 số gửi qua email: chỉ lưu băm, hạn 10 phút, sai 5 lần thì hết hiệu lực (như login_code).
-- signup: họ tên / số điện thoại / lúc đồng ý của lần đăng ký đang chờ nhập mã; NULL = mã đăng nhập.
-- usable = FALSE: email chưa có tài khoản khi bấm Đăng nhập (gửi thư hướng dẫn đăng ký, không có mã dùng được).
CREATE TABLE ldp_login_code (
  id BIGSERIAL PRIMARY KEY,
  email CITEXT NOT NULL,
  signup JSONB,
  code_hash TEXT NOT NULL,
  usable BOOLEAN NOT NULL DEFAULT TRUE,
  attempts INT NOT NULL DEFAULT 0,
  ip TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ
);
CREATE INDEX ldp_login_code_email ON ldp_login_code (email, created_at);
CREATE INDEX ldp_login_code_ip ON ldp_login_code (ip, created_at);
