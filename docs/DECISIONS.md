# DECISIONS — Các quyết định kiến trúc

Mỗi quyết định ghi theo mẫu bên dưới. Không xóa quyết định cũ; nếu thay đổi thì thêm quyết định mới và đánh dấu cái cũ là "Đã thay thế".

## Mẫu
### D-XXX: Tên quyết định
- Ngày:
- Trạng thái: Đề xuất / Đã duyệt / Đã thay thế bởi D-YYY
- Bối cảnh: Vấn đề cần quyết định
- Quyết định: Chọn gì
- Lý do: Tại sao
- Phương án khác đã xét:
- Ảnh hưởng: Chi phí, giới hạn free-tier, rủi ro

---

## Danh sách

### D-001: Chỉ dùng công nghệ miễn phí
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt
- Quyết định: Mọi dịch vụ phải miễn phí; không tự bật trả phí.
- Lý do: Yêu cầu bắt buộc trong SPEC §6.

### D-002: Không có ELO / XP / level / leaderboard
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt
- Lý do: SPEC §24, §30.

### D-003: Thứ tự phát triển ưu tiên phần lõi
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt
- Quyết định: Làm cờ chuẩn → luật đặc biệt → online → AI trước; tournament, community, help center… để sau.
- Lý do: Đặc tả quá rộng cho một người; cần có sản phẩm chạy được sớm.

### D-004: Vote luật sau mỗi 5 lượt (thay vì 3)
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt
- Quyết định: Mở vote luật đặc biệt sau mỗi 5 lượt đầy đủ (5 nước Trắng + 5 nước Đen). Khi đã đủ 4 luật hoạt động thì kiểm tra lại sau 5 lượt tiếp theo.
- Lý do: Chủ dự án yêu cầu thay đổi. Đã sửa SPEC §12, §15, CLAUDE.md, LAWS.md.

---
Các quyết định dưới đây là **Đề xuất** (2026-12-21), chi tiết trong `ARCHITECTURE.md`. Chờ chủ dự án duyệt trước khi code.

### D-005: TypeScript monorepo (npm workspaces), Node.js 24 LTS
- Ngày: 2026-12-21
- Trạng thái: Đề xuất
- Bối cảnh: Engine luật phải dùng chung cho server (quyết định), client (gợi ý), AI và replay.
- Quyết định: Một ngôn ngữ TypeScript strict; `packages/engine`, `packages/shared`, `packages/i18n`, `apps/server`, `apps/worker`, `apps/web`.
- Lý do: Không viết luật hai lần; một người bảo trì được.
- Phương án khác đã xét: Backend Go/Rust + frontend TS (phải viết luật 2 lần hoặc dùng WASM — phức tạp hơn).
- Ảnh hưởng: Miễn phí. AI search bằng TS chậm hơn C++.

### D-006: Tự viết engine cờ, kiểm bằng perft
- Ngày: 2026-12-21
- Trạng thái: Đề xuất
- Bối cảnh: Luật đặc biệt phải can thiệp vào sinh nước, an toàn vua, nhập thành, phong cấp, hòa.
- Quyết định: Engine mailbox tự viết với pipeline có hook cho luật; chess.js chỉ làm oracle trong test.
- Lý do: chess.js không mở rộng được cho luật; viết riêng cho phép tất định + versioning.
- Phương án khác đã xét: Fork chess.js; dùng chessops (GPL-3.0).
- Ảnh hưởng: Tốn công M1 nhưng là nền cho mọi thứ; rủi ro bug giảm nhờ perft.

### D-007: PostgreSQL 17 + Drizzle ORM; pg-boss cho job nền; không Redis ở giai đoạn đầu
- Ngày: 2026-12-21
- Trạng thái: Đề xuất
- Quyết định: Một Postgres cho dữ liệu, event log, hàng đợi job, full-text search.
- Lý do: Ít dịch vụ nhất trên hạ tầng miễn phí; transaction mạnh cho event log.
- Phương án khác đã xét: MongoDB; Redis + BullMQ.
- Ảnh hưởng: Khi cần nhiều instance server phải thêm Redis (cần duyệt lại).

### D-008: Realtime bằng Socket.IO + Match Actor trong bộ nhớ + event log ghi trước khi phát
- Ngày: 2026-12-21
- Trạng thái: Đề xuất
- Quyết định: Mỗi trận một actor xử lý tuần tự; mọi sự kiện có `seq` unique trong `match_events`; lệnh có `clientActionId` + `expectedVersion`.
- Lý do: Chống race, trùng, mất sự kiện; khôi phục sau crash bằng snapshot + event.
- Phương án khác đã xét: `ws` thuần; trạng thái hoàn toàn trong DB với khoá hàng.
- Ảnh hưởng: Một process server; scale ngang để sau.

### D-009: Xác thực tự làm (username/mật khẩu, Argon2id, session server-side), khôi phục bằng mã khôi phục
- Ngày: 2026-12-21
- Trạng thái: Đề xuất
- Lý do: SPEC §29 không cần OAuth, email tuỳ chọn; không phụ thuộc bên thứ ba.
- Ảnh hưởng: Email khôi phục chỉ bật khi chủ dự án cấp SMTP miễn phí (Q-13).

### D-010: AI = search riêng trên engine luật; Stockfish native chỉ cho thế cờ không bị luật thay đổi nước đi
- Ngày: 2026-12-21
- Trạng thái: Đề xuất
- Lý do: Stockfish không hiểu luật đặc biệt (Q-11). Chạy Stockfish như process riêng qua UCI.
- Ảnh hưởng: AI Hard yếu hơn Stockfish khi luật hoạt động; cần ghi rõ độ không chắc chắn trong phân tích.

### D-011: React + Vite SPA, component bàn cờ tự viết, i18next
- Ngày: 2026-12-21
- Trạng thái: Đề xuất
- Lý do: Cần overlay luật và accessibility đầy đủ; tránh chessground (GPL-3.0).

### D-012: Đóng gói Docker Compose; hosting chính đề xuất Oracle Cloud Always Free, dự phòng Render + Neon; chốt ở đầu M3
- Ngày: 2026-12-21
- Trạng thái: Đề xuất
- Bối cảnh: Cần WebSocket lâu dài, đồng hồ server, Stockfish → cần máy không ngủ.
- Lý do: Oracle A1 (2 OCPU / 12 GB sau đợt giảm 08/2026) là free-tier duy nhất đủ tài nguyên; Compose giúp chuyển nhà cung cấp dễ.
- Ảnh hưởng: Cần chủ dự án tự đăng ký (có xác minh thẻ); rủi ro VM bị thu hồi khi idle → backup ngoài VM bắt buộc.

### D-013: CAPTCHA tự host ALTCHA; monitoring tự host (pino, prom-client, Uptime Kuma)
- Ngày: 2026-12-21
- Trạng thái: Đề xuất
- Lý do: Miễn phí, không gửi dữ liệu người dùng cho bên thứ ba (SPEC §8, §97).

### D-014: Seed RNG của trận giữ bí mật tới khi trận kết thúc
- Ngày: 2026-12-21
- Trạng thái: Đề xuất
- Lý do: Chọn luật và phiếu ngẫu nhiên phải tái lập được cho replay nhưng không cho client đoán trước.
