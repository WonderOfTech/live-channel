# Web nội bộ "Kênh Live của Loves Only You" — Bản thiết kế

Ngày: 2026-12-09 · Trạng thái: chờ duyệt

## 1. Mục đích

Page Facebook "Kênh Live của Loves Only You" đăng content về Uma Musume (meme, dịch art). Team admin cần một web nội bộ dùng chung để:

- theo dõi tin tức Uma Musume (JP + EN) và bài của các artist đã cho phép, có bản dịch tiếng Việt;
- lưu trữ minh chứng xin permission của từng artist ở một chỗ;
- tra cứu nhanh thông tin nhân vật và lớp học khi làm content;
- xem lịch trực đăng bài hằng tuần.

Ai có link là vào được, không cần đăng nhập, không cần tải gì về. Host miễn phí, không phụ thuộc máy cá nhân.

## 2. Mục tiêu / Không làm / Tuyệt đối tránh

**Mục tiêu**
- Giao diện tông rose (bảng Pink Rose), có sáng/tối, theme mẫu và theme tự chỉnh.
- Hiệu ứng khi chuyển trang; màn loading có chibi đang chạy.
- Các mục: Trang chủ, News, Permissions, Details, Class, Lịch, Cài đặt giao diện.
- Chi phí vận hành 0đ (dùng gói miễn phí).

**Không làm**
- Đăng nhập / tài khoản cá nhân.
- Tự động cào bài từ X (đã chọn hướng bán tự động — xem mục 4).
- Đăng bài lên Facebook từ web.
- Sửa lịch trực từ web (lịch vẫn sửa trong Google Sheet).

**Tuyệt đối tránh**
- Lộ API key (Gemini, Supabase service key) ra phía trình duyệt.
- Web chết khi một nguồn dữ liệu ngoài đổi cấu trúc → dữ liệu nhân vật luôn có bản lưu sẵn trong repo.
- Web bị người ngoài tìm thấy và phá: chặn công cụ tìm kiếm index (`noindex`), mọi thao tác ghi/xóa cần mã chung của team.

## 3. Ràng buộc

- Không có server riêng, không trả phí.
- X không cho đọc bài qua API miễn phí.
- Google Sheet worklog hiện **chưa công khai** → bạn cần đặt quyền "Bất kỳ ai có đường liên kết đều có thể xem" để web đọc được.
- Hình ảnh và text của Cygames / umamusume.com thuộc bản quyền của họ; web chỉ dùng nội bộ, luôn ghi nguồn.

## 4. Các phương án đã cân nhắc

**Lấy bài từ X (News + trang artist)**
1. Nhúng timeline X — miễn phí, nhưng không dịch được, X đôi khi không hiển thị với người chưa đăng nhập.
2. Bot tự cào bằng tài khoản X phụ + GitHub Actions — tự động nhưng dễ hỏng, vi phạm điều khoản X, có thể bị khóa.
3. **Bán tự động (đã chọn):** vẫn nhúng timeline để xem trực tiếp; thành viên dán link bài nào cần thì web tự lấy nội dung + ảnh và dịch bằng AI. Ổn định, gần như miễn phí, team chọn lọc được bài.

**Công cụ dịch:** Grok (trả phí, cần nạp trước) vs **Gemini (đã chọn, gói miễn phí)**. Code tách riêng phần dịch để đổi sang Grok chỉ cần sửa một chỗ.

**Nơi lưu ảnh upload:** Firebase (cần khai báo thẻ thanh toán để dùng Storage) / server riêng (tốn phí) / **Supabase (đã chọn, miễn phí 1GB lưu trữ + database + hàm chạy server)**.

## 5. Kiến trúc

```
Trình duyệt ──► GitHub Pages (React + Vite, web tĩnh)
   │               ├─ data/characters.json, data/classes.json  (cập nhật hằng tuần bởi GitHub Actions)
   │               └─ đọc Google Sheet worklog trực tiếp
   └──► Supabase
          ├─ Database: artists, permission_proofs, posts   (ai cũng đọc được, không ai ghi trực tiếp)
          ├─ Storage: ảnh permission
          └─ Edge Functions (giữ API key + mã team):
               add-post     → FxTwitter API lấy bài → Gemini dịch → lưu
               upsert-artist / upload-proof / delete-item  → kiểm tra mã team → ghi
```

