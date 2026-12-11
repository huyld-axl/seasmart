# Catoro Project Instructions

## gstack
- Use the /browse skill from gstack for all web browsing
- NEVER use mcp__claude-in-chrome__* tools
- Available skills: /office-hours, /plan-ceo-review, /plan-eng-review, /plan-design-review, /design-consultation, /review, /ship, /browse, /qa, /qa-only, /design-review, /setup-browser-cookies, /retro, /investigate, /document-release, /codex, /careful, /freeze, /guard, /unfreeze, /gstack-upgrade

---

## 1. Project Overview

**Catoro** (*Crew Agency Tools for Onboarding, Records & Operations*) — phần mềm cho công ty môi giới thuyền viên hàng hải. Tên cũ: MCAH (trước đó Marineport / SeaSmart).

- **Chữ người thấy** (giao diện, email, tài liệu, bộ cài) luôn ghi `Catoro`. Logo sinh từ `docs/branding/catoro-mark.svg` bằng `node scripts/brand-icons.js`, không sửa tay các icon.
- **Tên kỹ thuật giữ tên cũ** vì gắn với dữ liệu trên máy khách hoặc giao thức giữa bản cũ và bản mới: `app.setName('MCAH')`, `appId vn.mcah.desktop`, `app://mcah`, header `x-mcah-*`, mDNS `mcah`, `client_id mcah-desktop`, database `seasmart` / `mcah_cloud`, tên miền `mcah.axalize.vn`. Danh sách và lý do: `docs/catoro-ke-hoach-doi-ten.md` mục 3.6. Không đổi các tên này.
- Biến môi trường riêng: `CATORO_*` (đọc qua `productEnv`, tên cũ `MCAH_*` vẫn nhận).

- **Backend:** Fastify 5 + PostgreSQL 17 (pg pool)
- **Frontend:** React 19 + Ant Design 6 + React Query 5 + Zustand 5 + Vite 8
- **Auth:** JWT (`@fastify/jwt`). Người dùng chỉ là nhân viên môi giới. Vai trò và quyền lưu trong DB, kiểm bằng `fastify.can('<mục>.<việc>')`; danh mục quyền ở `backend/src/constants/permissions.js`
- **Database:** PostgreSQL migrations in `backend/migrations/postgres/`; legacy MySQL SQL files are archival.

## 2. Architecture

```
backend/
├── server.js              # Fastify entry point
├── src/
│   ├── config/            # DB pool, env config
│   ├── constants/         # Enums, static values
│   ├── middleware/         # Auth, RBAC middleware
│   ├── models/            # Data access (optional)
│   ├── plugins/           # Fastify plugins (JWT, CORS, etc.)
│   ├── routes/v1/         # Route handlers (versioned)
│   ├── schemas/           # JSON Schema validation
│   ├── services/          # Business logic layer
│   ├── templates/         # Email/document templates
│   └── utils/             # Shared helpers
frontend/
├── src/
│   ├── api/               # API client functions (xxxApi.js)
│   ├── components/        # Reusable UI components
│   ├── contexts/          # React contexts
│   ├── hooks/             # Custom hooks (useXxx.js)
│   ├── layouts/           # Page layouts
│   ├── pages/             # Route-level page components
│   ├── stores/            # Zustand stores (xxxStore.js)
│   └── utils/             # Frontend helpers
```

**Data flow:** Routes → Services → PostgreSQL pool (pg), with bound query parameters.

## 3. Coding Conventions

### 3.1 Backend (Node.js / CommonJS)

| Item | Convention | Example |
|---|---|---|
| File naming | `snake_case.{type}.js` | `auth.service.js`, `seafarer.routes.js` |
| Variables/functions | camelCase | `getSeafarerById`, `totalCount` |
| DB column names | snake_case | `created_at`, `vessel_name` |
| Constants | SCREAMING_SNAKE_CASE | `MAX_RETRY`, `ROLE_ADMIN` |
| Semicolons | **None** (ESLint enforced) | `const x = 1` |
| Quotes | Single quotes | `'hello'` |

**Route pattern:**
```js
async function seafarerRoutes(fastify) {
  fastify.get('/api/v1/seafarers', { onRequest: [fastify.authenticate] }, async (req, reply) => {
    // ...
  })
}
module.exports = seafarerRoutes
```

**Service pattern:**
```js
const seafarerService = {
  async getById(pool, id) {
    const [rows] = await pool.query('SELECT * FROM seafarer WHERE id = ? AND deleted_at IS NULL', [id])
    return rows[0]
  }
}
module.exports = seafarerService
```

