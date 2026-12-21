# SRS — Software Requirements Specification

Phiên bản: 1.1 (kiến trúc đã duyệt, D-005 → D-015) · Ngày: 2026-12-21
Nguồn: `docs/SPEC.md` (§1–§123), `CLAUDE.md`, `docs/DECISIONS.md`. Mỗi yêu cầu có ID duy nhất và ghi rõ mục SPEC gốc.
Truy vết sang module / API / DB / milestone / test: `docs/RTM.md`.

## Quy ước

### ID
- `FR-xxx`: Yêu cầu chức năng. Dải số theo nhóm: 001–099 cờ chuẩn · 100–199 luật đặc biệt & vote · 200–299 chế độ chơi, phòng, matchmaking, AI, đồng hồ, reconnect · 300–399 tài khoản & profile · 400–499 bạn bè, chặn, chat · 500–599 báo cáo, kháng cáo, kiểm duyệt · 600–699 thông báo, spectator, lịch sử, replay, thống kê, phân tích · 700–799 UI/UX, i18n, âm thanh, tutorial, accessibility · 800–899 admin & vận hành · 900–999 help center, feedback, cộng đồng, giải đấu, cosmetic, tài sản, pháp lý.
- `NFR-xxx`: Yêu cầu phi chức năng (bảo mật, dữ liệu, realtime, giám sát, chất lượng, test).
- `CON-xxx`: Ràng buộc (chi phí, công nghệ, quy trình).

### Ưu tiên (gắn với thứ tự ưu tiên trong CLAUDE.md)
| Mức | Nghĩa | Milestone |
|-----|-------|-----------|
| Must | Lõi, phải có trước tiên | M1–M3 |
| Should | Cần có, làm ngay sau lõi | M4–M5 |
| Could | Mở rộng | M6 |
| Later | Phần còn lại, làm sau cùng | M7+ |

"Later" **không có nghĩa là bỏ**. Mọi yêu cầu trong SPEC vẫn là yêu cầu chính thức (SPEC §2); chỉ thứ tự làm thay đổi (D-003).

### Mẫu
| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|

---

## 0. Ràng buộc chung

| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|
| CON-001 | Chỉ dùng công nghệ/dịch vụ miễn phí; không bật billing, không tự nâng cấp gói trả phí, không dùng dịch vụ trả phí làm fallback; free trial ≠ miễn phí vĩnh viễn | §6, §57, §93, §98 | Must | — | D-001 |
| CON-002 | Không tự tạo tài khoản, mua tên miền, giao dịch hay cấp quyền bên ngoài khi chưa được chủ dự án cho phép | §5 | Must | — | |
| CON-003 | Chủ dự án sở hữu mã nguồn, repo, DB, hosting, domain, asset, tài liệu, tài khoản admin, secret; hỗ trợ export mã, export dữ liệu, backup, restore, chuyển nhà cung cấp; tránh vendor lock-in | §5 | Must | — | Docker Compose + adapter trung lập |
| CON-004 | Game phải chạy đầy đủ khi không có dịch vụ AI bên ngoài; AI ngoài chỉ là tùy chọn | §1, §100, §120 | Must | — | |
| CON-005 | Không làm ELO, XP, level, achievement, leaderboard toàn cục | §24, §30, §104 | Must | — | D-002 |
| CON-006 | Không có giao dịch trả tiền / mua bán trong game | §105 | Must | — | |
| CON-007 | Mỗi milestone nhỏ, chạy được, có test; trình bày kế hoạch và chờ duyệt trước khi code phần lớn; không đổi kiến trúc đã duyệt khi chưa hỏi | §3, §121, §122 | Must | — | CLAUDE.md |
| CON-008 | Không dùng mock data làm bằng chứng backend xong; không báo test pass khi chưa chạy; báo cáo tiến độ tách: UI / frontend logic / backend / DB / realtime / test tự động / test tay / deploy / nghiệm thu | §96, §109, §112, §114 | Must | — | |
| CON-009 | Không âm thầm bỏ, đơn giản hoá hay diễn giải lại yêu cầu; xung đột phải giải thích và xin duyệt | §2, §122 | Must | — | |
| CON-010 | Trước khi chọn dịch vụ phải kiểm tra điều kiện free-tier hiện tại và ghi rõ giới hạn (storage, băng thông, CPU, RAM, DB, kết nối đồng thời) | §6, §7 | Must | — | ARCHITECTURE §2 |
| CON-011 | Duy trì danh mục dịch vụ ngoài & thư viện: mục đích, license, chi phí, giới hạn free-tier, quyền dữ liệu, rủi ro bảo mật, phiên bản, tương thích, tình trạng bảo trì, phương án thay thế; dùng adapter trung lập nhà cung cấp; không chia sẻ dữ liệu người dùng cho bên thứ ba khi chưa được phép | §8 | Must | — | `docs/DEPENDENCIES.md` (sẽ tạo ở M1) |
| CON-012 | Không tạo tài khoản ẩn, backdoor hay quyền admin không tài liệu hoá | §81 | Must | — | |

---

## 1. Chơi cờ chuẩn

| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|
| FR-001 | Bàn cờ 8×8 chuẩn, thế cờ khởi đầu chuẩn, biểu diễn và nhập/xuất FEN | §9 | Must | — | |
| FR-002 | Sinh nước đi và di chuyển đúng luật cho cả 6 loại quân | §9 | Must | FR-001 | Kiểm bằng perft |
| FR-003 | Ăn quân | §9 | Must | FR-002 | |
| FR-004 | Phát hiện chiếu; không cho nước đi để vua mình bị chiếu | §9, §18 | Must | FR-002 | |
| FR-005 | Chiếu hết → kết thúc trận, bên bị chiếu hết thua | §9 | Must | FR-004 | |
| FR-006 | Hết nước (stalemate) → hòa | §9 | Must | FR-004 | |
| FR-007 | Nhập thành hai phía, đủ điều kiện (vua/xe chưa đi, ô trống, không đi qua/vào ô bị chiếu, không đang bị chiếu) | §9 | Must | FR-004 | |
| FR-008 | Bắt tốt qua đường, chỉ ở nước ngay sau khi tốt đối phương đi 2 ô | §9 | Must | FR-002 | |
| FR-009 | Phong cấp tốt (Hậu/Xe/Tượng/Mã), người chơi chọn quân | §9 | Must | FR-002 | |
| FR-010 | Hòa **tự động** khi lặp lại 3 lần, đủ 50 nước, hoặc không đủ quân chiếu hết | §9 | Must | FR-002 | D-016 (đã duyệt); key vị trí khi có luật: Q-06 |
| FR-011 | Xin hòa / chấp nhận / từ chối hòa; giới hạn số lần xin hòa; không xin hòa trong lúc vote | §9 ("draw conditions") | Must | FR-010 | Đã duyệt Q-05 (D-015) |
| FR-012 | Đầu hàng (Resign): thua ngay | §9, §27 | Must | — | |
| FR-013 | Hết giờ: thua ngay, không gia hạn; (theo luật FIDE) hòa nếu bên kia không đủ quân để chiếu hết | §9, §26 | Must | FR-201 | Ngoại lệ FIDE: đã duyệt Q-07 (D-015) |
| FR-014 | Lịch sử nước đi (SAN + UCI), đánh số theo lượt | §9 | Must | FR-002 | |
| FR-015 | Tính kết quả trận: thắng/thua/hòa/huỷ + lý do kết thúc | §9 | Must | FR-005..013 | |
| FR-016 | Server là bên quyết định duy nhất: tính hợp lệ nước đi, hết giờ, vote, kết thúc trận; hai người chơi luôn nhận cùng trạng thái chuẩn | §9, §76 | Must | — | |

## 2. Luật đặc biệt và vote

| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|
| FR-100 | Luật đặc biệt là logic game thật (ảnh hưởng di chuyển, ăn quân, năng lực quân, bàn cờ, phòng thủ, tấn công, chiến thuật, điều kiện thắng/hòa, cơ chế khác), không chỉ là hiệu ứng hình ảnh | §10 | Must | FR-002 | |
| FR-101 | Mỗi luật có đủ thuộc tính: ID, tên VI/EN, mô tả VI/EN, danh mục, hiệu ứng chính xác, thời hạn, sức mạnh, độ hiếm, điều kiện hợp lệ, điều kiện kích hoạt, tương thích, xung đột, độ ưu tiên, hành vi khi hết hạn, test case | §11 | Must | — | Mẫu trong `LAWS.md` |
| FR-102 | Thư viện ban đầu: 5–10 luật (M2), mở rộng lên đúng 50 luật (M6) | §11 | Must (5–10) / Could (50) | FR-101 | Theo CLAUDE.md |
| FR-103 | Có luật Common, Uncommon (Powerful), Rare, Very Rare; không luật nào phá vĩnh viễn logic cờ, gây bất công không tránh được hoặc làm trận không thể kết thúc | §11, §17 | Must | FR-101 | |
| FR-104 | Kiến trúc thư viện luật mở rộng được tới hàng trăm/hàng nghìn luật (đăng ký luật dạng dữ liệu + handler, không sửa lõi) | §11 | Must | — | |
| FR-105 | Mở vote sau mỗi 5 lượt đầy đủ (5 nước Trắng + 5 nước Đen) | §12 | Must | FR-014 | D-004 |
| FR-106 | Khi vote: tạm dừng bàn cờ (không nhận nước đi) và tạm dừng cả hai đồng hồ | §12, §26 | Must | FR-105, FR-201 | |
| FR-107 | Chọn ngẫu nhiên 4 luật hợp lệ, có trọng số theo độ hiếm | §12, §17 | Must | FR-110 | |
| FR-108 | Hiển thị 4 lựa chọn cho cả hai; mỗi người chọn 1; phiếu của cả hai hiển thị công khai realtime | §12 | Must | FR-107 | |
| FR-109 | Hẹn giờ vote 15 giây (server); hết giờ chưa vote → server chọn ngẫu nhiên 1 trong 4 cho người đó; nhiều phiếu nhất thắng; hòa phiếu → chọn ngẫu nhiên trong các luật hòa; hiển thị luật thắng (tên, mô tả, hiệu ứng, thời hạn) rồi tiếp tục trận | §12 | Must | FR-108 | Với 2 người, hòa phiếu = 2 luật khác nhau → 50/50 (Q-04) |
| FR-110 | Mỗi luật kích hoạt tối đa 1 lần/trận; luật đã kích hoạt bị loại khỏi pool; khi còn < 4 luật chưa dùng → làm mới pool bằng luật đã dùng (trừ luật đang hoạt động), xáo trộn, chọn 4 | §13 | Must | FR-107 | |
| FR-111 | Xử lý an toàn khi không đủ ứng viên hợp lệ (ít hơn 4 → đưa ra ít hơn; 0 → bỏ lượt vote, ghi sự kiện); không vòng lặp vô hạn / deadlock | §13 | Must | FR-110 | |
| FR-112 | Thời hạn tính bằng lượt đầy đủ; giảm 1 sau mỗi lượt hoàn thành; luật mới bắt đầu đếm từ lượt sau khi vote xong (lượt ngay trước vote không tính); về 0 → tự hết hạn | §14 | Must | FR-105 | |
| FR-113 | Hiển thị thời hạn còn lại của mọi luật đang hoạt động cho cả hai người chơi | §14, §19 | Must | FR-112 | |
| FR-114 | Tối đa 4 luật hoạt động; đủ 4 → bỏ qua vote, chơi tiếp, kiểm tra lại sau 5 lượt tiếp theo; không bao giờ > 4 | §15 | Must | FR-105 | |
| FR-115 | Engine tương tác & xung đột luật: phát hiện luật không tương thích, quy tắc di chuyển xung đột; gộp hiệu ứng chồng nhau theo độ ưu tiên; ngăn thế cờ không hợp lệ / nước đi bất khả / trận không thể kết thúc; kết quả tất định; trạng thái giống hệt ở hai phía | §16 | Must | FR-101 | |
| FR-116 | Xử lý xung đột liên quan: di chuyển, ăn quân, chiếu, chiếu hết, hết nước, nhập thành, bắt tốt qua đường, phong cấp, hòa, cơ chế khác; dùng quy tắc định sẵn của developer khi không giải quyết an toàn được | §16 | Must | FR-115 | |
| FR-117 | Luật áp dụng như nhau cho Trắng và Đen trừ khi luật ghi rõ bất đối xứng | §17 | Must | FR-101 | |
| FR-118 | Đánh giá cân bằng: lợi thế Trắng/Đen, đi trước, công/thủ, tổ hợp luật, thời lượng trận, điều kiện thắng/hòa, khai thác, trận không kết thúc được (bằng mô phỏng tự động) | §17 | Should | FR-129 | |
| FR-119 | Luật cờ chuẩn là mặc định; luật đặc biệt có thể ghi đè rõ ràng khi đang hoạt động; khi hết hạn: khôi phục luật mặc định (trừ khi luật khác vẫn ghi đè), tính lại trạng thái an toàn, giữ lịch sử sự kiện, ngăn chuyển trạng thái không hợp lệ; luôn đảm bảo an toàn vua | §18 | Must | FR-115 | |
| FR-120 | Khi kích hoạt luật: hiện tên, mô tả, hiệu ứng, thời hạn, số luật đang hoạt động; chuyển cảnh ngắn + animation + âm thanh, không gián đoạn lâu; song ngữ | §19 | Must (nội dung) / Should (hiệu ứng) | FR-109 | |
| FR-121 | Khu Admin quản lý luật: tạo, sửa, bật/tắt, xoá khi an toàn, chỉnh trọng số độ hiếm, thời hạn, điều kiện kích hoạt, tương tác & ưu tiên; xem thống kê sử dụng, báo cáo cân bằng; thử luật trong sandbox | §17, §20 | Later | FR-801 | Luật mới cần code handler → Admin chỉ cấu hình tham số/kích hoạt; xem Q-12 |
| FR-122 | Chỉ luật đã test và Admin duyệt mới vào pool chính thức | §20 | Later | FR-121 | Trước khi có Admin: pool chính thức = luật có test pass trong repo |
| FR-123 | Thay đổi cấu hình luật chỉ áp dụng cho trận mới; mỗi trận lưu snapshot bất biến cấu hình + phiên bản luật lúc bắt đầu | §20, §90 | Must | FR-104 | |
| FR-124 | AI vote có chiến lược theo độ khó | §12, §25 | Should | FR-230 | Easy có thể ngẫu nhiên có trọng số |
| FR-125 | Vote được server kiểm tra: chống giả mạo, gửi trùng, gửi sau hạn, gửi bởi người không thuộc trận, đổi phiếu (đề xuất: không cho đổi phiếu, Q-15) | §12, §77 | Must | FR-108 | |
| FR-126 | Bộ test tự động cho từng luật và tổ hợp luật | §21 | Must | FR-101 | |
| FR-127 | Test tự động: phát hiện xung đột, vote, hòa phiếu, thời hạn, hết hạn, chiếu hết/hết nước, nước đi hợp lệ dưới luật | §21 | Must | FR-115 | |
| FR-128 | Test tự động: tính nhất quán replay, reconnect, toàn vẹn kết quả, hồi quy | §21 | Must | FR-604, FR-220 | |
| FR-129 | Mô phỏng công bằng (tự chơi hàng loạt ván với luật ngẫu nhiên, báo cáo tỉ lệ thắng/hòa, độ dài trận, trận kẹt) | §17, §21 | Should | FR-230 | |
| FR-130 | Admin chạy test luật trước khi duyệt (sandbox) | §21 | Later | FR-121, FR-126 | |

## 3. Chế độ chơi, phòng, matchmaking, AI, đồng hồ, reconnect

| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|
| FR-200 | Ba chế độ: Chơi với bạn (phòng riêng), Ghép ngẫu nhiên, Đấu AI; cả ba đều có hệ thống luật đặc biệt | §22 | Must (phòng riêng) / Should (AI) / Could (ghép ngẫu nhiên) | FR-105 | |
| FR-201 | Đồng hồ cờ: thời gian ban đầu + increment mỗi nước (cho phép increment 0); trạng thái đồng hồ do server quyết định; đồng hồ chỉ bắt đầu chạy sau nước đầu tiên của mỗi bên | §9, §23, §26 | Must | — | D-017 (đã duyệt); giới hạn nước đầu tiên: D-018 (đề xuất) |
| FR-202 | Hết giờ là thua ngay, không gia hạn; server phát hiện hết giờ kể cả khi không có nước đi nào được gửi | §26 | Must | FR-201 | Timer phía server |
| FR-203 | Chống thao túng đồng hồ qua request của client hoặc qua reconnect | §26, §77 | Must | FR-201 | |
| FR-204 | Tạo phòng riêng, mã phòng ngẫu nhiên an toàn khó đoán, chia sẻ mã/link để vào | §23 | Must | — | ≥ 8 ký tự từ CSPRNG + rate limit thử mã |
| FR-205 | Chủ phòng cấu hình thời gian ban đầu, increment (kể cả 0), màu Trắng/Đen/Ngẫu nhiên; đối thủ nhận màu còn lại | §23 | Must | FR-204 | |
| FR-206 | Ghép ngẫu nhiên theo số trận đã hoàn thành, tỉ lệ thắng/thua, mức chơi tương đương, sẵn sàng; nới rộng phạm vi khi chờ lâu; ngẫu nhiên giữa ứng viên phù hợp; không dùng ELO/XP/level | §24 | Could | FR-310 | Q-10 |
| FR-207 | Không bao giờ ghép hai tài khoản có quan hệ chặn (một chiều hay hai chiều) | §24, §34 | Could | FR-420 | |
| FR-208 | Thời gian mặc định hợp lý cho ghép ngẫu nhiên; Admin chỉnh được | §24 | Could | FR-206 | Đề xuất 10+5 |
| FR-210 | Người chơi mất kết nối: trận tiếp tục, đồng hồ vẫn chạy, được vào lại khi còn giờ; khôi phục chính xác bàn cờ, luật đang hoạt động, đồng hồ, trạng thái trận | §27 | Must | FR-201 | |
| FR-211 | Mất kết nối khi đang vote: vote tiếp tục, 15 giây vẫn chạy, có thể vào lại và vote trước hạn; nếu không → vote ngẫu nhiên | §27 | Must | FR-109 | |
| FR-212 | Cả hai mất kết nối: giữ trận 1 phút, đồng hồ vẫn chạy; không ai quay lại → huỷ trận, không cập nhật thống kê thắng/thua/hòa | §27 | Must | FR-210 | Q-08 |
| FR-213 | Nút "Đầu hàng" (thua ngay) tách biệt với nút "Rời phòng" (thoát giao diện, trận không kết thúc, đồng hồ chạy, được vào lại khi trận chưa xong) | §27 | Must | FR-012 | Cần xác nhận khi bấm Đầu hàng |
| FR-214 | Sự cố server: cố gắng khôi phục an toàn, khôi phục trạng thái hợp lệ, báo người chơi, giữ nước đi/phiếu đã xác nhận, không phát lại hành động chưa xác nhận; không khôi phục được → huỷ (không bịa kết quả), không cập nhật thống kê, lịch sử ghi "đã huỷ" | §28 | Must | NFR-030 | |
| FR-220 | Hai thiết bị cùng tài khoản không được đồng thời điều khiển cùng một trận; xử lý xung đột rõ ràng | §95 | Must | FR-210 | Kết nối mới nhất giữ quyền, kết nối cũ chuyển chế độ xem + thông báo |
| FR-230 | AI đối thủ 3 mức Easy / Medium / Hard | §25 | Should | FR-002 | |
| FR-231 | Easy: chọn nước hợp lệ cơ bản, nhận biết chiến thuật đơn giản, dùng luật đặc biệt cơ bản | §25 | Should | FR-230 | |
| FR-232 | Medium: đánh giá công/thủ, nhận biết chiến thuật, dùng luật tốt hơn | §25 | Should | FR-230 | |
| FR-233 | Hard: tính sâu hơn, kế hoạch chiến lược, đánh giá tương tác luật, vote nâng cao | §25 | Should | FR-230 | |
| FR-234 | AI hiểu luật đang hoạt động (sinh nước đi qua cùng engine luật), không dùng luật cờ chuẩn một cách mù quáng; dùng chess engine phù hợp + xử lý luật riêng | §25 | Should | FR-115 | Stockfish chỉ dùng khi không có luật làm thay đổi nước đi (Q-11) |
| FR-235 | Nước đi của AI vẫn qua server kiểm tra hợp lệ và đồng hồ như người chơi | §76 | Should | FR-230 | |

## 4. Tài khoản và profile

| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|
| FR-300 | Đăng ký/đăng nhập bằng username + mật khẩu; không bắt buộc OAuth; email tuỳ chọn, liên kết sau để xác minh/khôi phục | §29 | Must | — | Cần cho phòng riêng ở M3 (Q-22) |
| FR-301 | Băm mật khẩu an toàn (Argon2id), kiểm tra đăng nhập | §29 | Must | FR-300 | |
| FR-302 | Theo dõi đăng nhập thất bại, khoá tạm thời cấu hình được, log bảo mật đăng nhập | §29, §75 | Must | FR-300 | |
| FR-303 | Quản lý phiên (session), đổi mật khẩu | §29, §32 | Must | FR-300 | |
| FR-304 | Khôi phục tài khoản: qua email đã xác minh (nếu có) hoặc mã khôi phục cấp lúc đăng ký | §29, §32 | Should | FR-300 | Q-13 |
| FR-305 | Không bắt buộc 2FA | §29 | Must | — | |
| FR-306 | Danh sách phiên/thiết bị đang hoạt động, đăng xuất từ xa, phát hiện thiết bị lạ | §32, §95 | Should | FR-303 | |
| FR-307 | Xoá tài khoản, export dữ liệu cá nhân, chính sách lưu giữ tài khoản | §32, §82 | Should | FR-300 | Xoá = ẩn danh hoá dữ liệu trận để giữ toàn vẹn lịch sử đối thủ |
| FR-310 | Profile: username, avatar, thắng, thua, hòa, lịch sử trận, trạng thái online/offline; không ELO/XP/level/achievement | §30 | Should | FR-300 | Must ở mức tối thiểu (username) |
| FR-311 | Người dùng chọn thông tin profile nào công khai; ai được xem lịch sử trận, trạng thái online (Mọi người / Bạn bè / Chỉ mình tôi); mặc định an toàn | §30, §83 | Should | FR-310 | |
| FR-312 | Thư viện avatar có sẵn + upload ảnh; đổi avatar bất cứ lúc nào | §31 | Should | FR-310 | |
| FR-313 | Kiểm tra upload: định dạng, kích thước file, kích thước ảnh, an toàn file (re-encode, bỏ metadata), nội dung không phù hợp | §31 | Should | FR-312 | Kiểm nội dung: Q-14 |
| FR-314 | Admin/Moderator duyệt, gỡ avatar | §31, §71 | Later | FR-312 | |
| FR-315 | Đồng bộ đa thiết bị: profile, bạn bè, tin nhắn, cài đặt, lịch sử trận, thông báo | §95 | Should | FR-303 | |

## 5. Bạn bè, chặn, chat

| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|
| FR-400 | Tìm theo username; gửi/nhận/chấp nhận/từ chối/rút lời mời kết bạn; huỷ lời mời hết hạn/không hợp lệ; danh sách bạn; trạng thái online; huỷ kết bạn | §33 | Could | FR-300 | |
| FR-401 | Mời bạn vào phòng; thông báo realtime | §33, §42 | Could | FR-400, FR-204 | |
| FR-402 | Giới hạn: thời hạn lời mời, số bạn tối đa, số lời mời đồng thời — Admin cấu hình | §33 | Could | FR-400 | Đề xuất: lời mời hết hạn 30 ngày, tối đa 500 bạn, 50 lời mời chờ |
| FR-420 | Chặn người chơi: chặn tin nhắn riêng, lời mời kết bạn, lời mời phòng, ghép trận; xoá quan hệ bạn; huỷ lời mời kết bạn & lời mời phòng đang chờ; ẩn profile của nhau; không tìm thấy nhau; không xem trận của nhau | §34 | Could | FR-400 | |
| FR-421 | Chặn khi đang xem trận → thu hồi quyền xem ngay + thông báo phù hợp | §34 | Later | FR-420, FR-640 | |
| FR-422 | Chặn không huỷ trận đang diễn ra; lịch sử trận & replay cũ vẫn truy cập được, nhưng không xem được profile bị hạn chế của nhau | §34 | Could | FR-420 | |
| FR-423 | Bỏ chặn không tự khôi phục kết bạn; chặn là riêng tư, không báo cho người bị chặn; ghi sự kiện bảo mật/kiểm duyệt nội bộ | §34 | Could | FR-420 | |
| FR-424 | Người dùng tự quản lý danh sách chặn; Admin truy cập đầy đủ; Moderator theo quyền được cấp; xử lý an toàn tài khoản bị chặn/đã xoá | §34 | Could | FR-420 | |
| FR-430 | Chat riêng giữa bạn bè và chat trong trận; realtime; lưu lịch sử; văn bản, emoji, ảnh, thời gian; trạng thái đã gửi/đã nhận/đã đọc; đang gõ | §35 | Could | FR-400 | Chat trong trận có thể làm sớm hơn (Should) |
| FR-431 | Kiểm tra ảnh gửi trong chat, chống file độc hại | §35 | Could | FR-313 | Dùng chung pipeline ảnh |
| FR-432 | Sửa tin trong thời gian Admin cấu hình; nhãn "Đã sửa"; lưu lịch sử sửa nội bộ; Admin xem được; Moderator cần quyền | §36 | Could | FR-430 | |
| FR-433 | Thu hồi tin trong thời gian Admin cấu hình; hiện placeholder; ẩn nội dung với người chơi; giữ bản gốc nội bộ theo quy tắc lưu giữ; log mọi truy cập nhạy cảm | §36 | Could | FR-430 | |
| FR-434 | Lưu giữ chat: DM và chat trận có cài đặt riêng (bật/tắt tự xoá, số ngày); giữ bằng chứng kiểm duyệt cần thiết | §38 | Could | FR-430 | Tin liên quan báo cáo đang mở không bị xoá |

