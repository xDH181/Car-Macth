# TECHNICAL SPECIFICATION: CarMatch-Demo (Level Designer & Playtester)

> **Phụ trách:** Agent A (System Architect & Spec Planner)  
> **Nguồn yêu cầu:** [`PRODUCT_BRIEF.md`](./PRODUCT_BRIEF.md) (Approved)  
> **Ngày lập:** 2026-12-16  
> **Trạng thái:** Active Architecture Spec

---

## 1. Tổng Quan Kiến Trúc (System Architecture)

Ứng dụng là một **Client-side Web SPA** xây dựng bằng **React 19 + TypeScript (strict) + Vite + Tailwind CSS v4**, chạy 100% trong trình duyệt.

Kiến trúc tách bạch nghiêm ngặt theo mô hình **Functional Core + Imperative Shell**:

```text
projects/CarMatch-Demo/
├── Assets/                        # (Gốc - giữ nguyên) CarAssets.png, blockers.png
├── Example Map/                   # (Gốc - giữ nguyên) LV5, LV6, LV31, LV37...
├── WhiteBoard_minh họa.pdf        # (Gốc - giữ nguyên) Wireframe bố cục
├── scripts/
│   └── extract_sprites.py         # Pipeline cắt + tách nền + xóa chữ số tĩnh trên hầm
├── public/
│   └── assets/
│       └── sprites/               # Sprites PNG trong suốt đã xử lý + manifest.json
├── docs/
│   ├── specs/
│   │   ├── PRODUCT_BRIEF.md       # Deliverable Agent BA
│   │   └── SPEC.md                # Deliverable Agent A (tài liệu này)
│   └── agents/
│       ├── GATE_STATE.md
│       └── CHECKPOINTS.md
├── DESIGN.md                      # Design System trích từ Whiteboard + Example Map
├── src/
│   ├── engine/                    # PURE TypeScript (không phụ thuộc React/DOM)
│   │   ├── types.ts               # Domain types, discriminated unions, Level JSON schema
│   │   ├── grid.ts                # Coordinate helpers, cell occupancy, tunnel footprints
│   │   ├── pathfinding.ts         # BFS reachability (open-eyes) & shortest exit path
│   │   ├── gameplay.ts            # Pure state transitions (pick car, match-3, obstacles)
│   │   ├── boosters.ts            # Undo, Shuffle, Extra Bay (Push 3), Magnet
│   │   ├── validator.ts           # Realtime level validation + auto-balance ÷3
│   │   ├── samples.ts             # 4 màn mẫu (LV5, LV6, LV31, LV37) chuẩn xác
│   │   └── storage.ts             # LocalStorage CRUD + JSON Export/Import schema guard
│   ├── components/                # UI Presentation & Interactive Shell
│   │   ├── layout/                # Workspace Shell (TopBar, MainStage, AssetSidebar)
│   │   ├── board/                 # Interactive M×N Board, Animated Cars, Obstacles
│   │   ├── dock/                  # 7-slot Waiting Dock, 3-slot Holding Bay, 4 Boosters
│   │   ├── editor/                # Asset Palette (Xe / Chướng ngại vật), Cell Inspector, Validator Panel
│   │   └── modals/                # Level Manager, JSON Import/Export, Win/Lose Overlay
│   ├── state/
│   │   └── useStudioStore.ts      # React state hook điều phối Edit Mode ↔ Playtest Mode
│   └── styles/
│       └── theme.css              # Design tokens theo DESIGN.md
└── tests/
    └── engine/                    # Vitest unit tests (100% coverage cho rules cốt lõi)
```

---

## 2. Mô Hình Dữ Liệu (Domain Model & Level JSON Schema)

### 2.1. Bảng Màu & Hướng Chuẩn
```ts
export type CarColor = 'red' | 'yellow' | 'blue' | 'green' | 'purple' | 'orange';
export type Direction = 'down' | 'left' | 'right' | 'up';
export interface GridPos { row: number; col: number; }
```

### 2.2. Các Phần Tử Bản Đồ (Level Definition — Edit Mode Source of Truth)
Thay vì lưu dữ liệu trùng lặp dễ lệch, một `LevelDefinition` lưu lưới `rows × cols` kèm các thực thể rõ ràng:

