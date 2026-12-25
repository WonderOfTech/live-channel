# Kênh Live của Loves Only You

Website nội bộ cho fanpage Uma Musume tiếng Việt. Frontend React + Vite + TypeScript, host trên GitHub Pages; dữ liệu và edge functions chạy trên Supabase (miễn phí).

## Cài đặt từng bước

### 1. Tạo repo GitHub và push code
1. Tạo repo mới trên GitHub (ví dụ `kenh-live`).
2. `git remote add origin <url>` rồi `git push -u origin main`.

> [Ảnh chụp: tạo repo]

### 2. Bật GitHub Pages
Settings > Pages > **Source: GitHub Actions**.

> [Ảnh chụp: cài đặt Pages]

### 3. Tạo project Supabase
Vào https://supabase.com, tạo project mới (gói Free). Ghi lại **Project URL** và **anon key** (Settings > API; ở giao diện Supabase mới, key này có thể được gọi là **publishable key**).

> [Ảnh chụp: Settings > API]

### 4. Chạy migration
Mở **SQL Editor**, lần lượt dán và Run từng file trong `supabase/migrations/` theo đúng thứ tự số (`0001_init.sql`, `0002_grant_service_role.sql`, `0003_artist_added_by.sql`). Khi cập nhật bản mới, chạy các migration mới **trước** khi deploy functions.