- **Frontend:** React + Vite + TypeScript, React Router dạng `HashRouter` (GitHub Pages không hỗ trợ route phía server), Framer Motion cho chuyển trang.
- **Bảo mật ghi dữ liệu:** Row Level Security của Supabase cho phép `select` công khai, cấm mọi `insert/update/delete` từ khóa công khai. Mọi thao tác ghi đi qua Edge Function, hàm so mã team (`TEAM_PASSCODE`, biến môi trường) rồi ghi bằng service key. Mã team được nhập một lần, lưu trong `localStorage` của máy đó.
- **Deploy:** GitHub Actions build và đẩy lên GitHub Pages mỗi lần push nhánh `main`.

## 6. Các trang

### 6.1 Trang chủ
Lời chào + lối tắt tới các mục; khối "Hôm nay ai trực" (lấy từ Lịch); 5 bài News mới nhất đã dịch.

### 6.2 News
Hai tab: **Uma Musume JP** (`@uma_musu`) và **Uma Musume EN** (`@umamusume_eng`). Mỗi tab có:
- **Bài đã lưu & dịch** (từ Supabase): thẻ bài gồm ảnh/video thumbnail, text gốc, bản dịch tiếng Việt, thời gian đăng, link gốc, người thêm. Nút "Dịch lại" và "Xóa" (cần mã team).
- Nút **"+ Thêm bài từ link"**: popup dán link X → hiện preview → lưu. Link phải thuộc đúng tài khoản của tab (nếu không, báo lỗi).
- **Timeline trực tiếp:** khung nhúng timeline X; nếu X không hiển thị được thì hiện nút "Mở trên X".

### 6.3 Permissions
- **Danh sách artist** dạng lưới thẻ: avatar, tên, @handle, số minh chứng, ngày cập nhật gần nhất. Có ô tìm kiếm.
- Nút **"+ Thêm permission"** mở popup:
  - Link X của artist (bắt buộc, ví dụ `https://x.com/ND_dokutokage`). Nếu artist đã có thì gắn vào artist đó, chưa có thì tạo mới; tên hiển thị và avatar lấy tự động qua FxTwitter, sửa tay được.
  - Ảnh chụp minh chứng (một hoặc nhiều ảnh, kéo thả hoặc dán từ clipboard; nén ảnh phía trình duyệt về tối đa ~1600px để tiết kiệm dung lượng).
  - Ghi chú (phạm vi được phép: dịch / đăng lại / chỉnh sửa…), tên người upload.
- **Trang riêng mỗi artist** (`/permissions/<handle>`): thông tin artist + link X; thư viện ảnh minh chứng (bấm để phóng to); danh sách bài đã dịch của artist (thêm bằng link như News, link phải thuộc artist này); timeline X nhúng.

### 6.4 Details (nhân vật)
- Lưới nhân vật có tìm kiếm (tên EN/JP) và lọc (ký túc xá, lớp, …).
- Trang chi tiết mỗi nhân vật: ảnh, tên EN/JP, diễn viên lồng tiếng, sinh nhật, chiều cao, số đo, ký túc xá, lớp/năm học, giới thiệu, và link về từng nguồn.
- Nguồn: umamusume.com/characters, umamusu.wiki/List_of_Characters, ウマ娘.攻略.tools/characters, umamusume.fandom.com Category:Characters.
- Script Node (`scripts/scrape-characters.ts`) lấy và gộp dữ liệu theo tên nhân vật (chuẩn hóa tên EN). Nguồn nào lỗi thì giữ dữ liệu cũ của nguồn đó. Chạy hằng tuần bằng GitHub Actions; nếu dữ liệu đổi thì commit `public/data/characters.json`.
- Ảnh: dùng link ảnh gốc từ nguồn; nếu không tải được thì hiện ảnh thay thế.

### 6.5 Class
- Dữ liệu từ `ウマ娘.攻略.tools/characters/attributes/room/class` (scraper chung với Details → `public/data/classes.json`).
- Hiển thị theo nhóm năm học → lớp → danh sách nhân vật (avatar nhỏ, bấm sang trang Details).

### 6.6 Lịch
Cấu trúc sheet hiện tại (đã kiểm tra):
- Mỗi tuần một tab, tên dạng `07/12 - 13/12`. Hàng 1: tiêu đề "Worklog …". Hàng 3: `Khung giờ / Ca | Thứ 2 … Thứ 7 | Umaday`. Các hàng tiếp theo: khung giờ (7h, 10h, 17h — chỉ Umaday, 19h) và tên người trực mỗi ô. Dòng "Umaday của tuần này:" ghi nhân vật của Umaday.
- Có thêm tab "Danh sách Umamusume" (danh sách tên) — web không dùng.

