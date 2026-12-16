# PRODUCT DISCOVERY BRIEF: CarMatch-Demo (Level Designer & Playtester)

> **Người phụ trách:** Agent BA (Business Analyst & Discovery)  
> **Ngày lập:** 2026-12-16  
> **Tài liệu nguồn:** Yêu cầu người dùng, [`WhiteBoard_minh họa.pdf`](../../WhiteBoard_minh%20h%E1%BB%8Da.pdf), [`Assets/Cars/CarAssets.png`](../../Assets/Cars/CarAssets.png), [`Assets/Blocker/blockers.png`](../../Assets/Blocker/blockers.png), [`Example Map/`](../../Example%20Map/)  
> **Trạng thái:** Đã được người dùng phê duyệt (`APPROVED`) — Đã bàn giao cho **Agent A (Architect)** thiết kế kỹ thuật.

---

## 1. Tuyên Bố Vấn Đề (Problem Statement)
Xây dựng màn chơi cho thể loại game puzzle **Car Match** đòi hỏi kiểm soát chặt chẽ tương tác giữa đường đi (pathfinding), các chướng ngại vật chuỗi (hộp mù, hầm đơn, hầm dài có khóa) và cân bằng bội số của 3 cho từng màu xe. Nếu thiết kế thủ công bằng bảng tính hoặc code cứng, quá trình thử nghiệm (playtest) và tinh chỉnh màn chơi rất chậm và dễ sinh lỗi không giải được.

**CarMatch-Demo** giải quyết vấn đề này bằng một công cụ **Level Designer & Instant Playtester** trên trình duyệt (theo phong cách *Mario Maker / Geometry Dash Editor*), cho phép thiết kế trực quan trên lưới `M × N`, kiểm tra hợp lệ màn chơi theo thời gian thực và chuyển sang chơi thử ngay lập tức với đầy đủ luật chơi và 4 tính năng hỗ trợ (boosters).

---

## 2. Mục Tiêu & Tiêu Chí Thành Công (Goals & Success Metrics)
- **Thiết kế nhanh & trực quan:** Người dùng có thể dựng một màn chơi mới (`M × N`) từ thanh chọn Assets, cấu hình xe ẩn / hầm / chìa khóa và bấm Playtest trong dưới 2 phút.
- **Đúng 100% luật chơi cốt lõi:** Toàn bộ cơ chế Mở mắt/Nhắm mắt (BFS ra lối thoát), Ghép 3 ở hàng chờ 7 ô, 4 loại chướng ngại vật và 4 Boosters vận hành chính xác, nhất quán giữa Edit Mode và Playtest Mode.
- **Hạn chế màn lỗi từ sớm:** Bộ **Level Validator** phát hiện ngay các lỗi phổ biến (số lượng xe theo màu chưa chia hết cho 3, thiếu cặp Chìa khóa – Hầm khóa, deadlock ngay lượt đầu).
- **Trực quan đúng tài sản có sẵn:** Sử dụng trực tiếp các sprite được tách sạch nền trong suốt từ `CarAssets.png` và `blockers.png`.
- **Sẵn sàng trải nghiệm ngay:** Kèm sẵn 4 màn mẫu tái hiện từ thư mục `Example Map/` (`LV5`, `LV6-blindbox`, `LV31`, `LV37`) có thể mở chơi thử hoặc chỉnh sửa tức thì.

---

## 3. Chân Dung Người Dùng (Target Personas)
- **Game / Level Designer (Người dùng chính):** Tạo, chỉnh sửa, kiểm chứng độ khó, tinh chỉnh màu xe ẩn/chướng ngại vật, lưu trữ và xuất/nhập file JSON màn chơi trên máy tính (Desktop / Laptop web browser).
- **Tester / Player (Người chơi thử):** Mở nhanh các màn mẫu hoặc màn vừa thiết kế, trải nghiệm gameplay mượt mà kèm 4 Boosters để kiểm tra cảm giác chơi và tính giải được.

