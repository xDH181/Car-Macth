# Hướng Dẫn Kết Nối Supabase Cloud & Chia Sẻ Link Chơi Thử Online

Ứng dụng **CarMatch-Demo** hỗ trợ 2 chế độ tự động:
- **Local Demo Mode (mặc định khi chưa cấu hình `.env.local`):** Toàn bộ màn chơi và lịch sử chơi được lưu trên `LocalStorage` để bạn kiểm thử nhanh cả 3 trang `/#/editor`, `/#/play`, `/#/dashboard` ngay trên máy.
- **Supabase Cloud Mode (khi đã điền `.env.local` hoặc biến môi trường Vercel):** Màn chơi bạn lưu & bật hiển thị sẽ đồng bộ lên Cloud để bạn gửi link `/#/play` cho người khác ở xa chơi, và toàn bộ kết quả sẽ tự đổ về `/#/dashboard` theo thời gian thực.

---

## Bước 1: Tạo Project Supabase miễn phí
1. Truy cập https://supabase.com/dashboard và tạo một project mới (gói Free Tier).
2. Vào mục **SQL Editor** → **New query** → mở file [`supabase/schema.sql`](../supabase/schema.sql), copy toàn bộ nội dung dán vào và bấm **Run**.

## Bước 2: Lấy API Keys & cấu hình Local
1. Trong Supabase Dashboard, vào **Project Settings** → **API** (hoặc **Connect**).
2. Copy 2 giá trị:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **Publishable / anon key** (`eyJ...` hoặc `sb_publishable_...`)
3. Tạo file `projects/CarMatch-Demo/.env.local` (copy từ `.env.example`):
   ```env
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key-here
   ```
4. Khởi động lại `npm run dev`. Góc trên Editor & Dashboard sẽ hiện trạng thái xanh **`Supabase Cloud`**.

## Bước 3: Deploy nhanh lên Vercel (để gửi link qua Internet)
1. Đưa thư mục `projects/CarMatch-Demo` lên Vercel (hoặc chạy `npx vercel` trong thư mục dự án).
2. Khai báo 2 biến môi trường `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` trong Vercel Project Settings.
3. Gửi đường dẫn **`https://<ten-app>.vercel.app/#/play`** cho bạn bè / tester chơi thử!
4. Bạn mở **`https://<ten-app>.vercel.app/#/dashboard`** để theo dõi toàn bộ số liệu chơi thử của mọi người.
