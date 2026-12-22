# DECISIONS — Các quyết định kiến trúc

Mỗi quyết định ghi theo mẫu bên dưới. Không xóa quyết định cũ; nếu thay đổi thì thêm quyết định mới và đánh dấu cái cũ là "Đã thay thế".

## Mẫu
### D-XXX: Tên quyết định
- Ngày:
- Trạng thái: Đề xuất / Đã duyệt / Đã thay thế bởi D-YYY
- Bối cảnh: Vấn đề cần quyết định
- Quyết định: Chọn gì
- Lý do: Tại sao
- Phương án khác đã xét:
- Ảnh hưởng: Chi phí, giới hạn free-tier, rủi ro

---

## Danh sách

### D-001: Chỉ dùng công nghệ miễn phí
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt
- Quyết định: Mọi dịch vụ phải miễn phí; không tự bật trả phí.
- Lý do: Yêu cầu bắt buộc trong SPEC §6.

### D-002: Không có ELO / XP / level / leaderboard
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt
- Lý do: SPEC §24, §30.

### D-003: Thứ tự phát triển ưu tiên phần lõi
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt
- Quyết định: Làm cờ chuẩn → luật đặc biệt → online → AI trước; tournament, community, help center… để sau.
- Lý do: Đặc tả quá rộng cho một người; cần có sản phẩm chạy được sớm.

### D-004: Vote luật sau mỗi 5 lượt (thay vì 3)
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt
- Quyết định: Mở vote luật đặc biệt sau mỗi 5 lượt đầy đủ (5 nước Trắng + 5 nước Đen). Khi đã đủ 4 luật hoạt động thì kiểm tra lại sau 5 lượt tiếp theo.
- Lý do: Chủ dự án yêu cầu thay đổi. Đã sửa SPEC §12, §15, CLAUDE.md, LAWS.md.

---
Các quyết định dưới đây được đề xuất ngày 2026-12-21 và **chủ dự án đã duyệt cùng ngày**; chi tiết trong `ARCHITECTURE.md`.

### D-005: TypeScript monorepo (npm workspaces), Node.js 24 LTS
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt (2026-12-21)
- Bối cảnh: Engine luật phải dùng chung cho server (quyết định), client (gợi ý), AI và replay.
- Quyết định: Một ngôn ngữ TypeScript strict; `packages/engine`, `packages/shared`, `packages/i18n`, `apps/server`, `apps/worker`, `apps/web`.
- Lý do: Không viết luật hai lần; một người bảo trì được.
- Phương án khác đã xét: Backend Go/Rust + frontend TS (phải viết luật 2 lần hoặc dùng WASM — phức tạp hơn).
- Ảnh hưởng: Miễn phí. AI search bằng TS chậm hơn C++.

### D-006: Tự viết engine cờ, kiểm bằng perft
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt (2026-12-21)
- Bối cảnh: Luật đặc biệt phải can thiệp vào sinh nước, an toàn vua, nhập thành, phong cấp, hòa.
- Quyết định: Engine mailbox tự viết với pipeline có hook cho luật; chess.js chỉ làm oracle trong test.
- Lý do: chess.js không mở rộng được cho luật; viết riêng cho phép tất định + versioning.
- Phương án khác đã xét: Fork chess.js; dùng chessops (GPL-3.0).
- Ảnh hưởng: Tốn công M1 nhưng là nền cho mọi thứ; rủi ro bug giảm nhờ perft.

### D-007: PostgreSQL 17 + Drizzle ORM; pg-boss cho job nền; không Redis ở giai đoạn đầu
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt (2026-12-21)
- Quyết định: Một Postgres cho dữ liệu, event log, hàng đợi job, full-text search.
- Lý do: Ít dịch vụ nhất trên hạ tầng miễn phí; transaction mạnh cho event log.
- Phương án khác đã xét: MongoDB; Redis + BullMQ.
- Ảnh hưởng: Khi cần nhiều instance server phải thêm Redis (cần duyệt lại).

### D-008: Realtime bằng Socket.IO + Match Actor trong bộ nhớ + event log ghi trước khi phát
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt (2026-12-21)
- Quyết định: Mỗi trận một actor xử lý tuần tự; mọi sự kiện có `seq` unique trong `match_events`; lệnh có `clientActionId` + `expectedVersion`.
- Lý do: Chống race, trùng, mất sự kiện; khôi phục sau crash bằng snapshot + event.
- Phương án khác đã xét: `ws` thuần; trạng thái hoàn toàn trong DB với khoá hàng.
- Ảnh hưởng: Một process server; scale ngang để sau.

