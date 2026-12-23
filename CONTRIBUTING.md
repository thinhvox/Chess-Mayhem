# Đóng góp

1. Tạo nhánh mới từ `main`, ví dụ `feat/ten-tinh-nang` hoặc `fix/ten-loi`.
2. Sửa code và viết test cho phần đã đổi.
3. Chạy `npm run check`. Nếu có sửa giao diện hoặc realtime thì chạy thêm `npm run e2e`.
4. Mở pull request và điền theo mẫu.

## Quy ước

- **Commit:** bắt đầu bằng `feat:`, `fix:`, `docs:`, `test:` hoặc `chore:`.
- **Chữ trên giao diện:** không viết thẳng vào code. Thêm vào cả `vi.json` và `en.json` trong `packages/i18n/locales`.
- **Không tin client:** mọi kiểm tra nước đi, đồng hồ và vote đều nằm ở server.
- **Đổi luật chơi:** sửa [docs/LAWS.md](docs/LAWS.md) cùng lúc với code, vì đó là bản mô tả chuẩn.
- **Đổi database:** sửa `apps/server/src/db/schema.ts` rồi chạy `npm run db:generate -w @chess/server`.
- **Bí mật:** không commit `.env` hoặc file trong `backups/`.
