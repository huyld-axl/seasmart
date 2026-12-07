-- Màn Tàu: chốt các trường "chờ quét" của nguồn tra IMO (shipinfo.grain, ore, cars, trucks, ref_cap, fuel, stern_thruster).
-- Chưa thấy dữ liệu thật nên lưu dạng chữ (giữ nguyên cách nguồn ghi, kể cả đơn vị). Chỉ thêm cột trống, không đổi dữ liệu cũ.
ALTER TABLE "vessel"
  ADD COLUMN "grain_capacity" varchar(100),
  ADD COLUMN "ore_capacity" varchar(100),
  ADD COLUMN "reefer_cargo_capacity" varchar(100),
  ADD COLUMN "car_capacity" varchar(100),
  ADD COLUMN "truck_capacity" varchar(100),
  ADD COLUMN "fuel_capacity" varchar(300),
  ADD COLUMN "stern_thruster" varchar(200);
