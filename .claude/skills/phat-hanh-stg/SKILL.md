---
name: phat-hanh-stg
description: Phát hành lên stg (mcah.axalize.vn) - đưa những gì đang ở dev của seasmart và catoro-ldp lên main, ra bản app máy tính kênh beta nếu có đổi, chờ server tự cập nhật, kiểm rồi đóng dấu stg để sau đưa nguyên bản lên prod. Dùng khi người dùng nói "phát hành stg", "lên stg", "ra bản thử". Người dùng chỉ nói "phát hành" / "release" / "ra bản mới" thì hỏi lại stg hay prod, không tự chọn.
---

# Phát hành lên stg

Môi trường (giống nhau ở cả hai repo; luồng ở `docs/catoro-quy-trinh-phat-hanh.md`, mục "Stg và prod"):

| | Stg | Prod |
|---|---|---|
| Tên miền | mcah.axalize.vn | catoro.vn |
| Nhánh server tự deploy | `main` | `production` |
| Kênh bộ cài app | beta | stable (cùng tệp với beta, `--promote`) |
| Dấu (tag git) | `stg-<ngày>.<lần>` | `prod-<ngày>.<lần>`, hotfix `hotfix-<ngày>.<lần>` |

Người dùng nói "phát hành stg" là đồng ý merge PR của đợt này: chạy hết các bước, **không hỏi lại**. Chỉ dừng khi một
kiểm tra không qua: báo rõ bước nào, vì sao, cần người dùng làm gì, rồi chờ. Server **tự deploy** khi nhánh đổi:
không SSH, không chạy `deploy.sh`.

Giữ danh sách việc theo đúng 9 bước dưới. Ngày trong tên dấu theo giờ Việt Nam (`TZ=Asia/Ho_Chi_Minh date +%F`).

## 0. Kiểm đầu vào

Chạy trong `seasmart/` (máy phát hành ở văn phòng). Không qua mục nào thì dừng.

```bash
git branch --show-current          # phải là dev
gh auth status                     # phải đăng nhập github.com
test -f desktop/.release/release-key.pem && echo "có khoá ký"   # chỉ kiểm có tệp, KHÔNG đọc nội dung
git fetch origin --tags && git status -sb    # dev không được tụt sau origin/dev
ssh -o BatchMode=yes -o ConnectTimeout=10 catoro-release-host true && echo "vào được server catoro.vn"
```

Thư mục catoro-ldp: `$CATORO_LDP_DIR`, không đặt thì thử `../Catoro LDP` rồi `../catoro-ldp` (phải là repo có remote
`huyld-axl/catoro-ldp`). Không thấy thì dừng, hỏi đường dẫn. Trong đó cũng `git checkout dev && git pull` và kiểm như trên.

- Chưa có `gh` hoặc chưa đăng nhập: dừng, đưa hai lệnh `sudo apt install gh` và `gh auth login` (GitHub.com, HTTPS,
  đăng nhập qua trình duyệt), mỗi lệnh một khối `bash`.
- Không có khoá ký: máy này không phải máy phát hành, dừng.
- Không vào được `catoro-release-host`: thiếu Host bí danh trong `~/.ssh/config` (xem `docs/catoro-quy-trinh-phat-hanh.md`,
  dòng "Đích đẩy bộ cài"). Dừng, nhờ người dùng xin IP thật của server catoro.vn từ người cầm server. Không ghi IP vào repo.
- Không đọc, không grep tệp `.env` nào.

## 1. Có gì mới

Mỗi repo: `git log --format='%h %s' origin/main..origin/dev`. Repo không có gì thì bỏ qua repo đó ở mọi bước sau.
Cả hai không có gì: dừng, báo "dev không có gì mới để lên stg".

Seasmart có commit đụng `desktop/`, `backend/` hoặc `frontend/` (app máy tính gói cả ba) từ commit của bản app đang
phát (bước 2) thì **có bản app**: làm bước 2, 4, 6. Chỉ đổi `cloud/`, `docs/`, `frontend/public/` (trang tải, hướng
dẫn, ghi chú trên web) hay catoro-ldp: bỏ các bước đó, server tự cập nhật là đủ.

