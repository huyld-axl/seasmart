# Catoro — Testcase chạy tay: dùng dữ liệu cũ trên máy mới

- Kế hoạch: `docs/catoro-ke-hoach-du-lieu-cu-may-moi.md`. Wireframe: `docs/design/wireframes/du-lieu-cu-may-moi.html`.
- Chạy trên bản đã đóng gói và cài thật, máy chủ dịch vụ thử (stg). Cột Ubuntu / Windows ghi: Đạt / Không đạt (kèm mô tả) / Chờ máy.
- Mã ca N0–N7 theo mục 2 của kế hoạch.

## Chuẩn bị

- **Máy A:** máy chính đang chạy của văn phòng "VP Thử 1" (quản trị Q1, nhân viên NV1), vài chục thuyền viên đủ giấy tờ, ảnh, thư mục hồ sơ; một máy nhân viên đã ghép.
- **Máy B:** máy thứ hai để cài lại app và khôi phục. Máy C (tuỳ chọn): máy trống hẳn.
- USB có thư mục `Catoro - Sao lưu` với ít nhất hai bản sao lưu của VP Thử 1 (một bản tạo bằng app cũ hơn một migration), một bản của văn phòng khác, một tệp `.zip` cắt cụt.
- Trên trang quản trị Axalize: "VP Thử 2" đã có máy chính (quản trị Q2), "VP Thử 3" chưa có máy chính (quản trị Q3), một tài khoản T0 chưa thuộc văn phòng nào.
- Cách tạo "máy còn dữ liệu cũ": trên máy B cài app, cài máy chính cho văn phòng cần thử, nhập vài hồ sơ, rồi Cài đặt → Gỡ Catoro (giữ dữ liệu) và cài lại.

## Nhận ra tình huống và màn Nối dữ liệu

| # | Bước | Kết quả đúng | Ubuntu | Windows |
|---|---|---|---|---|
| L1 | N0: máy A gỡ app (giữ dữ liệu), cài lại, Q1 đăng nhập | Vào app thẳng, không hỏi gì, dữ liệu đủ | Chưa thử | Chờ máy |
| L2 | N1: máy B còn dữ liệu VP Thử 1 cũ (A vẫn là máy chính, đang mở), Q1 đăng nhập trên B | Màn "Máy này còn dữ liệu của VP Thử 1": thẻ trái đúng số thuyền viên và ngày ghi cuối; thẻ phải tên máy A, "liên lạc lần cuối" vài phút, dải cảnh báo "đang hoạt động"; nút chính "Chuyển máy chính sang máy này" | Chưa thử | Chờ máy |
| L3 | Như L2 nhưng máy A tắt quá 24 giờ | Không có dải cảnh báo; thẻ phải ghi "Không hoạt động" | Chưa thử | Chờ máy |
| L4 | N3: như L2 nhưng NV1 đăng nhập | Không có nút chuyển; câu "Nhờ Q1 đăng nhập trên máy này"; nút "Bắt đầu lại như máy mới" | Chưa thử | Chờ máy |
| L5 | N2: Axalize gỡ máy chính của VP Thử 1 (văn phòng thành "Chờ cài máy chính"), Q1 đăng nhập trên B | Nút chính "Dùng máy này làm máy chính", bấm là xong, không bắt đăng nhập lại | Chưa thử | Chờ máy |
| L6 | N5: máy B còn dữ liệu VP Thử 1, Q2 (VP Thử 2, đã có máy chính) đăng nhập | "Không nối được", nêu đúng hai tên văn phòng; không có nút nối | Chưa thử | Chờ máy |
| L7 | N6: máy B còn dữ liệu VP Thử 1, T0 đăng nhập | "Tài khoản chưa thuộc văn phòng nào", nút "Gửi yêu cầu cho Catoro" | Chưa thử | Chờ máy |
| L8 | N7: Axalize khoá VP Thử 1, Q1 đăng nhập trên B | Báo văn phòng bị khoá như hiện nay, không có lựa chọn nối hay bắt đầu lại | Chưa thử | Chờ máy |
| L9 | Ở màn Nối dữ liệu bấm "Đăng nhập tài khoản khác", đăng nhập bằng tài khoản khác | Màn tính lại theo tài khoản mới (vd. L4 → L2) | Chưa thử | Chờ máy |
| L10 | Ở màn Nối dữ liệu tắt app, mở lại | Hỏi đăng nhập hoặc về lại đúng màn Nối dữ liệu; không vào app, không đổi gì | Chưa thử | Chờ máy |

