# DESIGN SYSTEM: CarMatch-Demo Studio

> **Phân tích theo quy chuẩn `image-to-code` & `visual-ui-analysis-and-qa`** từ:
> - [`WhiteBoard_minh họa.pdf`](./WhiteBoard_minh%20h%E1%BB%8Da.pdf)
> - [`Example Map/LV5.png`](./Example%20Map/LV5.png), [`LV31.jpg`](./Example%20Map/LV31.jpg), [`LV37.jpg`](./Example%20Map/LV37.jpg)
> - [`Assets/Cars/CarAssets.png`](./Assets/Cars/CarAssets.png), [`Assets/Blocker/blockers.png`](./Assets/Blocker/blockers.png)

---

## 1. Tinh Thần Thị Giác (Visual Direction)
**"Tactile Toybox Level Studio"** — Kết hợp giữa sự sống động, mềm mại, màu sắc kẹo ngọt rõ ràng của sân chơi **Car Match** (đường nhựa tím-xám đậm, vỉa hè lát gạch ấm, nút booster xanh dương nổi 3D glossy) với một **bàn công cụ Level Editor sắc nét, hiện đại theo phong cách Mario Maker** (palette chọn asset trực quan ở thanh bên phải, phản hồi tức thì, độ tương phản cao).

---

## 2. Hệ Thống Bảng Màu (Color Tokens)

### 2.1. Studio Shell (Workspace & Editor Chrome)
| Token | Hex | Vai trò |
|:---|:---|:---|
| `--bg-studio` | `#161B2E` | Nền ngoài cùng của Studio (tạo tương phản làm nổi bật bàn chơi) |
| `--bg-panel` | `#1E2540` | Nền Thanh chọn Assets (phải), Top Toolbar & Inspector |
| `--bg-panel-elevated` | `#273052` | Thẻ Asset, ô công cụ hover/selected |
| `--border-subtle` | `#36416B` | Viền mảnh phân vùng panel |
| `--text-primary` | `#F8FAFC` | Chữ chính (contrast ≥ 12:1 trên `--bg-panel`) |
| `--text-secondary` | `#CBD5E1` | Nhãn phụ, mô tả (contrast ≥ 8:1 trên `--bg-panel`) |
| `--accent-primary` | `#38BDF8` | Nút hành động chính / viền chọn tool |
| `--accent-play` | `#22C55E` | Nút chuyển sang **Playtest Mode** |
| `--accent-warn` | `#F59E0B` | Cảnh báo Validator (Warning) |
| `--accent-danger` | `#EF4444` | Lỗi Validator / Xóa / Thua |

### 2.2. Playfield Stage (Trích trực tiếp từ Example Maps)
| Token | Hex | Vai trò |
|:---|:---|:---|
| `--stage-sidewalk` | `#968DB8` | Nền vỉa hè/biên bao quanh lưới bản đồ (như `LV5`/`LV6`) |
| `--stage-curb` | `#D7B49E` | Viền bó vỉa bo tròn quanh sân đỗ xe |
| `--stage-asphalt` | `#4A4E6E` | Mặt đường nhựa tối khu vực lối thoát phía dưới & quanh hàng chờ |
| `--stage-cell-empty` | `#3B405E` | Ô trống bên trong bãi đỗ (hiển thị vân lưới nhẹ khi ở Edit Mode) |
| `--dock-bg` | `#2C3250` | Khay Hàng chờ 7 ô (viền kem `#F1E4D1` dày 3px) |
| `--dock-divider` | `#F1E4D1` | Vạch chia giữa 7 ô hàng chờ |
| `--booster-blue-top` | `#38A3FF` | Gradient trên nút Booster (như Whiteboard) |
| `--booster-blue-bottom` | `#1B6CE5` | Gradient dưới nút Booster |
| `--badge-pink` | `#E11D6C` | Badge số lượt dùng góc dưới phải nút Booster |

