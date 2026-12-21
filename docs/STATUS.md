# STATUS — Trạng thái dự án

Cập nhật lần cuối: 2026-12-21

## Giai đoạn hiện tại
Giai đoạn 0: Phân tích yêu cầu & kiến trúc — **chờ chủ dự án duyệt**. Chưa có code.

## Đã xong
- Đặc tả gốc: `docs/SPEC.md`, `CLAUDE.md`
- `docs/SRS.md` v1.0: 221 yêu cầu (12 CON, 166 FR, 43 NFR) có ID, mục SPEC, ưu tiên, phụ thuộc; 22 điểm mâu thuẫn/chưa rõ (Q-01 → Q-22)
- `docs/RTM.md` v1.0: 221/221 yêu cầu có module, API/sự kiện, bảng DB, milestone, test dự kiến (đã kiểm bằng script: ID trong SRS và RTM khớp nhau)
- `docs/ARCHITECTURE.md`: đề xuất kiến trúc + công nghệ miễn phí + so sánh hosting (free-tier đã kiểm 2026-12-21) + schema M1–M3 + milestone & tiêu chí nghiệm thu
- `docs/DECISIONS.md`: D-005 → D-014 ở trạng thái "Đề xuất"

## Đang làm
- Chờ duyệt: kiến trúc/công nghệ (D-005 → D-014) và các câu hỏi "Chờ duyệt" trong SRS: Q-05, Q-07, Q-08, Q-09, Q-12, Q-13, Q-15, Q-16, Q-17; khôi phục sau sự cố (ARCHITECTURE §6)

## Việc tiếp theo
1. Chủ dự án duyệt / sửa đề xuất
2. Milestone 1: monorepo + engine cờ chuẩn + perft + i18n khung + CLI chơi thử
3. Đặc tả 5–10 luật đầu trong `docs/LAWS.md` → chờ duyệt → M2

## Milestone
| # | Nội dung | Trạng thái |
|---|----------|------------|
| 0 | SRS, RTM, kiến trúc | Xong bản nháp, chờ duyệt |
| 1 | Engine cờ vua chuẩn + test | Chưa bắt đầu |
| 2 | Special Law Engine (5–10 luật), vote, thời hạn, tối đa 4 luật | Chưa bắt đầu |
| 3 | Chơi online realtime, phòng riêng, đồng hồ, reconnect | Chưa bắt đầu |
| 4 | AI đối thủ (Easy/Medium/Hard) | Chưa bắt đầu |
| 5 | Tài khoản, profile, lịch sử, replay | Chưa bắt đầu |
| 6 | Đủ 50 luật, matchmaking, bạn bè, chat | Chưa bắt đầu |
| 7 | Admin, phân tích sau trận, spectator, phần còn lại | Chưa bắt đầu |

## Môi trường đã kiểm tra (máy dev)
Node v24.22.1, npm 11.19.1, Docker 29.9.2, Git 2.56. Chưa có pnpm. Repo chưa có remote.

## Bug đã biết
(chưa có — chưa có code)

## Kết quả test gần nhất
(chưa có — chưa có code, chưa chạy test nào)