## Chuyển máy chính sang máy này (N1)

| # | Bước | Kết quả đúng | Ubuntu | Windows |
|---|---|---|---|---|
| M1 | Từ L2 bấm "Chuyển máy chính sang máy này" | Hộp xác nhận đủ bốn ý (máy A ngừng, dữ liệu trên B, máy nhân viên ghép lại, thư báo quản trị) | Chưa thử | Chờ máy |
| M2 | Bấm "Đăng nhập lại để chuyển", đăng nhập trên trình duyệt | Bốn bước chạy xong, vào app trên B với dữ liệu của B; mọi quản trị nhận thư "đã chuyển sang máy chính mới" | Chưa thử | Chờ máy |
| M3 | Máy A đang mở trong lúc M2 | Trong 15 phút máy A hiện "Văn phòng đã chuyển sang máy chính khác", có nút "Bắt đầu lại như máy mới"; máy nhân viên không nối vào A được | Chưa thử | Chờ máy |
| M4 | Máy nhân viên đã ghép với A, mở Catoro sau M2 | Phải ghép lại; tìm thấy B và ghép được | Chưa thử | Chờ máy |
| M5 | Trước M2, Axalize gỡ NV1 khỏi VP Thử 1; sau M2 NV1 đăng nhập trên máy nhân viên | NV1 bị từ chối (đối chiếu thành viên khi chuyển) | Chưa thử | Chờ máy |
| M6 | Rút mạng rồi bấm "Đăng nhập lại để chuyển" (hoặc mất mạng sau khi đăng nhập) | "Chưa chuyển được … KETOAN-PC vẫn là máy chính"; máy A vẫn chạy bình thường; Thử lại có mạng thì chuyển được | Chưa thử | Chờ máy |
| M7 | Mở hộp xác nhận, chờ hơn 10 phút rồi mới đăng nhập lại | Vẫn chuyển được (lần đăng nhập lại mới là mốc), không báo lỗi khó hiểu | Chưa thử | Chờ máy |
| M8 | Tắt điện máy B ngay sau khi máy chủ đã nhận B (giữa bước 3 và 4) | Mở lại B: tự làm nốt, vào app; không hỏi chuyển lại; máy A vẫn bị ngừng | Chưa thử | Chờ máy |

## Nhận dữ liệu vào văn phòng mới (N4)

