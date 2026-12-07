# Catoro — Testcase chạy tay: Tàu lấy đủ dữ liệu từ nguồn ngoài

- Kế hoạch: `docs/catoro-ke-hoach-tau-nguon-ngoai.md`. Hướng dẫn người dùng: `frontend/public/guide/tau.html`.
- Chạy trên app dev (web, 1440px) trừ nhóm F (375px) và nhóm G (app máy tính). Cột Kết quả ghi: Đạt / Không đạt (kèm mô tả) / Chưa thử.

## Lần chạy 07/12/2026

Tự động: backend 687 test, frontend 530 test (commit 4c93ba5). Trên app dev 375px, DB trống, bản tra IMO 9619907 dựng tay trong `vessel_lookup` (không gọi nguồn thật): khối Thông tin nguồn ngoài trong form thêm tàu. Ca còn "Chưa thử" cần người làm.

## Chuẩn bị

- Máy chủ đã cấu hình Lấy thông minh (`VESSEL_LOOKUP_PROVIDER`). Mỗi IMO **mới** là một lần gọi nguồn thật, cả hệ thống 1 lần mỗi 2 phút; muốn thử lại không gọi ra ngoài thì dùng IMO đã tra.
- IMO mẫu: **9619907** (MAERSK MC-KINNEY MOLLER, có ảnh, 19 tàu chị em, hồ sơ đăng kiểm ABS), **1009883** (DRAGON), **9172765**.
- Tài khoản **MG** có `vessel.create`, `vessel.update`; tài khoản **XEM** chỉ có `vessel.view`.
- Một tàu **CŨ** thêm trước bản này, có IMO, chưa có ảnh.

## A. Thêm tàu bằng Lấy thông minh

| # | Bước | Kết quả đúng | Kết quả |
|---|---|---|---|
| A1 | Thêm tàu, nhập IMO 9619907, bấm Lấy thông minh | Thông báo "Đã lấy thêm N trường…"; các ô mới (số đăng ký, Inmarsat, TEU, tốc độ, scrubber, cấp băng, mẫu thiết kế, nhà máy đóng…) có giá trị và chip "Thông minh" | Đạt trên DB dev 04/12 (51 trường) |
| A2 | Tiếp A1: xem khối Đóng tàu và lên đà, Hàng hoá | Đủ khối, ô ngày đúng dạng; ô nguồn không có vẫn hiện, để trống | Chưa thử |
| A3 | Gõ tay Tên tàu trước rồi mới Lấy thông minh | Tên tàu giữ giá trị gõ tay | Chưa thử |
| A4 | Bật Nồi hơi bằng tay, rồi Lấy thông minh với tàu nguồn ghi không có nồi hơi | Nồi hơi giữ trạng thái đã bật | Chưa thử |
| A5 | Tiếp A1: ô Ảnh tàu | Hiện ảnh của nguồn, chú thích "Ảnh của VesselFinder… Được tải về Catoro khi bấm lưu" | Chưa thử |
| A6 | Bấm Thêm tàu | Sang trang chi tiết; thẻ Tổng quan có ảnh; tệp `Tàu/<TÊN> - IMO 9619907/Ảnh tàu.<đuôi>` có trong thư mục hồ sơ | Chưa thử phần thư mục hồ sơ |
| A7 | Lấy thông minh lần hai cùng IMO trong 2 phút | Dùng bản đã lưu, không báo phải chờ | Chưa thử |
| A8 | Lấy thông minh IMO khác ngay sau A7 | Ô IMO báo phải chờ hết 2 phút; nút tắt | Chưa thử |
| A9 | Lấy thông minh IMO nguồn không có | Dải vàng "Nguồn bên ngoài không có tàu IMO …"; nhập tay được | Chưa thử |
| A11 | Lấy thông minh tàu nguồn có sức chở hạt, quặng, ô tô, nhiên liệu, chân vịt đuôi | Các ô Sức chở hạt / quặng / hàng lạnh / ô tô / xe tải, Dung tích nhiên liệu (mỗi loại một dòng), Chân vịt đuôi điền đúng chữ của nguồn; lưu xong trang chi tiết hiện đủ | Đạt (app dev 07/12, bản tra dựng tay; 1440px và 375px) |
| A12 | Lấy thông minh, nguồn ghi chủ tàu trùng tên đúng một đối tác (tên hoặc tên tiếng Anh, không phân biệt hoa thường) | Ô Chủ tàu tự chọn đối tác đó, chip "Thông minh" | Đạt (app dev 07/12, 375px) |
| A13 | Nguồn ghi chủ tàu chưa có trong Đối tác | Gợi ý "Nguồn ghi chủ tàu: …" và nút Thêm đối tác này; bấm thì tạo đối tác chỉ có tên và chọn luôn, chip "Mới thêm" | Đạt (app dev 07/12, 375px) |
| A14 | Phần chính của nguồn không ghi chủ tàu, phần chi tiết có | Lấy chủ tàu hiện tại (vai trò Chủ tàu) ở phần chi tiết | Đạt (test tự động) |
| A10 | "Lưu & thêm tàu khác" sau A1 | Lưu xong form về trống, khối Thông tin nguồn ngoài về trạng thái nhắc nhập IMO | Chưa thử |