Web hiển thị:
- Bảng thời khóa biểu của tuần, mặc định là tuần chứa hôm nay (dựa theo tên tab); có nút chuyển tuần trước/sau.
- Tô nổi bật cột hôm nay và khung giờ đang/sắp tới; ô "-" hiện mờ.
- Bộ lọc "Chỉ xem ca của tôi" (chọn tên, lưu trên máy).
- Hiện "Umaday của tuần này" và nút "Mở Google Sheet".
- Đọc bằng endpoint `gviz` của Google Sheet (không cần API key) → **bắt buộc sheet phải được chia sẻ công khai dạng xem**. Đọc theo nhãn ("Khung giờ / Ca", "Umaday của tuần này:") chứ không theo số hàng cố định, để thêm khung giờ mới không làm hỏng.

### 6.7 Cài đặt giao diện
- Nút sáng/tối trên thanh điều hướng (mặc định theo hệ điều hành).
- Theme mẫu: **Pink Rose** (mặc định, theo bảng màu bạn gửi), **Sakura** (hồng nhạt sáng), **Night Rose** (tối, nhấn hồng), **Lavender Dream**.
- Theme tự chỉnh: chọn màu chính, màu nhấn, màu nền; xem trước trực tiếp; nút khôi phục mặc định. Lưu trong `localStorage`.
- Cài đặt bằng biến CSS (`--color-primary`, …) nên đổi theme tức thì.

Bảng Pink Rose: `#B66878`, `#C98895`, `#D49BA7`, `#DAABB5`, `#EFC3CA`; màu cuối ảnh ghi `#FAA943` (là màu cam, có lẽ ghi nhầm) — ô màu thực tế là hồng rất nhạt nên dùng `#F8D9DF`.

## 7. Chuyển động

- **Chuyển trang:** Framer Motion `AnimatePresence`, trang cũ mờ dần + trượt nhẹ, trang mới hiện lên (~300ms). Tôn trọng cài đặt "giảm chuyển động" của hệ điều hành.
- **Loading:** màn chờ lúc mở web và khi một trang tải dữ liệu lâu hơn 300ms: chibi chạy ngang trên đường đua, có thanh tiến trình.
  - Không dùng sprite gốc của trang chính thức (tài sản Cygames). Bạn cung cấp ảnh chibi Special Week (GIF/sprite sheet từ artist đã cho phép, hoặc tự vẽ). Trong lúc chờ, dùng một hình chibi SVG đơn giản tự vẽ làm tạm; đổi ảnh chỉ cần thay file `public/loading/runner.*`.

## 8. Dữ liệu (Supabase)

```
artists           id, handle (unique, chữ thường), display_name, avatar_url, x_url, created_at, updated_at
permission_proofs id, artist_id → artists, image_path, note, uploaded_by, created_at
posts             id, source ('uma_jp' | 'uma_en' | 'artist'), artist_id (nullable),
                  tweet_id (unique), tweet_url, author_handle, text_original, text_vi,
                  media (jsonb: [{type, url, thumb}]), posted_at, added_by, created_at
```

Storage bucket `proofs` **riêng tư** (bạn đã chọn: phải nhập mã team mới xem được ảnh minh chứng). Bảng `permission_proofs` cũng không cho đọc công khai. Edge Function `list-proofs` kiểm tra mã team rồi trả danh sách kèm link ảnh có hạn (signed URL, 1 giờ). Người chưa nhập mã vẫn thấy danh sách artist, số minh chứng và bài đã dịch, nhưng ảnh minh chứng hiện ô khóa "Nhập mã team để xem".

## 9. Edge Functions

| Hàm | Việc làm |
|---|---|
| `add-post` | kiểm tra mã team → tách handle + id từ link → gọi `api.fxtwitter.com/<handle>/status/<id>` → kiểm tra handle khớp nguồn → dịch bằng Gemini → lưu `posts`. Trùng `tweet_id` thì trả về bài đã có. |
| `retranslate-post` | dịch lại một bài. |
| `upsert-artist` | tạo/sửa artist, lấy avatar + tên qua FxTwitter. |
| `upload-proof` | nhận ảnh đã nén → lưu Storage → ghi `permission_proofs`. |
| `list-proofs` | kiểm tra mã team → trả danh sách minh chứng của artist kèm signed URL (1 giờ). Số minh chứng công khai lấy từ một view chỉ đếm, không lộ ảnh. |
| `delete-item` | xóa bài / minh chứng / artist (artist chỉ xóa được khi không còn minh chứng). |

