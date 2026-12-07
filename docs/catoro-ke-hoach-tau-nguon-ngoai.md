# Kế hoạch: Tàu lấy đủ dữ liệu từ nguồn tra IMO (Lấy thông minh)

Tài liệu bàn giao để phiên làm việc khác làm tiếp. Viết ngày 2026-12-07, nhánh `dev`.

## 1. Bối cảnh

Màn Tàu có nút **Lấy thông minh** (tra IMO ở nguồn ngoài). API trả nhiều trường hơn form tàu có, nên dữ liệu bị bỏ. Người dùng yêu cầu:

1. Thêm đủ mọi trường API trả về vào phân hệ tàu.
2. Trường rỗng vẫn phải hiện (ô ghi "Chưa có"), **không ẩn** khối, cột hay thẻ nào.
3. Ảnh tàu tải về lưu trong Catoro, có trường "Ảnh tàu".
4. Các mục dạng danh sách (tàu chị em, lịch sử chủ / tên / cờ, giữ tàu…) phải xem được cả **trong form Thêm/Sửa tàu**, không chỉ ở trang chi tiết.

## 2. Nguồn dữ liệu

- Backend gọi nguồn qua `backend/src/services/vessel_lookup/` (provider `legacy_proxy` cho web, `cloud` cho app máy tính; cả hai trả cùng dạng `{ found, raw }`).
- Mỗi lần tra lưu nguyên bản thô vào bảng `vessel_lookup` (một dòng mỗi IMO + provider, chỉ giữ bản mới nhất). Trường mới đọc sau này vẫn lấy lại được từ bản đã lưu.
- Dạng `raw`:
  - **Phần chính:** 41 trường cố định, thiếu dữ liệu thì `null` (không bỏ trường). Catoro đã đọc hết 40 trường dữ liệu (trừ `metadata`).
  - **`metadata.shipinfo`:** 45 trường cố định, thiếu thì `null` hoặc `[]`.
  - **`metadata.hifleet_list` / `hifleet_detail`:** nguồn con thứ hai. Ở cả 3 lần tra trên máy dev đều lỗi (`_sources.hifleet_* = false`), chưa từng thấy bên trong có gì.
  - **`shipinfo.reg_parsed`:** hồ sơ đăng kiểm dạng `"Mục::Dòng": "giá trị"`; tên dòng phụ thuộc tổ chức đăng kiểm (mới thấy mẫu ABS).
- Phân nhóm từng trường (đã đọc / hiện ở thẻ / cố ý bỏ / chờ quét) nằm ở `backend/src/services/vessel_lookup/coverage.js`. **Thêm trường mới thì cập nhật nhóm ở đây.**

## 3. Đã làm (chưa phát hành)

### 3.1 Cột mới của bảng `vessel` (migration `055_vessel_lookup_fields.sql`)

Khoảng 45 cột, đều để trống được; riêng `has_scrubber` có mặc định 0. Gồm: số đăng ký quốc gia, Inmarsat, số / ký hiệu đăng kiểm, loại SOLAS, vùng hoạt động, cấp băng, nhà máy đóng, số thân tàu, mẫu thiết kế, ngày bàn giao, lên đà gần nhất / kế tiếp, B / D / mớn nước, tốc độ, TEU, TEU 14 t, container lạnh, hàng lỏng, số hầm, két, cẩu, hãng / model / vòng quay máy chính, kiểu chân vịt, chân vịt mũi, máy phụ (số, công suất, mô tả), hệ điện, scrubber, mô tả nồi hơi, giá trị ước tính, giá đóng mới, quốc tịch thuyền viên, ghi chú hoạt động, ảnh tàu (`photo_path`, `photo_mime`, `photo_source`, `photo_updated_at`).

Migration 055 được sửa nhiều lần trước khi commit (chỉ máy dev của người viết đã chạy các bản nháp). **Từ commit này trở đi không sửa 055 nữa**; cần đổi gì thì thêm `056_…`.

### 3.2 Đổi dữ liệu nguồn thành cột (`vessel_lookup/map.js`)

- Đọc cả phần chính lẫn `metadata.shipinfo`: kích thước, NT, cảng đăng ký (khớp theo tên, ưu tiên nước treo cờ), số đăng ký, tên cũ, Inmarsat (nối các số trong `comm`), chân vịt, máy phụ, TEU, tốc độ thiết kế, scrubber, cấp băng, mẫu thiết kế, két, cẩu, nồi hơi, quốc tịch thuyền viên, giá đóng mới, ghi chú ngừng hoạt động.
- Xử lý các kiểu ghi lạ đã gặp:
  - ngày "25 Jul 2007" / "02-Jul-2013" / "2022-07-25 00:00:00"
  - giá "USD 189,900,000"
  - cờ "The Kingdom of Denmark"
  - `class_status` là đường link (bỏ qua)
  - tên cũ trùng tên hiện tại (bỏ)
  - cờ emoji trước quốc tịch (bỏ)
  - đoạn nhiều dòng (giữ xuống dòng)