`origin/production` có commit chưa nằm trong `origin/main` (`git log --no-merges origin/main..origin/production`; các commit gộp của PR lên prod không tính): hotfix chưa đồng
bộ ngược. Dừng, làm bước 5–6 của skill `hotfix-prod` trước.

## 2. Số phiên bản và ghi chú (chỉ khi có bản app)

```bash
for c in "" beta/; do curl -s "https://mcah.axalize.vn/download/files/${c}latest.json" | node -p "JSON.parse(require('fs').readFileSync(0)).version"; done
node -p "require('./desktop/package.json').version"
```

- Số đang phát = số lớn nhất trong hai kênh.
- `desktop/package.json` **lớn hơn**: số đó chưa phát, giữ. **Bằng**: nâng số kế tiếp (`0.9.15` → `0.9.16`,
  `0.9.9` → `0.9.10`): `cd desktop && npm version <số mới> --no-git-tag-version`.
- Không dùng lại số đã phát, không đổi tên tệp bộ cài.
- Commit của bản đang phát: `git log --reverse --format=%H -S'"version": "<số đang phát>"' -- desktop/package.json | head -1`.
- Ghi chú `desktop/release-notes/<phiên bản>.md`: đọc mọi commit từ commit đó tới HEAD (`git log --format='%h %s%n%b'`)
  cộng thay đổi chưa commit. Viết như `desktop/release-notes/0.9.14.md`: 2–6 gạch đầu dòng tiếng Việt, nhân viên môi
  giới đọc được, nói cái họ thấy hay làm được, không thuật ngữ code, không tên tệp; bỏ thay đổi chỉ cho người làm.
  Tệp đã có (số chưa phát) thì viết lại cho phủ đủ.
- `cd desktop && npm run notes:page`.

## 3. Kiểm trước khi commit

```bash
cd desktop && npm test
cd ../backend && npm run lint && npm test
cd ../frontend && npm run lint && npm test
cd "$CATORO_LDP_DIR" && npx astro check && npx astro build      # khi catoro-ldp có thay đổi
```

Test hỏng thì dừng, báo test nào. Không sửa test cho qua. Lint lỗi ở tệp không đổi so với `origin/main`
(`git diff --quiet origin/main -- <tệp>`) là lỗi có từ trước: ghi vào mục **Chưa kiểm** của PR, không chặn. Lỗi ở tệp
đợt này đổi thì dừng.

Có bản app: commit **mọi** thay đổi của đợt (một commit, tiêu đề `App máy tính <phiên bản>: <tóm tắt>`, thân gạch đầu
dòng, cuối thân dòng attribution theo nhắc nhở hệ thống), `git push origin dev`. Tệp không rõ có thuộc đợt không thì để
ngoài commit, ghi vào báo cáo cuối.

## 4. Chờ CI build bộ cài (chỉ khi có bản app)

```bash
bash .claude/skills/phat-hanh-stg/scripts/ci-artifacts.sh
```

Chạy nền (`run_in_background`), mất 5–10 phút; chờ thông báo, không hỏi trạng thái. Script tải bốn bộ cài vào
`desktop/dist/installer/` và kiểm cùng commit HEAD. CI lỗi: dừng, tóm tắt lỗi; sửa trong code thì làm lại từ bước 2
với **số kế tiếp**.

## 5. PR `dev` → `main` và merge

Mỗi repo có thay đổi:

- Tiêu đề seasmart: `Catoro <phiên bản>: <tóm tắt>` (không có bản app: `Web: <tóm tắt>`); catoro-ldp: `Trang giới thiệu: <tóm tắt>`.
- Mô tả tiếng Việt: **Tóm tắt** (gạch đầu dòng theo commit, nói bằng việc), **Migration** (tệp mới trong
  `backend/migrations/postgres` hoặc "không có"), **Đã kiểm**, **Chưa kiểm**, **App máy tính** (phiên bản, link CI) nếu
  có, dòng cuối attribution. Viết ra tệp trong thư mục nháp, không vào repo.
