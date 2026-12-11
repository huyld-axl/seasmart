---
name: phat-hanh-prod
description: Phát hành lên prod (catoro.vn) bằng đúng bản đã lên stg - đọc dấu stg mới nhất, đưa đúng các commit đó của seasmart và catoro-ldp vào nhánh production, chuyển bộ cài cùng số sang kênh ổn định (không build lại), chờ server tự cập nhật, kiểm, đóng dấu prod. Dùng khi người dùng nói "phát hành prod", "lên prod", "đưa bản stg lên thật". Người dùng chỉ nói "phát hành" / "release" thì hỏi lại stg hay prod.
---

# Phát hành lên prod

Prod dùng lại **đúng** bản đã chạy trên stg: cùng commit, cùng bộ cài. Không chạy test, không build, không viết ghi chú
(đã làm ở `phat-hanh-stg`), nên chỉ mất vài phút. Bảng môi trường và luật dấu: xem `phat-hanh-stg`.

Người dùng nói "phát hành prod" là đồng ý merge: chạy hết, **không hỏi lại**, trừ khi một kiểm tra dưới đây không qua.
Server tự deploy khi `production` đổi: không SSH, không `deploy.sh`.

Giữ danh sách việc theo 7 bước dưới. Kiểm đầu vào như bước 0 của `phat-hanh-stg` (máy phát hành, `gh`, khoá ký, thư mục
catoro-ldp), thêm `git fetch origin --tags` ở cả hai repo.

## 1. Chọn bản stg

```bash
git tag -l 'stg-*' --sort=-creatordate | head -1          # dấu stg mới nhất
git tag -l 'prod-*' 'hotfix-*' --sort=-creatordate | head -1
git tag -n99 -l <dấu stg>                                # phiên bản app trong lời dấu
```

- Không có dấu stg, hoặc commit của dấu stg đã nằm trong `origin/production` ở cả hai repo
  (`git merge-base --is-ancestor <dấu stg> origin/production`): dừng, báo "stg không có gì mới để đưa lên prod".
- Người dùng nêu một dấu cụ thể thì dùng dấu đó.

## 2. Kiểm stg vẫn là bản đó

Mỗi repo: `git rev-parse <dấu stg>^{commit}` phải bằng `origin/main`. `main` đã đi tiếp (có đợt merge chưa lên stg) thì
dừng, hỏi: chạy `phat-hanh-stg` trước, hay lên prod bản cũ hơn (khi đó cần nhánh tạm như hotfix, hỏi người dùng).

Có bản app: `bash .claude/skills/phat-hanh-stg/scripts/kiem-bo-cai.sh https://mcah.axalize.vn beta <phiên bản>` phải
qua, và `desktop/dist/updates/beta/latest.json` trên máy này phải ra đúng số đó. Thiếu thư mục đó (máy khác, đã xoá):
tải lại bốn bộ cài và `latest.json` từ `https://mcah.axalize.vn/download/files/beta/` vào `desktop/dist/updates/beta/`,
so SHA-256 với `files` trong `latest.json`, khớp mới đi tiếp. Không build lại.

## 3. Kiểm prod không có gì lạ

`git log --no-merges --oneline <dấu stg>..origin/production` ở mỗi repo phải rỗng (commit gộp của các lần lên prod trước không tính). Có commit (hotfix chưa đồng bộ ngược) thì dừng:
làm bước 5–6 của `hotfix-prod`, rồi `phat-hanh-stg` cho bản stg có cả hotfix.

## 4. PR `main` → `production` và merge

Mỗi repo có thay đổi so với `origin/production`:

- Tiêu đề: `Lên prod <dấu stg>: <tóm tắt>`. Mô tả: danh sách PR stg đã gộp (`gh pr list --base main --state merged`,
  những PR có commit nằm giữa dấu prod trước và dấu stg), dán lại phần **Tóm tắt** và **Migration** của chúng, không
  viết lại. Dòng cuối attribution theo nhắc nhở hệ thống.
- `gh pr create --base production --head main …`, rồi `gh pr merge <số> --merge`.
- Sau merge: `git fetch origin && git diff --quiet <dấu stg> origin/production` phải đúng (nội dung prod y hệt stg).
  Khác thì dừng, báo khác ở tệp nào.

## 5. Bộ cài kênh ổn định (khi dấu stg có bản app mới hơn kênh ổn định)

Trong `desktop/`:

```bash
CATORO_RELEASE_TARGET=mcah-release@mcah.axalize.vn:/srv/mcah/releases,catoro-release@catoro.vn:/srv/catoro/releases npm run release -- --promote <phiên bản>
```

Chỉ ký lại `latest.json` kênh ổn định; bộ cài là đúng tệp beta (liên kết cứng trên máy, trên server). Cả hai server:
mcah.axalize.vn vì app đã cài hỏi cập nhật ở đó (`desktop/endpoints.json`), catoro.vn cho trang tải.

## 6. Chờ server prod tự cập nhật và kiểm

```bash
bash .claude/skills/phat-hanh-stg/scripts/cho-server.sh https://catoro.vn <commit production seasmart>
bash .claude/skills/phat-hanh-stg/scripts/kiem-bo-cai.sh https://catoro.vn stable <phiên bản>
bash .claude/skills/phat-hanh-stg/scripts/kiem-bo-cai.sh https://mcah.axalize.vn stable <phiên bản>
curl -s -o /dev/null -w '%{http_code}\n' https://catoro.vn/        # trang giới thiệu: 200
curl -s https://catoro.vn/download/env.json                        # {"beta":false}
```

Xử lý lỗi như bước 7 của `phat-hanh-stg`.

## 7. Đóng dấu prod và báo cáo

`prod-<ngày>.<lần>` (giờ Việt Nam) vào `origin/production` của cả hai repo, lời dấu ghi dấu stg nguồn và phiên bản app;
`git push origin <dấu>`.

Báo cáo ngắn: đã lên prod dấu nào (từ dấu stg nào), link PR, phiên bản app trên kênh ổn định, https://catoro.vn và
https://catoro.vn/download, cảnh báo dung lượng nếu có.
