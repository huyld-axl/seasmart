# Catoro — Kế hoạch dùng dữ liệu cũ trên máy mới (nối dữ liệu sao lưu với tài khoản)

- **Ngày lập:** 2026-12-11
- **Trạng thái:** chờ duyệt. Cần chốt Q-N1 (đã hỏi bằng thẻ chọn trong thread), Q-N2, Q-N3, Q-N4 ở mục 3.3. Chưa viết code.
- **Liên quan:** `docs/catoro-ke-hoach-desktop-gd4.md` mục 3.3, 3.4 (bản chụp, chuyển máy chính bằng lệnh); `desktop/src/user-backup.js` (sao lưu văn phòng tự đặt, 2026-12-08); `docs/catoro-ke-hoach-tai-khoan-tu-tren-xuong.md` mục 3.5 (màn Lần đầu).
- **Wireframe:** `docs/design/wireframes/du-lieu-cu-may-moi.html` (sơ đồ luồng + 11 màn; màn Nối dữ liệu có 2 phương án A, B).
- **Testcase chạy tay:** `docs/catoro-testcase-du-lieu-cu-may-moi.md`.
- **Mục tiêu:** khi máy có dữ liệu Catoro cũ (cài lại app trên máy cũ, hoặc khôi phục bản sao lưu sang máy mới), app **tự nhận ra** dữ liệu đó thuộc văn phòng nào, so với tài khoản vừa đăng nhập, rồi đưa người dùng đi đúng một trong ba đường:
  1. **Nối được:** chuyển máy chính sang máy này, hoặc nhận dữ liệu vào văn phòng mới của tài khoản.
  2. **Không nối được:** nói rõ vì sao, cho **bắt đầu lại như máy mới**. Dữ liệu cũ được cất sang một bên, không xoá.
  3. **Khôi phục bản sao lưu ngay trong app**, không cần hỗ trợ Catoro chạy lệnh `--restore`.

## 0. Cách làm việc với file này

1. Đọc `CLAUDE.md`, kế hoạch giai đoạn 4 (mục 3.3, 3.4) và `desktop/src/session.js` trước.
2. Làm đúng thứ tự bước ở mục 8; mỗi bước có "Xong khi". Phần nào chưa thử trên app đã đóng gói thì chưa xong.
3. Gặp **⛔ DỪNG** thì dừng, hỏi người dùng đúng điều cần hỏi.
4. Commit vào `dev`. Không đọc / grep `.env`.
5. Đây là màn **chỉ có trong app máy tính**: chỉ cần chạy tốt trên màn máy tính (`CLAUDE.md` 3.5).

## 1. Chuyện đang xảy ra

### 1.1 Ca thật (2026-12-11)

Huy gỡ app trên máy Ubuntu (gỡ giữ dữ liệu, như mặc định của Cài đặt → Gỡ Catoro), cài bản 0.9.18 tải từ catoro.vn, đăng nhập. Máy còn dữ liệu cũ (1,2 GB) ghi máy này là máy chính của một văn phòng lập hồi tháng 11 trên máy chủ thử. Tài khoản trả về từ máy chủ không khớp văn phòng đó, app báo **"Tài khoản thuộc văn phòng khác, hoặc máy này không phải máy chính của văn phòng"** rồi dừng. Người dùng không làm gì tiếp được: không nối được, cũng không bắt đầu lại được, trừ khi tự đi đổi tên thư mục dữ liệu.

### 1.2 App hiện làm gì (đọc code)

| Dữ liệu trên máy | Tài khoản đăng nhập | Hiện nay |
|---|---|---|
| Trống | Bất kỳ | Màn Lần đầu (`FirstRunPage`): cài máy chính / ghép máy nhân viên / "chưa thuộc văn phòng nào" |
| Có, cùng văn phòng, máy này đúng là máy chính | Thành viên | Vào app |
| Có, vừa được hỗ trợ Catoro `--restore` (có tệp `machine-move.json`) | Quản trị, vừa đăng nhập ≤ 9 phút | Tự chuyển máy chính, **không hỏi lại** (`session.completeMove`) |
| Có, cùng văn phòng, nhưng máy chính trên máy chủ là máy khác | Bất kỳ | Lỗi `NOT_IN_OFFICE`, dừng |
| Có, văn phòng khác / văn phòng không có trên máy chủ | Bất kỳ | Lỗi `NOT_IN_OFFICE`, dừng |
| Có tệp sao lưu `.zip` (từ thẻ Sao lưu dữ liệu) | — | Không có cách nào trong app; phải nhờ hỗ trợ Catoro chạy `--restore` |