| # | Bước | Kết quả đúng | Ubuntu | Windows |
|---|---|---|---|---|
| A1 | Máy B còn dữ liệu VP Thử 1; Axalize bật "Cho nhận dữ liệu văn phòng cũ = VP Thử 1" cho VP Thử 3; Q3 đăng nhập | Màn N4 ghi đúng hai tên; nút "Đưa dữ liệu vào VP Thử 3" | Chưa thử | Chờ máy |
| A2 | Như A1 nhưng Axalize chưa bật | Màn giống N5, nút chính "Gửi yêu cầu cho Catoro", câu "Cần Catoro xác nhận" | Chưa thử | Chờ máy |
| A3 | Từ A1 bấm nhận, đăng nhập lại | Vào app với đủ dữ liệu; Cài đặt → Văn phòng ghi VP Thử 3; trang quản trị Axalize: VP Thử 3 "Đang dùng", nhật ký có "Nhận dữ liệu văn phòng cũ" | Chưa thử | Chờ máy |
| A4 | Sau A3, người dùng cũ (email có trong dữ liệu) đăng nhập trên máy nhân viên mới ghép | Vào được, đúng vai trò cũ; người có email đã thuộc văn phòng khác hiện trong danh sách "Chưa thêm được" ở trang Tài khoản | Chưa thử | Chờ máy |
| A5 | Sau A3, quản trị khác của VP Thử 3 thử nhận dữ liệu của một máy khác cũng còn dữ liệu VP Thử 1 | Không được (cho phép đã dùng một lần; VP Thử 3 đã có máy chính) | Chưa thử | Chờ máy |
| A6 | **Ca thật 11/12:** dữ liệu tạo trên máy chủ thử, app trỏ máy chủ chính thức, T0 đăng nhập → gửi yêu cầu → Axalize tạo văn phòng cho T0 + cho nhận dữ liệu → T0 mở lại app | Đi trọn N6 → N4 → vào app với dữ liệu cũ | Chưa thử | Chờ máy |

## Bắt đầu lại như máy mới

| # | Bước | Kết quả đúng | Ubuntu | Windows |
|---|---|---|---|---|
| S1 | Từ N3 / N5 / N6 bấm "Bắt đầu lại như máy mới" | Hộp xác nhận ghi "không bị xoá" và đúng hai chỗ cất | Chưa thử | Chờ máy |
| S2 | Bấm "Bắt đầu lại" | Không bắt đăng nhập lại; vào màn Lần đầu đúng theo tài khoản (cài máy chính / ghép máy nhân viên / chưa thuộc văn phòng) | Chưa thử | Chờ máy |
| S3 | Mở thư mục dữ liệu và Tài liệu sau S2 | Có `Dữ liệu đã cất/<ngày> <văn phòng>/` đủ `pgdata`, `uploads`…; thư mục hồ sơ đổi tên "(đã cất …)", tệp mở được | Chưa thử | Chờ máy |
| S4 | Tắt điện máy giữa lúc cất | Mở lại: hoặc đã cất xong và vào màn Lần đầu, hoặc trả về như trước khi bấm; không có máy nửa cũ nửa mới | Chưa thử | Chờ máy |
| S5 | Cài đặt → Dữ liệu cũ đã cất (quản trị) | Thấy dòng vừa cất, đúng văn phòng, ngày, cỡ; nhân viên không thấy thẻ này | Chưa thử | Chờ máy |
| S6 | Bấm "Tạo tệp sao lưu" ở dòng đã cất, rồi khôi phục tệp đó trên máy C | Tệp `.zip` tạo được; máy C khôi phục ra đúng dữ liệu đã cất | Chưa thử | Chờ máy |
| S7 | ⋯ → Xoá, gõ sai tên rồi đúng tên | Gõ sai không cho xoá; đúng thì dòng biến mất, dữ liệu vào thùng rác (còn 180 ngày) | Chưa thử | Chờ máy |
| S8 | Máy cũ ở W10 (đã bị thay) bấm "Bắt đầu lại như máy mới" | Như S2: vào màn Lần đầu, ghép làm máy nhân viên được | Chưa thử | Chờ máy |

## Khôi phục bản sao lưu trong app

