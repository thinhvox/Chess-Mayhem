# DEPENDENCIES — Danh mục thư viện và dịch vụ ngoài

Cập nhật: 2026-12-21 (Milestone 1). Theo SPEC §8, §108 (CON-011, NFR-090).
Phiên bản và license đọc trực tiếp từ `node_modules/<gói>/package.json` sau khi cài.

## Runtime (chạy trong sản phẩm)
**Không có.** `packages/engine` và `packages/i18n` chỉ dùng TypeScript/Node.js chuẩn, không phụ thuộc thư viện ngoài.

| Thành phần | Phiên bản | License | Chi phí | Ghi chú |
|------------|-----------|---------|---------|---------|
| Node.js | 24.22.1 (máy dev) | MIT | Miễn phí | Yêu cầu `>=24` trong `package.json` |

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
| chess.js | 1.4.0 | BSD-2-Clause | **Chỉ dùng trong test** làm "oracle" đối chiếu luật cờ (D-006). Không import trong code sản phẩm | — | — |

Danh sách phụ thuộc gián tiếp đầy đủ: `package-lock.json`. Rà license toàn bộ cây phụ thuộc và tạo SBOM sẽ đưa vào CI (NFR-081, NFR-090) khi có repo GitHub.

## Dịch vụ ngoài
**Chưa dùng dịch vụ ngoài nào.** Hosting, CI và các dịch vụ khác sẽ thêm ở M3 sau khi chủ dự án duyệt và tự tạo tài khoản (D-012).

## Nguồn dữ liệu tham chiếu
| Nguồn | Dùng cho | Ghi chú |
|-------|----------|---------|
| Chess Programming Wiki — "Perft Results" | Số nước chuẩn của 6 vị trí perft trong `packages/engine/test/perft.test.ts` | Chỉ là các con số kiểm thử (dữ kiện), không copy mã |