```ts
export type CellEntity =
  | { kind: 'empty' }
  | { kind: 'wall' }
  | {
      kind: 'car';
      id: string;
      color: CarColor;
      keyColor?: CarColor; // Tùy chọn: xe cầm chìa khóa mở hầm dài cùng màu
    }
  | {
      kind: 'blind_box';
      id: string;
      hiddenColor: CarColor | null; // null = sẽ được tự sinh cân bằng ÷3 khi cần
      hiddenKeyColor?: CarColor;
    }
  | {
      kind: 'single_tunnel';
      id: string;
      direction: Direction;          // Hướng xe chạy ra (down/left/right/up)
      queue: CarColor[];             // Danh sách xe bên trong (index 0 ra trước)
    };

export interface LockedLongTunnel {
  id: string;
  color: CarColor;                   // Màu khóa (khớp với keyColor của xe cầm chìa khóa)
  direction: Direction;              // Hướng miệng hầm (mặc định 'down')
  /**
   * Ô đầu khóa (mouthCell) là ô phía cửa khóa ngoài cùng (gần lối thoát nhất).
   * Thân hầm kéo dài `length` ô ngược với `direction` (từ mouthCell tới tailCell).
   * Yêu cầu length >= 2.
   */
  mouthPos: GridPos;
  length: number;
  /**
   * L - 1 xe lộ ra ở phần thân trước khi mở khóa (index 0 tại mouthPos, ...).
   */
  bodyCars: CarColor[];
  /**
   * Hàng đợi xe của Hầm đơn tại ô cuối (tailCell) sau khi mở khóa.
   * Số hiển thị trên đỉnh hầm dài = tailQueue.length.
   */
  tailQueue: CarColor[];
}

export interface BoosterConfig {
  undo: number;
  shuffle: number;
  pushOut: number;
  magnet: number;
  unlimitedInPlaytest: boolean;
}

export interface LevelDefinition {
  schemaVersion: 1;
  id: string;
  name: string;
  rows: number;                      // 5..12
  cols: number;                      // 5..12
  cells: CellEntity[][];             // rows × cols (các ô bị lockedTunnels chiếm mang kind='empty' trong cells nền)
  lockedTunnels: LockedLongTunnel[]; // Thực thể đa ô riêng biệt để tránh lệch đồng bộ
  boosters: BoosterConfig;
  updatedAt: string;
}
```

> **Quy tắc bất biến (Spatial Invariant):** Không có 2 thực thể nào chiếm chung 1 ô `(row, col)`. Khi đặt `LockedLongTunnel`, mọi ô thuộc footprint của hầm dài đều được xóa sạch trên `cells` và kiểm tra không chồng lấn hầm dài khác.

---

## 3. Đặc Tả Thuật Toán Game Engine (Pure Core Rules)

### 3.1. BFS Mở Mắt & Đường Chạy Xuống Hàng Chờ (`pathfinding.ts`)
- **Định nghĩa ô đi qua được (Walkable):** Một ô `(r, c)` đi qua được khi và chỉ khi ô đó `kind === 'empty'` VÀ không nằm trong footprint của bất kỳ `LockedLongTunnel` nào đang khóa.
- **Định nghĩa Lối thoát (Exit Frontier):** Toàn bộ các ô thuộc hàng đáy `row === rows - 1`.
  - Một chiếc xe tại `(r, c)` được coi là **mở mắt (selectable)** nếu:
    1. `r === rows - 1` (xe đứng ngay hàng đáy, trực tiếp tiếp giáp con đường trước hàng chờ), HOẶC
    2. Tồn tại một ô lân cận 4 hướng `(nr, nc)` đi qua được sao cho từ `(nr, nc)` chạy BFS 4 hướng qua các ô đi qua được tới được ít nhất 1 ô `(rows - 1, exitCol)` cũng đi qua được.
- **Đường đi ngắn nhất (Shortest Exit Path):**
  - BFS trả về chuỗi tọa độ `GridPos[]` từ vị trí xe → các ô trống → `(rows - 1, exitCol)` → điểm ra ngoài đáy `(rows, exitCol)`.
  - Từ 2 bước liên tiếp `(r1, c1) -> (r2, c2)` suy ra hướng sprite của xe (`facing-left`, `facing-right`, `front-open`) để animation xoay xe tự nhiên khi cua qua các góc.