## B. Sửa tàu

| # | Bước | Kết quả đúng | Kết quả |
|---|---|---|---|
| B1 | Mở Sửa tàu CŨ, bấm Lấy thông minh | Bảng so sánh có các trường mới và các cờ có / không (Nồi hơi, Lạnh, Scrubber) | Chưa thử |
| B2 | Chọn vài dòng, áp dụng | Ô đổi có viền nhấn và chip "Đã sửa"; thanh lưu đếm đúng số thay đổi | Chưa thử |
| B3 | Tàu CŨ chưa có ảnh: sau B1 | Ô Ảnh tàu lấy ảnh nguồn, thông báo "Đã lấy ảnh tàu từ nguồn ngoài" | Chưa thử |
| B4 | Tàu đã có ảnh, Lấy thông minh | Ảnh đang có giữ nguyên | Chưa thử |
| B5 | Gỡ ảnh tàu | Thanh lưu tính là một thay đổi; lưu xong ảnh cũ vào thùng rác (`file_trash`), không mất khỏi ổ đĩa ngay | Đạt phần thanh lưu (app dev, ghi trong kế hoạch) |
| B6 | Tải ảnh lên tay (JPG / PNG), lưu | Ảnh mới hiện; ảnh cũ vào thùng rác | Chưa thử |
| B7 | Đổi tên tàu hoặc IMO, lưu | Thư mục hồ sơ đổi theo `Tàu/<TÊN MỚI> - IMO <số>`, ảnh đi theo | Chưa thử |
| B8 | Mở Sửa tàu đã tra trước đó, không bấm gì | Khối Thông tin nguồn ngoài hiện bản tra gần nhất, ghi giờ lấy | Chưa thử |

## C. Trang chi tiết tàu