### 2.3. 6 Màu Xe & Khóa Chuẩn (Khớp `CarAssets.png` & `blockers.png`)
| Mã màu | Tên hiển thị | Hex đại diện |
|:---|:---|:---|
| `red` | Đỏ | `#EF4444` |
| `yellow` | Vàng | `#FACC15` |
| `blue` | Xanh dương | `#38BDF8` |
| `green` | Xanh lá | `#4ADE80` |
| `purple` | Tím | `#A855F7` |
| `orange` | Cam | `#FB923C` |

---

## 3. Typography & Spacing (8dp Grid)
- **Display / Game HUD Font:** `'Fredoka'`, `'Nunito'`, system-ui sans-serif (bo tròn thân thiện cho tiêu đề Level, số trên hầm, nút Play, badge Booster).
- **UI / Editor Font:** `'Plus Jakarta Sans'`, `'Inter'`, system-ui sans-serif (sắc nét cho thanh công cụ, Validator, Inspector).
- **Tabular Numbers:** Bắt buộc dùng `font-variant-numeric: tabular-nums` cho mọi bộ đếm màu xe, kích thước `M × N`, số trên hầm, số lượt Booster.
- **Lưới khoảng cách:** Bội số của `4px / 8px` (`8px`, `12px`, `16px`, `24px`).
- **Tap Targets:** Mọi nút công cụ, ô palette, nút Booster tối thiểu `44×44px`.

---

## 4. Kiến Trúc Bố Cục Theo Whiteboard (`WhiteBoard_minh họa.pdf`)

```text
+---------------------------------------------------------------------------------+
| TOP BAR: [CarMatch Studio] [Màn mẫu ▾] [M×N] [Save] [JSON] [Validator] [▶ PLAY] |
+-----------------------------------------------------+---------------------------+
|                                                     |  THANH TÙY CHỌN ASSETS    |
|              KHUNG GAME CHÍNH (STAGE)               |  [ Tab: Xe ] [ Chướng ngại]|
|                                                     |  -----------------------  |
|        [ Header: Tên màn / Trạng thái ]             |  • 6 Màu xe + 6 Chìa khóa |
|        +-------------------------------+            |  • Tường 1×1              |
|        |                               |            |  • Hộp mù (?)             |
|        |      Khu vực map chính        |            |  • Hầm đơn (4 hướng)      |
|        |            M × N              |            |  • Hầm dài có khóa (6 màu)|
|        |                               |            |  • Tẩy / Chọn ô           |
|        +-------------------------------+            |                           |
|            ↓  Lối thoát ra đường lớn  ↓             |  -----------------------  |
|        [   |   |   |   |   |   |   ]  (Hàng chờ 7)  |  INSPECTOR Ô ĐANG CHỌN    |
|        [     |     |     ]            (Khay phụ 3)  |  • Sửa màu xe ẩn / queue  |
|        (↩ Undo) (🔀 Shuffle) (📤 Đẩy 3) (🧲 Hút)    |  • Nút "Tự sinh cân ÷3"   |
|                                                     |  • Thống kê màu & Cảnh báo|
+-----------------------------------------------------+---------------------------+
```

- **Chế độ Edit Mode:** Hiển thị lưới rõ ràng, tọa độ nhẹ, highlight ô hover, preview bóng mờ của Hầm dài trước khi đặt, bảng Inspector & Thanh Assets luôn mở bên phải.
- **Chế độ Playtest Mode:** Ẩn lưới vẽ thô, khóa chỉnh sửa bản đồ, làm nổi bật các xe đang **mở mắt** (hover nhấc nhẹ + viền sáng nhẹ), thanh phải chuyển gọn thành **Bảng Playtest Info** (Tiến độ xe còn lại, nút Quay về Edit, nút Reset nhanh, bật/tắt Unlimited Boosters).
- **Responsive (5 Viewports):**
  - `1440×900` / `1920×1080` / `1280×720`: Layout 2 cột ngang (Stage bên trái/giữa, Asset Sidebar `340px–380px` bên phải).
  - `768×1024` (Tablet) & `390×844` (Mobile): Tự động xếp dọc (Stage phía trên, Asset Drawer gọn bên dưới) không bao giờ tràn ngang.