### D-009: Xác thực tự làm (username/mật khẩu, Argon2id, session server-side), khôi phục bằng mã khôi phục
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt (2026-12-21)
- Lý do: SPEC §29 không cần OAuth, email tuỳ chọn; không phụ thuộc bên thứ ba.
- Ảnh hưởng: Email khôi phục chỉ bật khi chủ dự án cấp SMTP miễn phí (Q-13).

### D-010: AI = search riêng trên engine luật; Stockfish native chỉ cho thế cờ không bị luật thay đổi nước đi
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt (2026-12-21)
- Lý do: Stockfish không hiểu luật đặc biệt (Q-11). Chạy Stockfish như process riêng qua UCI.
- Ảnh hưởng: AI Hard yếu hơn Stockfish khi luật hoạt động; cần ghi rõ độ không chắc chắn trong phân tích.

### D-011: React + Vite SPA, component bàn cờ tự viết, i18next
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt (2026-12-21)
- Lý do: Cần overlay luật và accessibility đầy đủ; tránh chessground (GPL-3.0).

### D-012: Đóng gói Docker Compose; hosting chính đề xuất Oracle Cloud Always Free, dự phòng Render + Neon; chốt ở đầu M3
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt (2026-12-21)
- Bối cảnh: Cần WebSocket lâu dài, đồng hồ server, Stockfish → cần máy không ngủ.
- Lý do: Oracle A1 (2 OCPU / 12 GB sau đợt giảm 08/2026) là free-tier duy nhất đủ tài nguyên; Compose giúp chuyển nhà cung cấp dễ.
- Ảnh hưởng: Cần chủ dự án tự đăng ký (có xác minh thẻ); rủi ro VM bị thu hồi khi idle → backup ngoài VM bắt buộc.

### D-013: CAPTCHA tự host ALTCHA; monitoring tự host (pino, prom-client, Uptime Kuma)
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt (2026-12-21)
- Lý do: Miễn phí, không gửi dữ liệu người dùng cho bên thứ ba (SPEC §8, §97).

### D-014: Seed RNG của trận giữ bí mật tới khi trận kết thúc
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt (2026-12-21)
- Lý do: Chọn luật và phiếu ngẫu nhiên phải tái lập được cho replay nhưng không cho client đoán trước.

### D-015: Giải quyết các điểm chưa rõ trong SRS
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt
- Quyết định (theo đề xuất trong SRS):
  - Q-05: Có xin hòa / chấp nhận / từ chối; giới hạn số lần xin hòa; không xin hòa trong lúc vote.
  - Q-07: Hết giờ mà đối thủ không đủ quân để chiếu hết → hòa (ngoại lệ FIDE).
  - Q-08: Cả hai mất kết nối: hết giờ xử lý trước (thua do hết giờ, có cập nhật thống kê); chỉ huỷ khi hết 1 phút mà chưa ai hết giờ và chưa ai quay lại.
  - Q-12: Admin tạo luật từ các khối hiệu ứng có sẵn (tham số hoá); luật cần logic mới phải qua developer + test.
  - Q-13: Mã khôi phục (10 mã dùng 1 lần) cấp khi đăng ký; email tuỳ chọn qua adapter SMTP, mặc định tắt.
  - Q-15: Mỗi người 1 phiếu, gửi là chốt, không đổi phiếu.
  - Q-16: Chia sẻ phân tích công khai chỉ cho Basic và Advanced; Deep chỉ hai người chơi xem.
  - Q-17: Dev + Test chạy local (Docker); Production trên VM free; Staging là Compose project riêng trên cùng VM (DB/secret riêng) khi đủ tài nguyên, hoặc chạy local.
- Hoãn: Q-09 (xử thắng sớm khi đối thủ vắng lâu) — để sau; trong lúc chờ giữ đúng SPEC (chờ hết giờ).
- Còn chờ duyệt: xử lý đồng hồ khi khôi phục sau sự cố server (ARCHITECTURE §6).