## 6. Báo cáo, kháng cáo, kiểm duyệt

| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|
| FR-500 | Báo cáo người chơi (không báo cáo từng tin) từ profile và giao diện trận; lý do định sẵn + giải thích tuỳ chọn; bảo vệ danh tính người báo cáo | §37, §39, §84 | Later | FR-310 | Tự đính kèm ngữ cảnh (chat gần nhất, match id) làm bằng chứng |
| FR-501 | Số báo cáo đạt ngưỡng Admin cấu hình → cảnh báo Admin/Moderator; không tự động ban chỉ vì số lượng báo cáo | §37 | Later | FR-500 | |
| FR-502 | Admin và Moderator được phép xem xét báo cáo | §39 | Later | FR-500, FR-802 | |
| FR-510 | Kháng cáo cảnh báo, hạn chế tạm thời, ban; kèm giải thích và bằng chứng | §40 | Later | FR-520 | |
| FR-511 | Chỉ Admin chấp nhận/từ chối kháng cáo; Moderator không có quyết định cuối | §40 | Later | FR-510 | |
| FR-512 | Hạn kháng cáo và nhắc nhở cấu hình được; Admin gia hạn được | §40 | Later | FR-510 | |
| FR-513 | Tài khoản bị khoá chỉ đăng nhập được để xem thông báo vi phạm và gửi kháng cáo | §40 | Later | FR-510 | |
| FR-520 | Hạn chế chat theo loại vi phạm (Admin cấu hình): tắt toàn bộ chat, chặn gửi, cho đọc tin cũ, tạm khoá tính năng giao tiếp; cảnh báo; khoá chat tạm thời | §37, §41 | Later | FR-430 | |
| FR-521 | Moderator chỉ làm hành động được cấp quyền; mọi hành động quan trọng ghi audit log | §37, §41, §71 | Later | FR-802, NFR-040 | |
| FR-522 | Phát hiện spam, lừa đảo, quấy rối (heuristic + review của người) | §84 | Later | FR-430 | Không có dịch vụ free tin cậy → heuristic cục bộ (Q-14) |

## 7. Thông báo, spectator, lịch sử, replay, thống kê, phân tích

| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|
| FR-600 | Thông báo realtime: đến lượt, luật mới, vote, kết quả, đầu hàng, mất kết nối, kết nối lại | §42 | Must | FR-016 | Phần trong trận |
| FR-601 | Thông báo: lời mời phòng, lời mời kết bạn, tin nhắn admin, sự kiện quan trọng khác; Web Push tuỳ chọn; hành vi khi offline (giữ thông báo chờ đến lần đăng nhập sau) | §42, §56 | Could | FR-600 | |
| FR-602 | Không bắt buộc hộp thư thông báo / lịch sử đã đọc-chưa đọc; thông báo hiệu quả, accessible | §42 | Must | — | Ràng buộc phạm vi |
| FR-603 | Lưu lịch sử trận: người chơi, kết quả, thời lượng, time control, mọi nước đi, mọi luật được đề xuất, phiếu của từng người, kết quả vote, kích hoạt/hết hạn luật, lịch sử luật hoạt động, sự kiện trận | §47 | Must (lưu dữ liệu) / Should (giao diện) | NFR-020 | Lấy từ event log |
| FR-604 | Replay tái hiện chính xác trận lịch sử (dùng đúng phiên bản engine & luật đã ghim) | §48, §90 | Should | FR-603, NFR-022 | |
| FR-605 | Điều khiển replay: tới/lùi nước, play, pause, resume, tốc độ, nhảy tới nước bất kỳ, thanh tiến trình, timeline sự kiện; hiển thị vote, kết quả vote, kích hoạt/hết hạn luật, luật hoạt động, sự kiện quan trọng | §48 | Should | FR-604 | |
| FR-606 | Thống kê sau trận: tổng nước, thời gian suy nghĩ mỗi người, quân bị ăn, thời lượng, luật đã dùng, thời gian luật, thống kê khác — tính từ dữ liệu chuẩn của server | §49 | Should | FR-603 | |
| FR-640 | Danh sách trận đang diễn ra có thể xem; tìm kiếm; xem theo quyền riêng tư | §43 | Later | FR-603 | |
| FR-641 | Spectator xem bàn, theo dõi nước, tiến trình, sự kiện luật; realtime hoặc có độ trễ; không can thiệp được | §43 | Later | FR-640 | |
| FR-642 | Quyền riêng tư trận: Công khai / Chỉ bạn bè (bạn của một trong hai người) / Riêng tư (chỉ người được mời) | §44 | Later | FR-640, FR-400 | |
| FR-643 | Độ trễ spectator do Admin cấu hình (đề xuất mặc định 15 s), áp dụng nhất quán cho nước đi, bàn cờ, sự kiện, kích hoạt luật, mọi thông tin; người chơi vẫn thấy thời gian thực | §45 | Later | FR-641 | |
| FR-644 | Giới hạn người xem, quyền chat của spectator, hiển thị lịch sử vote & phân tích, hành vi quay lại; không lộ thông tin chiến lược; mỗi user chỉ xem 1 trận cùng lúc; bảo vệ trận khỏi lưu lượng spectator | §46 | Later | FR-641 | Phiếu vote chỉ hiện sau khi vote kết thúc (+ delay) |
| FR-660 | Phân tích lai: Stockfish cho thế cờ chuẩn + Chess Rules Engine & Special Law Processor riêng; biết chính xác luật hoạt động ở mỗi nước; không đánh giá như cờ thường khi luật thay đổi đáng kể nước đi | §50 | Later | FR-115 | |
| FR-661 | Sau trận tự động phân tích Basic; người chơi yêu cầu Advanced/Deep; lưu kết quả; cả hai người chơi xem được | §51, §52 | Later | FR-660 | |
| FR-662 | Người chơi xoá phân tích Advanced/Deep của mình mà không xoá lịch sử/replay/thống kê; tự quyết chia sẻ phân tích lên profile công khai | §51 | Later | FR-661 | Q-16 |
| FR-663 | Ba mức Basic/Advanced/Deep với độ sâu & thời gian mặc định; Admin cấu hình giới hạn tài nguyên | §52 | Later | FR-661 | |
| FR-664 | Nhãn nước đi: Brilliant/Best/Excellent/Good/Inaccuracy/Mistake/Blunder + điểm 0–100 + giải thích ngắn; không gắn nhãn sai khi engine không đánh giá tin cậy thế cờ có luật | §53, §55 | Later | FR-660 | |
| FR-665 | Giao diện phân tích: tổng quan, đồ thị đánh giá, bàn cờ tương tác, phân tích từng nước, phương án tốt hơn, giải thích chiến lược, hiệu ứng & tổ hợp luật, mô phỏng what-if, so sánh nước thực tế vs phương án; không bắt buộc profiling phong cách/gợi ý luyện tập | §54 | Later | FR-661 | |
| FR-666 | Phân tích luật: hiệu ứng từng luật, tổ hợp, xung đột, cơ hội chiến lược/chiến thuật, nước bị ảnh hưởng bởi luật, hệ quả kích hoạt/hết hạn; dùng đánh giá riêng và ghi rõ độ không chắc chắn khi Stockfish không hiểu | §55 | Later | FR-660 | |
| FR-667 | Phân tích chạy nền; rời trang được; tiến độ realtime; huỷ được; báo khi xong; tiếp tục sau logout nhưng tạm dừng thông báo tới lần đăng nhập sau | §56 | Later | NFR-050 | |
| FR-668 | Hàng đợi FIFO; Admin cấu hình số job đồng thời, CPU/RAM, độ sâu, giới hạn hàng đợi, số lần & khoảng retry; quá tải → ưu tiên trận đang chơi, giảm tài nguyên phân tích, giữ Basic, xếp hàng Deep, tự hồi phục | §57, §98 | Later | FR-661 | |
| FR-669 | API AI ngoài tuỳ chọn: Admin cấu hình provider/key/ngân sách; mặc định dùng giải pháp local/miễn phí; chạm ngân sách → chuyển về miễn phí, báo Admin, chỉ dùng lại khi Admin chỉnh ngân sách | §57 | Later | FR-668 | Mặc định TẮT |
| FR-670 | Lưu kết quả mới nhất mỗi mức (kết quả mới thay cũ cùng mức); có thể dùng lại mức thấp làm đầu vào; retention Admin cấu hình (7/30/90/180/365 ngày hoặc số khác), chung mọi mức; không cần báo trước khi xoá; ghi sự kiện xoá | §58 | Later | FR-661 | |
| FR-671 | Deep Analysis yêu cầu đăng nhập và chỉ người chơi trong trận được dùng | §58 | Later | FR-661 | |