---

## 4. Luật Chơi & Cơ Chế Nghiệp Vụ Đã Chốt (Confirmed Game Rules)

### 4.1. Bảng màu & Trạng thái Xe
- **6 màu xe chuẩn:** Đỏ (`red`), Vàng (`yellow`), Xanh dương (`blue`), Xanh lá (`green`), Tím (`purple`), Cam (`orange`).
- **Luật Mở mắt / Nhắm mắt (BFS Pathfinding):**
  - Một chiếc xe **mở mắt** (có thể click chọn) khi và chỉ khi tồn tại đường đi 4 hướng trực giao (Lên / Xuống / Trái / Phải) qua các **ô trống** thông ra **lối thoát phía dưới** (cạnh đáy của bản đồ dẫn xuống hàng chờ).
  - Nếu không có đường đi thông ra lối thoát phía dưới (bị chặn bởi xe khác hoặc chướng ngại vật), xe ở trạng thái **nhắm mắt** và không thể chọn.
- **Di chuyển & Hàng chờ (Waiting Dock):**
  - Khi chọn một xe mở mắt, xe chạy bám theo đường trống ngắn nhất tới lối thoát phía dưới (hiển thị hướng xe phù hợp: trái / phải / chính diện) rồi đỗ vào **Hàng chờ 7 ô**.
  - **Ghép 3 (Match-3):** Bất kỳ khi nào trong Hàng chờ có đủ **3 xe cùng màu** (không nhất thiết liên tục), 3 xe đó tự động biến mất và các xe còn lại dồn lại.
  - **Thắng (Win):** Toàn bộ xe trên bản đồ (gồm cả xe ẩn trong Hộp mù, Hầm đơn, Hầm dài), hàng chờ và khay phụ đã biến mất hết.
  - **Thua (Lose):** Hàng chờ đầy đủ **7/7 ô** mà không còn bộ 3 cùng màu nào có thể ghép (hoặc không còn nước đi hợp lệ).

### 4.2. Chi tiết 4 loại Chướng Ngại Vật
1. **Ô tường 1×1 (Wall):**
   - Cố định trên bản đồ, không thể di chuyển hay phá bỏ, chặn hoàn toàn lối đi.
2. **Hộp mù (Blind Box `?`):**
   - Tồn tại như tường chặn lối đi.
   - Khi có **ít nhất 1 xe liền kề (4 hướng trực giao)** di chuyển khỏi ô của nó, Hộp mù lập tức vỡ và để lộ chiếc xe bên trong (có thể là xe thường hoặc **xe có cầm Chìa khóa**).
   - Xe mới lộ ra lập tức được cập nhật trạng thái Mở mắt/Nhắm mắt.
3. **Hầm đơn (Single Tunnel):**
   - Chiếm 1×1 ô, có **hướng ra** (hỗ trợ đủ **4 hướng:** Xuống / Trái / Phải / Lên) và **hàng đợi các xe bên trong** (số lượng hiển thị ngay trên thân hầm).
   - **Không thể chứa Hộp mù**, nhưng **có thể chứa xe cầm Chìa khóa**.
   - Hoạt động như tường tại vị trí hầm. Mỗi khi chiếc xe đứng ở ô ngay trước cửa hầm (theo hướng ra) di chuyển đi, lập tức 1 xe tiếp theo trong hầm chạy ra thế chỗ vào ô đó (giữ nguyên Chìa khóa nếu có) và giảm bộ đếm trên hầm đi 1.
   - Khi số xe còn lại về `0`, hầm trở thành ô tường/hầm rỗng.
