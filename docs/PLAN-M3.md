# PLAN-M3 — Kế hoạch Milestone 3: chơi online realtime (chạy local bằng Docker)

Ngày: 2026-12-21 · Trạng thái: **ĐÃ DUYỆT (2026-12-21)**, gồm P-01 → P-06 theo đề xuất. Đã code xong M3.1 → M3.6 (2026-12-23), chờ nghiệm thu; kết quả test thật trong STATUS.

## 1. Mục tiêu và phạm vi
Hai người, ở hai trình duyệt khác nhau, tạo phòng riêng và chơi hết một ván có vote luật. Server quyết định mọi thứ: nước đi, đồng hồ, vote, kết quả. Toàn bộ hệ thống chạy trên máy bạn bằng **Docker Compose**.

**Trong M3:**
- Đăng ký / đăng nhập tối thiểu: tên đăng nhập + mật khẩu, không email.
- Phòng riêng: tạo phòng, mời bằng mã hoặc link, chọn thể thức thời gian và màu quân.
- Bàn cờ web: click hoặc kéo thả để đi, phong cấp, đánh dấu nước vừa đi và vua bị chiếu.
- Đồng hồ do server tính; server tự kết thúc ván khi hết giờ, không cần client gửi gì.
- Vote realtime: hai bên thấy phiếu của nhau; 15 giây; luật công bố trước 1 lượt (D-019). Có bảng luật đang/sắp có hiệu lực.
- Xin hòa, đầu hàng, màn hình kết quả.
- Reconnect, vắng mặt, kết nối nhiều thiết bị, khôi phục trận sau khi server restart.
- Event log trong PostgreSQL, ghi trước khi phát cho client.
- Tiếng Việt / tiếng Anh dùng chung từ điển `packages/i18n`.

**Không làm ở M3 (đúng thứ tự ưu tiên trong CLAUDE.md):** chọn và deploy hosting, AI (M4), profile/lịch sử/replay trên giao diện (M5), matchmaking/bạn bè/chat (M6), admin/spectator (M7). Không có ELO/XP/level.

## 2. Kiến trúc (theo ARCHITECTURE đã duyệt, không đổi công nghệ)
```
Trình duyệt (React SPA)  ──HTTP /api/v1──►  apps/server (Fastify)
        │                                        │  Match Actor (mỗi trận 1 hàng đợi lệnh tuần tự)
        └──── Socket.IO (cookie phiên) ─────────►│  └─ packages/engine (Game, luật, đồng hồ)
                                                 ▼
                                      PostgreSQL 17 (users, sessions, rooms, matches, match_events)
```
Docker Compose local gồm 3 service:
- `db`: `postgres:17-alpine`, chỉ mở ở 127.0.0.1 để chạy test.
- `server`: `node:24-alpine`.
- `web`: `caddy:2-alpine`, phục vụ bản build SPA và chuyển `/api` + `/socket.io` sang server.

Mở trình duyệt tại `http://localhost:8080`. Khi phát triển có thêm chế độ nhanh: `npm run dev` (Vite + server chạy trên máy, chỉ DB nằm trong Docker).

**Luồng một lệnh (nước đi / vote / đầu hàng):**
1. Socket nhận lệnh → kiểm tra bằng zod.
2. Kiểm tra quyền: đúng người chơi của trận, đúng bên.
3. Đưa vào hàng đợi của Match Actor → engine xử lý.
4. **Ghi sự kiện vào Postgres trong một transaction** (`match_id + seq` là khoá chính).
5. Phát cho cả phòng → trả `ack` cho người gửi.

Lệnh lặp lại cùng `clientActionId` thì trả lại kết quả cũ, không xử lý lần hai.