Chỗ quyết định: `backend/src/routes/v1/desktop_ticket.routes.js` (`POST /desktop-ticket`, so `claims.office` và `claims.machine` với `office_info`), `desktop/src/session.js` (`adopt`, `completeMove`).

Hai lỗ phụ thấy khi đọc:

- **Máy chính cũ chỉ biết mình bị thay lúc khởi động** (`startLan` → `machineReplaced`). Máy cũ để mở cả tuần vẫn phục vụ máy nhân viên, văn phòng có hai bản dữ liệu cùng chạy.
- **Khôi phục chỉ nhận bản sao lưu cùng phiên bản dữ liệu** (`restoreBackup` so danh sách migration, khác là từ chối). Bản sao lưu tuần trước, trước một lần cập nhật có đổi DB, không khôi phục được vào app mới.

## 2. Các tình huống

Sau khi đăng nhập trên **máy có dữ liệu văn phòng** (có `office_info`), gọi D là văn phòng trong dữ liệu, T là văn phòng của tài khoản (theo vé), K là khoá máy chính của máy này.

| Mã | Điều kiện | App làm | Màn |
|---|---|---|---|
| **N0** | T = D, máy chính của T là K | Vào app như thường. Không hỏi gì | — |
| **N1** | T = D, T đang có máy chính khác, tài khoản là **quản trị** | Hỏi: **Chuyển máy chính sang máy này** (chính) / Bắt đầu lại như máy mới (phụ). Hiện ngày dữ liệu trên máy này và máy chính hiện tại liên lạc lần cuối lúc nào | W5-N1, W7 |
| **N2** | T = D, T **chưa có** máy chính (Axalize gỡ máy cũ), quản trị | Hỏi: **Dùng máy này làm máy chính** (không cần đăng nhập lại, như cài máy chính đầu tiên) | W5-N2 |
| **N3** | T = D, T có máy chính khác hoặc chưa có, tài khoản là **nhân viên** | Không chuyển được. "Nhờ quản trị … đăng nhập trên máy này để chuyển" + Bắt đầu lại như máy mới (rồi ghép làm máy nhân viên) + Đăng nhập tài khoản khác | W5-N3 |
| **N4** | T ≠ D, tài khoản là quản trị T, T **chưa có** máy chính, **được phép nhận** (mục 4.4) | Hỏi: **Đưa dữ liệu này vào văn phòng T** (chính) / Bắt đầu lại (phụ) | W5-N4 |
| **N5** | T ≠ D, T đã có máy chính; hoặc chưa được phép nhận | Không nối được, nói lý do. Bắt đầu lại như máy mới / Đăng nhập tài khoản khác / Gửi yêu cầu cho Catoro | W5-N5 |
| **N6** | Tài khoản chưa thuộc văn phòng nào | Không nối được. **Gửi yêu cầu cho Catoro** (kèm tên văn phòng trong dữ liệu) / Bắt đầu lại / Đăng nhập tài khoản khác | W5-N6 |
| **N7** | T = D nhưng văn phòng bị Axalize khoá | Giữ như hiện nay: "Văn phòng … đang bị khoá. Liên hệ Catoro." Không có lựa chọn nối | — |

Ghi chú:

- **N1 thay hẳn đường tự chuyển của `--restore`.** Sau khi khôi phục (bằng lệnh hay trong app), lần đăng nhập đầu luôn ra màn N1 để người dùng xác nhận. Tệp `machine-move.json` chỉ còn để màn N1 ghi "Vừa khôi phục từ bản sao lưu ngày …" thay cho "Dữ liệu còn trên máy này".
- **Khoá máy không đọc được** (`machine-key.bin` mã hoá bằng két của hệ điều hành; cài lại hệ điều hành hay đổi người dùng máy thì két mới, tệp cũ không giải được): coi như máy khác, tạo khoá mới, cất tệp cũ. Ca này rơi vào N1 / N3 như máy mới.
- **Máy nhân viên** không có dữ liệu văn phòng (chỉ có tệp ghép máy), không thuộc kế hoạch này. Ghép sai máy chính đã có báo lỗi riêng (`PairPanel`).

## 3. Phạm vi

### 3.1 Làm

