# Chess-Mayhem

Cờ vua online, cứ 5 lượt hai người chơi vote 1 trong 4 luật đặc biệt. Đặc tả: `docs/SPEC.md`, tình trạng: `docs/STATUS.md`.

## Chạy cả hệ thống bằng Docker (giống môi trường thật)
```sh
cp .env.example .env          # rồi đổi mật khẩu / salt trong .env
docker compose up -d --build  # db + server + web (Caddy)
```
Mở http://localhost:8080 ở 2 trình duyệt (hoặc 1 cửa sổ thường + 1 cửa sổ ẩn danh), đăng ký 2 tài khoản, tạo phòng rồi gửi link mời. Dừng: `docker compose down` (dữ liệu giữ trong volume `db-data`).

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