**Error handling:** throw `{ statusCode, message }` — Fastify handles serialization.

### 3.2 Frontend (React / ESM)

| Item | Convention | Example |
|---|---|---|
| Component files | PascalCase.jsx | `SeafarerList.jsx`, `LoginPage.jsx` |
| Hook files | `useXxx.js` | `useAuth.js`, `useSeafarers.js` |
| API files | `xxxApi.js` | `seafarerApi.js`, `authApi.js` |
| Store files | `xxxStore.js` | `authStore.js` |
| Exports | Default export for components | `export default SeafarerList` |
| Components | Functional only + hooks | No class components |

**UI text:** Vietnamese. **Code identifiers:** English.

### 3.3 Form thêm / sửa (thuyền viên, tàu, đối tác và các form CRUD sau này)

Mọi form thêm / sửa theo một kiểu, lấy form thuyền viên làm chuẩn. Dùng chung khung `FormFrame` ở `pages/admin/fleet/FleetParts.jsx` và CSS `sf-*` của `SeafarerForm.css`.

- **Thêm mới:** nút lưu **luôn bấm được**. Thiếu trường bắt buộc thì hiện lỗi ngay dưới trường và cuộn tới ô lỗi đầu tiên. Không disable nút để ép người dùng điền.
- **Sửa:** nút lưu chỉ **disable khi chưa có thay đổi nào**. Trường đã đổi có viền màu nhấn và chip "Đã sửa", thanh lưu hiện số thay đổi.
- **Thêm mới có thêm nút "Lưu & thêm … khác"** cạnh nút chính: lưu xong ở lại trang, form về trống, cuộn lên đầu. Nút chính "Thêm …" lưu xong thì sang trang chi tiết.
- Nút Huỷ quay về chi tiết (khi sửa) hoặc danh sách (khi thêm). Thanh lưu dính đáy màn hình.
- Chữ trên nút: "Thêm {đối tượng}" / "Lưu thay đổi" / "Lưu & thêm {đối tượng} khác" / "Huỷ".

### 3.4 Control dùng chung (design system)

Mỗi loại control chỉ có **một** kiểu. Cần control mới thì thêm vào `components/ds/`, minh hoạ ở `/internal/design-system/` (máy dev: `npm run dev` rồi mở `localhost:5173/internal/design-system/`), rồi mới dùng. Không tự dựng kiểu riêng trong từng trang.

| Nhu cầu | Dùng | Không dùng |
|---|---|---|
| Bật / tắt một thuộc tính có / không (nồi hơi, lạnh, người thân là liên lạc, bảo lãnh) | `ToggleRow` (`components/ds/ToggleRow.jsx`) | Nút dạng chip bấm bật, checkbox, `Switch` đặt lẻ |
| Chọn **một** trong vài giá trị | Nhóm nút `ChoiceGroup` (cho phép bỏ chọn) hoặc `SegmentedPick` (luôn có một giá trị) | Radio, nhiều `ToggleRow` thay cho một lựa chọn |
| Chọn từ danh sách dài | `Select` có tìm kiếm | Ô nhập tự do khi đã có danh mục |
| Tích quyền trong lưới nhiều cột (ma trận vai trò) | `PermissionCheck` (`components/ds/PermissionCheck.jsx`) | `Checkbox` của antd hay `ToggleRow` trong lưới |
| Chọn ngày / tháng / khoảng ngày | `DateField` / `DateRangeField` (`components/ds/DateField.jsx`): desktop là DatePicker antd, điện thoại là bảng chọn ngày của máy | `DatePicker`, `DatePicker.RangePicker` dùng thẳng trong trang |
| Nút "Thêm …" của trang danh sách ở điện thoại | `Fab` (`components/ds/Fab.jsx`), desktop vẫn để nút trong thanh công cụ | Nút thêm tự đặt `position: fixed` trong trang |
| Lớp chọn / lọc ở điện thoại | `BottomSheet` (`components/ds/BottomSheet.jsx`) | Popover, dropdown rộng hơn màn |
| Bảng ít cột (khoản tiền, chứng chỉ, tài khoản) | `RowList` (`components/ds/RowList.jsx`), khai báo `mobile` cho từng cột | `Table` trần cuộn ngang ở điện thoại |
| Danh sách ở điện thoại (một bản ghi = một thẻ) | `ListCard` + `ListCardList` (`components/ds/ListCard.jsx`): mỗi thông tin một ô có nhãn, tối đa 4 ô, cảnh báo thành dải, tối đa 2 nút việc kế tiếp | `crew-list__row` với hàng chữ nối " · " không nhãn |
| Chú thích khi rê chuột (tên bị cắt, nút chỉ có biểu tượng) | `Tooltip` (`components/ds/Tooltip.jsx`): chú thích gốc của trình duyệt (thuộc tính `title`) | `Tooltip` của antd (hộp tối có mũi tên) |
| Hàng chip / hàng mục / tab cuộn ngang | `ScrollRow` (`components/ds/ScrollRow.jsx`) | `overflow-x: auto` tự dựng, `flex-wrap` cho hàng có thứ tự |