4. **Hầm dài có khóa + Chìa khóa (Locked Long Tunnel + Key):**
   - Gồm 6 màu tương ứng 6 màu xe/chìa khóa; có chiều dài `L ≥ 2` ô (nằm dọc hoặc ngang, mặc định hướng miệng hầm xuống dưới như `LV31`).
   - **Khi đang khóa:** Toàn bộ `L` ô đóng vai trò như hộp mù/tường kín, che giấu hoàn toàn màu các xe bên trong. Con số hiển thị trên đỉnh hầm thể hiện **số xe còn lại của Hầm đơn ở ô cuối hầm** sau khi mở khóa.
   - **Khi mở khóa:** Xảy ra ngay khi chiếc xe cầm **Chìa khóa cùng màu** di chuyển khỏi bản đồ. Lúc đó, `L - 1` ô phía trước lập tức hiện ra thành **Xe thường, Xe có cầm Chìa khóa, hoặc Hộp mù (kể cả Hộp mù ẩn xe có khóa)**, còn ô cuối cùng (ô thứ `L`) trở thành một **Hầm đơn** (chỉ chứa Xe thường / Xe có khóa, không chứa Hộp mù) hướng về miệng hầm với đúng danh sách/số lượng xe còn lại.

### 4.3. 4 Tùy chọn hỗ trợ (Boosters — theo Whiteboard)
1. **Undo (Quay lại 1 bước):** Hoàn tác hoàn toàn nước đi gần nhất (khôi phục vị trí xe, hộp mù vừa vỡ, xe vừa ra khỏi hầm, trạng thái khóa/mở khóa hầm dài).
2. **Shuffle (Xáo trộn xe):** Xáo trộn vị trí/màu giữa các xe đang hiển thị trên bản đồ (bảo toàn cấu trúc tường/chướng ngại vật và tổng số màu).
3. **Push Out / Extra Bay (Đẩy tối đa 3 xe ra khỏi hàng chờ):** Mỗi lượt dùng đẩy tối đa **3 xe** đầu tiên (hoặc ít hơn nếu không đủ xe/chỗ trống) từ Hàng chờ 7 ô xuống **Khay tạm 7 ô (Holding Bay)** phía dưới. Xe ở Khay tạm có thể bấm để đưa trở lại Hàng chờ khi còn chỗ trống.
4. **Magnet (Nam châm):** Tự động hút các xe cùng màu với **xe ngoài cùng (bên trái nhất)** trong hàng chờ từ bản đồ (hoặc khay tạm) bất kể xe đó có đang bị chặn/nhắm mắt hay không, nhằm hoàn thiện ngay bộ 3 cùng màu và làm chúng biến mất.

---

## 5. Phạm Vi Tính Năng (Feature Scope)

### In-Scope (Bắt buộc cho MVP)
- [ ] **Pipeline xử lý Sprite Assets:** Tự động cắt và tách nền trong suốt từ `Assets/Cars/CarAssets.png` và `Assets/Blocker/blockers.png` thành bộ sprite hoàn chỉnh dùng trong ứng dụng.
- [ ] **Giao diện đúng bố cục Whiteboard:**
  - Khu vực sân chơi chính bên trái/giữa: Header màn chơi, Lưới bản đồ `M × N` có viền đường/lối thoát phía dưới, Hàng chờ 7 ô, Khay tạm 3 ô (khi sử dụng booster đẩy xe), thanh 4 nút Booster.
  - Thanh tùy chọn Assets bên phải (phong cách Mario Maker): Chia rõ nhóm **Xe** và **Chướng ngại vật**, kèm bảng thuộc tính (Inspector) cho ô đang chọn.
- [ ] **Chế độ Thiết kế (Edit Mode):**
  - Tùy chỉnh kích thước bản đồ `M × N` (ví dụ 5×5 đến 12×12).
  - Đặt / xóa / vẽ nhanh Xe (6 màu), gắn/gỡ Chìa khóa (6 màu) trên xe, đặt Tường, Hộp mù, Hầm đơn (4 hướng), Hầm dài có khóa (6 màu, tùy chỉnh độ dài & hướng).
  - Cấu hình màu chi tiết cho từng xe ẩn trong Hộp mù / Hầm đơn / Hầm dài **hoặc** dùng nút **Tự sinh cân bằng chia hết cho 3**.
  - Cấu hình số lượt Booster (có bật/tắt chế độ vô hạn khi test).