## 3. Các bước (mỗi bước chạy được, có test, có commit)
| Bước | Nội dung | Test / tiêu chí |
|------|----------|-----------------|
| **M3.1** | `packages/shared`: schema zod cho REST và Socket.IO, mã lỗi, kiểu sự kiện. Engine: hàm khôi phục `Game` từ danh sách lệnh đã ghi (nước đi, phiếu vote, mốc thời gian) — xem P-02. | Unit test schema; khôi phục từ log ra đúng trạng thái (tái dùng property test: 1.000 ván) |
| **M3.2** | `apps/server`: Fastify, cấu hình qua `.env`, Drizzle + migration (`users`, `sessions`, `login_attempts`, `rooms`, `matches`, `match_events`), `/healthz`, đăng ký / đăng nhập / đăng xuất / `GET /me` (Argon2id, cookie phiên HttpOnly, khoá tạm khi sai nhiều lần, rate limit). `docker-compose.yml` cho `db`. | Integration test với Postgres thật trong Docker (DB test riêng, tạo/xoá mỗi lần chạy); migrate trên DB trống |
| **M3.3** | Phòng riêng (mã khó đoán, hết hạn), Match Actor, Socket.IO (xác thực ở handshake, kiểm Origin), timer server cho hết giờ / nước đầu (D-018) / hạn vote, xin hòa, đầu hàng, phát `vote:update` realtime. | Test realtime với 2 client socket.io thật + đồng hồ giả: chơi hết ván có vote, hết giờ khi không ai gửi gì, vote hết giờ → random |
| **M3.4** | Reconnect bằng `lastSeq` (gửi sự kiện còn thiếu hoặc snapshot đầy đủ); presence; cả hai vắng > 60 s → huỷ (Q-08); thiết bị mới giành quyền điều khiển (`match:control-lost`); khôi phục trận khi server khởi động lại (P-01). | Test ngắt kết nối giữa ván và giữa lúc vote; cả hai cùng ngắt; **kill process server giữa ván** rồi khởi động lại → ván tiếp tục đúng, không mất nước đã xác nhận |
| **M3.5** | `apps/web`: React + Vite; trang đăng nhập/đăng ký; tạo/vào phòng; bàn cờ tự viết; đồng hồ (đếm ngược theo số liệu server); bảng vote; bảng luật; lịch sử nước đi; kết quả; đổi VI/EN; dùng được trên màn hình điện thoại (mức cơ bản). | Unit test component chính (bàn cờ, vote); `npm run check` xanh |
| **M3.6** | E2E Playwright: 2 trình duyệt chơi hết ván có vote; ngắt mạng một bên; test **client ác ý**. `docker compose up` cả 3 service; cập nhật tài liệu. | Danh sách ở §4; kết quả chạy thật ghi vào STATUS |

## 4. Test client ác ý (bắt buộc ở M3.3–M3.6)
- Đi nước khi không đến lượt, hoặc đi quân của đối phương.
- Đi nước sai luật hoặc gửi dữ liệu sai định dạng.
- Gửi gói tin quá lớn.
- Đi nước trong lúc đang vote.
- Vote 2 lần, vote cho luật không có trong lựa chọn, vote sau khi hết hạn.
- Gửi lặp `clientActionId` (phải trả lại kết quả cũ, không xử lý lần hai).
- Gửi `expectedVersion` cũ.
- Người ngoài vào trận hoặc gửi lệnh vào trận.
- Dò mã phòng liên tục (rate limit).
- Spam sự kiện socket (rate limit theo socket).
- Client tự gửi thời gian (server phải bỏ qua).
- Giả cookie phiên.
- WebSocket đến từ Origin lạ.

## 5. Dependency mới (đều miễn phí, mã nguồn mở) — cài sau khi bạn duyệt
Phiên bản và license sẽ được kiểm tra lại lúc cài và ghi vào `DEPENDENCIES.md`.
| Gói | Dùng cho | License (dự kiến) |
|-----|----------|-------------------|
| fastify, @fastify/cookie, @fastify/helmet, @fastify/rate-limit | HTTP server, bảo mật | MIT |
| socket.io, socket.io-client | Realtime | MIT |
| drizzle-orm, drizzle-kit, pg | Postgres, migration | Apache-2.0, MIT |
| zod | Kiểm tra input | MIT |
| @node-rs/argon2 | Băm mật khẩu Argon2id (có sẵn bản build cho Windows/Linux, không cần biên dịch) | MIT |
| pino | Log (che mật khẩu, token, cookie) | MIT |
| react, react-dom, vite, @vitejs/plugin-react | Web SPA | MIT |
| i18next, react-i18next | Đọc chung từ điển `packages/i18n` | MIT |
| @testing-library/react, jsdom | Test component | MIT |
| @playwright/test | E2E. Cần **tải trình duyệt** Chromium/Firefox khoảng vài trăm MB, miễn phí. | Apache-2.0 |