1. **Nhận ra tình huống** sau khi đăng nhập (4.1): máy chính trả mã tình huống và tóm tắt hai bên thay cho lỗi `NOT_IN_OFFICE`.
2. **Màn Nối dữ liệu** (4.2, W5), một biến thể cho mỗi ca N1–N6.
3. **Chuyển máy chính sang máy này trong app** (4.3, W7), dùng lại API chuyển máy chính đã có, thêm dọn quyền cũ, đối chiếu thành viên.
4. **Nhận dữ liệu vào văn phòng mới** (4.4) cho ca đổi máy chủ / Axalize tạo lại văn phòng.
5. **Bắt đầu lại như máy mới** (4.5, W8): cất dữ liệu cũ, không xoá; thẻ "Dữ liệu cũ đã cất" trong Cài đặt (W9).
6. **Khôi phục bản sao lưu trong app** (4.6, W1–W4): tìm tệp sao lưu, xem trước, khôi phục, rồi đi tiếp màn Nối dữ liệu. Nhận cả bản sao lưu của app cũ hơn.
7. **Máy chính cũ ngừng phục vụ trong vòng 15 phút** thay vì chờ khởi động lại (4.7, W10).
8. **Gửi yêu cầu cho Catoro từ màn Nối dữ liệu** (4.8) và trang quản trị Axalize cho phép nhận dữ liệu (4.9, W11).

### 3.2 Không làm

- Gộp hai bộ dữ liệu (dữ liệu trên máy + dữ liệu máy chính hiện tại). Luôn chỉ một bộ thắng; bộ kia được cất.
- Tự tạo văn phòng trong app (bỏ từ 2026-11-17), trừ khi Q-N1 chọn ngược lại.
- Khôi phục lên **máy đang dùng bình thường** (N0) đè dữ liệu đang có. Muốn thì Bắt đầu lại trước, rồi khôi phục. Khôi phục trong app chỉ mở ở màn Lần đầu và màn Nối dữ liệu.
- Kéo bản sao lưu từ Google Drive / OneDrive (vẫn qua yêu cầu cho Catoro như thẻ Sao lưu hiện có). Người dùng tải tệp về máy rồi chọn.
- Máy nhân viên.

### 3.3 Cần chốt trước khi code

- **⛔ Q-N1 — Luồng phòng hờ khi không nối được** (đã hỏi bằng thẻ chọn). Đề xuất: **Catoro tạo văn phòng**. Bắt đầu lại như máy mới; tài khoản chưa có văn phòng thì bấm "Gửi yêu cầu cho Catoro" ngay trên màn, Catoro tạo văn phòng rồi người dùng đăng nhập lại (vào N4 nếu muốn giữ dữ liệu cũ). Phương án kia: cho tự đặt tên tạo văn phòng ngay trong app (mở lại việc đã bỏ hôm 17/11; Axalize mất quyền duyệt khách mới).
- **⛔ Q-N2 — Cất dữ liệu cũ thế nào.** Đề xuất: **đổi tên thư mục** (tức thì, không cần chỗ trống): dữ liệu trong `<userData>/Dữ liệu đã cất/<ngày> <tên văn phòng>/`, thư mục hồ sơ đổi thành `Catoro - Hồ sơ (đã cất <ngày>)`. Cài đặt có nút "Tạo tệp sao lưu từ dữ liệu này" để mang sang máy khác, và "Xoá" (vào thùng rác 180 ngày). Phương án kia: nén thành tệp sao lưu `.zip` rồi xoá thư mục (gọn, khôi phục được bằng luồng 4.6, nhưng cần chỗ trống bằng cỡ dữ liệu và chờ vài phút).
- **⛔ Q-N3 — Ai được nhận dữ liệu của văn phòng khác vào văn phòng mình (N4).** Rủi ro: máy cũ mua lại còn dữ liệu công ty khác; quản trị công ty mới đăng nhập sẽ được mời "nhận dữ liệu". Đề xuất: tự cho phép khi tài khoản **đã từng là quản trị của văn phòng D trên máy chủ này**; còn lại cần Axalize bật "Cho nhận dữ liệu văn phòng cũ" cho văn phòng T (W11), người dùng bấm gửi yêu cầu ngay trên màn. Ca đổi máy chủ (thử → chính thức) đi đường thứ hai.
- **Q-N4 — Bản sao lưu từ app cũ hơn.** Đề xuất: nhận. Nạp vào cơ sở dữ liệu ở đúng mức migration của bản sao lưu, rồi chạy các migration còn lại (4.6). Bản sao lưu từ app **mới hơn** bản đang cài thì từ chối, bảo cập nhật app trước.

## 4. Thiết kế

### 4.1 Nhận ra tình huống