## 8. UI/UX, i18n, âm thanh, tutorial, accessibility

| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|
| FR-700 | Thiết kế chuyên nghiệp chủ đề Dark Modern (đen, xám đậm, xanh dương, tông trung tính); dashboard, thông tin người chơi, nền tuỳ chỉnh, chuyển cảnh mượt, typography nhất quán, điều hướng rõ, responsive, không rối | §59 | Must (nền tảng) / Should (hoàn thiện) | — | |
| FR-701 | Dashboard sau đăng nhập: thông tin, avatar, thắng/thua/hòa, trận gần đây, 3 chế độ chơi, cài đặt, chọn ngôn ngữ, thông báo liên quan | §60 | Should | FR-310 | |
| FR-702 | Giao diện Admin/Moderator tách khỏi giao diện người chơi | §60, §70 | Later | FR-800 | |
| FR-703 | Bàn cờ: animation di chuyển, hiệu ứng ăn quân, báo chiếu/chiếu hết, chỉ báo luật hoạt động, chỉ báo nước hợp lệ, lịch sử nước, thông tin người chơi, đồng hồ, panel vote | §61 | Must | FR-016 | |
| FR-704 | Giao diện mobile riêng (không chỉ thu nhỏ): bàn, chat, dashboard, menu, thông tin, đồng hồ, vote, vùng chạm; nhiều kích thước & hướng màn hình | §62 | Should | FR-703 | |
| FR-705 | Điều khiển: chạm quân rồi chạm ô đích, và kéo-thả; hiện nước hợp lệ; chặn nước sai; phản hồi hình ảnh rõ | §63 | Must | FR-703 | Nước hợp lệ lấy từ server/engine dùng chung |
| FR-706 | Tuỳ chỉnh bàn: màu, kiểu quân, theme, hiệu ứng đi/ăn quân, chỉ báo nước hợp lệ, âm thanh; lưu vào tài khoản; chỉ là hình thức | §64 | Should | FR-310 | |
| FR-707 | Tự xoay bàn theo màu quân; tắt được tự xoay; xoay tay 180° | §65 | Must | FR-703 | |
| FR-710 | Tiếng Việt và tiếng Anh cho UI, menu, thông báo, luật, phòng, lịch sử, tutorial, admin, help, lỗi; hệ thống i18n tập trung, không hard-code chuỗi | §66, CLAUDE.md | Must | — | |
| FR-711 | Hai người chơi dùng ngôn ngữ khác nhau trong cùng trận; đổi ngôn ngữ không ảnh hưởng trạng thái trận | §66 | Must | FR-710 | Server gửi mã thông điệp + tham số, client dịch |
| FR-712 | Phát hiện thiếu bản dịch (kiểm tra tự động trong CI) | §66 | Must | FR-710 | |
| FR-713 | Cho phép dịch hỗ trợ bởi AI, Admin sửa & duyệt | §66 | Later | FR-710, FR-800 | |
| FR-720 | Animation: di chuyển, ăn quân, đồng hồ, luật hoạt động, vote, chiếu, chiếu hết, kết thúc trận | §67 | Should | FR-703 | Tôn trọng reduced motion |
| FR-721 | Nhạc nền ở home/lobby; âm thanh: đi, ăn, chiếu, chiếu hết, kết thúc, vote, kích hoạt luật | §67 | Should | — | Asset có license phù hợp (NFR-090) |
| FR-722 | Âm lượng riêng: nhạc, hiệu ứng, thông báo; tắt tiếng; lưu vào tài khoản | §67 | Should | FR-310 | |
| FR-730 | Tutorial cho người mới: đăng ký/đăng nhập, dashboard, tạo/vào phòng, ghép trận, đấu AI, cơ bản cờ vua, vote luật, toàn bộ 50 luật, thời hạn, tổ hợp luật, luật quan trọng; xem lại bất cứ lúc nào | §68 | Could | FR-102 | Phần luật sinh từ dữ liệu luật |
| FR-731 | Admin tạo/sửa/xoá/sắp xếp tutorial qua Admin Dashboard không cần sửa code | §68 | Later | FR-730, FR-800 | |
| FR-740 | Theo WCAG 2.2 AA: điều hướng bàn phím, screen reader, focus nhìn thấy, tương phản, phóng chữ, giảm chuyển động, alt text, văn bản thay cho âm thanh, thông báo lỗi accessible, control accessible | §69 | Must (nền tảng) / Should (kiểm định) | FR-703 | |
| FR-741 | Bàn cờ có cách tương tác thay kéo-thả (bàn phím, nhập nước dạng chữ); screen reader đọc được tên quân, toạ độ, nước hợp lệ, người đang đi, chiếu/chiếu hết, luật hoạt động, sự kiện trận | §69 | Must | FR-703 | |
| FR-742 | Không chỉ dùng màu để truyền tin; có icon và nhãn; tuỳ chỉnh kích thước bàn, vùng chạm, bố cục, hiệu ứng; accessibility không tạo lợi thế chơi | §69 | Should | FR-740 | |

## 9. Admin và vận hành

| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|
| FR-800 | Admin Dashboard riêng, toàn quyền: tài khoản, trận, luật, phòng, kiểm duyệt chat, báo cáo, kháng cáo, cài đặt hệ thống, bảo trì, tutorial, phiên bản, backup, log, bảo mật, giám sát, giới hạn tài nguyên | §70 | Later | FR-300 | Trước M7: cấu hình qua file/CLI có audit |
| FR-801 | Quản lý cấu hình hệ thống (ngưỡng khoá đăng nhập, retention, delay spectator, giới hạn bạn bè…) có phiên bản & audit | §70, §90 | Later | FR-800 | |
| FR-802 | Quyền Moderator cấu hình riêng từng người, từng quyền (phòng, hạn chế tài khoản, báo cáo, chat, avatar, cộng đồng…); không tự động có quyền Admin; ghi log hành động quan trọng | §71 | Later | FR-800 | |
| FR-803 | Quản lý phiên bản: số phiên bản, lịch sử, changelog (tạo/sửa/xoá), bật/tắt thông báo, thông tin tương thích, trạng thái deploy | §72, §87 | Later | FR-800 | |
| FR-804 | Bảo trì thường (chặn trận mới, trận cũ tiếp tục) và bảo trì toàn phần (chặn đăng nhập & chơi); cấu hình bắt đầu, kết thúc, nội dung, báo trước, trạng thái | §73 | Later | FR-800 | |
| FR-805 | Backup tự động hằng ngày, backup tay, danh sách, tải về, restore cần xác nhận rõ, kiểm tra toàn vẹn; không ghi đè dữ liệu quan trọng khi chưa có điểm khôi phục đã kiểm | §74, §93 | Should (script) / Later (UI) | NFR-060 | |
| FR-806 | Log hệ thống: hành động admin/mod, đăng nhập thành công/thất bại, lỗi, sự cố server, mất kết nối, kết nối lại, sự kiện trận quan trọng, thay đổi cấu hình, sự kiện bảo mật; chống sửa/xoá trái phép; Moderator không sửa/xoá được | §75 | Must (ghi log) / Later (UI) | NFR-040 | |
| FR-807 | Feature flags do Admin điều khiển: bật/tắt, theo môi trường, theo tài khoản/nhóm, rollout dần, rollback, audit; không đổi bất ngờ trận đang chơi | §88 | Later | FR-800 | |
| FR-808 | Cảnh báo Admin khi tài nguyên gần chạm ngưỡng free-tier | §6, §98 | Should | NFR-070 | |