Docker image tải từ Docker Hub, không cần tài khoản: `postgres:17-alpine`, `node:24-alpine`, `caddy:2-alpine`.

## 6. Quyết định cần bạn duyệt
- **P-01 — Đồng hồ khi server khởi động lại** (ARCHITECTURE §6, còn treo từ trước).
  - Đề xuất: thời gian server ngừng **không trừ** vào đồng hồ của ai. Khi server chạy lại, ván tiếp tục và hai người nhận thông báo "đã khôi phục sau sự cố".
  - Nếu server ngừng quá 10 phút: hai người chọn "tiếp tục" hoặc "huỷ"; huỷ thì không tính thống kê. Không ai trả lời trong 60 giây → huỷ.
  - Phương án khác: luôn tiếp tục, không hỏi.
- **P-02 — Cách khôi phục trận.**
  - Đề xuất: `match_events` lưu các **lệnh đầu vào** đã được chấp nhận (nước đi, phiếu, xin hòa, đầu hàng, mốc thời gian server dùng để quyết định), kèm các sự kiện kết quả (luật công bố / có hiệu lực / hết hạn, kết thúc ván) để hiển thị và kiểm tra.
  - Khôi phục bằng cách chạy lại các lệnh qua engine cùng seed và cùng `engine_version`. Engine là tất định: property test đã chứng minh 2.000/2.000 lần replay khớp.
  - So với ghi snapshot: đơn giản hơn và luôn đúng tuyệt đối. Một ván dài nhất (300 lượt) replay mất khoảng vài chục ms. Bảng `match_snapshots` để lại tới khi đo thấy cần.
- **P-03 — Tài khoản ở M3.**
  - Bắt buộc đăng nhập mới tạo hoặc vào phòng. Đăng ký chỉ cần tên + mật khẩu.
  - Captcha ALTCHA, mã khôi phục tài khoản và các phần tài khoản khác làm ở M5.
  - M3 vẫn có rate limit, khoá tạm khi sai mật khẩu nhiều lần, và kiểm tra độ dài mật khẩu.
- **P-04 — Hình quân cờ.** M3 dùng ký tự Unicode ♔♕♖♗♘♙, không có vấn đề bản quyền. Bộ hình SVG đẹp hơn chọn ở M5, sau khi kiểm tra license.
- **P-05 — Cài các dependency ở §5**, tải 3 Docker image và trình duyệt cho Playwright. Đều miễn phí, không tạo tài khoản nào.
- **P-06 — Cổng local.**
  - Web: `http://localhost:8080`.
  - Server: chỉ nằm trong mạng Docker.
  - Postgres: `127.0.0.1:5433`, chỉ để chạy test trên máy. Mật khẩu DB nằm trong `.env`, không commit; có `.env.example`.

## 7. Rủi ro
- Docker Desktop trên Windows: thư mục mount có thể chậm. Vì vậy test integration nối vào Postgres trong Docker, nhưng code server chạy trên máy.
- Playwright trên Windows cần tải trình duyệt. Nếu bị chặn, sẽ báo bạn chứ không bỏ qua E2E.
- Timer server và đồng hồ giả trong test: mọi chỗ lấy giờ đều đi qua một hàm `now()` có thể thay thế, giống engine.
- Một process server, Match Actor nằm trong bộ nhớ (đã duyệt). Chạy nhiều instance để sau.

## 8. Tiêu chí nghiệm thu M3 (theo ARCHITECTURE §10, bỏ phần hosting)
1. `docker compose up` → mở `http://localhost:8080` ở 2 trình duyệt → đăng ký 2 tài khoản → tạo phòng, vào phòng bằng link → chơi hết ván có ít nhất 1 lần vote, thấy luật được công bố rồi có hiệu lực → màn hình kết quả. Làm được bằng cả tiếng Việt và tiếng Anh.
2. E2E Playwright tự động làm được mục 1.
3. Test pass cho các trường hợp: ngắt kết nối, vote trong lúc bị ngắt, cả hai cùng ngắt, kill server giữa ván, và các client ác ý ở §4.
4. `npm run check` xanh. Kết quả test thật ghi trong STATUS.