| # | Bước | Kết quả đúng | Ubuntu | Windows |
|---|---|---|---|---|
| R1 | Máy C trống, Q1 đăng nhập (VP Thử 1 có máy chính A) | Màn "Máy này dùng để làm gì?", chọn sẵn "Máy nhân viên" | Chưa thử | Chờ máy |
| R2 | NV1 đăng nhập trên máy trống | Vào thẳng ghép máy nhân viên như hiện nay | Chưa thử | Chờ máy |
| R3 | R1 → "Máy chính mới, thay …" với USB đã cắm | Liệt kê bản sao lưu trên USB mới nhất trước; bản văn phòng khác có nhãn "Văn phòng khác" | Chưa thử | Chờ máy |
| R4 | Không cắm USB | "Chưa thấy bản sao lưu nào", cắm USB rồi Tìm lại thì thấy; Chọn tệp… mở được hộp chọn | Chưa thử | Chờ máy |
| R5 | Chọn bản mới nhất → xem trước | Đúng văn phòng, ngày, số thuyền viên / tệp, cỡ; bốn dòng kiểm ✓ | Chưa thử | Chờ máy |
| R6 | Chọn bản tạo bằng app cũ hơn một migration | Dòng kiểm "sẽ được nâng lên bản …"; khôi phục xong dữ liệu đủ, dùng được | Chưa thử | Chờ máy |
| R7 | Chọn bản tạo bằng app mới hơn bản đang cài | Dòng kiểm ✕ "Cập nhật Catoro rồi khôi phục lại", nút Khôi phục mờ | Chưa thử | Chờ máy |
| R8 | Chọn tệp `.zip` cắt cụt / tệp zip bất kỳ | Dòng kiểm ✕ "không phải bản sao lưu Catoro hoặc đã hỏng", máy không đổi gì | Chưa thử | Chờ máy |
| R9 | Ổ đĩa còn ít chỗ hơn cần | Dòng kiểm ✕ nói cần bao nhiêu, còn bao nhiêu | Chưa thử | Chờ máy |
| R10 | Chọn bản của văn phòng khác | Ngay ở màn xem trước báo như N5 (hoặc N4 nếu được phép), không cho khôi phục khi không nối được | Chưa thử | Chờ máy |
| R11 | Bấm Khôi phục | Bốn bước có tiến độ, bước chép hồ sơ có số tệp; xong chuyển thẳng sang màn Nối dữ liệu ca N1 với "Vừa khôi phục từ bản sao lưu ngày …" | Chưa thử | Chờ máy |
| R12 | Rút USB giữa bước chép hồ sơ | Báo lỗi rõ; máy về như trước khi khôi phục; Thử lại được | Chưa thử | Chờ máy |
| R13 | Tắt app giữa lúc nạp dữ liệu, mở lại | Dọn dở dang, máy về trống, màn Lần đầu | Chưa thử | Chờ máy |
| R14 | Sau R11 chuyển máy chính (như M2); mở thử ảnh, PDF, thư mục hồ sơ của vài thuyền viên | Mở được hết; thư mục hồ sơ đúng cấu trúc | Chưa thử | Chờ máy |
| R15 | Bản sao lưu tạo trên Windows, khôi phục trên Ubuntu (và ngược lại) | Như R14 | Chờ máy | Chờ máy |
| R16 | Ở màn N1 bấm "Dùng bản sao lưu mới hơn" | Cất dữ liệu đang có (như S3) rồi vào W2; khôi phục xong về màn N1 | Chưa thử | Chờ máy |
| R17 | Hỗ trợ Catoro chạy `--restore` bằng lệnh trên máy trống, rồi Q1 đăng nhập | Ra màn N1 để xác nhận (không còn tự chuyển máy chính âm thầm) | Chưa thử | Chờ máy |

## Gửi yêu cầu cho Catoro

| # | Bước | Kết quả đúng | Ubuntu | Windows |
|---|---|---|---|---|
| Y1 | Từ N6 bấm "Gửi yêu cầu cho Catoro", điền người liên hệ + số điện thoại | Màn ghi "Đã gửi lúc …"; hỗ trợ Catoro nhận thư có email, tên + mã văn phòng trong dữ liệu, số hồ sơ, ngày ghi cuối; trang quản trị có dòng "Nối dữ liệu cũ" | Chưa thử | Chờ máy |
| Y2 | Gửi lần thứ 4 trong ngày | Báo đã gửi đủ trong ngày, không gửi thêm thư | Chưa thử | Chờ máy |
| Y3 | Số điện thoại sai dạng | Lỗi dưới ô, không gửi | Chưa thử | Chờ máy |