- Số vượt giới hạn của form thì bỏ, không đưa vào bản đề xuất.

### 3.3 Form Thêm/Sửa tàu (`VesselFormPage.jsx`, `smartFetch.js`, `fleetView.js`)

- Khối mới **Đóng tàu và lên đà**, **Hàng hoá**; các khối cũ có thêm trường. Ô ngày dùng `DateField`; form giữ chuỗi `YYYY-MM-DD`.
- Lấy thông minh điền mọi trường còn trống. Trạng thái, Nồi hơi, Lạnh, Scrubber chỉ điền khi người dùng chưa chạm vào. Form Sửa hiện bảng so sánh có cả các cờ có/không này.
- Trường **Ảnh tàu** (khối Nhận dạng) dùng `components/ds/LogoField.jsx` (đã mở rộng: `wide`, `noun`, `hint`, `accept`, `caption`, `extra`). Lấy thông minh có ảnh và tàu chưa có ảnh thì tự lấy; máy chủ tải ảnh về kho tệp khi bấm lưu tàu.
- Khối chỉ xem **Thông tin nguồn ngoài** ở cuối form: có ngay sau Lấy thông minh; form Sửa hiện bản tra gần nhất của IMO.

### 3.4 Trang chi tiết tàu (`VesselDetailPage.jsx`, `VesselSourceTab.jsx`, `sourceView.jsx`, `SourcePhoto.jsx`)

- Thẻ Tổng quan: đủ các khối mới; khối **Ảnh tàu** luôn hiện, ghi "Nguồn: VesselFinder" hoặc "Nguồn: văn phòng tải lên" (07/12: ảnh không còn nằm trong thẻ nguồn ngoài; tàu chưa có ảnh mà bản tra có ảnh thì khối này xem trước ảnh đó, nút "Lưu làm ảnh tàu"; ảnh tải lên tay có thêm nút "Thay bằng ảnh VesselFinder", `VesselPhotoBlock.jsx`); đoạn nhiều dòng giữ xuống dòng (class `fl-pre`).
- Thẻ **Thông tin nguồn ngoài** luôn hiện, kể cả tàu chưa có IMO hoặc chưa tra (khi đó có dải nhắc cách lấy). Gồm: chuyến đang chạy, tàu chị em (mở được tàu đã có trong Catoro, nút "Thêm tàu" điền sẵn), chủ tàu và quản lý, lịch sử chủ tàu, lịch sử tên và cờ, giữ tàu / trừng phạt / danh sách đen, hồ sơ đăng kiểm.
- Các khối dựng bằng `sourceSections()` (dùng chung với form), luôn đủ khối và đủ trường. `InfoList` có prop `keepEmpty` để không bỏ cột trống.
- Mã vai trò chủ tàu: 0 = Chủ tàu, 1 = Quản lý; mã khác nguồn không ghi nghĩa nên hiện "Vai trò khác".

### 3.5 Backend khác

- `GET /admin/master/vessels/:id/source`: bản tra gần nhất đã gọn (`source_info.js`, `withCatoroLinks`).
- Kết quả `GET /vessels/lookup/:imo` có thêm `photo_url` và `source`.
- Ảnh tàu, làm theo mẫu logo đối tác:
  - `GET / POST / DELETE /vessels/:id/photo` và `POST /vessels/:id/photo/from-source`
  - Tải ảnh nguồn chỉ cho `https://static.vesselfinder.net`, không theo chuyển hướng, tối đa 5 MB.
  - Ảnh cũ vào thùng rác (`trashFiles`).
  - Thư mục hồ sơ: `Tàu/<TÊN> - IMO <số>/Ảnh tàu.<đuôi>`; đổi tên hoặc IMO thì xếp lại (`file_layout.service.js`, owner_type `vessel`).
- Cảnh báo log khi một lần tra mới trả trường có dữ liệu mà Catoro chưa đọc (`coverage.unhandled`).
- Script quét chỉ đọc: `backend/scripts/vessel_lookup_coverage.js` (thêm `--json` để lấy báo cáo dạng JSON).
- App máy tính: CSP `img-src` cho phép `https://static.vesselfinder.net` (ảnh xem trước của nguồn) trong `desktop/src/main.js`.

### 3.6 Kiểm tra đã chạy

- Backend 687 test, frontend 530 test đều đạt; lint các file đã sửa sạch.
- Lint frontend còn 2 lỗi ở `public/guide/assets/guide.js`, có từ trước, không liên quan.
- Thử tay trên `localhost:5173` với IMO 9619907 (MAERSK MC-KINNEY MOLLER), 1009883 (DRAGON), 9172765:
  - Thêm tàu điền 51 trường.
  - Thẻ nguồn ngoài có 19 tàu chị em, 6 lần đổi chủ, hồ sơ đăng kiểm 97 dòng.
  - Lưu ảnh từ nguồn được.
  - Gỡ ảnh được tính là thay đổi trên thanh lưu.
  - Thẻ nguồn ngoài ở 375px không cuộn ngang.