- **Backend máy chính** `POST /desktop-ticket`: khi `office_info` có mà không khớp vé, thay `throw NOT_IN_OFFICE` bằng `200 { link: { case, account, local } }`:
  - `case`: `move` (N1), `adopt_machine` (N2), `staff` (N3), `adopt_office` (N4), `other_office` (N5), `no_office` (N6). `office_locked` vẫn trả 403 như cũ (N7).
  - `account`: `{ email, name, office, office_name, office_role, office_has_machine }` từ vé.
  - `local`: tóm tắt dữ liệu trên máy (`utils/office_summary.js`): `office_id`, `office_name`, số thuyền viên / tàu / đối tác / tệp hồ sơ (không xoá mềm), `last_activity_at` = mốc lớn nhất trong `seafarer.updated_at`, `document_upload.created_at`, `user.last_login_at`; `restored_from` (ngày bản sao lưu nếu vừa khôi phục, đọc từ `machine-move.json` qua tiến trình chính).
  - Không lộ gì hơn tên văn phòng và vài con số: người đứng trước máy đã đọc được thư mục hồ sơ (không mã hoá, Q14).
- **Máy chủ dịch vụ** thêm `GET /api/offices/:id/machine` (bằng vé, chỉ quản trị của văn phòng đó): `{ lan_name, registered_at, last_seen_at }` của máy chính đang dùng. `office_machine` thêm cột `last_seen_at`, `byMachine` cập nhật (tối đa 5 phút một lần). Cho N1 hiện "Máy chính hiện tại: KETOAN-PC, liên lạc lần cuối 10 phút trước".
- **Tiến trình chính** `session.adopt`: kết quả có `link` thì giữ `pendingLink = { tokens, link }` (như `pendingOffice`), `session.info()` trả `{ needsLink: true, link }`. Giao diện vào route mới `/noi-du-lieu` (`LinkDataPage.jsx`). Bỏ nhánh tự `completeMove` khi có `machine-move.json`.
- Vé cũ hơn 9 phút khi bấm việc cần xác nhận (N1, N4): mở trình duyệt đăng nhập lại (`login({ reauth: true })`, đã có `max_age=0`), xong thì làm tiếp, không quay về màn đầu.

### 4.2 Màn Nối dữ liệu (W5)

Khuyên dùng **phương án A — một việc chính theo tình huống**: app đã biết đủ để chọn đúng việc, nên màn chỉ có một nút chính và một nút phụ; các lối khác (đăng nhập tài khoản khác, khôi phục bản khác) là link nhỏ dưới cùng. Người dùng không chuyên không phải hiểu "máy chính", "văn phòng trên máy chủ" để chọn.

- **Đầu màn:** câu nói tình huống bằng lời thường ("Máy này còn dữ liệu của Văn phòng Hải Phong. Văn phòng này hiện đang chạy trên một máy chính khác.").
- **Khối hai bên** (hai thẻ cạnh nhau): *Dữ liệu trên máy này* (tên văn phòng, 1.248 thuyền viên · 64 tàu, ghi lần cuối 04/12/2026 17:31 hoặc "Bản sao lưu ngày …") và *Tài khoản của bạn* (email, văn phòng, vai trò, máy chính hiện tại + liên lạc lần cuối).
- **Cảnh báo** khi máy chính hiện tại liên lạc trong 24 giờ qua (N1): "KETOAN-PC vừa hoạt động 10 phút trước. Dữ liệu nhập ở đó sau 04/12 sẽ không có ở máy này. Nếu máy đó còn dùng được, hãy sao lưu ở máy đó rồi khôi phục sang đây." + link "Dùng bản sao lưu mới hơn".
- **Nút:** theo bảng mục 2. Chữ nút: "Chuyển máy chính sang máy này", "Dùng máy này làm máy chính", "Đưa dữ liệu vào Văn phòng …", "Bắt đầu lại như máy mới", "Gửi yêu cầu cho Catoro", "Đăng nhập tài khoản khác".
- Phương án B (bảng so sánh + danh sách mọi việc, việc không làm được thì mờ kèm lý do) có trong wireframe để so; đánh đổi ghi ở đó.

### 4.3 Chuyển máy chính sang máy này (N1, W7)

1. Hộp xác nhận (W7): máy chính hiện tại sẽ ngừng phục vụ; máy nhân viên phải ghép lại; mọi quản trị nhận thư báo. Nút "Đăng nhập lại để chuyển".
2. Đăng nhập lại trên trình duyệt (vé có `auth_time` mới) → `POST /api/offices/:id/machine` (đã có, kiểm `auth_time` ≤ 10 phút, gửi thư cho quản trị).
3. Trên máy này, **trước khi mở cổng 7443**: đánh `removed` mọi `office_device`, đổi `jwt-secret` (đang làm trong `--restore`, chuyển thành hàm chung `revokeOldAccess()`), đối chiếu thành viên với máy chủ dịch vụ (ai đã bị gỡ trên máy chủ thì khoá ở máy này).
4. Làm mới vé → `POST /desktop-machine` (đã có) → vào app → báo chứng chỉ mạng văn phòng (`registerLan`).
5. Lỗi mạng ở bước 2: không đổi gì, báo "Cần internet để chuyển máy chính", nút Thử lại. Lỗi ở bước 3–4 sau khi máy chủ đã đổi: lưu cờ `move-step.json`, lần mở sau làm tiếp từ bước 3 (máy chủ đã nhận máy này, không hỏi lại).