## 10. Help center, feedback, cộng đồng, giải đấu, cosmetic, tài sản, pháp lý

| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|
| FR-900 | Help Center song ngữ: FAQ, trợ giúp theo ngữ cảnh, tutorial tương tác, tìm kiếm, báo lỗi, yêu cầu hỗ trợ, trạng thái dịch vụ; Admin quản lý nội dung | §101 | Later | FR-710 | Tìm kiếm: full-text Postgres |
| FR-901 | Feedback: bug, góp ý, yêu cầu tính năng, chung; danh mục, vote, trạng thái, phản hồi admin, gửi ẩn danh tuỳ chọn, chống spam, quyền riêng tư | §102 | Later | FR-300 | |
| FR-902 | Cộng đồng: thảo luận, chiến thuật, bài viết, bình luận, báo cáo, kiểm duyệt; không ảnh hưởng gameplay; người dùng kiểm soát ai xem bài/bình luận | §83, §103 | Later | FR-500 | |
| FR-903 | Giải đấu mở rộng được: đăng ký, quản lý người tham gia, thể thức, bracket, lịch, xử lý vắng mặt, kết quả, tiến độ, Admin quản lý; không ELO/XP/level | §104 | Later | FR-200 | |
| FR-904 | Phần thưởng cosmetic (theme bàn, kiểu quân, avatar, hiệu ứng); Admin quản lý; không tạo lợi thế; không giao dịch trả tiền | §105 | Later | FR-706 | |
| FR-905 | Quản lý tài sản tập trung (ảnh, avatar, audio, theme, quân, UI): theo dõi phiên bản, license, nguồn; tối ưu, nén, cache, tải theo nhu cầu; asset dự phòng khi lỗi tải; tiết kiệm băng thông | §106 | Should (cơ bản) / Later (quản trị) | — | |
| FR-906 | Văn bản pháp lý song ngữ chỉnh sửa được: Điều khoản, Quyền riêng tư, Hướng dẫn cộng đồng, Chính sách vi phạm; phiên bản, ngày hiệu lực, lịch sử, bằng chứng đồng ý, yêu cầu đồng ý lại khi thay đổi lớn; Admin quản lý | §107 | Should (đồng ý lúc đăng ký) / Later (quản trị) | FR-300 | Nội dung pháp lý cần chủ dự án duyệt |

---

## 11. Yêu cầu phi chức năng

### 11.1 Bảo mật và chống gian lận
| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|
| NFR-001 | Server-authoritative cho: nước đi, đồng hồ, vote, hiệu ứng luật, kết quả, replay, sự kiện trận, quyền người chơi; không tin trạng thái client | §76 | Must | — | |
| NFR-002 | Chống: nước đi giả/không hợp lệ, thao túng đồng hồ, thao túng vote, request trùng, replay attack, thao túng sự kiện, khai thác luật, thay đổi trạng thái trái phép (idempotency key + số thứ tự + kiểm phiên bản trạng thái) | §77 | Must | NFR-001 | |
| NFR-003 | Phát hiện hành vi đáng ngờ (ví dụ thời gian đi đều bất thường, nhiều tài khoản cùng thiết bị), lưu bằng chứng, báo admin; trừng phạt lớn cần người duyệt | §77 | Later | NFR-040 | Phát hiện dùng engine: chỉ heuristic, không kết luận tự động |
| NFR-004 | Chống bot: rate limit, phát hiện hành vi, CAPTCHA thích ứng (miễn phí, tự host), giám sát lạm dụng cho đăng ký, đăng nhập, chat, lời mời, ghép trận, API công khai; giảm báo động nhầm | §78 | Must (rate limit) / Should (CAPTCHA) | — | |
| NFR-005 | API: xác thực, phân quyền, kiểm tra sở hữu, validate input (schema), rate limit, token an toàn, CSRF, XSS, chống SQL injection, bảo mật WebSocket (xác thực khi bắt tay, kiểm Origin), versioning `/api/v1` | §79 | Must | — | |
| NFR-006 | Hạ tầng: HTTPS/TLS, quản lý secret (không trong code/log), least privilege, bảo vệ DB (không mở cổng ra ngoài), firewall, hardening, cô lập dịch vụ, cập nhật bảo mật, phát hiện xâm nhập cơ bản, quy trình ứng phó sự cố | §80 | Should | — | Khi deploy (M3) |
| NFR-007 | Bảo vệ tài khoản đặc quyền: xác thực mạnh (mật khẩu mạnh + đề xuất 2FA TOTP tuỳ chọn cho admin), quản lý phiên, theo dõi thiết bị, cảnh báo đăng nhập lạ, least privilege, khôi phục an toàn, audit chống giả mạo | §81 | Later | FR-800 | 2FA không bắt buộc với người chơi (§29) |
| NFR-008 | Upload an toàn: whitelist định dạng, giới hạn dung lượng/kích thước, re-encode ảnh, bỏ metadata, tên file ngẫu nhiên, phục vụ với content-type cố định | §31, §35 | Should | — | |
| NFR-009 | Bảo mật mã phòng & link mời (CSPRNG, rate limit dò mã) | §23 | Must | — | |

### 11.2 Dữ liệu, toàn vẹn, quyền riêng tư
| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|
| NFR-020 | Dữ liệu trận: event log có thứ tự, snapshot, trạng thái có phiên bản, metadata, dữ liệu replay, snapshot cấu hình bất biến; mỗi sự kiện xác nhận có thứ tự tin cậy và ID duy nhất; chống trùng, thiếu, sai thứ tự, mất cập nhật, race condition, chuyển trạng thái xung đột | §89 | Must | — | Unique (match_id, seq) |
| NFR-021 | Version hoá: schema DB, engine, API, luật, cấu hình, event log, snapshot, replay; migration an toàn; tương thích ngược & rollback | §90 | Must | — | |
| NFR-022 | Trận lịch sử luôn tái hiện được; trận đang chơi được ghim vào phiên bản luật & engine ban đầu | §90 | Must | NFR-021 | |
| NFR-023 | Giám sát toàn vẹn định kỳ: bản ghi, event log, snapshot, replay, đồng hồ, vote, luật, kết quả; phát hiện thiếu, trùng, sai thứ tự, tham chiếu hỏng, giá trị sai, thay đổi trái phép, trạng thái không nhất quán | §91 | Should | NFR-020 | So khớp replay event log ↔ snapshot |
| NFR-024 | Khi phát hiện lỗi: cách ly dữ liệu nghi vấn, giữ bằng chứng, chọn nguồn tin cậy nhất, đối chiếu log ↔ snapshot, dựng lại khi được; chỉ sửa dữ liệu kiểm chứng được; không chắc → hàng đợi Admin; trước khi sửa: backup, audit, giải thích nguyên nhân, kiểm tra trạng thái sau sửa, xác nhận kết quả hợp lệ không đổi | §91 | Later | NFR-023 | |
| NFR-025 | Vòng đời dữ liệu trận: tạo phòng → hoàn thành → lưu trữ → retention → export → xoá; giữ bản ghi quan trọng; nén, index, phân vùng khi cần; không xoá nhầm bản ghi quan trọng | §92 | Should | NFR-020 | |
| NFR-026 | Quyền riêng tư: profile, chat, lịch sử, phân tích, báo cáo, ảnh, thông tin thiết bị, log; export, xoá, retention, ẩn danh hoá; giữ bản ghi cần thiết cho an ninh/kiểm duyệt/toàn vẹn; bảo vệ backup; không bán/lạm dụng dữ liệu | §82, §83 | Should | — | |
| NFR-027 | Mặc định riêng tư an toàn; giải thích cài đặt riêng tư & an toàn bằng VI/EN | §83, §84 | Should | FR-311 | |
| NFR-028 | Không lộ thông tin người dùng nhạy cảm trong monitoring/log | §80, §97 | Must | — | |