### 3.2. Hàng Chờ 7 Ô & Match-3 (`gameplay.ts`)
- Hàng chờ (`dock`) chứa tối đa **7 xe** (`DOCK_CAPACITY = 7`).
- Khi một xe mới vào hàng chờ:
  1. Nếu đã có xe cùng màu trong hàng chờ, chèn xe mới **ngay cạnh nhóm xe cùng màu đó** (hoặc nhóm theo màu — đúng UX chuẩn Car Match giúp người chơi nhìn rõ ngay cặp 2 xe cùng màu, đồng thời đảm bảo luật *"3 xe cùng màu không nhất thiết vào liên tục vẫn tự biến mất"*).
  2. Kiểm tra ngay: nếu có màu nào đạt `count >= 3`, xóa 3 xe màu đó và ghi nhận sự kiện `matched` (kèm màu & vị trí để kích hoạt animation pop).
- **Điều kiện Thắng:** Không còn xe nào trên lưới + không còn hộp mù + không còn hầm đơn có `queue.length > 0` + không còn hầm dài bị khóa + `dock.length === 0` + `holdingBay.length === 0`.
- **Điều kiện Thua:** Sau khi đã xử lý Match-3 và mọi hiệu ứng dây chuyền (hộp mù, hầm đơn, mở khóa hầm dài):
  - `dock.length >= 7`, HOẶC
  - Không còn xe mở mắt nào trên bản đồ lẫn xe nào ở `holdingBay` có thể đưa vào `dock` (deadlock) trong khi vẫn còn xe chưa dọn sạch.

### 3.3. Thứ Tự Xử Lý Sự Kiện Khi Chọn Một Xe (Atomic Turn Pipeline)
Khi người chơi chọn xe `C` tại vị trí `(r, c)`:
1. Lưu **Snapshot bất biến** vào `history[]` (phục vụ Booster **Undo**).
2. Xác nhận `C` đang **mở mắt** và `dock.length < 7`.
3. Gỡ xe `C` khỏi lưới tại `(r, c)` (ô `(r, c)` tạm thời thành `empty`).
4. **Hộp mù (Blind Box):** Kiểm tra 4 ô trực giao xung quanh `(r, c)`. Mọi `blind_box` nằm ở 4 ô này lập tức vỡ ra và biến thành `car` với màu `hiddenColor` (và `hiddenKeyColor` nếu có).
5. **Mở khóa Hầm dài (Locked Long Tunnel):** Nếu xe `C` có `keyColor`:
   - Tìm tất cả `LockedLongTunnel` đang khóa có `color === C.keyColor`.
   - Với mỗi hầm được mở khóa:
     - `L - 1` ô từ `mouthPos` dọc theo thân hầm biến thành `car` mang màu từ `bodyCars[0..L-2]`.
     - Ô cuối cùng (`tailPos`) biến thành `single_tunnel` có `direction = tunnel.direction` và `queue = [...tunnel.tailQueue]`.
     - Đánh dấu hầm đã mở (xóa khỏi `lockedTunnels`).
6. **Hầm đơn (Single Tunnel):** Kiểm tra xem có bất kỳ `single_tunnel` nào đang có `queue.length > 0` mà ô ngay phía trước cửa hầm (`exitCell = tunnelPos + delta(direction)`) hiện đang `empty` (ví dụ chính là ô `(r, c)` xe `C` vừa rời đi, hoặc vừa trống sau mở khóa) hay không:
   - Nếu có, lấy xe đầu tiên `queue.shift()` spawn ngay vào `exitCell` với sự kiện `tunnel_spawn`.
   - Lưu ý: Spawn chỉ điền 1 xe vào `exitCell` vì ngay sau đó `exitCell` đã có xe đứng chặn cửa hầm cho tới khi chiếc xe đó được chọn rời đi ở lượt sau.
7. Đưa xe `C` vào `dock`, kiểm tra & xử lý **Match-3**.
8. Tính lại trạng thái **Mở mắt / Nhắm mắt** cho toàn bộ xe trên lưới bằng BFS.
9. Kiểm tra trạng thái **Win / Lose**.

### 3.4. Đặc Tả 4 Boosters (`boosters.ts`)
1. **Undo:** Pop snapshot gần nhất từ `history[]`, khôi phục nguyên trạng lưới, hộp mù, hầm đơn, hầm dài, hàng chờ và khay phụ; trừ 1 lượt Undo (nếu không ở chế độ Unlimited).
2. **Shuffle:**
   - Thu thập toàn bộ các ô `car` đang hiện diện trên bản đồ (không đụng tường, hộp mù, hầm đơn, hầm dài).
   - Hoán vị ngẫu nhiên mảng `(color, keyColor)` của các xe này (đảm bảo hoán vị khác trạng thái ban đầu nếu có ít nhất 2 màu khác nhau).
   - Không cần thay đổi vị trí tường hay cấu trúc lưới; lưu snapshot vào `history` trước khi shuffle.
