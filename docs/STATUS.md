# STATUS — Trạng thái dự án

Cập nhật lần cuối: 2026-12-21

## Giai đoạn hiện tại
**Milestone 1 (engine cờ chuẩn + perft test): xong phần code và test tự động.** Chờ chủ dự án nghiệm thu.

## Đã xong
### Giai đoạn 0
- SRS v1.1, RTM, ARCHITECTURE đã duyệt (D-005 → D-015). Q-09 hoãn.

### Milestone 1
- Monorepo npm workspaces, TypeScript strict, ESLint, Prettier, Vitest (`package.json`, `tsconfig.json`, `eslint.config.js`, `vitest.config.ts`).
- `packages/engine` (không có dependency runtime):
  - `src/core/constants.ts`, `position.ts` — bàn 0x88, make/unmake, kiểm tra ô bị tấn công
  - `src/core/movegen.ts` — sinh nước hợp lệ: đủ 6 loại quân, nhập thành, bắt tốt qua đường, phong cấp 4 quân
  - `src/core/fen.ts` — đọc/ghi FEN có kiểm tra hợp lệ (mã lỗi `FEN_*`)
  - `src/core/notation.ts` — SAN (khử nhập nhằng, +, #), UCI; nhận nước đi dạng SAN hoặc UCI
  - `src/core/rules.ts` — chiếu hết, hết nước, thiếu quân, luật 50 nước, khoá lặp vị trí, `cannotCheckmate` (ngoại lệ hết giờ FIDE)
  - `src/core/clock.ts` — đồng hồ thuần (thời gian truyền vào), increment, tạm dừng/tiếp tục (cho vote ở M2), mốc hết giờ cho timer server
  - `src/core/game.ts` — ván cờ: đi, lịch sử, kết quả + lý do, xin hòa (tối đa 3 lần/người, đi nước = từ chối ngầm), đầu hàng, hết giờ
  - `src/core/perft.ts`, `src/rng.ts` (PRNG có seed), `src/version.ts` (`ENGINE_VERSION = 0.1.0`)
- `packages/i18n` — từ điển `vi.json`/`en.json` (58 khoá mỗi ngôn ngữ, định dạng tương thích i18next), hàm `translate`, kiểm tra thiếu khoá/rỗng/lệch placeholder (`npm run i18n:check`).
- `apps/cli` — chơi 2 người trong terminal (`npm run cli -- --lang vi|en --time 5+3 --fen "..."`), mọi chuỗi qua i18n.
- `docs/DEPENDENCIES.md` — danh mục dependency + license.

## Kết quả test gần nhất (đã chạy thật)
- Ngày: 2026-12-21, máy dev Windows 11, Node v24.22.1, Vitest 5.1.2.
- Lệnh: `npm run check` (= typecheck + lint + format:check + i18n:check + test).
- Kết quả: typecheck OK · ESLint OK · Prettier OK · i18n OK (2 ngôn ngữ × 58 khoá) · **9 file test, 127 test pass, 0 fail**, thời gian ~29 s.
- Nội dung chính:
  - Perft khớp số liệu chuẩn (Chess Programming Wiki) cho 7 vị trí (vị trí đầu tới độ sâu 5 = 4.865.609; Kiwipete độ sâu 4 = 4.085.603; vị trí 3 độ sâu 5 = 674.624; vị trí 4 + bản đối xứng độ sâu 4 = 422.333; vị trí 5 độ sâu 4 = 2.103.487; vị trí 6 độ sâu 4 = 3.894.594) và thống kê chi tiết (ăn quân, en passant, nhập thành, chiếu, chiếu hết).
  - Đối chiếu ngẫu nhiên với chess.js: 100 ván ngẫu nhiên (seed 20261221), 23.713 thế cờ — trùng khớp tập nước hợp lệ, SAN, FEN, trạng thái chiếu/chiếu hết/hết nước.
  - Test FEN hợp lệ/không hợp lệ, nhập thành, en passant (kể cả trường hợp bị ghim ngang), phong cấp, ghim, hòa (3 lần, 50 nước, thiếu quân), xin hòa, đầu hàng, đồng hồ & hết giờ (kể cả ngoại lệ FIDE), CLI.
- Chạy tay: chơi một ván qua CLI bằng tiếng Việt với đồng hồ 5+3 (Scholar's mate) — kết quả "Trắng thắng (chiếu hết)", đồng hồ cộng increment đúng.

## Đang làm
- Chờ nghiệm thu M1 và quyết định D-016.

## Câu hỏi mở
- **D-016**: hòa tự động khi lặp 3 lần / 50 nước (đã cài) hay theo FIDE (đòi hòa, tự động ở 5 lần / 75 nước)?
- **M3**: đồng hồ Trắng chạy ngay khi ván bắt đầu (cách engine hiện làm) hay chỉ bắt đầu sau nước đầu tiên (nhiều trang online làm vậy)?
- Xử lý đồng hồ khi khôi phục sau sự cố server (ARCHITECTURE §6) — còn chờ duyệt.
- Q-09 (xử thắng khi đối thủ vắng lâu) — hoãn.

## Việc tiếp theo
1. Đặc tả 5–10 luật đầu trong `docs/LAWS.md` → chờ duyệt.
2. Milestone 2: Special Law Engine (registry, hook vào sinh nước, resolver, chọn luật có trọng số, vote, thời hạn, tối đa 4 luật) + property test.
3. Khi có repo GitHub (chủ dự án tạo): CI chạy `npm run check`.

## Milestone
| # | Nội dung | Trạng thái |
|---|----------|------------|
| 0 | SRS, RTM, kiến trúc | Đã duyệt |
| 1 | Engine cờ vua chuẩn + test | Code + test tự động pass; chờ nghiệm thu |
| 2 | Special Law Engine (5–10 luật), vote, thời hạn, tối đa 4 luật | Chưa bắt đầu |
| 3 | Chơi online realtime, phòng riêng, đồng hồ, reconnect | Chưa bắt đầu |
| 4 | AI đối thủ (Easy/Medium/Hard) | Chưa bắt đầu |
| 5 | Tài khoản, profile, lịch sử, replay | Chưa bắt đầu |
| 6 | Đủ 50 luật, matchmaking, bạn bè, chat | Chưa bắt đầu |
| 7 | Admin, phân tích sau trận, spectator, phần còn lại | Chưa bắt đầu |

## Ghi chú kỹ thuật
- Trong Vitest, engine chạy chậm hơn ~10 lần so với Node thường (Vitest biến mỗi lời gọi giữa các module thành truy cập getter). Đã đo: perft vị trí 6 độ sâu 4 mất 10,5 s trong Vitest so với 1,5 s với tsx. Vì vậy perft độ sâu ≥ 4 chạy trong một process Node con (`packages/engine/scripts/perft-batch.ts`), còn kết quả vẫn được kiểm trong test. Code sản phẩm không bị ảnh hưởng.
- chess.js rất chậm khi lấy nước đi dạng verbose (120 s cho 23.713 thế cờ), nên test đối chiếu dùng danh sách SAN thường của chess.js.
- Script postinstall của esbuild (phụ thuộc của tsx) đang bị npm chặn; không cần thiết, tsx vẫn chạy.
- Prettier không định dạng file Markdown (để giữ nguyên tài liệu viết tay).

## Môi trường máy dev
Node v24.22.1, npm 11.19.1, Docker 29.9.2, Git 2.56. Repo chưa có remote.

## Bug đã biết
(chưa có)