### D-016: Hòa tự động khi lặp 3 lần và luật 50 nước (không cần người chơi "đòi hòa")
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt (2026-12-21) — giữ hòa tự động như đã cài ở M1
- Bối cảnh: Luật FIDE cho người chơi *đòi* hòa khi lặp 3 lần / 50 nước; chỉ tự động khi lặp 5 lần / 75 nước. SPEC chỉ ghi "draw conditions".
- Quyết định: Engine kết thúc ván hòa **ngay** khi lặp 3 lần hoặc đủ 50 nước (như nhiều trang cờ online), đơn giản hơn cho người chơi và cho luật đặc biệt.
- Phương án khác đã xét: Có nút "đòi hòa" + tự động ở 5 lần / 75 nước (đúng FIDE, thêm một nút và một trạng thái).
- Ảnh hưởng: Nếu chủ dự án chọn phương án FIDE, cần đổi `Game` và tăng `ENGINE_VERSION`.

### D-017: Đồng hồ chỉ bắt đầu chạy sau nước đi đầu tiên của mỗi bên
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt — đã cài trong engine 0.2.0
- Bối cảnh: Engine M1 cho đồng hồ Trắng chạy ngay khi ván bắt đầu.
- Quyết định: Nước đi đầu tiên của Trắng và nước đi đầu tiên của Đen không bị trừ thời gian. Đồng hồ chỉ bắt đầu chạy (cho Trắng) sau khi Đen đã đi nước đầu tiên. Increment cũng chỉ bắt đầu cộng từ lúc đó.
- Lý do: Người chơi kịp vào phòng/tải trang mà không mất giờ (như nhiều trang cờ online).
- Ảnh hưởng:
  - Đã sửa `Game` và tăng `ENGINE_VERSION` 0.1.0 → 0.2.0. Ván bắt đầu với Đen đi trước (từ FEN) cũng theo cùng quy tắc: đồng hồ chạy sau khi cả hai bên đã đi nước đầu.
  - Rủi ro: khi chưa có đồng hồ, một người có thể không đi nước đầu tiên mãi. Cần một giới hạn thời gian cho nước đầu tiên — xem D-018.
  - Vote luật đầu tiên diễn ra sau lượt 5 nên không bị ảnh hưởng.

### D-018: Giới hạn thời gian cho nước đi đầu tiên (đi kèm D-017)
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt (2026-12-21) — đã cài trong engine 0.2.0
- Đề xuất: Mỗi bên có 30 giây (Admin chỉnh được) để đi nước đầu tiên. Quá hạn → **huỷ ván** (không tính thắng/thua/hòa, lịch sử ghi "đã huỷ"), giống cách huỷ ván ở FR-212.
- Phương án khác: xử thua người không đi (bất lợi khi người đó mất mạng lúc vào phòng).
- Cài đặt: áp dụng cho ván có đồng hồ. Kết quả ván huỷ là `*`, lý do `first_move_timeout`. Giới hạn chỉnh được qua tuỳ chọn `firstMoveTimeoutMs` (Admin cấu hình ở M7), `null` để tắt. Ván không đồng hồ không có giới hạn này.

### D-019: Luật mới luôn bắt đầu ở lượt Trắng — đánh giá lợi thế và đề xuất cân bằng
- Ngày: 2026-12-21
- Trạng thái: **Đã duyệt phương án A (2026-12-21) — đã cài** (engine, tuỳ chọn `announceRounds`, mặc định 1). Ở M4 chạy AI–AI đo lại tỉ lệ thắng của Trắng.
- Bối cảnh: Vote diễn ra sau nước của Đen kết thúc lượt 5, 10, 15… nên luật mới luôn có hiệu lực khi **Trắng** sắp đi. Hai bên có cùng số nước đi trong thời gian luật hoạt động (G-01).
- Đánh giá:
  - **Có lợi thế cho Trắng, và lợi thế này lặp lại ở mọi lần vote.**
    - Nước cuối của Đen trước vote được đi khi chưa biết luật nào sẽ thắng.
    - Trắng đi ngay sau khi biết luật, nên Trắng là bên **đầu tiên** khai thác cơ hội mà luật vừa tạo ra. Ví dụ: L-007 tạo nước ăn ngang, L-005 tạo nước ăn hoặc đòn đôi bằng bước lạc đà, L-009 tạo nước ăn qua mép, L-010 cho Trắng đi trước trong cuộc đua lên trung tâm.
    - Đen chỉ được phản ứng sau, khi Trắng có thể đã ăn quân.
  - Bù lại, Đen là bên đi nước cuối cùng khi luật còn hiệu lực. Nhưng lúc hết hạn hai bên đều biết trước, nên điểm này bù được ít.
  - Mức độ phụ thuộc sức mạnh luật: nhỏ với luật Common (1–2 tốt thêm nước đi), lớn với L-009 (sức mạnh 4) và L-010 (sức mạnh 5).
  - G-05b, G-05c và điều kiện khoảng cách của L-010 đã chặn trường hợp nặng nhất (Trắng thắng ngay). Chúng **không** chặn được việc Trắng ăn quân ngay nhờ luật.
  - Chưa đo được bằng số: cần AI (M4) tự đấu. Đề xuất ở M4: chạy 1.000 ván AI–AI có luật và 1.000 ván không luật, so tỉ lệ điểm của Trắng.
