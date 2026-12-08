-- Yêu cầu hỗ trợ gửi từ app máy tính (máy chính, ký bằng khoá máy chính). Đầu tiên: sao lưu lên Google Drive / cloud,
-- bên mình xử lý từng trường hợp. kind để sau này dùng cho loại yêu cầu khác.
CREATE TABLE support_request (
  id BIGSERIAL PRIMARY KEY,
  office_id UUID NOT NULL REFERENCES office(id),
  kind TEXT NOT NULL,
  provider TEXT,
  contact_name TEXT NOT NULL,
  contact TEXT NOT NULL,
  note TEXT,
  app_version TEXT,
  ip TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  done_at TIMESTAMPTZ
);
CREATE INDEX support_request_created_idx ON support_request (created_at DESC);