### 11.3 Đồng thời và realtime
| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|
| NFR-030 | Kiểm soát đồng thời cho: nước đi đồng thời, vote, đồng hồ, kích hoạt/hết hạn luật, kết thúc trận, quản lý phòng, cấu hình admin; dùng transaction, kiểm phiên bản, khoá, idempotency, thứ tự sự kiện | §94 | Must | NFR-020 | Mỗi trận xử lý tuần tự trong 1 "actor" |
| NFR-031 | Realtime đảm bảo: sự kiện có thứ tự, trạng thái chuẩn, reconnect, chống trùng, đồng bộ trạng thái, đồng hồ tin cậy, toàn vẹn vote, khôi phục trận | §96 | Must | NFR-030 | |
| NFR-032 | Mô phỏng lỗi mạng (mất kết nối, trễ, gói trùng, gửi lại) trong test | §96 | Must | NFR-031 | |
| NFR-033 | Bảo vệ trận đang chơi khỏi tải phân tích nền và spectator (tách process worker, ưu tiên tài nguyên) | §96, §98 | Should | — | |
| NFR-034 | Hiệu năng mục tiêu (đề xuất, trên hạ tầng free): xử lý một nước đi phía server p95 < 50 ms (không tính mạng); phát trạng thái tới đối thủ p95 < 300 ms trong cùng khu vực | §99 | Should | — | Chỉ là mục tiêu, sẽ đo thật |

### 11.4 Giám sát và vận hành
| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|
| NFR-040 | Audit log chống sửa/xoá (append-only, chuỗi hash), cho hành động admin/mod, bảo mật, cấu hình | §37, §41, §75, §81 | Should | — | |
| NFR-050 | Tiến trình nền tách biệt (job queue) cho phân tích, backup, retention, kiểm tra toàn vẹn | §56, §57 | Should | — | |
| NFR-060 | Backup & DR: backup định kỳ + tay, kiểm tra backup, diễn tập restore, quy trình phục hồi, phân loại sự cố, RPO/RTO phù hợp hạ tầng free; giữ nước đi, vote, đồng hồ, sự kiện đã xác nhận; không tự chuyển sang hạ tầng trả phí | §93 | Should | — | Đề xuất RPO ≤ 24 h (dump) + event log; RTO ≤ 4 h |
| NFR-070 | Giám sát: CPU, RAM, DB, storage, băng thông, latency API, kết nối WebSocket, tỉ lệ lỗi, đồng bộ trận, reconnect, job nền, hàng đợi phân tích, quota dịch vụ ngoài; log, metric, trace, health check, cảnh báo, điều tra nguyên nhân; công cụ miễn phí | §97 | Should | — | |
| NFR-071 | Quản trị tài nguyên free-tier: theo dõi & dự báo; rate limit, backpressure, quản lý hàng đợi, circuit breaker, quota, suy giảm từ từ; ưu tiên trận đang chơi hơn Deep Analysis, job nền, spectator, cộng đồng; không tự mua tài nguyên | §98 | Should | NFR-070 | |
| NFR-072 | SLI/SLO thực tế (khả dụng, độ trễ, lỗi, đồng bộ, reconnect, khôi phục), dashboard & cảnh báo; không hứa uptime vượt khả năng hosting | §99 | Later | NFR-070 | Đề xuất SLO khả dụng 99% / tháng (1 VM, không HA) |
| NFR-073 | Vận hành tự động an toàn: health check, giám sát, backup định kỳ, phát hiện lỗi, cảnh báo, bảo trì định kỳ, khôi phục an toàn; Admin giữ quyền; thao tác rủi ro cao cần duyệt | §100 | Later | NFR-070 | |

### 11.5 Môi trường, release, chất lượng, tài liệu, test
| ID | Yêu cầu | Mục SPEC | Ưu tiên | Phụ thuộc | Ghi chú |
|----|---------|----------|---------|-----------|---------|
| NFR-080 | Tách môi trường Development / Testing / Staging / Production: DB, secret, tài khoản, cấu hình, quyền, storage; dev/test dùng dữ liệu giả/ẩn danh; không copy dữ liệu production khi chưa phép; production không có debug endpoint/tài khoản test | §85 | Must (dev/test) / Later (staging) | — | Q-17 |
| NFR-081 | CI/CD miễn phí: build, lint, format, type check, unit, integration, security check (audit dependency, secret scan), regression, kiểm tra deploy; deploy production cần duyệt | §86 | Must (khi có remote) | — | |
| NFR-082 | Release có phiên bản (SemVer), changelog, ghi chú tương thích, trạng thái deploy, quy trình rollback, health check; deploy dần khi phù hợp; không ngắt trận đang chơi khi không cần (graceful drain) | §87 | Should | — | |
| NFR-083 | Chất lượng code: chuẩn thống nhất, modular, TypeScript strict, lint, format, kiểm dependency, test tự động, review code/bảo mật/hiệu năng; tránh phức tạp & trùng lặp | §109 | Must | — | |
| NFR-084 | Tài liệu có phiên bản: SRS, kiến trúc, DB, API, engine, luật, realtime, bảo mật, test, deploy, giám sát, sự cố, backup & phục hồi, môi trường dev, bảo trì, bàn giao; liên kết tới code & test; phát hiện tài liệu lỗi thời khi có thể | §4, §110 | Must | — | `docs/` |
| NFR-085 | Theo dõi issue/task: bug, tính năng, task, vấn đề bảo mật, phụ thuộc, ưu tiên, mức độ, trạng thái, người phụ trách, hạn, bằng chứng; giữ backlog giữa các phiên | §111 | Must | — | `STATUS.md` + GitHub Issues khi có repo |
| NFR-086 | Chiến lược test đầy đủ: unit, integration, E2E, API, DB, realtime, bảo mật, accessibility, hiệu năng, load, stress, hồi quy, tương thích, phục hồi | §113 | Must (unit/integration/realtime) / Should+ (còn lại) | — | |
| NFR-087 | Test tái lập: ghi dữ liệu test, cấu hình, phiên bản, random seed, log, kết quả, bằng chứng lỗi | §114 | Must | — | RNG có seed trong engine |
| NFR-088 | Tương thích: Chrome, Edge, Firefox, Safari; desktop, laptop, tablet, mobile; iOS, Android; test responsive, cảm ứng, xoay màn hình, WebSocket, audio, hiệu năng, accessibility; ghi tổ hợp không hỗ trợ | §115 | Should | — | Playwright: Chromium/Firefox/WebKit |
| NFR-089 | QA trải nghiệm toàn hành trình (đăng ký → phân tích → quản lý tài khoản); usability, interaction, visual regression; thu feedback tự nguyện; phân loại & theo dõi vấn đề | §116 | Later | — | |
| NFR-090 | Rà license mọi dependency, asset, font, ảnh, âm thanh; ghi attribution; SBOM khi khả thi; không mặc định tài nguyên miễn phí được phép dùng thương mại | §108 | Must | — | `docs/DEPENDENCIES.md`, `docs/LICENSES.md` |
| NFR-091 | Nghiệm thu cuối dựa trên bằng chứng theo RTM: liệt kê xong / xong một phần / chưa test / chưa deploy / lỗi đã biết / giới hạn free-tier / rủi ro; nghiệm thu thuộc về chủ dự án | §117 | Later | — | |
| NFR-092 | Gói bàn giao đầy đủ (mã, cấu trúc repo, cài đặt, môi trường, kiến trúc, schema, migration, API, đặc tả luật, deploy, bảo mật, test, backup/restore, ứng phó sự cố, trạng thái, lỗi, backlog, quyết định, danh mục dependency, license); không phụ thuộc hội thoại AI | §4, §118 | Must (liên tục) | NFR-084 | |
| NFR-093 | Bền vững dài hạn: theo dõi cập nhật dependency, lỗ hổng, vòng đời công nghệ, giới hạn hosting, tương thích DB, thay đổi trình duyệt, API deprecated; đề xuất nâng cấp kèm rủi ro/chi phí; không đổi lớn khi chưa duyệt; giữ tương thích trận lịch sử | §119 | Later | — | Dependabot (miễn phí) |

