# PRODUCT DISCOVERY BRIEF (PHASE 2): Player Portal & Playtest Analytics Dashboard

> **Dự án:** CarMatch-Demo  
> **Người phụ trách:** Agent BA (Business Analyst & Discovery)  
> **Ngày lập:** 2026-12-17  
> **Trạng thái:** Chờ xác nhận phạm vi Phase 2 & `PASS GATE 5` để bàn giao sang Agent A/B/C/D triển khai Gate 6 & Gate 7.

---

## 1. Tuyên Bố Vấn Đề (Problem Statement)
Sau khi thiết kế màn chơi trên **CarMatch Studio**, nhà thiết kế cần gửi link cho **người chơi khác ở xa qua Internet** để chơi thử thực tế mà không để họ vô tình chỉnh sửa bản thiết kế, đồng thời cần **thu thập dữ liệu định lượng** (thời gian hoàn thành, số lần dùng từng loại trợ giúp ở mỗi lượt thử, số lần thua và thắng) trên một **Dashboard tập trung** nhằm đánh giá độ khó và cân bằng màn chơi.

---

## 2. Kiến Trúc Điều Hướng 3 Trang (Hash URL Routing)

| Đường dẫn URL | Vai trò | Đối tượng | Quyền hiển thị điều hướng |
|:---|:---|:---|:---|
| `/#/editor` (mặc định) | **Level Designer Studio** | Nhà thiết kế (Bạn) | Có thanh chuyển nhanh sang **`Trang Chơi thử`** (mở/copy link `/#/play`) và **`Dashboard`** (`/#/dashboard`), kèm công tắc **Ẩn/Hiện với người chơi** cho từng màn. |
| `/#/play` | **Trang Người Chơi (Player Portal)** | Người chơi thử (từ xa) | **Ẩn hoàn toàn** thanh chuyển sang Editor và Dashboard. Vào thẳng màn **Nhập tên** → **Bảng chọn màn chơi** → **Chơi màn & ghi log tự động**. |
| `/#/dashboard` | **Analytics Dashboard** | Nhà thiết kế (Bạn) | Quan sát dữ liệu chơi của mọi người chơi từ Cloud Database, lọc theo màn/người chơi, xem biểu đồ độ khó, xuất CSV và có nút quay lại **Editor**. |

---

## 3. Luồng Trải Nghiệm & Dữ Liệu Ghi Nhận

### 3.1. Luồng Trang Người Chơi (`/#/play`)
1. **Màn hình Nhập tên (Player Onboarding):**
   - Yêu cầu người chơi nhập tên hiển thị (ví dụ: *"Minh"*, *"Lan"*); tự ghi nhớ trong phiên để không phải nhập lại giữa các màn, có nút **"Đổi người chơi"** ở góc trên.
2. **Bảng chọn Màn chơi (Level Select Grid):**
   - Hiển thị tất cả **các màn đã Lưu + 4 màn mẫu** đang bật trạng thái **Hiển thị với người chơi (`is_published = true`)**.
   - Mỗi thẻ màn chơi hiển thị: Tên màn, kích thước `M × N`, số xe, cùng huy hiệu thành tích cá nhân của người chơi đó (*Đã vượt qua / Số lần thử / Thời gian nhanh nhất*).
3. **Trong lúc chơi & Ghi Telemetry từng lượt thử (`PlayAttempt`):**
   - Đồng hồ đếm thời gian (`mm:ss`) chạy tự động từ nước đi đầu tiên (hoặc lúc vào màn).
   - Mỗi **lượt thử (attempt)** kết thúc khi: **Thắng (`won`)**, **Thua (`lost`)**, hoặc **Bấm Chơi lại / Thoát giữa chừng sau khi đã đi ít nhất 1 nước (`abandoned`)**.
   - Dữ liệu lưu cho **từng lượt thử**:
     - `id`, `player_name`, `level_id`, `level_name`
     - `attempt_number` (lần thử thứ mấy của người chơi này ở màn này)
     - `outcome`: `'won' | 'lost' | 'abandoned'`
     - `duration_seconds` (thời gian chơi tính bằng giây)
     - `moves_count` (tổng số nước đi)
     - `boosters_undo`, `boosters_shuffle`, `boosters_push_out`, `boosters_magnet` (số lượt dùng chi tiết của từng loại trợ giúp trong đúng lượt thử đó!)
     - `created_at` (thời điểm ghi nhận)
   - Khi thắng/thua: hiện màn kết quả rõ ràng kèm nút **Chơi lại**, **Màn tiếp theo**, hoặc **Về bảng chọn màn**.