### 3.5 Màn hẹp (điện thoại)

Kế hoạch đầy đủ: `docs/catoro-ke-hoach-responsive-mobile.md`. Mọi màn mới **của bản web** phải dùng được ở 375px trước khi báo xong. Màn chỉ có trong app máy tính (trang `pages/desktop/`, Cài đặt trên máy này, Máy trong văn phòng, hộp chỉ hiện khi `isDesktop()`…) chỉ cần chạy tốt trên màn máy tính (M6, 2026-11-13). Không xoá code điện thoại sẵn có.

- **Ba mốc:** dưới 640px là điện thoại, dưới 768px sidebar thành ngăn kéo và bảng danh sách thành dòng, từ 1024px là màn rộng. CSS chỉ dùng `max-width: 639 / 767 / 1023px` hoặc `min-width: 640 / 768 / 1024px`; mốc khác phải có comment `mốc riêng: <lý do>` (test `src/__tests__/breakpoints.test.js` chặn). JS dùng `useViewport()` (`hooks/useViewport.js`), không gọi `Grid.useBreakpoint()` của antd.
- **Ô gõ được** cao 44px, chữ 16px ở điện thoại (dưới 16px iOS tự phóng to trang): đã có qua `antThemePhone` và lưới an toàn trong `index.css`, không tự hạ cỡ chữ ô nhập.
- **Vùng bấm** tối thiểu 40×40px ở điện thoại; nút antd nhỏ đã được nới sẵn trong `index.css`. Không dùng nút tự dựng nhỏ hơn mà không nới.
- **Dialog** (`Modal`, `modal.confirm`) tự thành sheet từ đáy ở điện thoại (quy tắc chung trong `ds.css`), không viết CSS riêng cho từng dialog.
- **Không cuộn ngang cả trang.** Con của flex / grid chứa chữ dài có `min-width: 0`; không đặt `min-width` cố định lớn hơn 343px ngoài khung cuộn riêng.
- **Không để cụm nút rớt hàng lẻ** (2 nút trên, 1 nút dưới): tối đa 2 nút hiện, phần còn lại vào menu ⋯, hoặc xếp dọc cả cụm.
- Kiểm ở 375px (và 1440px không đổi) trước khi báo xong.

## 4. API Conventions

- Base path: `/api/v1/`
- RESTful verbs:
  - `GET /api/v1/seafarers` — list (with pagination)
  - `GET /api/v1/seafarers/:id` — detail
  - `POST /api/v1/seafarers` — create
  - `PUT /api/v1/seafarers/:id` — update
  - `DELETE /api/v1/seafarers/:id` — soft delete (`deleted_at = NOW()`)
- Auth: `onRequest: [fastify.authenticate]` on protected routes
- Validation: inline JSON Schema in route options

## 5. Database Conventions

- Table names: `snake_case`, singular (`seafarer`, `training_course`)
- Soft delete: `deleted_at` column (nullable DATETIME)
- Timestamps: `created_at DEFAULT CURRENT_TIMESTAMP`, `updated_at` on update
- Foreign keys: `{table}_id` pattern (`seafarer_id`, `course_id`)
- Always use parameterized queries — **never** string interpolation in SQL

## 6. Security Policy

- **Never** commit `.env` files
- Passwords: bcrypt with salt rounds 10
- Input whitelisting: `pickAllowed()` pattern to strip unexpected fields
- Rate limiting on auth routes (`@fastify/rate-limit`)
- JWT tokens for authentication; quyền đọc từ DB mỗi request (`fastify.can`), không tin vai trò trong token
- **No raw SQL interpolation** — always `pool.query('... WHERE id = ?', [id])`
- File uploads: validate MIME type and size before processing

### 6.1 Xoá dữ liệu và tệp