- [ ] **Bộ kiểm tra hợp lệ màn chơi (Realtime Level Validator):**
  - Đếm tổng xe mỗi màu (xe trên lưới + xe ẩn trong hộp mù/hầm) và cảnh báo trực quan nếu chưa chia hết cho 3.
  - Kiểm tra tính khớp cặp Chìa khóa – Hầm dài có khóa và cảnh báo deadlock ngay lượt đầu (không có xe mở mắt).
- [ ] **Chế độ Chơi thử tức thì (Playtest Mode):**
  - Chuyển đổi 1-click giữa **Edit ↔ Playtest** mà không mất dữ liệu bản thiết kế; có nút Reset màn chơi.
  - Animation mượt mà cho xe tìm đường chạy xuống hàng chờ, ghép 3 biến mất, mở hộp mù, spawn xe từ hầm, bay chìa khóa mở hầm dài và hiệu ứng 4 Boosters.
- [ ] **Lưu trữ & Màn chơi mẫu:**
  - Lưu/tải danh sách màn chơi bằng `LocalStorage`.
  - **Export JSON / Import JSON** để sao lưu hoặc chia sẻ file màn chơi.
  - Tích hợp sẵn **4 màn mẫu** dựng theo thư mục `Example Map/`: `Level 5 (Classic)`, `Level 6 (Blind Box)`, `Level 31 (Locked Tunnels & Keys)`, `Level 37 (Mixed Tunnel & Blind Box)`.

### Out-of-Scope (Để dành cho giai đoạn sau)
- [ ] Backend API, cơ sở dữ liệu cloud, đăng nhập tài khoản hoặc kho màn chơi cộng đồng trực tuyến.
- [ ] Hệ thống tiền ảo (coin shop), thanh toán hay quảng cáo.
- [ ] AI Solver tự động vét cạn tìm lời giải đầy đủ cho mọi màn chơi phức tạp (giai đoạn 1 chỉ kiểm tra cấu trúc qua Level Validator và cho người thiết kế Playtest trực tiếp).
- [ ] Ứng dụng Mobile Native (iOS/Android) — MVP tập trung tối ưu cho Web Desktop/Tablet.

---

## 6. Ràng Buộc & Yêu Cầu Phi Chức Năng
- **Nền tảng mục tiêu:** Web App SPA (**React + TypeScript + Vite**), chạy hoàn toàn phía client (zero backend cost).
- **Tích hợp & Lưu trữ:** 100% Local (`LocalStorage` + JSON file import/export).
- **Cách ly dự án:** Mã nguồn đặt gọn trong `projects/CarMatch-Demo/`, kế thừa hệ thống skills chung của workspace và giữ nguyên vẹn các thư mục tài nguyên gốc (`Assets/`, `Example Map/`, `WhiteBoard_minh họa.pdf`).
- **Chất lượng UI/UX & Kiểm thử:** Tuân thủ quy chuẩn kiểm soát Gate (`WAITING_FOR_USER` → `PASS GATE N`), unit test chặt chẽ cho Game Engine (BFS pathfinding, Match-3, Obstacles, Boosters, Validator) và Visual QA đa viewport trước khi nghiệm thu.

---

## 7. Trạng Thái Bàn Giao
- **Mức độ sẵn sàng (Readiness Verdict):** `READY FOR SCOPE APPROVAL`
- **Bước tiếp theo:** Sau khi người dùng xác nhận đồng thuận bản Product Discovery Brief này, bàn giao sang **Agent A (Architect)** để thiết kế kiến trúc kỹ thuật (`SPEC.md`, `DESIGN.md`), chia **Gate Roadmap** và bắt đầu triển khai từng Gate có kiểm soát.
