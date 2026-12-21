# DEPENDENCIES — Danh mục thư viện và dịch vụ ngoài

Cập nhật: 2026-12-22 (M3.2; thêm dần theo từng bước M3, D-020 P-05). Theo SPEC §8, §108 (CON-011, NFR-090).
Phiên bản và license đọc trực tiếp từ `node_modules/<gói>/package.json` sau khi cài.

## Runtime (chạy trong sản phẩm)
`packages/engine` và `packages/i18n` vẫn không phụ thuộc thư viện ngoài. Từ M3: `packages/shared` và `apps/server`.

| Thành phần | Phiên bản | License | Chi phí | Dùng ở | Ghi chú |
|------------|-----------|---------|---------|--------|---------|
| Node.js | 24.22.1 (máy dev) | MIT | Miễn phí | tất cả | Yêu cầu `>=24` |
| zod | 4.6.7 | MIT | Miễn phí | shared, server | Kiểm tra mọi input REST + WebSocket |
| fastify | 5.12.10 | MIT | Miễn phí | server | HTTP server |
| @fastify/cookie | 11.1.6 | MIT | Miễn phí | server | Cookie phiên, cookie CSRF |
| @fastify/helmet | 13.2.1 | MIT | Miễn phí | server | Header bảo mật, CSP |
| @fastify/rate-limit | 11.3.1 | MIT | Miễn phí | server | Rate limit theo IP (bộ nhớ trong process) |
| socket.io | 4.8.4 | MIT | Miễn phí | server | Realtime (dùng từ M3.3) |
| drizzle-orm | 0.45.4 | Apache-2.0 | Miễn phí | server | Truy vấn có tham số, chạy migration lúc khởi động |
| pg | 8.23.1 | MIT | Miễn phí | server | Driver PostgreSQL |
| @node-rs/argon2 | 2.2.2 | MIT | Miễn phí | server | Argon2id (m=19 MiB, t=2, p=1 theo OWASP). Bản build sẵn cho Windows/Linux, không cần biên dịch |
| pino | 10.4.0 | MIT | Miễn phí | server | Log JSON (Fastify dùng sẵn), che cookie/token |
| PostgreSQL | 17 (image `postgres:17-alpine`) | PostgreSQL License | Miễn phí | Docker | Tải từ Docker Hub, không cần tài khoản |

## Công cụ phát triển (devDependencies — không đóng gói vào sản phẩm)
| Gói | Phiên bản | License | Mục đích | Quyền dữ liệu / rủi ro | Phương án thay thế |
|-----|-----------|---------|----------|------------------------|--------------------|
| typescript | 6.0.3 | Apache-2.0 | Ngôn ngữ, type check | Không gửi dữ liệu | — |
| vitest | 5.1.2 | MIT | Chạy test | Không gửi dữ liệu | Jest |
| eslint | 10.17.0 | MIT | Lint | Không gửi dữ liệu | Biome |
| @eslint/js | 10.0.1 | MIT | Rule cơ bản ESLint | — | — |
| typescript-eslint | 8.76.0 | MIT | Lint TypeScript | — | — |
| globals | 17.15.0 | MIT | Khai báo biến toàn cục cho ESLint | — | — |
| prettier | 3.10.3 | MIT | Định dạng code | — | Biome |
| tsx | 4.23.16 | MIT | Chạy TypeScript trực tiếp (CLI, script perft) | Kéo theo esbuild (MIT); script postinstall của esbuild đang **bị chặn** (npm allowScripts) và không cần thiết — tsx vẫn chạy | ts-node |
| @types/node | 24.19.5 | MIT | Kiểu Node.js (khớp Node 24) | — | — |
| drizzle-kit | 0.31.11 | MIT | Sinh file SQL migration từ `schema.ts` (`npm run db:generate -w @chess/server`). Không chạy trong sản phẩm | `npm audit`: 4 cảnh báo mức *moderate* từ esbuild cũ mà drizzle-kit kéo theo (lỗi ở dev server của esbuild — dự án không dùng dev server đó). Chỉ ảnh hưởng máy dev | Viết SQL migration bằng tay |
| @types/pg | 8.23.1 | MIT | Kiểu cho pg | — | — |
| socket.io-client | 4.8.4 | MIT | Client Socket.IO cho test realtime (M3.3) | — | — |
| chess.js | 1.4.0 | BSD-2-Clause | **Chỉ dùng trong test** làm "oracle" đối chiếu luật cờ (D-006). Không import trong code sản phẩm | — | — |

Danh sách phụ thuộc gián tiếp đầy đủ: `package-lock.json`. Rà license toàn bộ cây phụ thuộc và tạo SBOM sẽ đưa vào CI (NFR-081, NFR-090) khi có repo GitHub.

## Dịch vụ ngoài
- **GitHub** (repo private `thinhvox/Chess-Mayhem`, tài khoản của chủ dự án) + **GitHub Actions** (gói Free, ~2.000 phút/tháng cho repo private). CI dùng thêm service container `postgres:17-alpine`.
- **Docker Hub**: chỉ tải image công khai, không cần tài khoản.
- Chưa chọn hosting (D-020).

## Nguồn dữ liệu tham chiếu
| Nguồn | Dùng cho | Ghi chú |
|-------|----------|---------|
| Chess Programming Wiki — "Perft Results" | Số nước chuẩn của 6 vị trí perft trong `packages/engine/test/perft.test.ts` | Chỉ là các con số kiểm thử (dữ kiện), không copy mã |