| # | Bước | Kết quả đúng | Kết quả |
|---|---|---|---|
| C1 | Tab Tổng quan của tàu ở A6 | Đủ khối mới; khối Ảnh tàu luôn hiện; ghi chú nhiều dòng giữ xuống dòng | Chưa thử |
| C2 | Tab Thông tin nguồn ngoài | Không có khối ảnh. Chuyến đang chạy, Tàu chị em, Chủ tàu và quản lý, Lịch sử chủ tàu, Lịch sử tên và cờ, Giữ tàu / trừng phạt / danh sách đen, Hồ sơ đăng kiểm | Đạt trên DB dev 04/12 (19 tàu chị em, 6 lần đổi chủ, 97 dòng đăng kiểm) |
| C3 | Tàu chưa có IMO, mở tab Thông tin nguồn ngoài | Tab vẫn hiện, đủ khối ghi "Chưa có", có dải nhắc cách lấy | Chưa thử |
| C4 | Tàu chị em đã có trong Catoro | Dòng "Trong Catoro" có link Mở tàu, mở đúng tàu | Chưa thử |
| C5 | Tàu chị em chưa có, bấm Thêm tàu | Form thêm mở với Tên, IMO, MMSI điền sẵn | Chưa thử |
| C6 | Tàu chưa có ảnh, đã tra IMO có ảnh: khối Ảnh tàu ở Tổng quan | Xem trước ảnh, ghi "Nguồn: VesselFinder (chưa lưu vào tàu)", nút Lưu làm ảnh tàu; bấm thì ảnh lưu vào tàu, ghi "Nguồn: VesselFinder" | Đạt phần xem trước (app dev 07/12, 375px); chưa thử bấm lưu sau khi đổi chỗ |
| C6b | Tàu có ảnh tải lên tay, bản tra có ảnh | Ghi "Nguồn: văn phòng tải lên", nút Thay bằng ảnh VesselFinder hỏi xác nhận trước khi thay | Chưa thử |
| C7 | XEM mở trang tàu | Xem được; không có nút Lưu làm ảnh tàu, Thêm tàu | Chưa thử |
| C9 | Tàu có ghi nhận giữ tàu / trừng phạt | Tên trường thường gặp hiện tiếng Việt (Cảng, Ngày, Số khiếm khuyết…); tên lạ giữ như nguồn | Đạt phần nhãn (test tự động); chưa thấy dữ liệu thật |
| C8 | XEM gọi `POST /vessels/:id/photo/from-source` | 403 | Chưa thử |

## D. Ràng buộc ảnh từ nguồn (máy chủ)

| # | Bước | Kết quả đúng | Kết quả |
|---|---|---|---|
| D1 | Gọi from-source với link không phải `https://static.vesselfinder.net` | Từ chối, không tải | Đạt (test tự động) |
| D2 | Link trả chuyển hướng | Không theo chuyển hướng, báo lỗi | Đạt (test tự động) |
| D3 | Ảnh trên 5 MB | Từ chối | Đạt (test tự động) |

## E. Script quét và cảnh báo trường mới

| # | Bước | Kết quả đúng | Kết quả |
|---|---|---|---|
| E1 | `node scripts/vessel_lookup_coverage.js` trong backend web chính | In số lần tra, trường cần chú ý (chưa biết / chờ quét có dữ liệu), trường chưa từng có dữ liệu, nguồn con, các mục hồ sơ đăng kiểm theo tổ chức | Chưa thử trên web chính |
| E2 | Thêm `--json` | Cùng nội dung, dạng JSON | Chưa thử |
| E3 | Tra một IMO mà nguồn trả trường Catoro chưa đọc | Log backend có cảnh báo `coverage.unhandled` kèm tên trường | Đạt phần nhận ra trường chưa đọc (test tự động); chưa xem log thật |

## F. Màn hẹp 375px

| # | Bước | Kết quả đúng | Kết quả |
|---|---|---|---|
| F1 | Form thêm tàu sau Lấy thông minh, cuộn tới khối Thông tin nguồn ngoài | Không cuộn ngang; mỗi mục danh sách là một thẻ, tên dài xuống dòng; thanh lưu dính đáy không che nội dung cuối | Đạt (app dev 07/12, IMO 9619907, tên tàu chị em và giá trị đăng kiểm dài) |
| F2 | Tab Thông tin nguồn ngoài của trang chi tiết | Như F1 | Đạt (app dev 07/12, ghi trong kế hoạch) |
| F3 | Ô Ảnh tàu trong form | Ảnh co theo bề ngang, nút không rớt hàng lẻ | Chưa thử |

## G. App máy tính

| # | Bước | Kết quả đúng | Kết quả |
|---|---|---|---|
| G1 | Lấy thông minh trên app máy tính (provider `cloud`) | Như A1 | Chưa thử |
| G2 | Ảnh xem trước của nguồn trong form | Hiện được (CSP cho phép `static.vesselfinder.net`) | Chưa thử |
| G3 | Máy không có mạng, bấm Lấy thông minh | Báo "Cần kết nối internet để tra tàu theo IMO" | Chưa thử |
