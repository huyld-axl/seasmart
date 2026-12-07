-- Tra tàu công khai của trang giới thiệu chuyển sang API riêng của LDP (catoro-ldp: api/), máy chủ dịch vụ chỉ giữ form
-- liên hệ (bảng lead). Bỏ hai bảng của 007 dùng cho tra tàu.
DROP TABLE IF EXISTS public_lookup;
DROP TABLE IF EXISTS public_vessel;
