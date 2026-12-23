# Vận hành

Dành cho người chạy server. Cách cài đặt nằm ở [README](../README.md).

## Cập nhật bản mới
```sh
git pull
docker compose up -d --build
```
Server tự chạy migration khi khởi động và nạp lại các trận đang chơi dở. Nên cập nhật lúc không có ai chơi.

## Mở cho người khác mạng vào chơi (Windows)
Chạy `choi-online-co-dinh.cmd`: dùng Tailscale Funnel để tạo một link HTTPS cố định trỏ về máy bạn. Máy phải bật và cửa sổ đó phải mở trong lúc chơi.

## Quản trị
- **Admin đầu tiên** chỉ tạo được trên server: `npm run admin:grant -w @chess/server -- <tên>` (cần `DATABASE_URL`). Admin cấp quyền Moderator trong trang quản trị.
- **Dọn dẹp** chạy mỗi giờ theo cấu hình Admin (số ngày giữ tin nhắn riêng / chat trận / phân tích; 0 = giữ mãi). Tin nhắn của người đang bị báo cáo được giữ lại.

## Sao lưu và khôi phục (cần container `db` đang chạy, chạy ở thư mục gốc repo)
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
