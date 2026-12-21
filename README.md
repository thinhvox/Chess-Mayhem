# Chess-Mayhem

Cờ vua online, cứ 5 lượt hai người chơi vote 1 trong 4 luật đặc biệt. Đặc tả: `docs/SPEC.md`, tình trạng: `docs/STATUS.md`.

## Chạy trên máy (dev)
Cần Node.js ≥ 24 và Docker Desktop.

```sh
npm install
cp .env.example .env          # rồi đổi mật khẩu / salt trong .env
docker compose up -d db       # PostgreSQL 17 ở 127.0.0.1:5433
npm run check                 # typecheck, lint, format, i18n, toàn bộ test (cần DB đang chạy)
npm run server                # API ở http://localhost:3000/api/v1 (tự chạy migration)
npm run cli                   # chơi thử 2 người trong terminal (không cần DB)
```

Test server dùng PostgreSQL thật: mỗi file test tạo một database tạm qua `TEST_DATABASE_URL` rồi xoá khi xong.
