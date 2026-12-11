---
name: hotfix-prod
description: Sửa gấp lỗi trên prod (catoro.vn) - sửa từ đúng code đang chạy ở prod chứ không phải dev, dừng cho người dùng kiểm bản sửa, người dùng đồng ý thì lên prod, rồi tự đồng bộ bản sửa về stg (main) và dev. Dùng khi người dùng nói "hotfix", "sửa gấp trên prod", "lỗi trên catoro.vn cần sửa ngay", "hotfix cái này".
---

# Hotfix prod

Bản sửa phải dựa trên code **đang chạy ở prod** (`origin/production`), không kéo theo những gì đang chờ ở `dev` hay stg.
Bảng môi trường, luật dấu và các script: xem `phat-hanh-stg`.

Luồng có **một điểm dừng bắt buộc**: sửa xong thì dừng cho người dùng kiểm (bước 3). Chỉ khi người dùng đồng ý lên prod
mới merge và phát. Sau đó chạy liền tới hết bước 6, không hỏi lại.

Giữ danh sách việc theo 7 bước dưới.

## 0. Chọn đường

Ở cả hai repo: `git fetch origin --tags`, so `origin/dev`, `origin/main`, `origin/production` (bỏ commit gộp:
`git log --no-merges origin/production..origin/dev`).

- **Đường tắt**: cả hai repo không có gì ở `dev` / `main` chưa lên prod. Sửa trên `dev` như thường, chạy `phat-hanh-stg`
  (người dùng nói "hotfix" là đã đồng ý lên stg), **dừng cho người dùng kiểm trên mcah.axalize.vn** (bước 3 dưới, kiểm
  trên stg thay vì ảnh chạy thử), người dùng đồng ý thì chạy `phat-hanh-prod`. Không cần nhánh tạm. Xong.
- **Đường hotfix**: còn lại. Làm bước 1–6.

Người dùng nói "hotfix cái này" về một bản sửa đã commit ở `dev`: mang đúng commit đó sang ở bước 1 (`git cherry-pick`),
không sửa lại.

## 1. Nhánh tạm và sửa

Ngoại lệ duy nhất của luật "không tạo nhánh" (CLAUDE.md): nhánh `hotfix/<việc>` tách từ `origin/production`, chỉ trong
skill này, xoá ngay khi xong.

```bash
git switch -c hotfix/<việc-không-dấu> origin/production
```

Sửa ít nhất có thể cho đúng lỗi. Chạy test, lint của phần đụng tới (như bước 3 của `phat-hanh-stg`), test hỏng thì dừng.

**Có migration mới** (`backend/migrations/postgres/`): dừng, hỏi người dùng trước. Số tệp phải lớn hơn mọi migration
đang ở `dev`, nếu không stg chạy sai thứ tự khi gộp về.

## 2. Bản app (khi sửa đụng `desktop/`, `backend/` hoặc `frontend/`)

- Số phiên bản **lớn hơn mọi số đã dùng**: lớn hơn cả hai kênh trên server **và** số trong `desktop/package.json` của
  `origin/dev` (prod 0.9.20, `dev` đã có 0.9.22 thì hotfix là 0.9.23). `cd desktop && npm version <số> --no-git-tag-version`.
- Ghi chú `desktop/release-notes/<số>.md` (1–2 gạch đầu dòng: lỗi gì đã sửa), `npm run notes:page`.
- Một commit trên nhánh tạm, `git push -u origin hotfix/<việc>`.
- CI không tự chạy trên nhánh này: `gh workflow run desktop-build.yml --ref hotfix/<việc>`, rồi
  `bash .claude/skills/phat-hanh-stg/scripts/ci-artifacts.sh` (chạy nền). Chưa phát gì.

Không có bản app: commit, push nhánh tạm.

## 3. Dừng cho người dùng kiểm

Gửi người dùng, rồi **dừng chờ**:
- Lỗi là gì, đã sửa gì (nói bằng việc, không tên tệp), đã kiểm thế nào.
- Ảnh chụp màn đã sửa, chạy thử từ chính code nhánh tạm (dữ liệu mẫu, không dữ liệu khách).
- Có bản app: link lượt CI (tải bộ cài trong mục Artifacts để cài thử) và số phiên bản.
- Câu hỏi: đồng ý lên prod chưa.

Người dùng thấy chưa đúng: sửa tiếp trên nhánh tạm (bản app thì nâng số tiếp, chạy lại CI), gửi lại, dừng lại.
Người dùng đồng ý: đi tiếp.

## 4. Lên prod

- PR `hotfix/<việc>` → `production` (tiêu đề `Hotfix: <lỗi>`, mô tả: lỗi, cách sửa, đã kiểm, migration, dòng attribution),
  `gh pr merge <số> --merge`.
- Có bản app, trong `desktop/` (phát thẳng kênh ổn định; kênh beta giữ bản đang thử, sẽ có bản sửa ở đợt stg sau):

  ```bash
  CATORO_RELEASE_TARGET=mcah-release@mcah.axalize.vn:/srv/mcah/releases,catoro-release@catoro.vn:/srv/catoro/releases npm run release -- --channel stable
  ```

- Kiểm như bước 6 của `phat-hanh-prod` (chờ `cho-server.sh` tới commit `origin/production` mới, `kiem-bo-cai.sh` kênh stable).
- Dấu `hotfix-<ngày>.<lần>` vào `origin/production`, push dấu.
- Gửi người dùng link catoro.vn (trang có lỗi) để kiểm lần cuối. Không chờ: đi tiếp bước 5.

## 5. Đồng bộ ngược về stg

PR `production` → `main` (tiêu đề `Đưa hotfix <lỗi> về stg`), `gh pr merge <số> --merge`. Chỉ mang bản sửa về `main`,
không kéo gì từ `dev`. `cho-server.sh https://mcah.axalize.vn <commit main mới>`.

## 6. Đồng bộ ngược về dev và dọn

```bash
git switch dev && git pull origin dev
git merge --no-ff origin/main -m "Gộp hotfix <lỗi> từ main vào dev"
```

Vướng `desktop/package.json`: giữ số **lớn hơn**. Vướng ghi chú / `frontend/public/release-notes/index.html`: giữ cả
hai, chạy lại `npm run notes:page`. Vướng code: giữ bản sửa của hotfix cộng thay đổi của `dev`, chạy test. Không tự
quyết được thì dừng, hỏi. Commit có dòng attribution, `git push origin dev`.

Xoá nhánh tạm: `git push origin --delete hotfix/<việc>` và `git branch -D hotfix/<việc>`.

Báo cáo ngắn: đã lên prod (dấu, PR), đã về stg và dev, phiên bản app nếu có, việc kênh beta sẽ có bản sửa ở đợt stg sau.
