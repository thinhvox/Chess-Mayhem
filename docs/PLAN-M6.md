# PLAN-M6 — 50 luật, matchmaking, bạn bè, chặn, chat

Ngày: 2026-12-23 · Trạng thái: **TỰ DUYỆT theo chỉ thị chạy tự động** (chọn phương án an toàn, đơn giản nhất; ghi STATUS "Câu hỏi mở" để chủ dự án xem lại).

Nguồn: SPEC §11 (50 luật), §24 (matchmaking ngẫu nhiên), §33 (bạn bè), §34 (chặn), §35–§36 (chat, sửa/thu hồi); CLAUDE.md thứ tự ưu tiên 6. Không ELO/XP/level/leaderboard.

## Lựa chọn (tự duyệt)
- **E-01 — 40 luật mới L-011 → L-050** (đặc tả trong `docs/LAWS.md`, mục "Bộ luật M6"). Chỉ dùng các loại hook đã có và đã được kiểm chứng ở M2 (thêm nước, cấm nước, thêm tấn công theo G-03, điều kiện thắng, quy tắc thiếu quân). **Không** thêm cơ chế có trạng thái mới (đếm chiếu, quân "đã đi"…), vì đó là chỗ dễ sinh thế cờ sai. Phân bố độ hiếm của bộ mới: 16 thường, 14 mạnh, 6 hiếm, 4 rất hiếm. Mỗi luật có test riêng; property test (vote + tổ hợp tối đa 4 luật) chạy trên cả 50 luật.
  - Đây là **thiết kế luật chơi**: chủ dự án đã yêu cầu duyệt bộ 10 luật đầu trước khi code. Ở chế độ chạy tự động, tôi cài 40 luật mới nhưng ghi rõ trong STATUS là chờ duyệt; luật nào bị bác thì gỡ khỏi catalog (trận cũ vẫn xem lại được nhờ E-02).
- **E-02 — Ghim danh sách luật theo trận.** Thêm luật làm thay đổi kết quả chọn ngẫu nhiên, nên trận cũ (đang chơi hoặc replay) phải dùng đúng catalog lúc tạo trận: `law_config.catalog` lưu danh sách id luật; trận cũ không có trường này dùng 10 luật L-001 → L-010 (engine 0.2.0). Engine lên **0.3.0**.
- **E-03 — Matchmaking ngẫu nhiên.** Hàng chờ trong bộ nhớ server (một tiến trình, đúng kiến trúc hiện tại; server khởi động lại thì client tự vào lại hàng chờ). Người chơi chọn thời gian (preset) và có/không luật; chỉ ghép người cùng lựa chọn. Độ gần = chênh log₂(1 + số trận đã xong) + 2 × chênh tỉ lệ thắng (trận huỷ không tính). Ngưỡng mở rộng dần theo thời gian chờ (0,5 → +0,5 mỗi 10 s; sau 60 s ghép bất kỳ ai). Chọn ngẫu nhiên trong các ứng viên đủ gần. Không bao giờ ghép hai người có quan hệ chặn. Mỗi người chỉ ở 1 hàng chờ; đang có trận chưa xong với người thì không vào hàng chờ.
- **E-04 — Bạn bè.** Tìm theo username (tiền tố, tối đa 10 kết quả, không hiện người đã chặn/bị chặn, tài khoản xoá, máy). Lời mời hết hạn sau 30 ngày; tối đa 200 bạn, 50 lời mời đang chờ gửi đi. Gửi lời mời cho người đã mời mình = chấp nhận luôn. Danh sách bạn có chấm online/offline (đang có socket). Mời bạn vào phòng riêng của mình (thông báo realtime có link). Huỷ kết bạn.
- **E-05 — Chặn.** Theo SPEC §34: chặn huỷ kết bạn, huỷ lời mời đang chờ, không nhắn tin, không mời, không ghép trận, ẩn profile và tìm kiếm của nhau (404), không thông báo cho người bị chặn; trận đang chơi vẫn tiếp tục; lịch sử/replay của trận chung vẫn xem được. Bỏ chặn không khôi phục kết bạn. Ghi sự kiện bảo mật nội bộ (bảng `security_events` có sẵn từ thiết kế; nếu chưa có thì tạo).
- **E-06 — Chat.** Chat trong trận (chỉ 2 người chơi; khán giả để M7) và nhắn tin riêng giữa bạn bè. **Chỉ văn bản + emoji Unicode** (tối đa 500 ký tự). **Chưa gửi ảnh**: cần lưu trữ file và quét/kiểm duyệt nội dung (giống Q-14) — để chủ dự án quyết. Lưu lịch sử trong DB; trạng thái đã gửi/đã nhận/đã đọc cho tin nhắn riêng; đang gõ (không lưu). Sửa trong 15 phút (hiện "đã sửa", lưu lịch sử sửa nội bộ), thu hồi trong 2 phút (hiện "tin nhắn đã thu hồi", nội dung gốc giữ nội bộ); hai mốc này là hằng số, Admin chỉnh ở M7. Giới hạn 5 tin / 5 giây. Báo cáo, kiểm duyệt, thời hạn lưu: M7.
- **E-07 — Thông báo realtime** cho: lời mời kết bạn, chấp nhận, lời mời vào phòng, tin nhắn mới. Chỉ khi đang online (chưa có thông báo đẩy/email).

## Các bước (mỗi bước: test → commit → push → STATUS)
| Bước | Nội dung |
|------|----------|
| **M6.1** | Engine 0.3.0: E-02 ghim catalog + luật L-011 → L-030 + test. |
| **M6.2** | Luật L-031 → L-050 + test; property test 50 luật; LAWS.md, i18n. |
| **M6.3** | Server: bạn bè + chặn (E-04, E-05) + thông báo realtime + test. |
| **M6.4** | Server: matchmaking (E-03) + test. |
| **M6.5** | Server: chat (E-06) + test. |
| **M6.6** | Web: bạn bè, chặn, hàng chờ, chat (trong trận + riêng), thông báo + Vitest. |
| **M6.7** | E2E + tài liệu. |