3. **Push Out (Đẩy tối đa 3 xe ra khay phụ):**
   - Yêu cầu `dock.length > 0` và `holdingBay.length < 3` (tối đa khay phụ chứa 3 xe, và 1 lần bấm đẩy tối đa `min(3 - holdingBay.length, dock.length)` xe từ cuối/đầu hàng chờ sang `holdingBay`).
   - Cụ thể: đẩy tối đa 3 xe từ **bên trái nhất (đầu hàng chờ)** sang `holdingBay` (đúng như hình minh họa Whiteboard với 3 xe đầu hàng được đẩy xuống hàng dưới ngay dưới khay chờ!).
   - Người chơi có thể click trực tiếp vào xe bất kỳ trong `holdingBay` để đưa nó quay lại `dock` (khi `dock.length < 7`, tự động kích hoạt Match-3 nếu đủ 3).
4. **Magnet (Nam châm):**
   - Xác định `targetColor`:
     - Nếu `dock.length > 0`: lấy màu của **xe ngoài cùng bên trái** (`dock[0].color`).
     - Nếu `dock.length === 0` và `holdingBay.length > 0`: lấy màu của `holdingBay[0].color`.
     - Nếu cả 2 trống: chọn màu có sẵn trên map.
   - Tính số xe còn thiếu để tạo thành bộ 3 cùng `targetColor`: `needed = 3 - countInDock(targetColor)` (ví dụ đang có 1 xe trong dock thì hút thêm 2 xe; đang có 2 xe thì hút thêm 1 xe).
   - Tìm và hút `needed` xe có màu `targetColor` (ưu tiên xe trong `holdingBay` → xe đang mở/nhắm mắt trên lưới, **bất kể bị chặn** → nếu vẫn thiếu thì lấy từ Hộp mù / Hầm đơn / Hầm dài mở).
   - Mỗi xe hút từ lưới vẫn kích hoạt mở hộp mù liền kề, chìa khóa (nếu có) và spawn hầm đơn như 1 lần rời ô!
   - Đưa thẳng các xe hút được vào `dock` và ghép 3 biến mất ngay lập tức.

### 3.5. Bộ Kiểm Tra Hợp Lệ Realtime & Tự Sinh Cân Bằng (`validator.ts`)
- **Đếm màu toàn cục:** Tổng hợp số lượng xe theo từng `CarColor` từ 4 nguồn:
  1. Xe hiển thị trực tiếp (`car`)
  2. Hộp mù (`blind_box.hiddenColor`, ghi nhận riêng số hộp chưa gán màu `null`)
  3. Hầm đơn (`single_tunnel.queue`)
  4. Hầm dài có khóa (`bodyCars` + `tailQueue`)
- **Các quy tắc kiểm tra (`ValidationIssue[]`):**
  - `ERROR`: Tổng số xe của màu `X` không chia hết cho 3 (`count % 3 !== 0`).
  - `ERROR`: Có Hộp mù chưa gán màu (`hiddenColor === null`) — nhắc Designer gán hoặc bấm **"Tự sinh cân bằng ÷3"**.
  - `ERROR`: Có Hầm dài có khóa màu `X` nhưng không có bất kỳ xe nào cầm Chìa khóa màu `X`.
  - `WARNING`: Có Chìa khóa màu `X` nhưng không có Hầm dài khóa màu `X` tương ứng.
  - `ERROR`: Xe cầm Chìa khóa màu `X` đang nằm bị khóa bên trong chính nguồn cần mở hoặc bản đồ không có chiếc xe nào **mở mắt** ở trạng thái khởi đầu (Deadlock ngay lượt 1).
  - `ERROR`: Hầm đơn có `queue.length > 0` nhưng cửa ra hướng ra ngoài biên bản đồ hoặc bị chặn cố định bởi Tường 1×1.
- **Nút "Tự sinh cân bằng ÷3" (Auto-Balance):**
  - Tự động điền màu cho các Hộp mù `null` (hoặc điều chỉnh các xe ẩn trong Hầm nếu cần) sao cho tổng số lượng mỗi màu đang dùng đều là bội số của 3.

