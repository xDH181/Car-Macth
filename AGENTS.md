# AGENTS.md - CarMatch-Demo

Dự án **CarMatch-Demo** (Car Match Level Designer & Playtester) nằm trong **Không gian riêng** (`projects/CarMatch-Demo/`) và tự động kế thừa toàn bộ kỹ năng từ **Không gian chung** (`shared/skills`, `shared/agents`, `shared/references`).

## Tài liệu gốc của dự án
- [`docs/specs/PRODUCT_BRIEF.md`](docs/specs/PRODUCT_BRIEF.md) — Phạm vi & yêu cầu sản phẩm đã duyệt (Agent BA)
- [`docs/specs/SPEC.md`](docs/specs/SPEC.md) — Đặc tả kỹ thuật, thuật toán engine & lộ trình 5 Gate (Agent A)
- [`DESIGN.md`](DESIGN.md) — Hệ thống thiết kế & bố cục Whiteboard
- [`docs/agents/GATE_STATE.md`](docs/agents/GATE_STATE.md) — Trạng thái Gate hiện tại
- [`docs/agents/CHECKPOINTS.md`](docs/agents/CHECKPOINTS.md) — Nhật ký checkpoint & sao lưu

## Nguyên tắc hoạt động
1. Giữ nguyên vẹn các thư mục tài nguyên gốc của người dùng: `Assets/`, `Example Map/`, `WhiteBoard_minh họa.pdf`.
2. Mọi logic game cốt lõi đặt tại `src/engine/` (pure TypeScript, không phụ thuộc DOM/React) và phải có unit test Vitest.
3. Tuân thủ nghiêm ngặt quy trình Gate (`WAITING_FOR_USER` → chờ lệnh `PASS GATE N` của người dùng).

## Lệnh thường dùng
- Cài đặt thư viện: `npm install`
- Tách sprite từ Asset Sheet: `python scripts/extract_sprites.py`
- Chạy dev server: `npm run dev`
- Chạy unit test: `npm test`
- Kiểm tra kiểu & lint: `npm run typecheck` ; `npm run lint`
- Build production: `npm run build`