### 4.4 Nhận dữ liệu vào văn phòng mới (N4)

Dùng khi văn phòng trong dữ liệu không còn dùng được (đổi máy chủ, Axalize tạo lại khách hàng) mà quản trị của văn phòng mới muốn giữ dữ liệu.

- **Điều kiện** (máy chủ dịch vụ kiểm, `POST /api/offices/:T/adopt-check { from_office: D }` bằng vé): tài khoản là quản trị T; T chưa có máy chính; và (tài khoản từng là quản trị của D trên máy chủ này **hoặc** Axalize đã bật cho phép nhận dữ liệu cho T, theo Q-N3). Không đủ thì màn ra N5 với lý do cụ thể và nút gửi yêu cầu.
- **Hộp xác nhận** ghi rõ cả hai tên: "Đưa dữ liệu của Văn phòng Hải Phong (1.248 thuyền viên, ghi lần cuối 04/12) vào Văn phòng Hải Phong (catoro.vn)". Nút "Đăng nhập lại để nhận dữ liệu".
- **Làm:** đăng nhập lại → cài máy chính cho T (`POST /api/offices/:T/machine`, như N2) → trên máy này, một transaction: `office_info.office_id = T`, `name` = tên T; `user.cloud_account_id = NULL` cho mọi người (tài khoản ở máy chủ cũ không dùng được; lần đăng nhập đầu gắn lại theo email, đã có); người đang đăng nhập gắn ngay. Sau đó `revokeOldAccess()` như 4.3. Rồi đẩy danh sách người dùng còn hoạt động lên máy chủ (`POST /api/office/members` từng người, đã có): email đã thuộc văn phòng khác thì ghi lại, hiện danh sách "Chưa thêm được" ở trang Tài khoản sau khi vào app.
- Audit trên máy chủ dịch vụ: `office_data_adopt` (từ D, vào T, số người dùng đẩy lên).

### 4.5 Bắt đầu lại như máy mới (W8, W9)

- **Hộp xác nhận** (W8): "Dữ liệu của Văn phòng Hải Phong sẽ được cất sang một bên, không bị xoá. Máy này trở về như vừa cài." Hiện chỗ cất. Nút "Bắt đầu lại" (nút thường, không đỏ: không mất gì).
- **Làm** (tiến trình chính, theo Q-N2): tắt backend và Postgres → chuyển `pgdata`, `uploads`, `cache`, `trash`, `db-secret`, `jwt-secret`, `machine-move.json` vào `<userData>/Dữ liệu đã cất/<YYYY-MM-DD HHmm> <tên văn phòng>/` kèm `thong-tin.json` (văn phòng, ngày cất, bản app, migration cuối, số hồ sơ) → đổi tên thư mục hồ sơ thành `Catoro - Hồ sơ (đã cất <ngày>)` → khởi tạo DB mới, migration → bật lại backend → đi tiếp màn Lần đầu bằng **chính vé đang có** (không bắt đăng nhập lại).
- Giữ `machine-key.bin` (khoá máy không gắn với dữ liệu; máy chủ dịch vụ đã biết khoá này nếu từng là máy chính). Cài đặt sao lưu (`backup.json`) giữ nguyên nhưng tắt lịch, để văn phòng mới tự bật.
- Tắt điện giữa chừng: mỗi bước ghi vào `start-over.json`; lần mở sau thấy tệp thì làm tiếp hoặc trả về như cũ, không để máy nửa cũ nửa mới.
- **Cài đặt → thẻ "Dữ liệu cũ đã cất"** (W9, chỉ quản trị, chỉ khi có): mỗi lần cất một dòng (văn phòng, ngày cất, cỡ). Việc: "Tạo tệp sao lưu" (chạy `createBackup` trên một Postgres tạm trỏ vào thư mục đã cất, ra `.zip` như thẻ Sao lưu, rồi khôi phục được ở máy khác bằng 4.6), "Mở thư mục", "Xoá" (hộp xác nhận gõ tên văn phòng; theo 6.1 của `CLAUDE.md` thì vào thùng rác, job hằng ngày xoá khỏi ổ sau 180 ngày).

### 4.6 Khôi phục bản sao lưu trong app (W1–W4)

