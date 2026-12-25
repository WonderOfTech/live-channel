# Wheelspin: thiết kế

**Mục đích:** trang `/wheelspin` để bốc ngẫu nhiên một artist (từ Permissions) hoặc một uma (từ Details).

**Đã chốt với người dùng**
- Hai lựa chọn "Quay artist" và "Quay uma", mỗi vòng có danh sách, chế độ và lịch sử riêng.
- Chế độ giữ tên hoặc bỏ tên vừa trúng; thêm, bớt tên; lưu lịch sử quay.
- Lưu trên từng máy (localStorage), không cần mật khẩu nhóm.

**Các cách lưu đã cân nhắc**
- Từng máy (đã chọn): dùng ngay, không đụng backend; lịch sử không chia sẻ giữa các thành viên.
- Chung cả team: cần bảng Supabase, edge function và mật khẩu nhóm khi quay.

**Quy tắc**
- Chỉ lưu phần khác biệt so với danh sách gốc (id đã bỏ, tên tự thêm), nên artist mới tự xuất hiện trên vòng.
- Bớt tên không ảnh hưởng Permissions hay Details.
- Người trúng được chọn trước bằng `crypto.getRandomValues`, xác suất đều; hoạt ảnh chỉ dừng đúng ô đó.
- "Khôi phục" đưa lại mọi tên đã bỏ và giữ nguyên tên tự thêm.
- Bấm ✕ ở tên tự thêm là xóa hẳn; tên tự thêm bị bỏ do quay trúng thì vẫn khôi phục được.
- Lịch sử giữ 200 lượt gần nhất cho mỗi vòng.
- `prefers-reduced-motion`: hiện kết quả ngay.

**Ngoài phạm vi:** trọng số, đồng bộ giữa các máy, âm thanh.
