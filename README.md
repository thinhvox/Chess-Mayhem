# Chess-Mayhem

Cờ vua online, cứ 5 lượt hai người chơi vote 1 trong 4 luật đặc biệt. Đặc tả: `docs/SPEC.md`, tình trạng: `docs/STATUS.md`.

## Chạy cả hệ thống bằng Docker (giống môi trường thật)
```sh
cp .env.example .env          # rồi đổi mật khẩu / salt trong .env
docker compose up -d --build  # db + server + web (Caddy)
```
Mở http://localhost:8080 ở 2 trình duyệt (hoặc 1 cửa sổ thường + 1 cửa sổ ẩn danh), đăng ký 2 tài khoản, tạo phòng rồi gửi link mời. Dừng: `docker compose down` (dữ liệu giữ trong volume `db-data`).

## Tính năng chính
- Phòng riêng qua link mời, đồng hồ, reconnect, luật đặc biệt với vote (M2–M3).
- Đấu với máy 3 mức Dễ / Trung bình / Khó, chạy trên server, không cần dịch vụ AI ngoài (M4).
- Tài khoản (M5): 10 mã khôi phục hiện 1 lần khi đăng ký (dùng ở "Quên mật khẩu?"), Cài đặt (`#/settings`: avatar, ai xem lịch sử, đổi mật khẩu, thiết bị đang đăng nhập, mã mới, tải dữ liệu, xoá tài khoản), Hồ sơ (`#/profile/<tên>`: thắng/thua/hòa, lịch sử), Xem lại trận (`#/replay/<id>`: tua, chạy/dừng, tốc độ, timeline vote/luật, thống kê). Không có ELO/XP/level.
- Mạng xã hội (M6): đủ **50 luật đặc biệt**; đối thủ ngẫu nhiên trong sảnh (ghép theo số trận + tỉ lệ điểm, ngưỡng nới dần, không ghép người đã chặn); **Bạn bè** (`#/friends`: tìm người chơi, lời mời, online/offline, mời vào phòng, chặn/bỏ chặn); **Chat** trong trận và nhắn riêng (`#/chat/<tên>`: chữ + emoji, sửa 15 phút, thu hồi 2 phút, đã gửi/đã nhận/đã đọc, đang gõ); thông báo realtime. Chưa gửi ảnh trong chat.

- Quản trị và an toàn (M7): Admin/Moderator với quyền riêng, nhật ký kiểm toán chỉ thêm, bảo trì, bật/tắt luật, changelog; báo cáo người chơi, hình phạt (cảnh cáo, cấm chat, tạm khoá, khoá), kháng nghị; xem trận đang diễn ra có độ trễ (`#/watch`); phân tích sau trận bằng engine riêng (Basic tự động, Advanced/Deep theo yêu cầu); trang Trợ giúp và Có gì mới.

## Chạy trên máy (dev)
Cần Node.js ≥ 24 và Docker Desktop.

```sh
npm install
cp .env.example .env          # rồi đổi mật khẩu / salt trong .env
docker compose up -d db       # PostgreSQL 17 ở 127.0.0.1:5433
npm run check                 # typecheck, lint, format, i18n, toàn bộ test (cần DB đang chạy)
npm run server                # API ở http://localhost:3000/api/v1 (tự chạy migration)
npm run web                   # giao diện ở http://localhost:5173 (proxy tới server :3000)
npm run e2e                   # E2E Playwright: tự bật server (DB riêng chess_e2e) + Vite, dùng Edge/Chrome có sẵn
npm run cli                   # chơi thử 2 người trong terminal (không cần DB)
```

E2E vào stack Docker: `E2E_BASE_URL=http://localhost:8080 npm run e2e` (tạo tài khoản thử trong DB của stack; đăng ký bị giới hạn 5 lần / 10 phút mỗi IP nên không chạy lại liền được).

Test server dùng PostgreSQL thật: mỗi file test tạo một database tạm qua `TEST_DATABASE_URL` rồi xoá khi xong.

## Quản trị (M7)
- **Admin đầu tiên** chỉ tạo được trên server: `npm run admin:grant -w @chess/server -- <tên>` (cần `DATABASE_URL`). Admin cấp quyền Moderator trong trang quản trị.
- **Dọn dẹp** chạy mỗi giờ theo cấu hình Admin (số ngày giữ tin nhắn riêng / chat trận / phân tích; 0 = giữ mãi). Tin nhắn của người đang bị báo cáo được giữ lại.

### Sao lưu và khôi phục (cần container `db` đang chạy, chạy ở thư mục gốc repo)
```sh
npm run db:backup                              # backups/chess-<giờ UTC>.dump + .sha256, tự kiểm tra
npm run db:verify -- backups/<file>.dump       # SHA-256 + đọc toàn bộ mục lục bằng pg_restore
```
Khôi phục **ghi đè toàn bộ dữ liệu**:
1. Dừng server: `docker compose stop server`.
2. Kiểm tra file: `npm run db:verify -- backups/<file>.dump`.
3. `npm run db:restore -- backups/<file>.dump` → gõ đúng tên database (`chess`) để xác nhận (gõ sai thì không làm gì). Muốn thử trước: `docker compose exec -T db createdb -U chess chess_thu` rồi `npm run db:restore -- backups/<file>.dump chess_thu`.
4. Bật lại: `docker compose start server`.

File sao lưu chứa toàn bộ dữ liệu (kể cả tin nhắn): giữ trên máy, không đưa lên git (`backups/` đã bị bỏ qua), không có cách tải qua web.