- **Chỗ vào:**
  - Màn Lần đầu, quản trị, văn phòng **đã có máy chính** (W1): hỏi "Máy này dùng để làm gì?" — *Máy nhân viên* (ghép máy chính, như hiện nay) / *Máy chính mới thay máy cũ* (khôi phục bản sao lưu). Nhân viên vẫn vào thẳng ghép máy như cũ.
  - Màn Lần đầu, quản trị, văn phòng chưa có máy chính: dưới nút "Dùng máy này làm máy chính" thêm link "Có bản sao lưu từ máy cũ? Khôi phục".
  - Màn Nối dữ liệu: link "Dùng bản sao lưu mới hơn" (cất dữ liệu đang có như 4.5 rồi khôi phục).
- **Chọn bản sao lưu (W2):** app tự tìm thư mục `Catoro - Sao lưu` ở gốc các ổ rời / USB đang cắm và thư mục Tài liệu, liệt kê tệp `catoro-sao-luu-*.zip` mới nhất trước (ngày, cỡ, văn phòng đọc từ `manifest.json`). Nút "Chọn tệp khác…" mở hộp chọn tệp `.zip`.
- **Xem trước (W3):** văn phòng, ngày sao lưu, bản app, số thuyền viên / tệp, cỡ. Kiểm trước khi bấm: tệp đọc được và đúng của Catoro; văn phòng khớp tài khoản (khác thì hiện như N4/N5 ngay tại đây, không đợi khôi phục xong); bản app không mới hơn bản đang cài; ổ còn đủ chỗ (cỡ giải nén × 1,2). Không đạt thì nút Khôi phục mờ, dòng kiểm ghi lý do và cách sửa.
- **Đang khôi phục (W4):** bốn bước có tiến độ: Kiểm tệp → Nạp dữ liệu → Chép hồ sơ (n / tổng tệp) → Kiểm lại. Không có nút Huỷ khi đang nạp; đóng app thì lần mở sau dọn dở dang, máy về như trước khi khôi phục (đã có trong `--restore`: xoá `pgdata`, `uploads`, tệp hồ sơ vừa chép).
- **Bản sao lưu từ app cũ hơn (Q-N4):** `db.json` có danh sách migration của bản đó. Tạo DB mới chỉ chạy tới đúng migration cuối trong bản sao lưu (`migrate.js` thêm `--until=<tên>`), kiểm checksum từng migration khớp, nạp dữ liệu, rồi chạy nốt migration còn lại. Checksum lệch (migration đã sửa sau khi phát hành) thì từ chối, báo mã lỗi để hỗ trợ.
- **Xong:** ghi `machine-move.json` (ngày bản sao lưu), rồi `adopt` lại bằng vé đang có → vào màn Nối dữ liệu đúng ca (thường N1, hoặc N2 / N4).
- Logic khôi phục đưa từ `runCli` ra `desktop/src/restore.js` dùng chung cho lệnh `--restore` và cho giao diện (IPC `restore-scan`, `restore-preview`, `restore-run`, sự kiện `restore-progress`).

### 4.7 Máy chính cũ ngừng phục vụ (W10)

- Máy chính hỏi `GET /api/office/machine/status` lúc mở app (đã có) **và mỗi 15 phút**. Nhận `machine_replaced` thì đóng cổng 7443, ngừng job, hiện trang `moved.html`.
- Sửa chữ trang `moved.html`: thêm nút "Bắt đầu lại như máy mới" (4.5, để dùng máy làm máy nhân viên) thay cho câu "gỡ Catoro rồi cài lại".
- Mất mạng thì coi như còn (như hiện nay), để văn phòng không bị đứng khi rớt mạng.

### 4.8 Gửi yêu cầu cho Catoro từ màn Nối dữ liệu

- Máy này chưa phải máy chính của văn phòng nào nên không ký được như `/api/office/support-request`. Thêm `POST /api/support/link-request` **bằng vé**: loại `link_data` (N5, N6) hoặc `adopt_data` (N4 chưa được phép), kèm email, văn phòng của tài khoản, tên + mã văn phòng trong dữ liệu, số hồ sơ, ngày ghi cuối, người liên hệ + số điện thoại / email, ghi chú. Thư cho hỗ trợ Catoro như yêu cầu sao lưu cloud. Giới hạn 3 lần / ngày / tài khoản.
- Gửi xong, màn ghi "Đã gửi lúc …, Catoro sẽ liên hệ" và giữ nguyên các lựa chọn khác.

### 4.9 Trang quản trị Axalize (W11)