- Phương án:
  - **A (khuyến nghị) — Báo trước 1 lượt.**
    - Luật thắng vote được **công bố ngay**, nhưng chỉ có hiệu lực sau 1 lượt đầy đủ (Trắng đi 1 nước, Đen đi 1 nước, hai bên đều đã biết luật).
    - Trong lượt chờ đó, nước của Đen phải hợp lệ cả theo luật sắp có hiệu lực: không được để vua mình bị tấn công theo luật mới. Nhờ vậy thế cờ lúc kích hoạt luôn hợp lệ.
    - Thời hạn luật giữ nguyên và đếm từ lúc có hiệu lực. Luật đang chờ tính vào giới hạn 4 luật.
    - Ưu điểm: bỏ được bất lợi "đi nước cuối khi chưa biết luật" của Đen; giữ nhịp vote mỗi 5 lượt (D-004); người chơi có thời gian đọc luật. UI hiện "Luật X có hiệu lực sau 1 lượt".
    - Nhược điểm: luật có hiệu lực chậm 1 lượt. Lệch nhẹ khỏi SPEC §14 ("luật mới bắt đầu đếm từ lượt sau vote"): nay là "có hiệu lực từ lượt thứ hai sau vote".
  - B — Đổi bên được đi trước luân phiên: vote lần lẻ sau nước của Đen, lần chẵn sau nước của Trắng. Công bằng trên cả ván nhưng không công bằng từng luật, và phá nhịp "đúng 5 lượt đầy đủ" (SPEC §12). Không khuyến nghị.
  - C — Mở rộng G-05c: loại luật cho Trắng nước ăn quân mới có lợi (tính bằng trao đổi quân tĩnh). Giảm đa dạng luật, chỉ chặn lợi ích vật chất, không chặn lợi thế thế cờ. Có thể dùng **kèm** A nếu số liệu M4 cho thấy vẫn lệch.
  - D — Bù thời gian cho Đen. Không giải quyết lợi thế trên bàn cờ. Không khuyến nghị.
- Ảnh hưởng nếu duyệt A: thêm trạng thái "luật chờ hiệu lực" trong engine và giao thức M3 (sự kiện `law:announced`, `law:activated`). Ước tính nửa ngày công. Engine M2 đã tách bước "chọn luật" và "kích hoạt" để thêm A không phải sửa lõi.
- Cài đặt (2026-12-21):
  - Sau vote: sự kiện `law_announced` (kèm `activatesAfterRound`). Hết lượt chờ: `law_activated` với đủ thời hạn. Luật đang chờ tính vào giới hạn 4 luật và nằm trong khoá lặp thế cờ.
  - Nước của Đen kết thúc lượt chờ phải giữ vua an toàn theo luật sắp có hiệu lực (tính cả luật hết hạn cùng lúc). Nếu Đen không có nước nào như vậy, Đen được đi nước thường.
  - Lúc có hiệu lực, luật bị **huỷ** (sự kiện `law_cancelled`, luật trả lại pool) nếu có hiệu lực sẽ làm bên vừa đi bị chiếu, hoặc làm ván kết thúc ngay (giữ nguyên tinh thần G-05 b/b2 đã duyệt). Đo trên 2.000 ván ngẫu nhiên: 27 / 40.911 lần công bố bị huỷ (0,07%), đều vì kết thúc ván ngay.
  - `announceRounds: 0` giữ cách cũ (có hiệu lực ngay), để Admin/test dùng nếu cần.
  - Lệch khỏi SPEC §14 đã được chủ dự án chấp nhận: luật có hiệu lực từ lượt thứ hai sau vote; lượt trước vote và lượt chờ đều không tính vào thời hạn.