### 5. Lấy Gemini API key
Vào Google AI Studio (https://aistudio.google.com/apikey), tạo API key.

### 6. Cài Supabase CLI và deploy functions
```bash
# Supabase CLI v3 đã có sẵn trong devDependencies (sau `npm install`), chạy qua npx
npx supabase login
npx supabase link --project-ref <project-ref>

# CLI v3 hỏi xác nhận (mặc định No) trước mọi thay đổi trên project; --yes để đồng ý luôn
npx supabase secrets set GEMINI_API_KEY=<gemini-key> TEAM_PASSCODE=<mat-khau-nhom> --yes

# Deploy tất cả function trong supabase/functions
npx supabase functions deploy --yes
# Hoặc từng function: npx supabase functions deploy add-post --yes
```
Nên dùng một cụm mật khẩu dài (ít nhất 4 từ) cho `TEAM_PASSCODE`, và chỉ gửi riêng tư cho từng thành viên team (tin nhắn riêng, không đăng nơi công khai). Nếu quên đặt `TEAM_PASSCODE`, các function trả lỗi `not_configured` (500).
`supabase/config.toml` đã đặt `verify_jwt = false` cho từng function (xác thực bằng header `x-team-passcode`), nên không cần thêm `--no-verify-jwt`. Nếu CLI của bạn không đọc config, hãy thêm `--no-verify-jwt` vào từng lệnh deploy.

### 7. Cấu hình GitHub (Settings > Secrets and variables > Actions)
- Tab **Variables**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- Tab **Secrets**: `TEAM_PASSCODE` (cùng giá trị đã đặt ở Supabase; nếu sai, workflow keepalive sẽ gửi sai mã và làm kích hoạt cơ chế khóa nhập sai)

**Hãy đặt xong các biến này trước lần deploy đầu tiên.** Nếu thiếu, workflow vẫn build nhưng hiện cảnh báo và site sẽ báo "Chưa cấu hình Supabase". Sau đó push lên `main` (hoặc chạy tay workflow **Deploy**) để xuất bản site.

### 8. Chia sẻ Google Sheet worklog
Mở sheet `1w-RnsChsVtOMnlryi_hcmSSNGZt0vZUnhf5Z6Hkunag` > Chia sẻ > **Anyone with the link: Viewer**. Nếu không, trang Lịch sẽ không tải được.

### 9. Bật đăng ký lịch (ghi vào Google Sheet)
Nút "Đăng ký ca" trên trang Lịch ghi tên vào ô trống của tab tuần qua một Google Apps Script (chạy bằng tài khoản chủ sheet, sheet vẫn chỉ cho xem công khai). Ô đã có tên hoặc có "-" sẽ không bị ghi đè.

1. Mở sheet > **Extensions > Apps Script**, dán toàn bộ nội dung `google-apps-script/dang-ky-lich.gs`, lưu.
2. **Project Settings > Script Properties**: thêm `SECRET` = một chuỗi ngẫu nhiên dài (tự tạo, ví dụ `openssl rand -hex 32`).
3. **Deploy > New deployment > Web app**: Execute as **Me**, Who has access **Anyone**. Cấp quyền, rồi copy URL `.../exec`.
4. Đặt secret cho function và deploy:
```bash
npx supabase secrets set SHEET_SCRIPT_URL=<url .../exec> SHEET_SCRIPT_SECRET=<cùng giá trị SECRET> --yes
npx supabase functions deploy register-shift --yes
```
Sửa script sau này: **Deploy > Manage deployments > Edit > New version** để giữ nguyên URL.

### 10. Nhân vật loading
Mây, chú ngựa con chạy ở màn loading, là nhân vật riêng của web và được dựng 3D bằng code: hình dáng, màu và chu kỳ chạy ở `src/lib/runnerPose.ts`, phần vẽ WebGL ở `src/lib/runner3d.ts`. `public/loading/runner.webp` là ảnh tĩnh dùng khi máy không có WebGL hoặc bật giảm chuyển động.

## Workflows
- `deploy.yml`: push `main` -> test, build, deploy Pages.
- `scrape.yml`: thứ Hai hàng tuần 03:00 UTC (và chạy tay) -> `npm run scrape`, commit `public/data` nếu có thay đổi, rồi tự kích hoạt workflow Deploy (push bằng `GITHUB_TOKEN` không tự chạy workflow khác nên scrape gọi `gh workflow run deploy.yml`). Scraper từ chối làm giảm số nhân vật; khi đó workflow báo lỗi để bạn kiểm tra.
- `keepalive.yml`: hằng ngày, ping REST và gọi `purge-trash` để project Free không bị tạm dừng và dọn Thùng rác.

## Phát triển cục bộ
```bash
npm ci
npm test
npm run dev
npm run build
```
Tạo `.env.local` với `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` (không commit).

## Xem log từ terminal (Supabase CLI v3)
Cần `npx supabase login` và `npx supabase link` trước. Với CLI v3, `logs` mặc định đọc stack local; thêm `--remote` để đọc project đã link.
```bash
# Trình xem tương tác (mũi tên chọn, Enter xem chi tiết, L tải thêm, q thoát)
npx supabase logs --remote

# Log của Edge Functions (console.log / lỗi) trong 1 giờ qua, in ra text một lần
npx supabase logs --remote --service functions --since 1h --output-format text

# Request tới functions (method | status | URL), ví dụ tìm lỗi 500
npx supabase logs --remote --service function-edge --since 1h --output-format text

# Lỗi Postgres trong 30 phút qua
npx supabase logs --remote --service postgres --level error --since 30m

# Tìm theo nội dung (chỉ hosted)
npx supabase logs --remote --search "no client IP header" --output-format text

# Danh sách nguồn log (service) hỗ trợ
npx supabase logs sources --remote
```

## Kiểm tra sau khi cài đặt
- [ ] Đã chạy đủ các migration trong `supabase/migrations/` không lỗi.
- [ ] Đã deploy đủ 10 functions và đã đặt secret `TEAM_PASSCODE` (cụm mật khẩu dài).
- [ ] **Bắt buộc:** xác định header IP mà Supabase thực sự chuyển tiếp (`cf-connecting-ip`, `x-real-ip` hay `x-forwarded-for`). Cách làm: tạm thêm `console.log(["cf-connecting-ip","x-real-ip","x-forwarded-for"].map(h => [h, req.headers.get(h)]))` (chỉ log các header IP, không log toàn bộ header vì sẽ lộ `x-team-passcode` và `Authorization`) vào `clientIp` trong `supabase/functions/_shared/auth.ts`, deploy, gọi một function, xem log (Dashboard > Edge Functions > Logs, hoặc `npx supabase logs --remote --service functions --since 15m --output-format text`), rồi gỡ dòng log. Sau đó gửi 6 lần mã sai kèm header giả `x-forwarded-for: 9.9.9.9` (đổi giá trị mỗi lần) và kiểm tra lần thứ 6 vẫn bị khóa; nếu không bị khóa nghĩa là header giả đang được tin, cần đổi thứ tự ưu tiên trong `clientIp`. Nếu log cảnh báo `no client IP header` xuất hiện, mọi người dùng chung một nhóm "unknown" và 5 lần sai của bất kỳ ai sẽ khóa cả team.
- [ ] Trang Lịch tải được dữ liệu sau khi sheet được chia sẻ.
- [ ] Đăng ký thử một ca trống trên trang Lịch, tên hiện ra trong sheet (cần bước 9).
- [ ] Thêm một bài JP bằng link.
- [ ] Thêm một quyền (permission) kèm ảnh.
- [ ] Xem proofs bằng passcode.
- [ ] Xóa rồi khôi phục một mục trong Thùng rác.