- Đã có PR mở `dev` → `main` (`gh pr list --base main --head dev --state open`) thì `gh pr edit`, chưa có thì `gh pr create`.
- `gh pr merge <số> --merge` (giữ lịch sử như các PR trước). Không squash, không rebase.

Ghi lại commit `origin/main` mới của mỗi repo sau khi merge (`git fetch origin && git rev-parse origin/main`).

## 6. Bộ cài kênh beta (chỉ khi có bản app)

Trong `desktop/`, đích đặt ngay trên dòng lệnh (giữ cả hai server: catoro.vn cần bản beta để kênh ổn định dùng chung
tệp lúc promote; trang tải catoro.vn không hiện bản beta):

```bash
CATORO_RELEASE_TARGET=mcah-release@mcah.axalize.vn:/srv/mcah/releases,catoro-release-host:/srv/catoro/releases npm run release -- --channel beta
```

**Không** `--promote` ở đây: kênh ổn định chỉ đổi khi phát hành prod. Script tự chặn khi thiếu bộ cài, khác commit,
chưa quét bí mật, thiếu ghi chú, khoá không khớp: dừng và báo nguyên văn. Không dùng `--allow-missing` trừ khi người
dùng bảo. Phát đủ thì script tự xoá bộ cài tải về trong `dist/installer/` (bản phát nằm ở `dist/updates/beta/`).

## 7. Chờ server stg tự cập nhật và kiểm

```bash
bash .claude/skills/phat-hanh-stg/scripts/cho-server.sh https://mcah.axalize.vn <commit main seasmart>
bash .claude/skills/phat-hanh-stg/scripts/kiem-bo-cai.sh https://mcah.axalize.vn beta <phiên bản>     # có bản app
bash .claude/skills/phat-hanh-stg/scripts/kiem-bo-cai.sh https://catoro.vn beta <phiên bản>           # có bản app
bash .claude/skills/phat-hanh-stg/scripts/kiem-bo-cai.sh https://mcah.axalize.vn stable              # chỉ kiểm không quá 3 bản
curl -s -o /dev/null -w '%{http_code}\n' https://mcah.axalize.vn/                 # trang giới thiệu (catoro-ldp): 200
curl -s https://mcah.axalize.vn/download/env.json                                # {"beta":true}
```

`cho-server.sh` thoát 1 (quá 20 phút chưa lên) thì dừng: auto-deploy có thể lỗi, nhờ người dùng xem server. Thoát 2
(server chưa có `version.json`, chỉ xảy ra lần đầu) thì kiểm tay: trang mở được, thay đổi mới đã thấy.
`kiem-bo-cai.sh` báo giữ quá 3 bản thì vẫn làm tiếp nhưng ghi rõ vào báo cáo: ổ server sẽ đầy dần.

## 8. Đóng dấu stg

Tên `stg-<ngày>.<lần>`, lần = 1 + số dấu `stg-<ngày>.*` đã có. Cùng một tên ở **cả hai repo** (repo không đổi thì đóng
vào `origin/main` hiện tại của nó), để skill prod biết lấy commit nào:

```bash
git tag -a stg-2026-12-11.1 <commit main> -m "app <phiên bản hoặc 'không đổi'>; seasmart <commit>; catoro-ldp <commit>"
git push origin stg-2026-12-11.1
```

Tag không phải nhánh: không trái luật "không tạo nhánh".

## 9. Báo cáo

Ngắn, tiếng Việt:
- Đã lên stg: dấu, link PR từng repo, phiên bản app (nếu có), https://mcah.axalize.vn/download (khối "Bản thử nghiệm").
- Ghi chú phát hành đã viết (dán nguyên).
- Việc cần thử tay trước khi lên prod (luồng cần dữ liệu thật, cài thử Windows / Mac; Mac ký ad-hoc, xem
  `docs/catoro-testcase-desktop-macos.md`).
- Tệp để ngoài commit, lỗi lint có từ trước, cảnh báo dung lượng (nếu có).
- Câu cuối: thử xong thì nói "phát hành prod" để đưa đúng bản này lên catoro.vn.