- **Đo ở M4 (2026-12-23, `docs/BALANCE.md`):** AI Medium tự đấu. Có luật (A đang bật): Trắng 80,3% ± 6,8 (132 ván). Không luật: 61,9% ± 10,1 (88 ván). Chênh +18,4 điểm, có ý nghĩa thống kê (z ≈ 3). ⇒ A chưa đủ, ít nhất với AI hiện tại. Đề xuất C kèm A (hoặc B) — **đã quyết ở D-021 (2026-12-23): C kèm A.**

### D-020: Kế hoạch Milestone 3 và các quyết định P-01 → P-06
- Ngày: 2026-12-21
- Trạng thái: Đã duyệt
- Nội dung (chi tiết trong `docs/PLAN-M3.md`):
  - P-01: thời gian server ngừng không trừ vào đồng hồ. Ngừng quá 10 phút thì hai người chọn tiếp tục hoặc huỷ; không ai trả lời trong 60 s thì huỷ.
  - P-02: khôi phục trận bằng cách chạy lại các lệnh đã ghi trong event log qua engine; chưa dùng snapshot.
  - P-03: M3 bắt buộc đăng nhập (tên + mật khẩu). Captcha ALTCHA và khôi phục tài khoản để M5.
  - P-04: quân cờ dùng ký tự Unicode ở M3.
  - P-05: được cài các dependency mã nguồn mở trong PLAN-M3 §5, tải Docker image và trình duyệt Playwright.
  - P-06: web ở `localhost:8080`; Postgres chỉ mở ở `127.0.0.1:5433`; secret nằm trong `.env`, không commit.
  - M3 chạy local bằng Docker, chưa chọn hosting.

### D-021: Cân bằng Trắng/Đen — phương án C kèm A (trả lời Q-18)
- Ngày: 2026-12-23
- Trạng thái: **Đã duyệt** (chủ dự án). **Đã cài (2026-12-23): C ở engine 0.4.0, B ở engine 0.5.0.**
- Bối cảnh: `docs/BALANCE.md` — điểm của Trắng 80,3% khi có luật, 61,9% khi không luật. D-019 A chưa đủ.
- Quyết định:
  1. Giữ A (công bố trước 1 lượt). Thêm C: mở rộng G-05c, không đưa vào 4 lựa chọn vote những luật cho Trắng một nước ăn quân mới có lợi (tính bằng trao đổi quân tĩnh).
  2. Nếu lọc xong còn dưới 4 ứng viên thì xử lý an toàn theo quy tắc sẵn có, không lặp vô hạn, không treo ván.
  3. Đo lại bằng `ai-match.ts`, cùng cấu hình và cùng seed với lần trước, đo cả có luật và không luật. Ghi số thật vào `docs/BALANCE.md`.
  4. Nếu điểm của Trắng khi có luật vẫn > 65%: cài thêm B (luân phiên bên đi đầu dưới luật mới) rồi đo lại. Nếu sau B vẫn > 65%: dừng chỉnh, ghi số liệu vào STATUS "Câu hỏi mở", làm tiếp việc khác.
- Thời điểm: ngay sau M6.2 (đủ 50 luật), trước M6.3, để chỉ phải cân bằng một lần trên bộ luật đầy đủ.
- Tương thích: tăng `ENGINE_VERSION`; ván và replay cũ vẫn phải chạy đúng theo phiên bản cũ. Cập nhật G-05 trong LAWS.md.
- **Kết quả (2026-12-23, số đo thật, AI Medium, seed 1–132, chi tiết `docs/BALANCE.md`):** chỉ C: Trắng 75,8% (10 luật cũ) / 76,5% (50 luật) — vẫn > 65% nên theo bước 4 đã cài B. C + B: **49,2% (10 luật) / 48,5% (50 luật)**, khoảng tin cậy 95% ± 8,5 — dưới ngưỡng 65%, dừng chỉnh. Cài đặt: G-05d (C) và G-05e (B) trong LAWS.md; bật bằng `law_config.balanceFilter` / `alternateFirstMover` cho trận mới, trận cũ không có cờ nên replay như cũ.
