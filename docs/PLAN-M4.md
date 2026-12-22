# PLAN-M4 — AI đối thủ (Easy / Medium / Hard)

Ngày: 2026-12-23 · Trạng thái: **TỰ DUYỆT theo chỉ thị chạy tự động của chủ dự án** ("gặp câu hỏi cần chủ dự án quyết: chọn phương án an toàn và đơn giản nhất, ghi vào STATUS.md mục Câu hỏi mở"). Các lựa chọn A-01 → A-08 dưới đây được ghi trong STATUS "Câu hỏi mở" để chủ dự án xem lại; đổi ý thì sửa được mà không phá dữ liệu cũ.

Nguồn: SPEC §12 (AI vote theo độ khó), §25 (AI đối thủ), SRS FR-124, FR-200, FR-230, FR-234, FR-235, CON-004; ARCHITECTURE §3 (search riêng, worker thread), D-019 (đo tỉ lệ thắng của Trắng ở M4).

## 1. Mục tiêu
- Người chơi đấu với máy ở 3 mức, có hoặc không có luật đặc biệt, không cần dịch vụ AI bên ngoài.
- AI hiểu luật đang hoạt động: sinh nước đi bằng chính engine luật (cùng `RuleSet`), thấy điều kiện thắng của luật (ví dụ L-010).
- Nước đi và phiếu vote của AI đi qua server như của người chơi (FR-235): cùng hàng đợi Match Actor, cùng kiểm tra hợp lệ, cùng đồng hồ.
- Đo tỉ lệ thắng của Trắng có luật / không luật bằng AI tự đấu (D-019).

## 2. Lựa chọn (tự duyệt, chờ chủ dự án xem lại)
- **A-01 — Chỉ dùng search tự viết, chưa dùng Stockfish.** Stockfish (GPL, process riêng) để sau (Q-11). Lý do: đơn giản, không thêm dependency/binary, hiểu luật đặc biệt.
- **A-02 — Ba mức** (trong `packages/engine/src/ai/`):
  - Easy: tìm 2 nửa nước, không quiescence, chọn ngẫu nhiên trong các nước kém nước tốt nhất ≤ 1,5 tốt, 10% đi một nước hợp lệ ngẫu nhiên. Vote: ngẫu nhiên.
  - Medium: iterative deepening tới 3 nửa nước + quiescence (bắt quân), chọn ngẫu nhiên trong các nước kém ≤ 0,3 tốt. Vote: thử từng luật, tìm 2 nửa nước, chọn luật có lợi nhất.
  - Hard: iterative deepening tới 6 nửa nước (giới hạn số nút và thời gian), quiescence, thêm điểm cơ động (đếm nước đi theo luật đang có hiệu lực, nên thấy được tác dụng của luật), không ngẫu nhiên. Vote: thử từng luật, tìm 3 nửa nước có điểm cơ động.
- **A-03 — AI chạy trong worker thread** của process server (không chặn event loop), một worker dùng chung, hàng đợi theo thứ tự. Kết quả gửi vào actor như một lệnh của người chơi.
- **A-04 — Tài khoản máy:** 3 user hệ thống `cpu_easy`, `cpu_medium`, `cpu_hard` tạo bằng migration, không đăng nhập được (không có mật khẩu hợp lệ), cột `bot_level`. Tên hiển thị dịch qua i18n. Đăng ký tên bắt đầu bằng `cpu_` bị từ chối.
- **A-05 — Tạo trận đấu máy:** ở sảnh chọn "Đấu với máy" + mức + màu + thời gian + bật/tắt luật → trận bắt đầu ngay (không qua phòng chờ). Thời gian suy nghĩ của máy: tối đa 0,3 s / 1 s / 3 s (Easy/Medium/Hard), và không quá 1/30 thời gian còn lại.
- **A-06 — Presence:** máy luôn "đang kết nối". Người chơi bỏ đi thì đồng hồ của họ vẫn chạy (thua khi hết giờ); quy tắc "cả hai vắng 60 s → huỷ" không áp dụng vì máy không vắng. Sau khôi phục server, máy tiếp tục suy nghĩ.
- **A-07 — Xin hòa với máy:** máy tự trả lời: đồng ý nếu điểm đánh giá của nó ≤ −2 tốt, ngược lại từ chối. Máy không tự xin hòa.
- **A-08 — Không ELO/XP/bảng xếp hạng** (CLAUDE.md); trận với máy không khác trận thường ngoài cột `bot_level`.

## 3. Các bước (mỗi bước: test → commit → push → STATUS)
| Bước | Nội dung | Kiểm chứng |
|------|----------|-----------|
| **M4.1** | `packages/engine/src/ai/`: đánh giá thế cờ, alpha-beta + iterative deepening + quiescence, 3 mức, chọn luật khi vote. | Unit test: chiếu hết 1 nước, không bỏ quân, thấy thắng bằng L-010, chỉ đi nước hợp lệ (kể cả có luật), tất định theo seed, tôn trọng giới hạn nút/thời gian, Hard thắng Easy phần lớn ván. |
| **M4.2** | Script AI tự đấu (`scripts/ai-match.ts`, worker threads): tỉ lệ thắng Trắng/Đen/hòa có luật và không luật; ghi kết quả vào `docs/BALANCE.md` (D-019). | Chạy thật, ghi số liệu. |
| **M4.3** | Server: migration user máy, `POST /api/v1/ai-matches`, worker thread AI, actor gọi AI khi tới lượt/vote/xin hòa. | Test tích hợp với Postgres thật: chơi hết ván với máy, máy vote, nước của máy qua kiểm tra hợp lệ, khôi phục sau restart. |
| **M4.4** | Web: lựa chọn "Đấu với máy" ở sảnh, tên máy theo ngôn ngữ; E2E chơi với máy. | Vitest + Playwright. |