---

## 12. Phụ thuộc chính (tóm tắt)

```
FR-001..016 (engine chuẩn) ──► FR-100..130 (luật + vote) ──► FR-200..235 (chế độ chơi, realtime, AI)
        │                               │                               │
        └── NFR-020..022 (event log, phiên bản) ◄───────────────────────┘
FR-300..315 (tài khoản) ──► FR-400..434 (xã hội) ──► FR-500..522 (kiểm duyệt) ──► FR-800..808 (admin)
FR-603 (lịch sử) ──► FR-604..606 (replay, thống kê) ──► FR-660..671 (phân tích) ──► FR-640..644 (spectator)
```

---

## Mâu thuẫn và điểm chưa rõ

Trạng thái: **Chờ duyệt** = cần chủ dự án quyết; **Đề xuất** = mình sẽ làm theo đề xuất nếu không có ý kiến khác.

| # | Mô tả | Đề xuất | Trạng thái |
|---|-------|---------|------------|
| Q-01 | SPEC §11 yêu cầu đúng 50 luật; CLAUDE.md yêu cầu làm 5–10 luật trước | Thiết kế engine cho N luật; M2 có 5–10 luật; M6 đủ 50. Không phải mâu thuẫn, chỉ là phân giai đoạn | Đề xuất |
| Q-02 | SPEC rất rộng (tournament, cộng đồng, help center, phân tích Deep…) so với hạ tầng free + 1 người phát triển | Giữ toàn bộ yêu cầu, xếp ưu tiên Later (D-003). Không bỏ yêu cầu nào | Đề xuất |
| Q-03 | Vote 15 giây cố định hay Admin chỉnh được? | Cố định 15 s theo SPEC; lưu trong snapshot cấu hình trận để sau này đổi không ảnh hưởng trận cũ | Đề xuất |
| Q-04 | Chỉ có 2 người vote → kết quả luôn là đồng thuận hoặc hòa 1–1 (random 50/50). "Nhiều phiếu nhất" chỉ có ý nghĩa khi cả hai chọn cùng luật | Giữ đúng SPEC. Ghi rõ trong tutorial | Đề xuất |
| Q-05 | SPEC không nhắc "xin hòa" nhưng có "draw conditions" | Thêm xin hòa / chấp nhận / từ chối (FR-011), giới hạn số lần xin hòa để chống spam. Không xin hòa trong lúc vote | Đã duyệt (D-015) |
| Q-06 | Lặp lại 3 lần khi có luật hoạt động: cùng vị trí quân nhưng luật khác nhau có tính là lặp không? | Khoá vị trí = FEN chuẩn + tập luật đang hoạt động + trạng thái riêng của luật (không tính số lượt còn lại). Chốt khi thiết kế luật ở M2 | Đề xuất |
| Q-07 | §26 "hết giờ là thua ngay" vs luật FIDE: hết giờ mà đối thủ không đủ quân chiếu hết thì hòa | Áp dụng ngoại lệ FIDE (hòa). Nếu muốn tuyệt đối "hết giờ = thua" thì bỏ ngoại lệ | Đã duyệt (D-015) |
| Q-08 | Cả hai mất kết nối, đồng hồ vẫn chạy; nếu trong 1 phút đó đồng hồ bên đang đi về 0 thì sao: thua do hết giờ hay huỷ trận? | Hết giờ được xử lý trước (thua do hết giờ, có cập nhật thống kê); chỉ huỷ khi hết 1 phút mà chưa ai hết giờ và chưa ai quay lại | Đã duyệt (D-015) |
| Q-09 | Một người mất kết nối lâu: SPEC không cho xử thắng sớm, đối thủ có thể phải chờ đến khi đồng hồ bên kia hết (vd 30 phút) | Giữ đúng SPEC (chờ hết giờ). Tuỳ chọn thêm sau: cho phép đối thủ "nhận thắng" sau X phút vắng mặt — cần chủ dự án quyết | Hoãn — tạm giữ đúng SPEC |
| Q-10 | Ghép trận theo "tỉ lệ thắng/thua, mức chơi" nhưng cấm ELO | Dùng nhóm (bucket) tính tức thời từ số trận đã xong và tỉ lệ thắng, không lưu thành điểm, không hiển thị, không xếp hạng. Mở rộng bucket theo thời gian chờ | Đề xuất |
| Q-11 | Stockfish không hiểu luật đặc biệt (cả cho AI đối thủ và phân tích) | AI & phân tích dùng search riêng (alpha-beta trên engine luật của mình) khi có luật thay đổi nước đi; dùng Stockfish khi không có luật hoặc luật không ảnh hưởng nước đi/đánh giá. Ghi rõ độ không chắc chắn. Hard AI sẽ yếu hơn Stockfish thật khi luật hoạt động | Đề xuất |
| Q-12 | §20 "Admin tạo luật" — luật có logic mới cần code, không thể tạo chỉ bằng giao diện | Admin tạo luật từ các "khối hiệu ứng" có sẵn (tham số hoá: loại quân, kiểu di chuyển, vùng bàn, thời hạn…); luật cần logic mới phải qua developer + test. Phiên bản luật lưu trong DB | Đã duyệt (D-015) |
| Q-13 | Email tuỳ chọn → người không có email khôi phục tài khoản thế nào? Gửi email miễn phí cần dịch vụ SMTP | Mã khôi phục (10 mã dùng 1 lần) hiện khi đăng ký; email là tuỳ chọn thêm qua adapter SMTP (mặc định tắt, cần chủ dự án cấp tài khoản SMTP miễn phí) | Đã duyệt (D-015) |
| Q-14 | Phát hiện ảnh không phù hợp / spam / lừa đảo / quấy rối: không có dịch vụ miễn phí đáng tin, không được gửi dữ liệu người dùng ra ngoài khi chưa phép | Kiểm tra kỹ thuật file + mô hình phân loại ảnh chạy local (tuỳ chọn, nếu CPU đủ) + bộ lọc từ khoá/heuristic + hàng đợi duyệt của người. Không tự động phạt | Đề xuất |
| Q-15 | Người chơi có được đổi phiếu trong 15 s? | Không, mỗi người 1 phiếu, gửi là chốt (đơn giản, chống thao túng theo phiếu đối thủ) | Đã duyệt (D-015) |
| Q-16 | §51 "chia sẻ phân tích lên profile công khai" vs §58 "Deep chỉ người trong trận được dùng" | Chia sẻ công khai áp dụng cho Basic và Advanced; Deep chỉ hai người chơi xem | Đã duyệt (D-015) |
| Q-17 | 4 môi trường tách biệt (dev/test/staging/prod) trên hạ tầng free | Dev + Test chạy local (Docker); Production trên VM free; Staging = một Compose project riêng trên cùng VM với DB/secret riêng (khi tài nguyên đủ), hoặc chạy staging local | Đã duyệt (D-015) |
| Q-18 | Spectator delay mặc định | 15 s, Admin chỉnh được; phiếu vote chỉ hiện với spectator sau khi vote kết thúc | Đề xuất |
| Q-19 | Hai thiết bị cùng vào một trận | Kết nối mới nhất giữ quyền điều khiển; thiết bị cũ chuyển sang chỉ xem và nhận thông báo | Đề xuất |
| Q-20 | Free-tier hosting thay đổi thường xuyên (vd Oracle giảm A1 từ 4 OCPU/24 GB xuống 2 OCPU/12 GB từ 08/2026) | Toàn bộ chạy bằng Docker Compose để chuyển nhà cung cấp dễ; ghi giới hạn và nguồn kiểm tra trong ARCHITECTURE §2 | Đề xuất |
| Q-21 | SLO / uptime trên 1 VM free không có HA | Không cam kết uptime cao; SLO đề xuất 99%/tháng, RPO ≤ 24 h cho dữ liệu ngoài trận (event log trận ghi ngay khi xác nhận), RTO ≤ 4 h | Đề xuất |
| Q-22 | Thứ tự milestone: phòng riêng online (M3) cần đăng nhập, nhưng tài khoản đầy đủ ở M5 | M3 làm đăng ký/đăng nhập tối thiểu (FR-300..303); profile, avatar, khôi phục, quản lý thiết bị ở M5 | Đề xuất |