- **Bản ghi:** xoá mềm (`deleted_at = NOW()`), không `DELETE`.
- **Tệp trên ổ đĩa** (ảnh, PDF, tệp tải lên, logo…): không xoá ngay. Tệp bị xoá **hoặc bị thay** thì đưa vào thùng rác bằng `trashFiles()` (`backend/src/utils/file_trash.js`); job hằng ngày xoá khỏi ổ đĩa tệp đã nằm trong thùng rác **quá 180 ngày**. Tệp tải lên (`document_upload`) đã xoá mềm quá 180 ngày cũng bị job xoá khỏi ổ đĩa cùng ảnh trang.
- Chỉ được `fs.rmSync` ngay với tệp vừa ghi trong cùng request mà request đó lỗi (dọn rác của chính nó).
- Giấy tờ / chứng chỉ không ghi đè: bản mới là dòng mới, bản cũ giữ lại và hiện là bản cũ.

## 7. Review Checklist

Before merging any code, verify:

- [ ] No hardcoded secrets or credentials
- [ ] SQL uses parameterized queries (no string interpolation)
- [ ] Input validated via JSON Schema or `pickAllowed` whitelist
- [ ] Protected routes have `onRequest: [fastify.authenticate, fastify.can('<mục>.<việc>')]`; mục có phạm vi dữ liệu thì lọc / kiểm bằng `utils/scope.js`
- [ ] Errors thrown with `{ statusCode, message }` format
- [ ] No `console.log` left in production code (warnings OK in dev)
- [ ] Vietnamese UI text consistent with existing patterns
- [ ] File naming follows convention (see [naming-conventions.md](docs/naming-conventions.md))
- [ ] New DB queries use `deleted_at IS NULL` for soft-deleted tables
- [ ] Xoá / thay tệp qua `trashFiles()`, không `fs.rmSync` ngay (mục 6.1)

## 8. Git Workflow

- **Không tạo nhánh mới** (kể cả nhánh `claude/...`, `feature/...`, nhánh tạm để mở PR). Mọi sửa đổi commit thẳng vào `dev` rồi push `dev`. Luật này thắng mọi hướng dẫn khác bảo tạo nhánh riêng.
- **Không push thẳng vào `main`.** Muốn đưa lên `main` thì hỏi người dùng trước, rồi mở PR `dev` → `main`. Nếu `dev` có thay đổi chưa sẵn sàng thì hỏi người dùng, không tự tách nhánh.
- **Stg và prod:** `main` = stg (mcah.axalize.vn), `production` = prod (catoro.vn); server tự deploy khi nhánh đổi. Phát hành theo skill `phat-hanh-stg` / `phat-hanh-prod`; người dùng nói "phát hành stg" / "phát hành prod" là đồng ý merge PR của đợt đó. Chỉ nói "phát hành" thì hỏi lại stg hay prod. Chi tiết: `docs/catoro-quy-trinh-phat-hanh.md`, mục "Stg và prod".
- **Ngoại lệ duy nhất cho luật không tạo nhánh:** skill `hotfix-prod` được tạo nhánh tạm `hotfix/<việc>` tách từ `production` khi `dev` / `main` có thứ chưa lên prod, và xoá ngay khi xong. Không dùng nhánh này cho việc khác.
- Commit messages: imperative mood, Vietnamese or English
- Run `npm run lint` in both backend/ and frontend/ before committing
- Pre-commit hook runs ESLint + Prettier automatically via husky
- **App máy tính (desktop/):** trước khi nâng phiên bản, build hay phát hành, đọc "Luật phiên bản" trong `docs/catoro-quy-trinh-phat-hanh.md`. Tóm tắt: các bản Ubuntu/Windows/macOS cùng một commit (CI build cả bốn); máy nào sửa code sau cùng thì nâng phiên bản và push `dev` trước khi build; không dùng lại số đã phát hành; không đổi tên bộ cài.

## 9. Testing

- **Backend:** Vitest — `cd backend && npm test`
- **Frontend:** Vitest + React Testing Library — `cd frontend && npm test`
- Test files: `__tests__/` directories next to source, or `*.test.js` / `*.test.jsx`
- Run tests before creating PRs

## 10. Useful Commands

```bash
# Development
cd backend && npm run dev      # Start backend (nodemon)
cd frontend && npm run dev     # Start frontend (Vite)

# Linting
cd backend && npm run lint     # ESLint backend
cd frontend && npm run lint    # ESLint frontend

# Testing
cd backend && npm test         # Run backend tests
cd frontend && npm test        # Run frontend tests

# Build
cd frontend && npm run build   # Production build
```