---

## 4. Pipeline Xử Lý Sprite Assets (`scripts/extract_sprites.py`)

Từ 2 file gốc `1752 × 2336` RGBA:
1. **`Assets/Cars/CarAssets.png`** → Cắt chính xác 6 hàng (6 màu) × 4 cột (4 trạng thái: `front-open`, `front-closed`, `left`, `right`) = **24 sprites**:
   - Đường dẫn xuất: `public/assets/sprites/cars/{color}-{view}.png` (ví dụ `red-front-open.png`).
   - Kỹ thuật: Phát hiện tự động bounding box của từng ô khung (rounded card), cắt vào bên trong viền khung để loại sạch border, thực hiện flood-fill tách nền trắng/xám nhạt từ 4 góc ô kèm anti-aliased alpha feathering (tránh làm thủng tròng mắt trắng của xe nhờ chỉ tách vùng nối thông với biên ngoài!), sau đó trim + căn giữa vào khung chuẩn `256×256` RGBA.
2. **`Assets/Blocker/blockers.png`** → Cắt & tách nền:
   - `obstacles/wall.png`
   - `obstacles/blind-box.png`
   - `obstacles/tunnel-down.png`, `tunnel-left.png`, `tunnel-right.png`, `tunnel-up.png` (riêng `tunnel-up` tạo bằng cách lật/dựng chuẩn từ `tunnel-down` để đủ 4 hướng, đồng thời **tự động xóa sạch số `4` tĩnh** trên tấm biển trắng nóc hầm để UI render số đếm động sắc nét!).
   - `keys/key-{color}.png` (6 màu chìa khóa)
   - `long-tunnels/long-{color}-full.png` + **3 mảnh ghép modular (9-slice)** cho mỗi màu:
     - `long-{color}-tail.png` (đầu trên có bảng số trắng đã xóa sạch số `3`/`2` tĩnh)
     - `long-{color}-body.png` (đoạn thân trụ giữa có thể lặp theo bất kỳ độ dài `L`)
     - `long-{color}-door.png` (cửa khóa dưới cùng có ổ khóa)
3. Xuất thêm ảnh kiểm tra trực quan (`scratch/sprite-contact-sheet.png` đặt trên nền bàn cờ caro) để kiểm định chất lượng tách nền 100% trước khi đưa vào UI.

---

## 5. Lộ Trình Triển Khai Theo Gate (5-Gate Roadmap)

| Gate | Tên Gate | Nội dung bàn giao chính | Agent chủ trì |
|:---:|:---|:---|:---|
| **Gate 1** | **Architecture, Scaffold & Sprite Pipeline** | `SPEC.md`, `DESIGN.md`, cấu trúc dự án React + TS + Vite + Tailwind + Vitest, script `extract_sprites.py` cắt & tách nền sạch toàn bộ sprites + ảnh kiểm định trực quan. | Agent A + Agent B |
| **Gate 2** | **Core Game Engine, Validator & 4 Sample Levels (TDD)** | Toàn bộ `src/engine/*` thuần túy (BFS mở mắt, Match-3, 4 chướng ngại vật, 4 boosters, Validator, Auto-Balance ÷3, Storage JSON, 4 màn mẫu `LV5/LV6/LV31/LV37`) + bộ test Vitest pass 100%. | Agent B |
| **Gate 3** | **Level Designer UI (Edit Mode) & Storage** | Giao diện chuẩn Whiteboard (Main Stage + Asset Sidebar Xe/Chướng ngại vật + Inspector + Validator Panel + Resize M×N + Save/Load LocalStorage + Export/Import JSON + chọn màn mẫu). | Agent B + Agent C |
| **Gate 4** | **Instant Playtest Mode, Animations & Boosters UX** | Chuyển đổi mượt Edit ↔ Playtest, animation xe chạy theo đường BFS (đổi hướng trái/phải/chính diện), ghép 3, vỡ hộp mù, spawn hầm đơn, bay chìa khóa mở hầm dài, 4 Boosters hoàn chỉnh, Win/Lose overlay. | Agent C + Agent B |
| **Gate 5** | **Independent QA, Visual Audit & Browser E2E** | Audit mã nguồn, kiểm thử trình duyệt thực (Playtest 4 màn mẫu + dựng màn mới + test nghịch đảo), đo kiểm 5 viewports, kiểm tra build production sạch lỗi. | Agent D |