- Trang khách hàng: ô "Cho nhận dữ liệu văn phòng cũ" (mã hoặc tên văn phòng cũ, tuỳ chọn). Đặt rồi thì quản trị văn phòng này nhận được dữ liệu của văn phòng đó (N4). Hết tác dụng sau lần nhận đầu tiên.
- Danh sách yêu cầu hỗ trợ hiện loại mới (`link_data`, `adopt_data`).
- Nhật ký thêm: Nhận dữ liệu văn phòng cũ, Cho nhận dữ liệu.

### 4.10 Bảo mật

- Mọi việc đổi máy chính (N1, N2, N4) chỉ quản trị làm được, kiểm ở **máy chủ dịch vụ** chứ không chỉ ở app. N1, N4 cần đăng nhập lại ≤ 10 phút. Mọi quản trị nhận thư (đã có cho N1; thêm cho N4).
- Không mang quyền cũ sang: huỷ máy nhân viên đã ghép, đổi khoá ký phiên, đối chiếu thành viên (4.3 bước 3) ở cả N1, N2, N4 và sau khôi phục.
- Bắt đầu lại không xoá gì, nên không cần đăng nhập lại; nhưng chỉ làm được sau khi đăng nhập (ai mở được app mà chưa đăng nhập thì không cất được dữ liệu).
- Trang quản trị Axalize cảnh báo văn phòng đổi máy chính nhiều lần trong 30 ngày (đã có) tính cả N4.

## 5. File sẽ sửa / thêm

| Phần | File |
|---|---|
| backend | `routes/v1/desktop_ticket.routes.js` (trả `link`), `utils/office_summary.js` (mới), `routes/v1/desktop_ticket.routes.js` thêm `POST /desktop-adopt-office` (N4: đổi `office_info`, xoá `cloud_account_id`), `scripts/migrate.js` (`--until`) |
| desktop | `session.js` (`pendingLink`, bỏ tự `completeMove`, `moveHere`, `adoptOffice`, `startOver`), `restore.js` (mới, tách từ `main.js`), `start-over.js` (mới: cất, làm tiếp khi tắt giữa chừng, danh sách đã cất, tạo sao lưu từ dữ liệu đã cất), `office.js` (khoá máy không đọc được), `main.js` (kiểm máy bị thay mỗi 15 phút, tắt / bật backend khi cất / khôi phục), `ipc.js`, `preload.js`, `pages/moved.html` + `moved.js` |
| cloud | `routes/api.js` (`GET /api/offices/:id/machine`, `POST /api/offices/:id/adopt-check`), `services/offices.js` (`last_seen_at`, điều kiện nhận dữ liệu, audit `office_data_adopt`, thư báo), `routes/support.js` (`/api/support/link-request`), `routes/admin.js` (ô cho nhận dữ liệu, loại yêu cầu mới), migration `cloud/migrations/0xx_link_data.sql` (`office_machine.last_seen_at`, `office.adopt_from`) |
| frontend | `pages/desktop/LinkDataPage.jsx` (mới, W5, W7, W8), `pages/desktop/RestorePanel.jsx` (mới, W2–W4), `FirstRunPage.jsx` (W1, link khôi phục), `pages/admin/settings/StashedDataCard.jsx` (mới, W9), route `/noi-du-lieu`, `lib/desktop.js` |
| tài liệu | hướng dẫn "Chuyển sang máy mới" trong trang Hướng dẫn (soạn ở bước 8) |

## 6. Rủi ro riêng

| Rủi ro | Cách xử lý |
|---|---|
| Chuyển máy chính sang máy có dữ liệu cũ hơn trong khi máy chính hiện tại còn chạy: mất phần nhập sau đó | Hiện ngày dữ liệu hai bên; cảnh báo khi máy kia liên lạc trong 24 giờ; gợi ý sao lưu ở máy đó rồi khôi phục; thư báo mọi quản trị; máy cũ ngừng trong 15 phút |
| Nhận nhầm dữ liệu công ty khác (máy mua lại) | Điều kiện N4 kiểm ở máy chủ (Q-N3); hộp xác nhận ghi cả hai tên |
| Tắt điện giữa lúc cất / khôi phục | Tệp trạng thái từng bước, làm tiếp hoặc trả về khi mở lại |
| Bản sao lưu cũ không khớp migration (đã sửa migration sau phát hành) | Kiểm checksum từng migration, từ chối có mã lỗi |
| Ổ đầy khi khôi phục | Kiểm chỗ trống ở màn xem trước; lỗi giữa chừng thì dọn |
| Người dùng tưởng "Bắt đầu lại" là mất dữ liệu nên không dám bấm (hoặc ngược lại tưởng còn mà bấm xoá) | Chữ nói rõ "không bị xoá", hiện chỗ cất; thẻ trong Cài đặt; xoá phải gõ tên văn phòng và còn 180 ngày trong thùng rác |
| Hai máy giành nhau làm máy chính | Mỗi lần chuyển gửi thư cho quản trị; trang quản trị Axalize báo đổi máy nhiều lần |