## 4. Việc còn lại

1. **Script quét trên web chính: bỏ qua** (người dùng quyết 07/12). Đã chốt theo phỏng đoán, chưa có dữ liệu thật:
   - `shipinfo.grain`, `ore`, `ref_cap`, `cars`, `trucks`, `fuel`, `stern_thruster` vào cột mới (migration `056_vessel_lookup_pending_fields.sql`): `grain_capacity`, `ore_capacity`, `reefer_cargo_capacity`, `car_capacity`, `truck_capacity`, `fuel_capacity`, `stern_thruster`. Đều là **chữ**, giữ nguyên cách nguồn ghi (hàm `loose` trong `map.js` nhận chữ, số, danh sách, đối tượng; số 0 coi như không có). Form: khối Hàng hoá và Máy và thiết bị; trang chi tiết cùng khối.
   - Nhãn tiếng Việt cho giữ tàu / trừng phạt / danh sách đen: từ điển tên trường thường gặp (`RECORD_LABELS` trong `sourceView.jsx`); tên lạ vẫn hiện như nguồn ghi.
   - Còn mở: `hifleet_list` / `hifleet_detail` vẫn nhóm "chờ" (không đoán được nội dung, log vẫn cảnh báo khi có dữ liệu); hồ sơ đăng kiểm tổ chức khác ABS hiện chung kiểu "Mục::Dòng" nên không cần sửa trừ khi thấy dạng lạ.
   - Khi nào có báo cáo quét thật: nếu trường nào là số rõ ràng thì có thể đổi cột chữ sang số bằng migration mới.
2. ~~Kiểm khối "Thông tin nguồn ngoài" trong form ở 375px~~: xong 07/12, không cuộn ngang, chữ dài xuống dòng.
3. **Dữ liệu cũ:** các tàu đã có trước đây không tự có trường mới; người dùng phải vào Sửa tàu, bấm Lấy thông minh, rồi lưu. Có thể cân nhắc thêm việc "điền lại hàng loạt", nhưng chỉ làm khi người dùng yêu cầu.
4. **`hifleet` lỗi ở cả 3 lần tra:** có thể máy chủ trung gian (Crew Manning) đang hỏng nguồn này. Code của máy chủ đó không nằm trong repo; cần báo người dùng.
5. **Phát hành app máy tính:** chưa nâng phiên bản, chưa build. Theo `docs/catoro-quy-trinh-phat-hanh.md` và skill `phat-hanh`: việc chạm app máy tính chỉ xong khi `npm run dist:linux` thành công. Chỉ phát hành khi người dùng yêu cầu.
6. ~~Testcase thủ công và trang hướng dẫn~~: xong 07/12, `docs/catoro-testcase-tau-nguon-ngoai.md` và bài `frontend/public/guide/tau.html`.

## 5. Lưu ý cho phiên sau

- Không đọc tệp `.env`; xem `.env.example` hoặc hỏi người dùng.
- Mỗi lần tra một IMO **mới** là gọi nguồn ngoài thật, và cả hệ thống chỉ được 1 lần mỗi 2 phút. Muốn thử lại mà không gọi ra ngoài thì làm mới `fetched_at` của dòng `vessel_lookup` có sẵn trên DB **dev**.
- Control mới phải vào `components/ds/` và trang `/internal/design-system/` trước; mỗi loại control chỉ một kiểu.
- Màn web phải dùng được ở 375px; không xoá code điện thoại.
- `.claude/launch.json` ở thư mục cha (`Catoro/`) đã đổi `seasmart/` thành `catoro/` và cố định cổng 3000/5173, vì backend chỉ cho phép frontend ở cổng 5173. File này nằm ngoài repo.
- DB dev hiện có thêm tàu MAERSK MC-KINNEY MOLLER (id 23, có ảnh) và DRAGON (id 21) đã được điền các trường mới.

## Nhật ký

- 2026-12-04: thêm trường, map đủ nguồn, script quét, thẻ nguồn ngoài, ảnh tàu.
- 2026-12-07: khối nguồn ngoài trong form, trường rỗng luôn hiện; commit và đẩy lên `dev`.
- 2026-12-07 (phiên sau): kiểm form ở 375px; viết testcase thủ công và cập nhật bài hướng dẫn Tàu. Chờ báo cáo quét từ web chính.
- 2026-12-07 (tiếp): bỏ bước quét theo yêu cầu; chốt 7 trường chờ thành cột chữ (056), nhãn tiếng Việt cho giữ tàu / trừng phạt.
- 2026-12-07 (tiếp): ảnh tàu chuyển khỏi thẻ nguồn ngoài sang khối Ảnh tàu ở Tổng quan, ghi rõ nguồn (theo người dùng).
- 2026-12-07 (tiếp): chủ tàu từ nguồn: tự chọn đối tác trùng tên (index.js), lấy chủ tàu ở phần chi tiết khi phần chính trống (map.js `currentOwner`), nút "Thêm đối tác này" trong form; chip `created` đổi chữ thành "Mới thêm".