Lời nhắc dịch Gemini: dịch sang tiếng Việt tự nhiên, giữ nguyên tên nhân vật theo cách gọi phổ biến của cộng đồng (tên EN), giữ hashtag và emoji, không thêm giải thích. Model đặt bằng biến môi trường (mặc định Gemini Flash trong gói miễn phí). Phần dịch nằm trong `translate.ts` dùng chung → đổi sang Grok chỉ sửa file này.

## 10. Việc bạn cần tự làm (có hướng dẫn từng bước)

1. Tạo tài khoản GitHub, tạo repo; bật GitHub Pages.
2. Tạo project Supabase (gói Free); chạy file SQL có sẵn để tạo bảng; deploy Edge Functions; đặt biến `GEMINI_API_KEY`, `TEAM_PASSCODE`.
3. Lấy Gemini API key tại Google AI Studio.
4. Đặt Google Sheet worklog sang "Bất kỳ ai có đường liên kết – Người xem".
5. (Tùy chọn) Gửi ảnh chibi Special Week cho màn loading.

Mình không nhập mật khẩu hay key thay bạn; key chỉ được đặt trong Supabase và GitHub Secrets, không nằm trong code.

## 11. Những quyết định mình tự chọn (bạn có thể sửa)

- Giao diện toàn bộ bằng tiếng Việt.
- Ghi/xóa cần một mã chung cho cả team; xem thì ai có link cũng xem được.
- Lịch chỉ xem, sửa vẫn trong Google Sheet.
- Dữ liệu nhân vật cập nhật mỗi tuần một lần.
- Bộ theme mẫu: Pink Rose, Sakura, Night Rose, Lavender Dream.
- Màu cuối bảng Pink Rose dùng `#F8D9DF` thay vì `#FAA943`.

## 11b. Bổ sung sau khi review (mình tự quyết, bạn có thể sửa)

- **Chống phá:** Edge Function giới hạn số lần nhập sai mã (khóa 15 phút sau 5 lần sai mỗi IP); ảnh chỉ nhận JPG/PNG/WebP, tối đa 5MB; đổi mã team bằng cách sửa biến `TEAM_PASSCODE`.
- **Xóa mềm:** thêm cột `deleted_at` cho cả 3 bảng. Mục bị xóa vào "Thùng rác" (khôi phục được) 30 ngày rồi mới xóa hẳn, vì ảnh permission là bằng chứng quan trọng.
- **Khi FxTwitter lỗi:** popup cho nhập tay text + ảnh. `tweet_id` cho phép trống (unique khi có giá trị).
- **Khi Gemini hết lượt miễn phí:** vẫn lưu bài với trạng thái `translation_status = 'pending' | 'done' | 'failed'`, hiện nút "Dịch lại"; cho phép sửa bản dịch bằng tay.
- **Supabase tạm ngưng sau 7 ngày không dùng:** thêm GitHub Action ping Supabase mỗi ngày để giữ project chạy.
- **Dữ liệu nhân vật tối thiểu:** một nhân vật cần có tên EN + ảnh là được hiển thị, các trường khác có gì hiện nấy. Phiên bản đầu ra mắt với những nguồn lấy được, không chờ đủ 4 nguồn.
- **Ảnh nhân vật:** dùng link gốc, có ảnh thay thế khi bị chặn. Nếu nguồn chặn hotlink thì scraper tải ảnh thu nhỏ về lưu trong repo.
- **Lịch — tìm tab tuần:** gviz đọc được tab theo tên (`sheet=<tên>`). Web tính tên tab từ ngày (tuần bắt đầu thứ 2, dạng `dd/MM - dd/MM`), năm lấy theo ngày hiện tại, tuần vắt qua năm mới (`28/12 - 03/01`) xử lý theo ngày bắt đầu. Nút trước/sau thử tab tuần kề; không có tab thì báo "Chưa có lịch tuần này". Team vẫn thêm tab mỗi tuần bằng tay như hiện tại.
- **Địa chỉ web:** `<tên-github>.github.io/<tên-repo>/`, đặt `base` trong Vite tương ứng; tên miền riêng có thể thêm sau.

## 12. Để lại cho người xây dựng

- Bố cục chi tiết, font chữ (gợi ý: một font tròn mềm cho tiêu đề + font dễ đọc hỗ trợ tiếng Việt cho nội dung), icon.
- Cách gộp dữ liệu khi các nguồn nhân vật ghi khác nhau (ưu tiên: trang chính thức > ウマ娘.攻略.tools > umamusu.wiki > fandom).
- Cách xử lý chi tiết khi FxTwitter hoặc Gemini lỗi (báo lỗi rõ ràng, cho phép nhập text/dịch tay).
