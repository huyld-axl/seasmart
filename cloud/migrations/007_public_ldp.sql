-- Trang giới thiệu (LDP, repo catoro-ldp ở /intro) gọi máy chủ dịch vụ qua /account/public, không cần đăng nhập.
-- public_vessel: bản lưu kết quả tra tàu theo IMO cho khách ngoài (đỡ gọi nguồn ngoài lại cho cùng IMO).
-- public_lookup: mỗi lượt tra của một khách trong ngày (giờ Việt Nam), để giới hạn 2 lượt / ngày / khách.
--   visitor = sha256 của IP kèm khoá bí mật, không lưu IP thô. Tra lại IMO đã tra trong ngày không tốn thêm lượt.
-- lead: khách để lại thông tin ở form liên hệ của LDP.
CREATE TABLE public_vessel (
  imo_number VARCHAR(7) PRIMARY KEY,
  found BOOLEAN NOT NULL,
  vessel JSONB,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public_lookup (
  id BIGSERIAL PRIMARY KEY,
  day DATE NOT NULL,
  visitor TEXT NOT NULL,
  imo_number VARCHAR(7) NOT NULL,
  charged BOOLEAN NOT NULL DEFAULT TRUE,             -- FALSE: không tìm thấy / nguồn lỗi, đã trả lại lượt
  from_source BOOLEAN NOT NULL DEFAULT FALSE,        -- lượt này có gọi nguồn ngoài (tính vào trần mỗi ngày)
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (day, visitor, imo_number)
);
CREATE INDEX public_lookup_day_idx ON public_lookup (day);

CREATE TABLE lead (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  company TEXT NOT NULL,
  contact TEXT NOT NULL,
  page TEXT,
  ip TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX lead_created_idx ON lead (created_at DESC);
CREATE INDEX lead_contact_idx ON lead (lower(regexp_replace(contact, '[\s.-]', '', 'g')), created_at DESC);