## 7. Test tự động

- backend: `desktop-ticket` trả đúng `case` cho N0–N7 (vé giả ký bằng khoá thử); `office_summary` đếm đúng, bỏ xoá mềm; `desktop-adopt-office` đổi `office_info`, xoá `cloud_account_id`, chỉ chạy khi vé đúng văn phòng mới và có khoá máy mới; `migrate --until`.
- desktop: `start-over` (cất đúng thư mục, tắt giữa chừng làm tiếp / trả về, danh sách đã cất); `restore` (bản cũ hơn nâng cấp được, bản mới hơn bị từ chối, checksum lệch bị từ chối, hỏng giữa chừng máy về như trước); `session` (`pendingLink`, không còn tự chuyển máy chính); kiểm máy bị thay theo chu kỳ.
- cloud: `GET /api/offices/:id/machine` chỉ quản trị; `adopt-check` ba nhánh (từng là quản trị D / Axalize cho phép / không); `last_seen_at` cập nhật có giới hạn; `link-request` giới hạn số lần.
- frontend: `LinkDataPage` hiện đúng nút chính cho từng `case`; `RestorePanel` mờ nút khi dòng kiểm không đạt.

## 8. Các bước

### Bước 0 — Duyệt
**⛔ DỪNG** chờ Q-N1 … Q-N4 và duyệt wireframe (phương án A hay B của màn Nối dữ liệu).

### Bước 1 — Nhận ra tình huống (4.1)
**Xong khi:** máy dev có dữ liệu văn phòng, đăng nhập bằng từng loại tài khoản ra đúng `case`; giao diện vào `/noi-du-lieu` thay vì báo lỗi; test qua.

### Bước 2 — Bắt đầu lại như máy mới (4.5, W8, W9)
Làm trước các việc nối vì đây là lối thoát cho mọi ca. **Xong khi:** từ mọi ca N1–N6 bấm Bắt đầu lại thì vào màn Lần đầu, dữ liệu cũ nằm đúng chỗ cất; tắt app giữa chừng rồi mở lại không hỏng; thẻ trong Cài đặt tạo được tệp sao lưu từ dữ liệu đã cất.

### Bước 3 — Chuyển máy chính sang máy này (4.3, N1, N2, W7) và máy cũ ngừng trong 15 phút (4.7)
**Xong khi:** hai máy Ubuntu: máy B còn dữ liệu cũ của văn phòng đang chạy ở máy A, quản trị chuyển sang B; A hiện trang đã chuyển trong 15 phút; máy nhân viên ghép lại được với B; nhân viên đăng nhập trên B ra N3.

### Bước 4 — Khôi phục trong app (4.6, W1–W4)
**Xong khi:** sao lưu ở máy A bằng thẻ Sao lưu ra USB, khôi phục trên máy C trống qua màn Lần đầu, rồi chuyển máy chính; bản sao lưu của app cũ hơn một migration khôi phục được; tệp hỏng / app mới hơn / thiếu chỗ bị chặn ở màn xem trước.

### Bước 5 — Nhận dữ liệu vào văn phòng mới, gửi yêu cầu, trang quản trị (4.4, 4.8, 4.9, W11)
**Xong khi:** ca của Huy chạy trọn: dữ liệu từ máy chủ thử, đăng nhập máy chủ chính thức → N6 → gửi yêu cầu → Axalize tạo văn phòng + cho nhận dữ liệu → đăng nhập lại → N4 → vào app với đủ dữ liệu, nhân viên cũ đăng nhập được bằng email.

### Bước 6 — Testcase tay
Chạy `docs/catoro-testcase-du-lieu-cu-may-moi.md` trên Ubuntu và Windows (Windows: "Chờ máy" nếu chưa có).

### Bước 7 — Hướng dẫn, Nhật ký, phát hành
Bài hướng dẫn "Chuyển Catoro sang máy mới" (sao lưu ở máy cũ → cài máy mới → đăng nhập → khôi phục → chuyển máy chính → ghép lại máy nhân viên). Ghi Nhật ký. Phát hành theo `phat-hanh-stg` (cần deploy `cloud/` trước bản app).

## 9. Nhật ký

- 2026-12-11: lập kế hoạch sau ca cài lại app trên máy còn dữ liệu cũ (mục 1.1). Chờ duyệt.