### 3.2. Trang Analytics Dashboard (`/#/dashboard`)
- **4 Thẻ KPI tổng quan:** Tổng người chơi duy nhất, Tổng lượt thử, Tỉ lệ qua màn chung (Win Rate %), Thời gian vượt màn trung bình & Tổng lượt dùng trợ giúp.
- **Bảng & Biểu đồ Phân tích theo Màn chơi (Level Difficulty Analytics):**
  - Với mỗi màn: Số người chơi, Tổng lượt thử, Số lần **Thắng** vs **Thất bại**, Tỉ lệ thắng (%), Thời gian trung bình (s), Trung bình số trợ giúp dùng mỗi lượt (phân tách 4 loại).
- **Bảng Tổng hợp theo Người chơi (Player Summary):**
  - Với mỗi người chơi: Số màn đã vượt qua, Tổng lượt Thắng / Thất bại, Tổng thời gian chơi, Tổng lượt trợ giúp đã dùng.
- **Nhật ký chi tiết từng lượt thử (Attempt Log Table):**
  - Lọc theo **Tên người chơi**, **Màn chơi**, **Kết quả (Tất cả / Thắng / Thua / Bỏ dở)**.
  - Hiển thị rõ từng dòng: Người chơi | Màn chơi | Lần thử # | Kết quả | Thời gian | Số bước | Chi tiết trợ giúp (`Undo / Shuffle / Đẩy 3 / Nam châm`) | Thời điểm.
- **Tiện ích:** Nút **Làm mới dữ liệu (Refresh)**, chỉ báo trạng thái kết nối (**Supabase Cloud** vs **Local Demo Mode**), và nút **Export CSV** tải báo cáo về Excel/Google Sheets.

---

## 4. Hạ Tầng Cloud Database (Supabase + Graceful Local Fallback)
- **Supabase Postgres (Zero-cost Free Tier):**
  - Cung cấp sẵn file [`supabase/schema.sql`](../../supabase/schema.sql) tạo 2 bảng chuẩn (`car_match_levels` & `car_match_play_attempts`) với Row Level Security (RLS) phù hợp cho mô hình gửi link playtest không cần đăng nhập phức tạp.
  - Cấu hình qua biến môi trường chuẩn Vite: `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` (kèm hướng dẫn chi tiết từng bước tại `docs/SUPABASE_SETUP.md` + sẵn sàng deploy lên Vercel miễn phí để gửi link Internet).
- **Chế độ Local Fallback thông minh:**
  - Khi chưa điền `.env` Supabase (chạy test cục bộ trên máy), hệ thống tự động lưu/đọc đồng bộ qua `LocalStorage` cùng đúng giao diện API, giúp bạn test trọn vẹn cả 3 trang `/#/editor`, `/#/play`, `/#/dashboard` ngay lập tức; ngay khi dán 2 khóa Supabase vào `.env` (hoặc Vercel Environment Variables), mọi màn chơi & lịch sử chơi tự động đồng bộ lên Cloud!

---

## 5. Lộ Trình Triển Khai Phase 2 (Gate 6 & Gate 7)

| Gate | Tên Gate | Nội dung chính |
|:---:|:---|:---|
| **Gate 6** | **Supabase Cloud Sync, Hash Routing & Player Portal (`/#/play`)** | `@supabase/supabase-js`, `supabase/schema.sql`, `docs/SUPABASE_SETUP.md`, Dual-mode Cloud/Local Repository, nút Ẩn/Hiện màn chơi với người chơi & Copy link `/#/play`, Hash Router 3 trang, Trang Người Chơi (Nhập tên → Chọn màn → Chơi thử có bộ đếm giờ & ghi nhận chi tiết từng lượt thử) + Unit tests Vitest. |
| **Gate 7** | **Analytics Dashboard (`/#/dashboard`), Visual QA & E2E** | Trang Dashboard đầy đủ KPI, biểu đồ/bảng phân tích theo Màn chơi & theo Người chơi, bảng lịch sử chi tiết từng lượt thử (có lọc + Export CSV), kiểm thử E2E Chrome thực toàn bộ luồng Editor → Publish → Player nhập tên & chơi (thắng/thua/dùng booster) → Dashboard hiển thị đúng số liệu + Visual QA 5 viewports. |
