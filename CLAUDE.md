# CLAUDE.md — Cờ vua online với Luật Đặc Biệt

## Dự án
Game cờ vua online nhiều người chơi. Cứ sau 5 lượt (5 nước Trắng + 5 nước Đen), hai người chơi vote chọn 1 trong 4 luật đặc biệt.
Đặc tả đầy đủ: `docs/SPEC.md`. Chỉ đọc phần liên quan tới việc đang làm, không đọc cả file mỗi lần.

## Luật bắt buộc
- Chỉ dùng công nghệ và dịch vụ MIỄN PHÍ. Không bật trả phí, không tự tạo tài khoản, không mua gì khi chưa hỏi tôi.
- Server quyết định mọi thứ: nước đi hợp lệ, đồng hồ, vote, kết quả. Không tin client.
- KHÔNG làm ELO, XP, level, achievement, leaderboard.
- Game phải chạy được khi không có dịch vụ AI bên ngoài.
- Hỗ trợ tiếng Việt và tiếng Anh (i18n tập trung, không hard-code chuỗi).
- Không dùng mock data rồi báo là backend đã xong.
- Không báo test pass nếu chưa thực sự chạy test.

## Cách làm việc
- Làm từng milestone nhỏ, mỗi milestone phải chạy được và có test.
- Trước khi code phần lớn: trình bày kế hoạch và chờ tôi duyệt.
- Không đổi kiến trúc hay công nghệ đã duyệt khi chưa hỏi tôi.
- Nếu yêu cầu mâu thuẫn hoặc không làm được: giải thích và đề xuất cách khác, không tự bỏ.
- Commit sau mỗi phần hoàn chỉnh, message rõ ràng.

## Đầu và cuối mỗi phiên
- Đầu phiên: đọc `docs/STATUS.md` và kiểm tra code thực tế, không giả định việc cũ đã xong.
- Cuối phiên: cập nhật `docs/STATUS.md` gồm việc đã xong, đang làm, bug đã biết, việc tiếp theo.

## Thứ tự ưu tiên
1. Engine cờ vua chuẩn (đầy đủ luật) + test
2. Special Law Engine với 5–10 luật đầu + vote + thời hạn + tối đa 4 luật
3. Chơi online realtime (phòng riêng) + đồng hồ + reconnect
4. AI đối thủ (Easy/Medium/Hard)
5. Tài khoản, profile, lịch sử, replay
6. Mở rộng lên 50 luật, matchmaking, bạn bè, chat
7. Admin, phân tích sau trận, spectator, các phần còn lại

## Tài liệu trong `docs/`
SPEC.md (đặc tả gốc), SRS.md, RTM.md, ARCHITECTURE.md, LAWS.md (đặc tả từng luật), STATUS.md, DECISIONS.md
