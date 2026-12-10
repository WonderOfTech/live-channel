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
Vào https://supabase.com, tạo project mới (gói Free). Ghi lại **Project URL** và **anon key** (Settings > API).

> [Ảnh chụp: Settings > API]

### 4. Chạy migration
Mở **SQL Editor**, dán toàn bộ nội dung `supabase/migrations/0001_init.sql` rồi Run.

### 5. Lấy Gemini API key
Vào Google AI Studio (https://aistudio.google.com/apikey), tạo API key.

### 6. Cài Supabase CLI và deploy functions
```bash
# Không cần cài đặt: dùng npx (trên Windows cũng có thể cài bằng scoop, xem docs của Supabase)
npx supabase login
npx supabase link --project-ref <project-ref>

npx supabase secrets set GEMINI_API_KEY=<gemini-key> TEAM_PASSCODE=<mat-khau-nhom>

npx supabase functions deploy add-post
npx supabase functions deploy retranslate-post
npx supabase functions deploy upsert-artist
npx supabase functions deploy upload-proof
npx supabase functions deploy list-proofs
npx supabase functions deploy delete-item
npx supabase functions deploy restore-item
npx supabase functions deploy purge-trash
```
`supabase/config.toml` đã đặt `verify_jwt = false` cho từng function (xác thực bằng header `x-team-passcode`), nên không cần thêm `--no-verify-jwt`. Nếu CLI của bạn không đọc config, hãy thêm `--no-verify-jwt` vào từng lệnh deploy.

### 7. Cấu hình GitHub (Settings > Secrets and variables > Actions)
- Tab **Variables**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- Tab **Secrets**: `TEAM_PASSCODE` (cùng giá trị đã đặt ở Supabase)

**Hãy đặt xong các biến này trước lần deploy đầu tiên.** Nếu thiếu, workflow vẫn build nhưng hiện cảnh báo và site sẽ báo "Chưa cấu hình Supabase". Sau đó push lên `main` (hoặc chạy tay workflow **Deploy**) để xuất bản site.

### 8. Chia sẻ Google Sheet worklog
Mở sheet `1w-RnsChsVtOMnlryi_hcmSSNGZt0vZUnhf5Z6Hkunag` > Chia sẻ > **Anyone with the link: Viewer**. Nếu không, trang Lịch sẽ không tải được.

### 9. Thay ảnh chibi loading
Thay `public/loading/runner.svg` bằng ảnh chibi bạn có quyền sử dụng.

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

## Kiểm tra sau khi cài đặt
- [ ] Đã chạy migration `0001_init.sql` không lỗi.
- [ ] Đã deploy đủ 8 functions.
- [ ] Xác định header IP mà Supabase thực sự chuyển tiếp (`cf-connecting-ip`, `x-real-ip` hay `x-forwarded-for`) để cơ chế khóa nhập sai passcode đúng người (xem `supabase/functions/_shared/auth.ts`).
- [ ] Trang Lịch tải được dữ liệu sau khi sheet được chia sẻ.
- [ ] Thêm một bài JP bằng link.
- [ ] Thêm một quyền (permission) kèm ảnh.
- [ ] Xem proofs bằng passcode.
- [ ] Xóa rồi khôi phục một mục trong Thùng rác.
