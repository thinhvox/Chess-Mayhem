# PLAN-M5 — Tài khoản, profile, lịch sử, replay

Ngày: 2026-12-23 · Trạng thái: **TỰ DUYỆT theo chỉ thị chạy tự động** (chọn phương án an toàn, đơn giản nhất; ghi STATUS "Câu hỏi mở" để chủ dự án xem lại).

Nguồn: SRS FR-303, FR-304 (Q-13 đã duyệt), FR-306, FR-307, FR-310, FR-311, FR-312, FR-603 → FR-606; CLAUDE.md (không ELO/XP/level/achievement/leaderboard).

## Lựa chọn (tự duyệt)
- **C-01 — Mã khôi phục (Q-13 đã duyệt):** 10 mã dùng 1 lần, hiện **một lần** khi đăng ký; lưu bằng SHA-256 (mã ngẫu nhiên 50 bit nên không cần Argon2). Tạo lại trong Cài đặt (cần mật khẩu, mã cũ hết hiệu lực). Đặt lại mật khẩu bằng username + mã: giới hạn tần suất và khoá như đăng nhập; thành công thì thu hồi mọi phiên.
- **C-02 — Không có email** (chưa có SMTP miễn phí do chủ dự án cấp).
- **C-03 — Avatar:** chỉ chọn trong thư viện có sẵn (12 mẫu: quân cờ Unicode × màu nền). **Chưa cho upload ảnh** vì cần kiểm duyệt nội dung (Q-14).
- **C-04 — Quyền riêng tư (mặc định an toàn):** profile (username, avatar, số thắng/thua/hòa) cho người đã đăng nhập xem. **Lịch sử trận và replay mặc định chỉ mình tôi**; người dùng có thể chọn "Mọi người". Lựa chọn "Bạn bè" để M6 (chưa có bạn bè). Trạng thái online không hiện trên profile (để M6).
- **C-05 — Thống kê:** chỉ đếm thắng/thua/hòa, tách "với người" và "với máy"; trận bị huỷ không tính. Không ELO/XP/level/achievement.
- **C-06 — Đổi mật khẩu:** cần mật khẩu cũ; thu hồi mọi phiên khác. **Phiên đăng nhập:** xem danh sách (thời gian, trình duyệt), đăng xuất từng phiên hoặc tất cả phiên khác.
- **C-07 — Xoá tài khoản:** cần mật khẩu; ẩn danh hoá (`deleted_xxxxxxxx`, không đăng nhập được, xoá phiên và mã khôi phục), giữ trận để lịch sử của đối thủ còn nguyên. Không hoàn tác.
- **C-08 — Xuất dữ liệu:** tải JSON (tài khoản, cài đặt, phiên, danh sách trận).
- **C-09 — Replay:** server dựng lại ván bằng `replayGame` từ log (đúng engine đã ghim), trả timeline nước đi + sự kiện luật + phiếu vote + kết quả và thống kê sau trận. Chỉ cho trận đã kết thúc. Ai được xem: người chơi trong trận, hoặc bất kỳ ai nếu một trong hai người chơi đặt lịch sử là "Mọi người". Seed chỉ dùng trong server (không gửi ra, dù trận đã xong).

## Các bước (mỗi bước: test → commit → push → STATUS)
| Bước | Nội dung |
|------|----------|
| **M5.1** | Server: mã khôi phục + đặt lại mật khẩu, đổi mật khẩu, phiên (xem/thu hồi), xoá tài khoản, xuất dữ liệu, cài đặt (avatar, quyền riêng tư). Test tích hợp. |
| **M5.2** | Server: profile + thống kê + lịch sử trận; replay + thống kê sau trận. Test tích hợp. |
| **M5.3** | Web: trang Cài đặt, Profile, Replay (tới/lùi, chạy/dừng, tốc độ, nhảy nước, thanh tiến trình, timeline vote/luật), hiện mã khôi phục sau đăng ký. Test Vitest. |
| **M5.4** | E2E + tài liệu. |
