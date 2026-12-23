# STATUS — Trạng thái dự án

Cập nhật lần cuối: 2026-12-23

## Giai đoạn hiện tại
**M3 → M7 đã code xong, toàn bộ test pass (2026-12-23); đã tạo `docs/ALL_DONE`.** Chờ chủ dự án nghiệm thu M3 → M7 và quyết các mục trong "Câu hỏi mở" (đặc biệt Q-19 → Q-22 và 40 luật mới L-011 → L-050). Cách thử: `docker compose up -d --build` rồi mở http://localhost:8080 ở 2 trình duyệt (README); Admin đầu tiên: `npm run admin:grant -w @chess/server -- <tên>`.

### Tiến độ M7 (phiên sau đọc phần này trước)
Kế hoạch: `docs/PLAN-M7.md` (tự duyệt F-01 → F-14).

| Bước | Trạng thái | Ghi chú |
|------|-----------|---------|
| M7.1 Quyền, audit, cấu hình, bảo trì, luật, changelog | **Xong** | `apps/server/src/admin/`, migration 0006 |
| M7.2 Báo cáo, hình phạt, kháng nghị | **Xong** | `apps/server/src/moderation/`, migration 0007 |
| M7.3 Spectator | **Xong** | `apps/server/src/spectate/`, migration 0008 |
| M7.4 Phân tích sau trận | **Xong** | `packages/engine/src/ai/analysis.ts`, `apps/server/src/analysis/`, migration 0009 |
| M7.5 Dọn dẹp định kỳ, sao lưu | **Xong** | `apps/server/src/admin/cleanup.ts`, `apps/server/src/ops/` |
| M7.6 Web | **Xong** | `apps/web/src/pages/{Admin,Restricted,Watch,Changelog,Help}Page.tsx`, `AnalysisPanel`, `ReportButton`, `MaintenanceBanner` |
| M7.7 E2E, tài liệu, nghiệm thu | **Xong** | E2E M7 trong `e2e/resilience.spec.ts`, RTM, ARCHITECTURE, README, `docs/ALL_DONE` |

### Tiến độ M6
| Bước | Trạng thái | Ghi chú |
|------|-----------|---------|
| M6.1 Engine 0.3.0: ghim catalog theo trận (E-02) + L-011 → L-030 | **Xong** | `laws/catalog/kit.ts`, `m6-a.ts`, `test/laws-m6.test.ts` |
| M6.2 L-031 → L-050, property test 50 luật | **Xong** | `laws/catalog/m6-b.ts`, lý do thắng riêng theo luật |
| D-021 Cân bằng C kèm A (+ B nếu cần), đo lại | **Xong** | C (0.4.0) + B (0.5.0); Trắng 48,5% với 50 luật (`docs/BALANCE.md`) |
| M6.3 Bạn bè + chặn + thông báo | **Xong** | `apps/server/src/social/`, migration 0004 |
| M6.4 Matchmaking | **Xong** | `apps/server/src/matchmaking/` |
| M6.5 Chat | **Xong** | `apps/server/src/chat/`, migration 0005 |
| M6.6 Web | **Xong** | trang Bạn bè, Chat, hàng chờ, thông báo |
| M6.7 E2E + tài liệu | **Xong** | E2E 6/6, RTM, README |

### Tiến độ M5
| Bước | Trạng thái | Ghi chú |
|------|-----------|---------|
| M5.1 Server tài khoản: mã khôi phục, đổi mật khẩu, phiên, cài đặt, xuất dữ liệu, xoá | **Xong** | `src/account/`, `src/auth/recovery.ts`, migration `0003_accounts` |
| M5.2 Server: profile, thống kê, lịch sử, replay | **Xong** | `src/profile/routes.ts`, `src/match/replay.ts`, `shared/src/profile.ts` |
| M5.3 Web: Cài đặt, Profile, Replay | **Xong** | `pages/SettingsPage|ProfilePage|ReplayPage|RecoverPage.tsx`, `replay/timeline.ts` |
| M5.4 E2E + tài liệu | **Xong** | `e2e/game.spec.ts`, README, RTM |

### Tiến độ M4
| Bước | Trạng thái | Ghi chú |
|------|-----------|---------|
| M4.1 AI trong engine (search, đánh giá, 3 mức, vote, xin hòa) | **Xong** | `packages/engine/src/ai/`, `test/ai.test.ts` |
| M4.2 AI tự đấu, đo tỉ lệ thắng Trắng (D-019) | **Xong** | `scripts/ai-match.ts`, kết quả `docs/BALANCE.md` |
| M4.3 Server: user máy, trận với máy, worker thread | **Xong** | `apps/server/src/ai/`, migration `0002_bot_users`, actor |
| M4.4 Web + E2E đấu máy | **Xong** | `AiMatchForm.tsx`, `match/names.ts`, E2E test 5 |

### Tiến độ M3 (phiên sau đọc phần này trước)
| Bước | Trạng thái | Ghi chú |
|------|-----------|---------|
| M3.1 shared + khôi phục từ log | **Xong** | `packages/shared`, `replayGame`, `gameSnapshot` |
| M3.2 server, DB, auth | **Xong** | `apps/server`, `docker-compose.yml` (db), CI có Postgres |
| M3.3 phòng, Match Actor, Socket.IO, timer | **Xong** | `src/match/`, `src/rooms/`, `src/realtime/` |
| M3.4 reconnect, presence, khôi phục sau restart | **Xong** | actor + `heartbeat.ts` + `recoverAll` |
| M3.5 web | **Xong** | `apps/web` (đã chạy trên trình duyệt thật qua E2E) |
| M3.6 E2E, client ác ý, Docker Compose đủ | **Xong** | `e2e/`, `playwright.config.ts`, `ops/`, `docker-compose.yml` |

## Đã xong
- **M7.7 (2026-12-23):** nghiệm thu cuối. E2E mới (dùng lại carol/dave/eve vì giới hạn đăng ký): cấp Admin bằng CLI thật trên DB E2E → bỏ chặn → Admin đặt trễ người xem 0 và thêm changelog → xem trận ngẫu nhiên thấy nước đi → báo cáo đối thủ trong trận → đầu hàng → phân tích Basic tự xong trên trang xem lại → Admin xử lý báo cáo và tạm khoá Dave → Dave chỉ thấy trang thông báo, gửi kháng nghị → Admin chấp nhận → Dave dùng lại bình thường → banner bảo trì → trang Có gì mới và Trợ giúp. Thêm test server "trận đang chơi vẫn đi tiếp khi bảo trì". RTM: 43 dòng M7 cập nhật theo test thật (ghi rõ phần chưa làm / không làm), ghi chú các dòng M3–M4 cần rà lại. ARCHITECTURE ghi kiến trúc thực tế (worker thread trong server, chưa có process worker/pg-boss). README thêm phần quản trị, sao lưu, khôi phục.
- **M7.6 (2026-12-23):** web cho M7. **Trang quản trị** `#/admin` (link chỉ hiện với staff; Moderator chỉ thấy tab Báo cáo / Hình phạt / Nhật ký, Admin thấy thêm Kháng nghị / Cấu hình / Luật / Nhân sự / Changelog): danh sách "cần xem xét", báo cáo mở (xử lý / bỏ qua kèm ghi chú, xem tin nhắn làm bằng chứng, xoá tin nhắn), tra cứu và áp dụng / gỡ hình phạt, duyệt kháng nghị, cấu hình (bảo trì + thông báo, ngưỡng, trễ, số người xem, thời hạn lưu), bật/tắt luật, đặt/bỏ Moderator với quyền, thêm/xoá changelog, nhật ký phân trang. **Tài khoản bị khoá** chỉ thấy trang thông báo (quyết định, lý do, hạn) + gửi kháng nghị + đăng xuất (đăng nhập trả `restricted`). **Nút Báo cáo** ở trang cá nhân và trong trận (đối thủ là người). **Xem trận** `#/watch` (danh sách) và `#/watch/ID` (bàn cờ chỉ xem, đồng hồ đếm ngược, luật, vote đang diễn ra không lộ phiếu; hỏi lại mỗi 2 s; rời trang thì báo server). **Phân tích** trong trang xem lại (chỉ người chơi): tab Cơ bản / Nâng cao / Chuyên sâu, nhãn + điểm + giải thích + cờ kém chắc chắn, bấm nước để nhảy bàn cờ, yêu cầu / huỷ / xoá, tiến độ realtime. **Banner bảo trì** cho mọi người (`/status` mỗi 60 s). **Changelog** `#/changelog` (kèm phiên bản app/engine) và **Trợ giúp** `#/help` (8 mục, công khai, link ở chân trang). Chủ phòng chọn ai được xem khi tạo phòng. ~150 chuỗi i18n vi/en mới. `m7.test.tsx` 9 test.
- **M7.5 (2026-12-23):** dọn dẹp và sao lưu. **Dọn dẹp** chạy lúc khởi động rồi mỗi giờ (theo đồng hồ server): xoá tin nhắn riêng / chat trận cũ hơn số ngày Admin đặt (0 = giữ mãi, mặc định), **giữ tin nhắn tới/từ người đang có báo cáo mở**, xoá phân tích đã xong/lỗi/huỷ cũ hơn `analysisRetentionDays` (mặc định 90; không đụng việc đang chạy); ghi số bản ghi đã xoá vào audit (`cleanup`, khi có xoá). **Sao lưu**: `npm run db:backup` (pg_dump định dạng custom trong container `db` → `backups/chess-<giờ UTC>.dump` + `.sha256`, tự kiểm tra), `npm run db:verify -- <file>` (SHA-256 + `pg_restore --list`), `npm run db:restore -- <file> [database]` (kiểm tra trước, **phải gõ đúng tên database**, `--single-transaction`). Đã chạy tay thật: sao lưu DB dev → kiểm tra OK → gõ sai xác nhận thì không làm gì → khôi phục vào database tạm `chess_restore_check` đủ 8/8 bảng → xoá database tạm; file bị sửa 1 byte → `NOT VALID: checksum`. `backups/` trong `.gitignore`; README có hướng dẫn khôi phục. `cleanup.test.ts` 4 test (3 đột biến bị bắt), `backup.test.ts` 2 test.
- **M7.4 (2026-12-23):** phân tích sau trận. Engine `analyzeGame` (dùng search tự viết, dựng lại ván theo lệnh nên luật đang có hiệu lực ở từng nước là đúng): mỗi nước có điểm nước tốt nhất / nước đã đi, mất bao nhiêu (cp), nhãn Brilliant…Blunder (ngưỡng 10/30/80/150/300 cp), điểm 0–100 (`100·e^(−mất/200)`), mã giải thích (`best`, `hangs_piece`, `allows_mate`, `missed_mate`, `missed_win`…), nước tốt hơn (SAN), cờ **độ tin cậy thấp** khi có luật đang hoạt động/sắp có; độ chính xác mỗi bên. **Brilliant** chỉ khi nước tốt nhất là hi sinh rõ (đối thủ ăn lời ≥ 3 bằng trao đổi tĩnh mà điểm vẫn ≥ −0,5). Ba mức theo giới hạn nút (tái lập được): Basic ~30 ms/nước, Advanced ~0,4 s, Deep ~2 s. Server: bảng `analyses` (mới nhất mỗi mức), **Basic tự chạy khi trận kết thúc** (không chạy khi trận bị huỷ), Advanced/Deep theo yêu cầu (`POST /matches/:id/analysis`, `ANALYSIS_BUSY` nếu đang chạy, yêu cầu lại thay kết quả cũ). Hàng đợi FIFO **1 việc một lúc**, mỗi việc chạy trong worker thread riêng (tách khỏi worker AI), tiến độ realtime `analysis:progress` tới hai người chơi, huỷ (`…/:level/cancel` — dừng thread ngay), xoá Advanced/Deep của mình (`DELETE …/:level`), thông báo `analysis_done` cho người yêu cầu. Chỉ hai người chơi xem (người khác 404). Khởi động lại server: việc dở được chạy lại. Engine `analysis.test.ts` 4 test, server `analysis.test.ts` 4 test (worker thật); 5 đột biến (chạy song song, bỏ kiểm người chơi, bỏ tự chạy Basic, xoá của người khác, huỷ không dừng) đều bị bắt.
- **M7.3 (2026-12-23):** xem trận (server). Cột `privacy` (`public`/`friends`/`private`) ở `rooms` và `matches`: chủ phòng chọn khi tạo phòng (mặc định **bạn bè của một trong hai người**, web có ô chọn), trận ngẫu nhiên và đấu máy **công khai**, trận cũ trước M7 **riêng tư**. `GET /spectate`: trận đang diễn ra mình được xem (không gồm trận của mình, trận có người chặn/bị chặn). `GET /spectate/:matchId`: ván **dựng lại từ nhật ký sự kiện tới thời điểm now − trễ** (mặc định 30 s, Admin chỉnh) nên nước đi, vote, luật trễ như nhau; người xem không thấy phiếu của từng người và nước hợp lệ; hạn chót đổi sang đồng hồ hiện tại để đếm ngược. Kết thúc chỉ hiện sau độ trễ; hết 60 s sau đó thì không xem được nữa. Người chơi không xem trận của mình (403); riêng tư/không phải bạn/bị chặn → 404 (không lộ). Tối đa `maxSpectators` người/trận (`SPECTATORS_FULL`), mỗi người xem 1 trận (xem trận khác thì rời trận cũ), `DELETE /spectate` để rời, người xem hết hạn sau 15 s không hỏi lại (web hỏi mỗi 2 s). Không có chat cho người xem. Bản dựng được nhớ đệm theo số sự kiện đã thấy. `spectate.test.ts` 6 test; 7 đột biến (bỏ độ trễ, riêng tư, bạn bè, chặn, giới hạn, người chơi tự xem, che phiếu) đều bị bắt.
- **M7.2 (2026-12-23):** kiểm duyệt (server). **Báo cáo** `POST /reports` (lý do định sẵn + ghi chú ≤ 500; tối đa 1 báo cáo mở mỗi cặp → `REPORT_EXISTS`; trận phải có cả hai người). Đạt đúng ngưỡng (`reportThreshold`) → thông báo `staff_alert` cho Admin và Moderator có quyền `reports` (một lần); **không tự phạt**. Staff: `GET /admin/reports`, `/admin/reports/flagged`, `POST /admin/reports/:id/resolve`, `GET /admin/reports/:id/messages` (bằng chứng: tin nhắn giữa hai người, kể cả tin đã xoá/thu hồi; việc xem ghi audit `messages_viewed`). **Hình phạt** `POST /admin/sanctions`: cảnh cáo / cấm chat (quyền `chat`), tạm khoá (quyền `restrict`), khoá vĩnh viễn (chỉ Admin); cấm chat và tạm khoá bắt buộc có số giờ; Moderator không phạt được staff, không ai phạt được Admin. Gỡ: `POST /admin/sanctions/:id/lift` (cùng quyền). **Tài khoản bị khoá** vẫn đăng nhập, chỉ dùng được `/me` (`restricted: true`), `/me/restrictions`, `/appeals`, đăng xuất; mọi API khác `403 ACCOUNT_RESTRICTED`, socket bị từ chối và bị ngắt ngay khi bị phạt. **Cấm chat**: gửi/sửa → `CHAT_RESTRICTED`, vẫn đọc được. **Xoá tin nhắn** `DELETE /admin/messages/:id` (quyền `chat`): ẩn với cả hai người (`removed: true`), vẫn lưu cho staff. **Kháng nghị** `POST /appeals`: 1 lần/hình phạt, trong 14 ngày (`APPEAL_EXISTS`, `APPEAL_CLOSED`); Admin gia hạn (`PATCH /admin/sanctions/:id/appeal-deadline`), Admin duyệt (`/admin/appeals`, chấp nhận = gỡ hình phạt). Mọi hành động ghi audit. Web: thông báo hình phạt/cảnh báo staff và hiển thị tin bị xoá (giao diện quản trị ở M7.6). `moderation.test.ts` 9 test; 6 đột biến (bỏ kiểm khoá ở API/socket, ngưỡng, quyền theo loại, cấm chat, cảnh cáo coi như khoá) đều bị bắt.
### Milestone 7 — các bước đã xong
- **M7.1 (2026-12-23):** quyền và quản trị. `users.role` vào phiên (`/me`, đăng nhập trả `role`). **Admin đầu tiên chỉ tạo bằng CLI trên server**: `npm run admin:grant -w @chess/server -- <tên>` (ghi audit). Admin đặt Moderator + quyền riêng (`reports`, `chat`, `restrict`, `rooms`) qua `PUT /admin/staff/:username`; không thể cấp quyền Admin qua API. Bảng `audit_log` chỉ thêm (trigger Postgres chặn UPDATE/DELETE), `moderator_permissions`, `changelog`. Cấu hình hệ thống trong `system_settings` (`GET/PATCH /admin/settings`): bảo trì, ngưỡng báo cáo, trễ/giới hạn người xem, số ngày giữ chat riêng/chat trận/phân tích. **Bảo trì**: `normal` chặn tạo trận mới (phòng, vào phòng, đấu máy, hàng chờ tạm dừng ghép), `full` chỉ Admin dùng được (đăng nhập, API, socket của người khác bị từ chối/ngắt); `GET /status` công khai. **Bật/tắt luật** (`/admin/laws`): luật tắt không vào catalog ghim của trận mới, giữ tối thiểu 4. **Changelog** vi/en (Admin CRUD, `GET /changelog` công khai). `GET /admin/users`, `GET /admin/audit`. `admin.test.ts` 8 test (chạy CLI thật trên DB test; đột biến bỏ kiểm quyền Moderator bị bắt).
- **Property test sau D-021 B (2026-12-23):** `npm run test:property` — chế độ vote (cấu hình trận mới C + B) 10.000 ván, 3.238.429 nước; chế độ tổ hợp 10.000 ván, 2.944.335 nước: **0 vi phạm**, 1.000/1.000 replay khớp mỗi chế độ, đủ 50 luật.

### Giai đoạn 0
- SRS v1.1, RTM, ARCHITECTURE đã duyệt (D-005 → D-015). Q-09 hoãn.

### Milestone 1 (đã nghiệm thu 2026-12-21; D-016 giữ hòa tự động, D-017 đồng hồ chạy sau nước đầu)
- Monorepo npm workspaces, TypeScript strict, ESLint, Prettier, Vitest (`package.json`, `tsconfig.json`, `eslint.config.js`, `vitest.config.ts`).
- `packages/engine` (không có dependency runtime):
  - `src/core/constants.ts`, `position.ts` — bàn 0x88, make/unmake, kiểm tra ô bị tấn công
  - `src/core/movegen.ts` — sinh nước hợp lệ: đủ 6 loại quân, nhập thành, bắt tốt qua đường, phong cấp 4 quân
  - `src/core/fen.ts` — đọc/ghi FEN có kiểm tra hợp lệ (mã lỗi `FEN_*`)
  - `src/core/notation.ts` — SAN (khử nhập nhằng, +, #), UCI; nhận nước đi dạng SAN hoặc UCI
  - `src/core/rules.ts` — chiếu hết, hết nước, thiếu quân, luật 50 nước, khoá lặp vị trí, `cannotCheckmate` (ngoại lệ hết giờ FIDE)
  - `src/core/clock.ts` — đồng hồ thuần (thời gian truyền vào), increment, tạm dừng/tiếp tục (cho vote ở M2), mốc hết giờ cho timer server
  - `src/core/game.ts` — ván cờ: đi, lịch sử, kết quả + lý do, xin hòa (tối đa 3 lần/người, đi nước = từ chối ngầm), đầu hàng, hết giờ
  - `src/core/perft.ts`, `src/rng.ts` (PRNG có seed), `src/version.ts`
- `packages/i18n` — từ điển `vi.json`/`en.json` (58 khoá mỗi ngôn ngữ, định dạng tương thích i18next), hàm `translate`, kiểm tra thiếu khoá/rỗng/lệch placeholder (`npm run i18n:check`).
- `apps/cli` — chơi 2 người trong terminal (`npm run cli -- --lang vi|en --time 5+3 --fen "..."`), mọi chuỗi qua i18n.
- `docs/DEPENDENCIES.md` — danh mục dependency + license.

### Engine 0.2.0 — D-017, D-018 (2026-12-21)
- Nước đầu của mỗi bên không bị trừ giờ, không cộng increment; đồng hồ chạy sau khi cả hai bên đã đi nước đầu.
- Quá 30 giây (tuỳ chọn `firstMoveTimeoutMs`) chưa đi nước đầu → huỷ ván (kết quả `*`, lý do `first_move_timeout`).
- `flagDeadline()` đổi thành `nextDeadline()` (mốc gần nhất: vote, nước đầu, hết giờ).

### Milestone 2 — Special Law Engine (đã nghiệm thu 2026-12-21)
- `src/core/ruleset.ts` + điểm móc trong `movegen`, `position`, `rules`, `notation`: nước thêm (dải 100) → nước bị cấm (dải 200) → kiểm tra an toàn của vua theo tấn công chuẩn + tấn công luật thêm (G-03). Không có luật thì chạy đúng đường cũ: perft và đối chiếu chess.js không đổi.
- `src/laws/`: `types.ts` (LawDefinition), `catalog/` (10 luật L-001 → L-010 đã duyệt), `compile.ts` (luật đang hoạt động → RuleSet theo thứ tự ưu tiên), `selection.ts` (G-05a–d, làm mới pool, lấy mẫu có trọng số Efraimidis–Spirakis), `vote.ts` (phiếu công khai, không đổi, random khi hết giờ, hòa phiếu random), `invariants.ts`.
- `Game` có tuỳ chọn `laws` (seed, catalog, chu kỳ vote, 15 s, tối đa 4, 300 lượt G-08):
  - Vote sau mỗi 5 lượt đầy đủ, dừng đồng hồ, cấm đi nước và xin hòa khi đang vote.
  - Thời hạn đếm từ lượt sau vote; hết hạn thì tính lại trạng thái ván ngay (chiếu hết, hết nước, thiếu quân).
  - Điều kiện thắng của luật (L-010); khoá lặp thế cờ có tính luật (G-07); nhật ký sự kiện luật `lawEvents`.
- CLI: luật bật mặc định (`--no-laws` để chơi cờ chuẩn, `--seed N`); lệnh `vote w|b <số>` và `laws`; hiện lựa chọn, đếm giờ vote, kết quả, luật hết hạn.
- i18n: tên + mô tả 10 luật, lỗi vote, lý do kết thúc mới (109 khoá mỗi ngôn ngữ).
- D-019 phương án A (sau nghiệm thu): luật thắng vote được công bố, có hiệu lực sau 1 lượt chờ; nước của Đen kết thúc lượt chờ phải an toàn theo luật sắp tới; luật bị huỷ nếu có hiệu lực sẽ làm thế cờ sai hoặc kết thúc ván ngay. Sự kiện mới `law_announced`, `law_cancelled`; `Game.pendingLaw`, `Game.legalUci()`. CLI hiện "sắp có hiệu lực".
### Milestone 3 — các bước đã xong
- **M3.1 (2026-12-21):**
  - Engine: `GameCommand` / `applyCommand` / `replayGame` (`core/replay.ts`) — khôi phục ván bằng cách chạy lại các lệnh đã chấp nhận (P-02). Lệnh không khớp thì ném lỗi, không bỏ qua. `gameSnapshot` (`core/snapshot.ts`) — trạng thái JSON cho client, không chứa seed.
  - Driver property test giờ ghi lệnh dạng `GameCommand` và replay bằng `replayGame` → property test cũng là test khôi phục.
  - `packages/shared` (zod 4): mã lỗi server (`API_ERROR_CODES`, đủ bản dịch VI/EN), schema REST (đăng ký, đăng nhập, tạo phòng, thể thức thời gian, mã phòng 8 ký tự không có ký tự dễ nhầm), schema payload Socket.IO (mọi object đều strict: client không gửi được thời gian hay trường lạ), kiểu `MatchState` / sự kiện server → client.
  - Giao thức: server gửi `match:state` (đủ trạng thái, `seq` tăng 1 mỗi lần, chỉ gửi các nước mới từ `movesFrom`). Client thấy `seq` nhảy cóc → `match:sync` lấy trạng thái đầy đủ. Đi nước kèm `expectedVersion` (số lệnh game đã chấp nhận). Ghi trong ARCHITECTURE §6.
- **M3.2 (2026-12-22):**
  - `docker-compose.yml` (gốc repo): service `db` = `postgres:17-alpine`, chỉ mở `127.0.0.1:5433` (P-06), mật khẩu lấy từ `.env` (`.env.example` có mẫu; `.env` không commit). Docker Desktop trên máy dev cài ở `%LOCALAPPDATA%\Programs\DockerDesktop` — nếu `docker` báo không kết nối được thì mở Docker Desktop trước.
  - `apps/server`: Fastify 5. `src/config.ts` đọc biến môi trường bằng zod. `src/db/schema.ts` (Drizzle) có 6 bảng `users`, `sessions`, `login_attempts`, `rooms`, `matches`, `match_events`; migration SQL ở `apps/server/drizzle/` (sinh bằng `npm run db:generate -w @chess/server`), tự chạy lúc server khởi động.
  - Xác thực: `POST /api/v1/auth/register|login|logout`, `GET /api/v1/me`, `GET /api/v1/csrf`, `GET /api/v1/healthz`. Argon2id (OWASP), token phiên 256 bit (DB chỉ lưu SHA-256), cookie `sid` HttpOnly + SameSite=Lax, phiên 30 ngày, logout thu hồi trên server. Khoá 15 phút sau 5 lần sai liên tiếp theo tên, 30 lần sai/15 phút theo IP. Tên không trùng (không phân biệt hoa thường). IP chỉ lưu dạng hash có salt.
  - CSRF: mọi POST phải có `Origin` thuộc `APP_ORIGINS` và header `X-CSRF-Token` bằng cookie `csrf` (double submit). Rate limit theo IP (toàn cục 300/phút, login 10/phút, đăng ký 5/10 phút). Body tối đa 16 KB. Lỗi luôn trả `{ code, params? }`.
  - Test: `apps/server/test/auth.test.ts` (17 test, Postgres thật; mỗi file test tạo DB tạm `chess_test_*` rồi xoá). Đã kiểm "test có bắt lỗi thật": tắt CSRF hoặc khoá đăng nhập thì test tương ứng đỏ.
  - Chạy thật: `npm run server` → healthz 200, đăng ký 201, `/me` 200, Origin lạ 403.
  - CI: thêm service container `postgres:17-alpine` + `TEST_DATABASE_URL`.
- **M3.3 (2026-12-22):**
  - Phòng riêng (`src/rooms/routes.ts`): `POST /rooms`, `GET /rooms/:code`, `POST /rooms/:code/join`, `GET /matches/:id` (chỉ người chơi). Mã 8 ký tự từ CSPRNG, nhập không phân biệt hoa thường; phòng mở 2 giờ; tham gia khoá dòng (`FOR UPDATE`) nên 2 người vào cùng lúc chỉ 1 người được; seed RNG sinh lúc tạo trận, không bao giờ gửi client.
  - `src/match/actor.ts` (Match Actor): mỗi trận một hàng đợi; trước mỗi lệnh chạy `checkTime` và ghi `tick` nếu thời gian đã quyết định gì đó (hết giờ, hết hạn vote, nước đầu D-018) → log luôn replay đúng; ghi `match_events` (và đóng `matches` khi hết ván) **trong transaction trước khi phát**; ghi lỗi → dựng lại từ log; `clientActionId` lặp → trả kết quả cũ; `expectedVersion` sai → `STALE_VERSION`; timer server theo `game.nextDeadline()`.
  - `src/match/manager.ts`: trận chưa có trong bộ nhớ được dựng lại từ log khi dùng lần đầu (cùng đường code với khôi phục sau restart ở M3.4).
  - `src/match/scheduler.ts`: mọi chỗ lấy giờ/đặt timer đi qua `Scheduler`; test dùng `FakeScheduler`.
  - `src/realtime/gateway.ts`: Socket.IO, xác thực cookie ở handshake, chặn Origin lạ, payload tối đa 4 KB (quá → đóng socket), zod cho mọi payload, rate limit theo socket (40 sự kiện/10 s; gấp 3 lần → ngắt), lệnh chỉ nhận cho trận socket đã `match:join`. Chủ phòng `room:watch` → nhận `room:started`.
  - Test: `rooms.test.ts` (8), `realtime.test.ts` (16, client socket.io thật + đồng hồ giả): ván đầy đủ có vote → công bố → luật có hiệu lực → đầu hàng, kiểm log replay ra đúng ván; hết giờ do timer server; nước đến sau khi hết giờ; huỷ khi không đi nước đầu; vote hết hạn → random; xin hòa/từ chối/đồng ý; client ác ý (sai lượt, quân đối phương, nước sai, payload sai/thừa trường/tự gửi thời gian, vote sai, version cũ, lặp `clientActionId`, người ngoài, payload quá lớn, spam). Đã kiểm độ nhạy: bỏ kiểm `expectedVersion` hoặc bỏ bước `tick` → 3 test đỏ.
- **M3.4 (2026-12-22):**
  - Presence: người chơi vào/ra trận (socket đầu tiên / cuối cùng của một bên) được ghi log (`presence`) và phát cho đối thủ (`players.x.connected` + notice). Vào lại trận = `match:join` → nhận trạng thái đầy đủ (vào room + gửi trạng thái nằm trong hàng đợi actor nên không bao giờ lệch thứ tự).
  - Nhiều thiết bị: thiết bị vào sau cùng điều khiển; thiết bị cũ nhận `match:control-lost`, chỉ xem, lệnh của nó trả `CONTROL_LOST`; thiết bị điều khiển đóng → quyền về thiết bị còn lại.
  - Q-08: cả hai vắng 60 s → huỷ (`abandoned`), quay lại kịp thì huỷ đếm ngược. Một người vắng → trận vẫn chạy (đồng hồ người vắng vẫn chạy).
  - Đăng xuất → server ngắt mọi socket của phiên đó.
  - Trận kết thúc được gỡ khỏi bộ nhớ sau 5 phút; mở lại thì nạp từ log.
  - Khôi phục sau restart (FR-214, P-01): server ghi heartbeat mỗi 5 s vào `system_settings` (migration `0001`). Lúc khởi động, **trước khi** ghi heartbeat mới: nạp mọi trận `active` từ log, thời gian ngừng = giờ khởi động − heartbeat cuối. Actor chạy trên "giờ trận" = giờ server − tổng thời gian ngừng/tạm dừng, nên đồng hồ, hạn vote, hạn nước đầu không bị trừ. Ngừng > 10 phút → hỏi hai người (`match:recovery-choice`), **cả hai** phải chọn tiếp tục trong 60 s, một người từ chối hoặc hết 60 s → huỷ (`recovery_declined`); thời gian hỏi cũng không bị trừ; crash lần nữa trong lúc hỏi → hỏi lại, phần đã hỏi vẫn không bị trừ. Sau restart không ai quay lại → huỷ sau 60 s. Sự kiện log mới: `presence`, `recovered`, `recovery_choice`, `recovery_resolved`, `cancelled`.
  - Tắt server: `preClose` chờ hàng đợi các actor xong rồi mới đóng WebSocket (sửa lỗi treo khi tắt và lỗi ghi vào DB đã đóng).
  - Test: `presence.test.ts` (7), `recovery.test.ts` (7, hai instance server dùng chung DB, đồng hồ giả: thời gian ngừng/hỏi không bị trừ chính xác tới ms), `restart.process.test.ts` (1, **process server thật bị SIGKILL giữa ván**, process mới khôi phục, đồng hồ không bị trừ thời gian ngừng, chơi tiếp tới hết ván). Đã kiểm độ nhạy: bỏ phần bù thời gian ngừng → 3 test đỏ.
- **M3.5 (2026-12-22):** `apps/web` — React 19 + Vite 8, router theo hash (`#/login`, `#/register`, `#/` sảnh, `#/room/CODE` chủ phòng chờ, `#/join/CODE` link mời, `#/match/ID`). Bàn cờ tự viết (Unicode, click hoặc kéo thả, phong cấp, lật bàn, nhãn cho trình đọc màn hình), đồng hồ đếm ngược từ số liệu server, khung vote (phiếu công khai), bảng luật đang/sắp có hiệu lực, danh sách nước đi, xin hòa/đầu hàng, kết quả, hộp thoại khôi phục P-01, banner mất kết nối/mất quyền điều khiển/đã khôi phục, thông báo luật. i18n dùng chung `packages/i18n` qua i18next (khoá `web.*`, VI/EN, lưu lựa chọn). ESLint cấm chữ viết thẳng trong JSX và `dangerouslySetInnerHTML` (đã kiểm luật bắt lỗi thật). `npm run web` (dev, proxy tới server :3000), `npm run build:web` (bundle 457 KB, gzip 142 KB). Test: `apps/web/test` (21 test: ghép trạng thái/seq nhảy cóc, đồng hồ, FEN, router, bàn cờ click/kéo thả/phong cấp, vote, đổi ngôn ngữ, thông báo).
- **M3.6 (2026-12-23):**
  - Docker Compose đủ 3 service: `db` (Postgres 17), `server` (`ops/server.Dockerfile`, node:24-alpine, không mở cổng ra ngoài), `web` (`ops/web.Dockerfile`: build SPA rồi `caddy:2-alpine` phục vụ ở `127.0.0.1:8080`, `ops/Caddyfile`: CSP chặt, nosniff, no-referrer, chuyển `/api` + `/socket.io` sang server). `docker compose up -d --build` → http://localhost:8080.
  - E2E Playwright (`npm run e2e`, 4 test): tự bật server thật trên DB riêng `chess_e2e` + Vite, hoặc chạy vào stack Docker với `E2E_BASE_URL=http://localhost:8080`. Dùng Edge/Chrome có sẵn (`channel`), không tải trình duyệt.
    1. Hai trình duyệt (một tiếng Anh, một tiếng Việt) đăng ký qua giao diện → tạo phòng → vào bằng link mời → 5 lượt → vote 4 luật (thấy phiếu đối thủ) → luật được công bố "có hiệu lực sau lượt 6" → lượt 6 → luật có hiệu lực → đầu hàng → cả hai thấy kết quả bằng ngôn ngữ của mình, bàn cờ khoá.
    2. Một bên mất mạng (`setOffline`): bên đó thấy banner "đang kết nối lại", đối thủ thấy thông báo mất kết nối + chấm presence xám; có mạng lại → đồng bộ lại trạng thái, đi tiếp được.
    3. Mở trận trên thiết bị thứ hai → thiết bị cũ mất quyền điều khiển, bấm "Chơi trên thiết bị này" để lấy lại.
    4. Client ác ý từ trình duyệt: người ngoài mở trận (NOT_A_PLAYER, không thấy bàn cờ), cookie phiên giả (bị chuyển tới đăng nhập, `/me` 401), POST thiếu CSRF token (403), Origin lạ (403), WebSocket từ Origin lạ kèm cookie thật (bị từ chối).
  - Danh sách client ác ý PLAN-M3 §4 → test: đi sai lượt/quân đối phương, nước sai luật, sai định dạng, gói quá lớn, đi khi đang vote, vote 2 lần/luật không có/sau hạn, lặp `clientActionId`, `expectedVersion` cũ, người ngoài gửi lệnh, spam socket, client gửi thời gian (schema strict từ chối trường thừa) → `apps/server/test/realtime.test.ts`; dò mã phòng → `rooms.test.ts`; giả cookie, CSRF → `auth.test.ts` + E2E 4; WebSocket Origin lạ → `realtime.test.ts` + E2E 4.
  - `tsx` chuyển thành dependency của server (image Docker cài `--omit=dev`).
  - Sửa test chập chờn `presence.test.ts` (race trong test, không phải lỗi server): khi người cuối cùng rời trận, helper chờ cố định 100 ms rồi mới tua đồng hồ giả; máy bận thì server xử lý disconnect sau lúc tua nên hẹn giờ huỷ không chạy. Nay chờ tới khi sự kiện `presence` đã ghi vào DB. `hookTimeout` Vitest 30 s (tạo DB thật trong `beforeAll` chậm khi cả bộ test chạy song song).
  - CI chạy thêm `npm run e2e` sau `npm run check` (Chrome có sẵn trên runner; lỗi thì tải trace lên artifact 7 ngày).
### Milestone 4 — các bước đã xong
- **M4.1 (2026-12-23):** `packages/engine/src/ai/` — `evaluate.ts` (vật chất + bảng ô tính bằng công thức, vua giữa ván/tàn cuộc, điểm cơ động đếm theo luật đang có hiệu lực cho Hard), `search.ts` (negamax alpha-beta, iterative deepening, gia hạn khi bị chiếu, quiescence, MVV-LVA + killer, giới hạn số nút để tái lập được + giới hạn thời gian tuỳ chọn; điều kiện thắng của luật và hòa lặp 3 lần được tính trong cây), `player.ts` (`chooseMove`, `chooseVote`, `acceptsDraw`, 3 mức theo PLAN-M4 A-02; nước gốc lấy đúng danh sách game cho phép, kể cả bộ lọc an toàn của Đen trước luật sắp có hiệu lực). Tốc độ ~120 nghìn nút/giây (tsx). Chạy thử: Hard thắng Easy cả khi cầm Trắng lẫn Đen (ván có luật), Medium–Medium chơi hết ván.
  - Test `test/ai.test.ts` (11): chiếu hết 1 nước (cả 3 mức), chiếu hết 2 nước, không để mất Hậu, ăn quân miễn phí, thắng bằng L-010, giới hạn nút/thời gian, tái lập theo seed, 40 nửa nước có luật chỉ đi nước hợp lệ, vote có lợi/tránh luật có hại, Easy vote ngẫu nhiên, xin hòa. Đã kiểm độ nhạy: tắt điều kiện thắng của luật trong search → test L-010 và test vote đỏ; cho vote ngẫu nhiên → test vote đỏ.
- **M4.3 (2026-12-23):** server đấu với máy.
  - Migration `0002_bot_users`: cột `users.bot_difficulty` (không đặt tên `bot_level` vì test CON-005 cấm cột chứa "level") + 3 user máy id cố định `cpu_easy/medium/hard`, mật khẩu `!` (không phải hash Argon2 hợp lệ). Đăng nhập lọc `bot_difficulty IS NULL`; tên bắt đầu bằng `cpu_` (không phân biệt hoa thường) bị từ chối khi đăng ký.
  - `POST /api/v1/ai-matches` {level, timeControl, colorPref, laws} → tạo trận `mode='ai'` và bắt đầu ngay; tối đa 3 trận đấu máy chưa xong mỗi người (`TOO_MANY_MATCHES`, có bản dịch).
  - `src/ai/service.ts` + `worker.ts`: một worker thread (tsx), dựng lại ván bằng `replayGame` từ các lệnh đã ghi rồi gọi `chooseMove/chooseVote/acceptsDraw`. Thời gian nghĩ = min(mức, thời gian còn lại / 30).
  - Actor: khi tới lượt máy / cần phiếu của máy / có lời xin hòa / câu hỏi P-01 → hỏi worker; câu trả lời quay lại qua hàng đợi và đi qua đúng `process` của người chơi (kiểm `expectedVersion`, lượt, luật — FR-235), `clientActionId = ai-<version>-<loại>` nên lặp lại không xử lý 2 lần; câu trả lời cho thế cờ đã cũ bị bỏ và hỏi lại. Câu trả lời bị từ chối = lỗi AI → thử lại sau 1 s, tối đa 3 lần. Máy luôn "có mặt" (không tính vào huỷ khi cả hai vắng), tự chọn tiếp tục sau sự cố dài. Sau restart, máy đang nghĩ dở thì nghĩ lại.
  - `MatchState.players.*.bot` = mức của máy hoặc null.
  - Test `apps/server/test/ai.test.ts` (8): user máy không đăng nhập được, cấm tên `cpu_`, cần phiên + body đúng, máy trả lời nước đi (ghi log với actor là máy), máy cầm Trắng đi trước, máy từ chối hòa khi cân bằng + vote + không bị tính vắng, giới hạn 3 trận, AI trả nước sai luật → bị từ chối, thử lại 3 lần rồi thôi, bàn cờ không đổi; restart khi máy đang nghĩ → nghĩ lại và đi. Đã kiểm độ nhạy: tính máy là "vắng" → test A-06 đỏ; bỏ gọi AI lúc trận bắt đầu → test máy cầm Trắng đỏ.
- **M4.4 (2026-12-23):** web — thẻ "Đấu với máy" ở sảnh (độ khó, thời gian, màu, bật/tắt luật) → `POST /ai-matches` → vào thẳng trận. Tên máy dịch theo ngôn ngữ ("Máy (Dễ)" / "Computer (Easy)") ở thanh người chơi, khung vote, thông báo. i18n 259 khoá. Test web +2 (form đấu máy, tên máy); E2E +1 (đấu máy từ sảnh: máy tự trả lời, đổi ngôn ngữ đổi tên máy, đầu hàng → kết quả). E2E 5/5 cả ở chế độ local và vào stack Docker (worker AI chạy được trong container).
- **M4.2 (2026-12-23):** `packages/engine/scripts/ai-match.ts` (worker threads, chế độ both|laws|plain, tái lập theo seed). Đo AI Medium tự đấu: **có luật Trắng 80,3% ± 6,8 (132 ván), không luật 61,9% ± 10,1 (88 ván)**, chênh +18,4 điểm, có ý nghĩa thống kê. Lần chạy 200+200 ván đầu tiên bị dừng vì quá giới hạn thời gian của tác vụ nền nên chia đợt (44 + 88 ván có luật, 88 ván không luật; ~3–7 phút mỗi đợt). Chi tiết và đề xuất: `docs/BALANCE.md`, D-019.
### Milestone 6 — các bước đã xong
- **M6.2 (2026-12-23):** 20 luật L-031 → L-050 (`laws/catalog/m6-b.ts`): 5 thêm nước có tấn công (G-03), 11 hạn chế, 4 điều kiện thắng. Luật thắng nay báo **lý do kết thúc riêng** (`winReason`: `deep_pawn`, `royal_march`, `queen_hunt`, `bare_king`; L-010 giữ `king_of_the_hill`), có bản dịch vi/en. Xung đột mới: L-001 ↔ L-046; L-047 ↔ L-009/L-012/L-016/L-035. Catalog đủ **50 luật**: 20 thường, 17 mạnh, 8 hiếm, 5 rất hiếm; bảng xác suất xuất hiện mới trong LAWS.md (mô phỏng bằng hàm chọn thật). `laws-m6.test.ts` 81 test. **Property test đầy đủ (`npm run test:property`): 10.000 ván vote (3.260.142 nước) + 10.000 ván tổ hợp tối đa 4 luật (2.944.335 nước): 0 vi phạm bất biến, mọi ván kết thúc, 1.000/1.000 replay khớp mỗi chế độ, cả 50 luật đều được kích hoạt.** Sửa race trong `presence.test.ts` (test thấy sự kiện trong DB trước khi actor đặt hẹn giờ bỏ trận → giờ chờ hàng đợi actor chạy xong).
- **M6.1 (2026-12-23):** engine **0.3.0**. E-02: `LawOptions.catalogIds` (dữ liệu thuần, gửi được sang worker AI); trận mới lưu `law_config.catalogIds` = toàn bộ catalog lúc tạo; trận cũ (không có trường này) dùng `LEGACY_LAW_IDS` = L-001 → L-010, nên replay/khôi phục trận cũ không đổi. 20 luật L-011 → L-030 (`laws/catalog/m6-a.ts`, helper `kit.ts`: `leaps`, `captureLeaps`, `forbid`, `protect`) — 8 luật thêm nước (4 có thêm tấn công theo G-03), 12 luật hạn chế. Cờ thiếu quân mới `bishopsAsMajor` (dùng ở L-037). Xung đột mới: L-003 ↔ L-027, L-010 ↔ L-028. Đặc tả trong `docs/LAWS.md` mục "Bộ luật M6" (đủ các trường SPEC §11), i18n vi/en. Test `laws-m6.test.ts` (48 test, helper `ucis` báo lỗi nếu ván đã kết thúc để không có khẳng định rỗng); test cũ phụ thuộc vào 10 luật gốc (xác suất trong LAWS.md, pool, CLI theo seed) nay ghim `LEGACY_LAW_IDS`; property test 500 ván vote: cả 30 luật đều được kích hoạt, 0 vi phạm. Test server: trận mới ghim catalog, trận cũ dùng 10 luật, options clone được.

- **D-021 C (2026-12-23), engine 0.4.0:** G-05d trong LAWS.md: luật nào cho Trắng một nước ăn quân lời hơn trước (trao đổi tĩnh: quân bị ăn − quân đi ăn nếu bị ăn lại ngay) thì không được đưa vào vote. Bật bằng `LawOptions.balanceFilter` (mặc định tắt); trận mới lưu `law_config.balanceFilter = true`, trận cũ giữ nguyên chuỗi luật và replay. Test: `bestCaptureGain`, bộ lọc, mặc định tắt, nối dây tới `Game` (đột biến bỏ dòng truyền cờ bị test bắt).
- **D-021 B (2026-12-23), engine 0.5.0:** G-05e: luật thắng vote lần chẵn có hiệu lực sau nước Trắng (Đen đi đầu dưới luật đó), đếm lượt và hết hạn sau nước Trắng nên vẫn đủ số lượt. Bật bằng `alternateFirstMover` (mặc định tắt; trận mới bật). Web hiển thị thời điểm có hiệu lực mới. Đo lại (số thật, `docs/BALANCE.md`): C + B → Trắng 49,2% (10 luật) / 48,5% (50 luật); chỉ C → 75,8% / 76,5%; không chỉnh 80,3% (tái lập đúng lần đo đầu) / 82,2%.
- **M6.3 (2026-12-23):** bạn bè, lời mời kết bạn, chặn, mời vào phòng, thông báo realtime (E-04, E-05, E-07). Bảng mới `friendships` (một dòng mỗi cặp), `friend_requests`, `blocks`, `security_events` (migration 0004). API: `GET /users/search?q=` (tiền tố, tối đa 10, ẩn bản thân/máy/tài khoản xoá/người có quan hệ chặn, ký tự `_ %` là chữ thường), `GET /friends` (bạn + chấm online theo socket, lời mời đến/đi chưa hết hạn), `POST /friends/requests` (gửi lại cho người đã mời mình = chấp nhận), `POST /friends/requests/:id/respond`, `DELETE /friends/requests/:id`, `DELETE /friends/:username`, `POST /friends/:username/invite` (chỉ bạn bè, chỉ phòng mở của mình), `GET/POST /blocks`, `DELETE /blocks/:username`. Giới hạn 200 bạn, 50 lời mời chờ, hết hạn 30 ngày. Chặn: huỷ kết bạn + lời mời, ẩn profile/lịch sử/tìm kiếm/replay hai chiều (404), không vào được phòng của nhau (404 ROOM_NOT_FOUND), không báo cho người bị chặn, ghi `security_events`; bỏ chặn không khôi phục kết bạn. Profile có thêm `relation`. Xoá tài khoản xoá luôn bạn bè/lời mời/chặn. Sự kiện socket `notify` gửi tới phòng `user:<id>`. `social.test.ts` 10 test (đột biến bỏ kiểm tra chặn ở profile và phòng đều bị bắt).

- **M6.4 (2026-12-23):** matchmaking ngẫu nhiên (E-03), hàng chờ trong bộ nhớ, gắn với socket. Socket `queue:join {preset, laws}` (preset = chỉ số trong TIME_PRESETS), `queue:leave`; server gửi `queue:matched {matchId}` cho cả hai. Độ gần = chênh log₂(1 + số trận với người đã xong) + 2 × chênh tỉ lệ điểm (huỷ không tính; chưa có trận = 0,5). Ngưỡng 0,5, +0,5 mỗi 10 s, sau 60 s ghép bất kỳ ai cùng lựa chọn; người chờ lâu nhất chọn trước, chọn ngẫu nhiên trong ứng viên đủ gần. Không bao giờ ghép hai người có quan hệ chặn (kiểm cả lúc tạo trận). Có trận với người chưa xong → `ALREADY_IN_MATCH`. Ngắt socket/đăng xuất → rời hàng chờ. Trận tạo ra: `mode = 'random'`, màu ngẫu nhiên, luật ghim catalog + bộ lọc D-021. `matchmaking.test.ts` 8 test.

- **M6.5 (2026-12-23):** chat (E-06). Bảng `messages` (nhắn riêng: `match_id` null; trong trận: giữa 2 người chơi) và `message_edits` (lịch sử sửa, nội bộ). API: `POST /chat/messages` (`{to}` = bạn bè, hoặc `{matchId}` = đối thủ là người, không có quan hệ chặn; không chat với máy), `PATCH /chat/messages/:id` (sửa trong 15 phút), `POST /chat/messages/:id/recall` (thu hồi trong 2 phút; nội dung ẩn với người dùng, giữ nội bộ), `GET /chat/direct/:username?before=` và `GET /chat/match/:matchId?before=` (trang 50 tin, mở = đã nhận), `POST /chat/direct/:username/read` (đã đọc), `GET /chat/unread`. Socket: `chat:message`, `chat:update` (gửi cho cả hai người), `chat:typing` (chỉ chuyển tiếp, không lưu). Văn bản 1–500 ký tự, bỏ ký tự điều khiển, emoji Unicode; **chưa gửi ảnh** (E-06). Giới hạn 5 tin / 5 giây mỗi người (trong bộ nhớ). Người bị chặn: 404 cả đọc lẫn gửi. `chat.test.ts` 6 test (đột biến bỏ giới hạn tốc độ / bỏ hạn thu hồi đều bị bắt).

- **M6.6 (2026-12-23):** web. Trang **Bạn bè** `#/friends` (tìm người chơi, lời mời đến/đi, chấp nhận/từ chối/huỷ, danh sách bạn có chấm online và số tin chưa đọc, huỷ kết bạn, chặn có xác nhận, danh sách đã chặn + bỏ chặn; tự tải lại khi có thông báo). Trang **Chat** `#/chat/NAME` và **chat trong trận** (chỉ khi đối thủ là người) dùng chung `ChatBox`: tải lịch sử, xem tin cũ hơn, realtime, đang gõ, sửa (15 phút)/thu hồi (2 phút), trạng thái Đã gửi/Đã nhận/Đã đọc. **Đối thủ ngẫu nhiên** trong sảnh (`QueuePanel`: chọn thời gian + luật, đếm giây chờ, dừng tìm, tự vào lại hàng chờ khi kết nối lại, chuyển vào trận khi được ghép). **Profile** có nút Kết bạn/Chấp nhận/Nhắn tin/Chặn theo `relation`. **Phòng chờ** có mục mời bạn bè. **Thông báo** (toast có link) cho lời mời kết bạn, chấp nhận, mời vào phòng, tin nhắn mới; socket mở suốt khi đăng nhập để bạn bè thấy online. i18n vi/en (531 khoá mỗi ngôn ngữ). `social.test.tsx` 11 test (socket giả; đột biến bỏ lọc hội thoại bị bắt). `vite build` OK.

- **M6.7 (2026-12-23):** E2E mới trong `resilience.spec.ts` (tái dùng tài khoản vì giới hạn 5 đăng ký/10 phút/IP): kết bạn qua tìm kiếm + thông báo, chấp nhận, chấm online, nhắn riêng (thông báo, đã đọc), đối thủ ngẫu nhiên (hai người vào cùng trận; chờ tới ~30 s vì chênh tỉ lệ điểm, đúng E-03), chat trong trận, chặn từ profile (không tìm thấy nhau, profile 404). **`npm run e2e` 6/6 pass** (local). RTM cập nhật FR-206/207/208, FR-400–402, FR-420/422/423, FR-430–433. README thêm tính năng M6.

### Milestone 5 — các bước đã xong
- **M5.1 (2026-12-23):** migration `0003_accounts` (`users.avatar`, `users.history_visibility` mặc định `private`, bảng `recovery_codes` lưu SHA-256). Đăng ký trả về 10 mã khôi phục dạng `XXXXX-XXXXX` (hiện 1 lần). `POST /auth/recover` (username + mã + mật khẩu mới; chung bộ khoá/giới hạn với đăng nhập; thành công thu hồi mọi phiên và mở phiên mới). `/account/password` (cần mật khẩu cũ, thu hồi phiên khác), `GET /account/sessions`, `DELETE /account/sessions/:id` (chỉ phiên của mình), `POST /account/sessions/revoke-others`, `GET/POST /account/recovery-codes` (tạo lại cần mật khẩu), `GET/PATCH /account/settings` (avatar trong thư viện 12 mẫu, quyền xem lịch sử), `GET /account/export` (JSON, không có hash/mật khẩu), `POST /account/delete` (cần mật khẩu, ẩn danh hoá `deleted_<hex>`, xoá mã, thu hồi phiên, tên được giải phóng). Test `account.test.ts` (9). Kiểm độ nhạy: cho dùng lại mã đã dùng → test đỏ.
- **M5.2 (2026-12-23):** `GET /users/:username` (cần đăng nhập; username không phân biệt hoa thường; máy, tài khoản đã xoá, không tồn tại → 404; thắng/thua/hòa tách "với người"/"với máy", trận huỷ không tính). `GET /users/:username/matches?page=` (20 trận/trang, mới nhất trước, gồm cả trận huỷ; chỉ chủ tài khoản, hoặc mọi người nếu đặt "Mọi người", ngược lại 403). `GET /matches/:id/replay`: dựng lại trên server bằng engine từ log — từng nước kèm luật đang hiệu lực / luật đã công bố sau nước đó, thời gian nghĩ, mốc thời gian; toàn bộ sự kiện luật (kể cả phiếu của từng bên); sự kiện xin hòa/từ chối/đầu hàng/huỷ; thống kê (số nước, thời lượng, tổng thời gian nghĩ mỗi bên, quân bị ăn, luật đã dùng). Không gửi seed. Trận đang chơi → 409 `MATCH_NOT_FINISHED` (mã lỗi mới, có vi/en); người ngoài chỉ xem được khi một người chơi đặt lịch sử công khai, ngược lại 404. Test `profile.test.ts` (6). Kiểm độ nhạy: bỏ kiểm quyền replay; đếm cả trận huỷ; bỏ luật đang hiệu lực trong replay → đều đỏ.
- **M5.3 (2026-12-23):** web — sau khi đăng ký hiện 10 mã khôi phục (sao chép, "Tôi đã lưu lại" mới vào sảnh); trang "Quên mật khẩu" (`#/recover`); trang Cài đặt (`#/settings`: avatar 12 mẫu, quyền xem lịch sử, đổi mật khẩu, thiết bị đang đăng nhập + đăng xuất từng/tất cả thiết bị khác, số mã còn lại + tạo mã mới, tải dữ liệu JSON, xoá tài khoản); trang Profile (`#/profile/<tên>`: avatar, thắng/thua/hòa với người / với máy, bảng lịch sử phân trang, lịch sử riêng tư thì báo); trang Replay (`#/replay/<id>`: về đầu/lùi/chạy-dừng/tới/về cuối, phím ←/→/Home/End, tốc độ 0,5–4×, thanh trượt, bấm nước trong danh sách, timeline vote/luật bấm để nhảy, bảng luật theo từng nước, thống kê sau trận). Header có link Hồ sơ/Cài đặt; trận kết thúc có link "Xem lại trận". i18n 371 khoá. Test web +11 (`account.test.tsx`) + router. Kiểm độ nhạy: bỏ sắp xếp timeline; bỏ tốc độ phát → đều đỏ.
- **M5.4 (2026-12-23):** E2E `game.spec.ts` mở rộng (không đăng ký thêm tài khoản vì giới hạn 5 lần/IP): đăng ký qua UI nhận 10 mã khôi phục → chơi xong → "Xem lại trận" (timeline có phiếu của cả hai bên, đầu hàng, thống kê; tua về đầu, tới 1 nước) → Hồ sơ (1 thua với người, lịch sử có đối thủ) → Bob (tiếng Việt) thấy lịch sử của Alice riêng tư → Alice đặt "Mọi người" + đổi avatar trong Cài đặt → Bob thấy lịch sử và avatar → Alice đăng xuất, đặt lại mật khẩu bằng mã khôi phục. Thêm test server: thu hồi phiên ngắt socket ngay (FR-306; kiểm độ nhạy: bỏ `onLogout` → đỏ). README có mục tính năng; RTM cập nhật các dòng M5 (FR-303/304/306/307/310/311/312/603–606). **Lưu ý:** RTM các dòng M3/M4 chưa được cập nhật trạng thái (chỉ STATUS ghi), để dịp rà tài liệu.
- Property test: `packages/engine/scripts/random-match.ts` (một ván ngẫu nhiên có vote thật + kiểm bất biến + replay), `law-property.ts` (chạy song song nhiều worker).

## Kết quả test gần nhất (đã chạy thật)
- **Nghiệm thu cuối M7 (2026-12-23):** `npm run check` xanh, **40 file, 532 test pass**; `npm run e2e` **7/7 pass** (Edge, server + DB `chess_e2e` thật); `vite build` OK.
- Sau M7.6 (2026-12-23): `npm run check` xanh, **40 file, 531 test pass**; `vite build` OK.
- Sau M7.5 (2026-12-23): `npm run check` xanh, **39 file, 522 test pass**.
- Sau M7.4 (2026-12-23): `npm run check` xanh, **37 file, 516 test pass**.
- Sau M7.3 (2026-12-23): `npm run check` xanh, **35 file, 508 test pass**.
- Sau M7.2 (2026-12-23): `npm run check` xanh, **34 file, 502 test pass**.
- Sau M7.1 (2026-12-23): `npm run check` xanh, **33 file, 493 test pass**.
- Sau M6.6 (2026-12-23): `npm run check` xanh, **32 file, 485 test pass**; `vite build` OK.
- Sau M6.5 (2026-12-23): `npm run check` xanh, **31 file, 474 test pass**.
- Sau M6.4 (2026-12-23): `npm run check` xanh, **30 file, 466 test pass**.
- Sau M6.3 (2026-12-23): `npm run check` xanh, **29 file, 458 test pass**.
- Sau D-021 C (2026-12-23): `npm run check` xanh, 28 file, 448 test pass.
- Sau M6.2 (2026-12-23): `npm run check` xanh, **28 file, 444 test pass** (lần đầu `presence.test.ts` đỏ do race của test, đã sửa, chạy lại 3 lần riêng + check đều xanh).
- Sau M6.1 (2026-12-23): `npm run check` xanh, **28 file, 411 test pass**.
- Sau M5.4 (2026-12-23): `npm run check` xanh, **27 file, 361 test pass** (lần chạy đầu `restart.process.test.ts` đỏ vì điều kiện tiền đề thời gian: server mới khởi động nhanh nên tổng thời gian sập 7,9 s < 8 s; đã cho chờ 8,5 s thay vì 6 s, giữ nguyên các khẳng định); `npm run e2e` **5/5** local và **5/5** vào stack Docker (build lại image).
- Sau M5.3 (2026-12-23): 27 file, 360 test pass.
- Sau M5.2: 26 file, 349 test pass.
- Sau M5.1 (2026-12-23): 25 file, 343 test pass.
- Sau M4.4: 24 file, 334 test pass; `npm run e2e` **5/5** (local) và **5/5** vào stack Docker.
- Sau M4.3: 24 file, 332 test pass.
- Sau M4.1 (2026-12-23): 23 file, 324 test pass.

### Sau M3.6
- Ngày: 2026-12-23, máy dev Windows 11, Node v24.22.1, Vitest 5.1.2, Playwright 1.66.1 + Edge.
- `npm run check` chạy 2 lần liên tiếp sau khi sửa test chập chờn: đều xanh, **22 file, 313 test pass**.
- `npm run e2e` (server + Vite tự bật): **4/4 pass** (2 lần, ~1,7 phút; test mất mạng ~48 s vì chờ server phát hiện).
- `E2E_BASE_URL=http://localhost:8080 npm run e2e` vào stack `docker compose` (Caddy + CSP + server + Postgres trong container): **4/4 pass**.
- Trước đó (sau M3.5):
- `npm run check`: typecheck OK · ESLint OK · Prettier OK · i18n OK (2 ngôn ngữ × 134 khoá) · i18n 251 khoá · **22 file test, 313 test pass, 0 fail** (cần Postgres đang chạy: `docker compose up -d db`). Test server (56) chạy thêm 2 lần liên tiếp đều xanh.
  - M3.2 thêm `apps/server/test/auth.test.ts` (17 test: migration, không có cột rating, healthz, 404, JSON hỏng, body quá lớn, CSRF, đăng ký, cookie HttpOnly, hash Argon2id, tên trùng khác hoa thường, body sai, phiên giả, logout thu hồi, phiên hết hạn 30 ngày, rate limit đăng ký, đăng nhập đổi token, sai mật khẩu = không có user, khoá tài khoản 15 phút, log không chứa mật khẩu/token).
  - M3.1 thêm `replay.test.ts` (9 test: khôi phục ván có đồng hồ, xin hòa, đầu hàng, hết giờ, vote hết hạn, mọi tiền tố của ván có luật; log sai → lỗi; snapshot không lộ seed) và `shared.test.ts` (9 test schema + mã lỗi có bản dịch).
  - Perft 7 vị trí chuẩn và đối chiếu 100 ván với chess.js vẫn khớp hoàn toàn.
  - `laws.test.ts` (58 test): mỗi luật 4–6 test theo LAWS.md, G-05b/c, G-07, G-09, tổ hợp.
  - `votes.test.ts` (22 test): lịch vote, đồng hồ dừng khi vote, phiếu sai/trùng, hòa phiếu, hết giờ → random, timer trễ không mất giờ, công bố → có hiệu lực sau 1 lượt, nước chờ của Đen phải an toàn, huỷ luật làm kết thúc ván, `announceRounds: 0`, thời hạn đúng số lượt, tối đa 4, không có ứng viên, G-08, làm mới pool, phân phối trọng số.
  - `property.test.ts`: 500 ván chế độ vote + 500 ván chế độ combo.
- `npm run test:property`:
  - **Chế độ vote:** 10.000 ván, 3.409.912 nước đi. 0 vi phạm bất biến, mọi ván kết thúc, 1.000/1.000 khôi phục bằng `replayGame` khớp. 127 s.
  - **Chế độ combo:** 10.000 ván, 3.295.165 nước đi, tối đa 4 luật cùng lúc. 0 vi phạm, 1.000/1.000 khôi phục khớp. 128 s.
- Đo thêm (2.000 ván chế độ vote): 40.911 luật được công bố, 27 bị huỷ lúc sắp có hiệu lực (0,07%, đều vì làm ván kết thúc ngay).
- Chạy tay: CLI tiếng Việt, 5 lượt → màn hình vote 4 luật → hai bên vote → luật có hiệu lực → lệnh `laws` hiện đúng luật và số lượt còn lại.

## Đang làm
- Không có. M3 → M7 đã xong; chờ chủ dự án nghiệm thu.

## Câu hỏi mở
- **Q-19 (2026-12-23) — PLAN-M7 F-01 → F-14 tự duyệt** theo chỉ thị chạy tự động. Chủ dự án xem lại khi tiện, đặc biệt: F-10 quyền riêng tư mặc định của phòng = bạn bè, trễ 30 s, không chat cho người xem; F-11 phân tích bằng search tự viết (chưa Stockfish), chưa chia sẻ công khai; F-13 không tải backup qua web; F-14 các phần **không làm** ở M7: giải đấu, phần thưởng trang trí, hướng dẫn tương tác, góp ý, Web Push, API AI ngoài, ảnh trong chat.
- **Q-20 (2026-12-23) — M7.2 tự chọn:** người bị khoá đang trong trận thì trận vẫn chạy (đồng hồ hết thì thua) — không tự xử thua; cảnh cáo cũng kháng nghị được; khi bị tạm khoá/khoá, người đó không bị gỡ khỏi bạn bè.
- **Q-21 (2026-12-23) — M7.3 tự chọn:** người xem hỏi trạng thái qua REST mỗi 2 s thay vì socket (độ trễ 30 s nên không cần realtime, đơn giản và chịu lỗi tốt hơn); danh sách người xem nằm trong bộ nhớ server (như hàng chờ); trận tạo trước M7 coi là riêng tư.
- **Q-22 (2026-12-23) — M7.4 tự chọn:** ngưỡng nhãn và công thức điểm 0–100 là tự đặt (chưa hiệu chỉnh với người chơi thật); Deep mất ~2 s/nước nên ván dài có thể vài phút; ván kết thúc do huỷ không phân tích.
- Q-09 (xử thắng khi đối thủ vắng lâu) — hoãn.
- **PLAN-M4 A-01 → A-08 (2026-12-23): tự chọn phương án an toàn, đơn giản nhất** theo chỉ thị chạy tự động ("gặp câu hỏi cần chủ dự án quyết: chọn phương án an toàn và đơn giản nhất, ghi vào STATUS"). Chủ dự án xem lại khi tiện: A-01 chỉ dùng search tự viết (chưa Stockfish); A-02 tham số 3 mức; A-03 AI chạy trong worker thread của server; A-04 3 user hệ thống `cpu_easy/medium/hard` không đăng nhập được, cấm đăng ký tên `cpu_*`; A-05 trận đấu máy bắt đầu ngay, máy nghĩ tối đa 0,3/1/3 s; A-06 máy luôn "có mặt", người bỏ đi thì hết giờ thua; A-07 máy nhận hòa khi kém ≥ 2 tốt, không tự xin hòa; A-08 không ELO/XP.
- **Q-18 (2026-12-23) — Cân bằng Trắng/Đen khi có luật (D-019, `docs/BALANCE.md`).** Đo AI tự đấu cho thấy luật làm lợi thế Trắng tăng ~18 điểm. Đổi luật chơi là quyết định thiết kế nên **chưa đổi gì** (phương án an toàn). Đề xuất: C kèm A (không đưa ra vote luật cho Trắng nước ăn quân mới có lợi), hoặc B (luân phiên bên đi đầu dưới luật mới). **ĐÃ QUYẾT 2026-12-23: C kèm A, xem D-021. ĐÃ CÀI C + B (C một mình chưa đủ: 76,5%); đo lại: Trắng 48,5% (50 luật) — dưới 65%, đóng.**
- **PLAN-M5 C-01 → C-09 (2026-12-23): tự chọn phương án an toàn, đơn giản nhất.** Đáng chú ý: chưa cho upload avatar (cần kiểm duyệt, Q-14) — chỉ thư viện 12 mẫu; lịch sử trận/replay mặc định "chỉ mình tôi"; chưa có email (chưa có SMTP); xoá tài khoản = ẩn danh hoá, không hoàn tác.
- **PLAN-M6 E-01 → E-07 (2026-12-23): tự chọn phương án an toàn, đơn giản nhất.** Đáng chú ý: **40 luật mới L-011 → L-050 là thiết kế luật chơi, tự cài nhưng chờ duyệt** (luật bị bác thì gỡ khỏi catalog; trận cũ vẫn xem lại được nhờ E-02); chat chỉ văn bản + emoji, **chưa gửi ảnh** (cần lưu file + kiểm duyệt); hàng chờ matchmaking nằm trong bộ nhớ server; mốc sửa/thu hồi tin nhắn 15 phút / 2 phút (Admin chỉnh ở M7).
- M3, M4 chưa được chủ dự án nghiệm thu; M5 vẫn làm tiếp theo chỉ thị chạy tự động. Nếu nghiệm thu M3 phát hiện lỗi, sửa trước khi làm tiếp.

## Việc tiếp theo
1. Chủ dự án nghiệm thu M3 → M7 (README: chạy Docker, tạo Admin bằng CLI) và quyết Câu hỏi mở (Q-19 → Q-22, 40 luật mới, PLAN-M7 F-14: giải đấu, phần thưởng trang trí, hướng dẫn tương tác, góp ý, Web Push, ảnh trong chat, Stockfish, chia sẻ phân tích).
2. Rà lại các dòng RTM của M3–M4 còn ghi "Chưa làm" (đối chiếu từng test trước khi đổi trạng thái).
3. Chọn hosting miễn phí và nơi lưu bản sao lưu ngoài máy (cần chủ dự án quyết; không tự tạo tài khoản); đặt lịch `npm run db:backup` hằng ngày.
4. Hiệu chỉnh ngưỡng nhãn phân tích với ván thật (Q-22).


## Milestone
| # | Nội dung | Trạng thái |
|---|----------|------------|
| 0 | SRS, RTM, kiến trúc | Đã duyệt |
| 1 | Engine cờ vua chuẩn + test | Đã nghiệm thu (2026-12-21) |
| 2 | Special Law Engine (5–10 luật), vote, thời hạn, tối đa 4 luật | Đã nghiệm thu (2026-12-21); D-019 A đã cài |
| 3 | Chơi online realtime, phòng riêng, đồng hồ, reconnect | Code xong M3.1–M3.6, chờ nghiệm thu |
| 4 | AI đối thủ (Easy/Medium/Hard) | Code xong M4.1–M4.4, chờ nghiệm thu; Q-18 đã quyết (D-021), chưa cài |
| 5 | Tài khoản, profile, lịch sử, replay | Code xong M5.1–M5.4, chờ nghiệm thu |
| 6 | Đủ 50 luật, matchmaking, bạn bè, chat | Chưa bắt đầu |
| 7 | Admin, phân tích sau trận, spectator, phần còn lại | Chưa bắt đầu |

## Ghi chú kỹ thuật
- Trong Vitest, engine chạy chậm hơn ~10 lần so với Node thường (Vitest biến mỗi lời gọi giữa các module thành truy cập getter). Đã đo: perft vị trí 6 độ sâu 4 mất 10,5 s trong Vitest so với 1,5 s với tsx. Vì vậy perft độ sâu ≥ 4 chạy trong một process Node con (`packages/engine/scripts/perft-batch.ts`), còn kết quả vẫn được kiểm trong test. Code sản phẩm không bị ảnh hưởng.
- chess.js rất chậm khi lấy nước đi dạng verbose (120 s cho 23.713 thế cờ), nên test đối chiếu dùng danh sách SAN thường của chess.js.
- Script postinstall của esbuild (phụ thuộc của tsx, drizzle-kit) đang bị npm chặn; không cần thiết, tsx và drizzle-kit vẫn chạy.
- `npm audit`: 4 cảnh báo *moderate* đều từ esbuild cũ trong drizzle-kit (chỉ là công cụ dev, không chạy trong sản phẩm). Xem DEPENDENCIES.md.
- Server chạy bằng tsx (chưa build ra JS); khởi động mất khoảng 6–10 s trên máy dev.
- Prettier không định dạng file Markdown (để giữ nguyên tài liệu viết tay).
- Property test luật chạy bằng worker threads ngoài Vitest (`scripts/law-property.ts`); `npm test` chạy 2×500 ván, `npm run test:property` chạy 2×10.000 ván (~3,5 phút).
- Luật không có trạng thái riêng (cả 10 luật), nên khoá lặp thế cờ chỉ cần thêm danh sách ID luật đang hoạt động.

## Môi trường máy dev
Node v24.22.1, npm 11.19.1, Docker 29.9.2, Git 2.56.

## Repo và CI
- Remote: GitHub `thinhvox/Chess-Mayhem` (private), nhánh `main`. Push sau mỗi milestone.
- GitHub Actions `.github/workflows/ci.yml`: `npm ci` + `npm run check` + `npm run e2e` (Node 24, Ubuntu) cho mỗi push lên `main` và mỗi pull request.
- Property test lớn (`npm run test:property`) chỉ chạy khi bấm tay: Actions → CI → Run workflow → tick "property". Lý do: tiết kiệm phút miễn phí (repo private trên gói Free có 2.000 phút/tháng).

## Bổ sung giao diện (2026-12-23)
- Quân cờ trượt khi đi, hiệu ứng khi ăn quân (`board/motion.ts` so sánh hai thế cờ nên đúng cả nhập thành, bắt tốt qua đường và quân bị luật xoá). Tắt khi máy bật "giảm chuyển động".
- 5 màu bàn cờ, 3 kiểu quân, lưu theo tài khoản (migration `0010_appearance`).
- Hướng dẫn 15 bước `#/tutorial`, dùng engine thật để kiểm nước đi. CHƯA có phần Admin sửa bài hướng dẫn (SPEC §68, FR-731).
- Đấu lại `POST /matches/:id/rematch`: hai bên phải đồng ý, đổi màu quân, giữ thời gian/luật/quyền xem; lời mời nằm trong bộ nhớ server, hết hạn sau 5 phút. Với máy thì bắt đầu ngay.
- Nhạc nền ở sảnh, phòng chờ, trang đăng nhập; tự tổng hợp bằng Web Audio. Cài đặt âm thanh và nhạc lưu trên trình duyệt, CHƯA lưu theo tài khoản (SPEC §67).

## Bug đã biết
- Chưa có bug mở. Bug tìm thấy và đã sửa trong M2: sự kiện `law_expired` ghi `ply` lệch 1; CLI in trạng thái 2 lần khi luật hết hạn.

## Hạn chế đã biết (không phải bug)
- Khi một người mất mạng hẳn (không đóng kết nối), server cần tới ~45 s mới biết (chu kỳ ping mặc định của Socket.IO 25 s + 20 s), nên đối thủ thấy thông báo "mất kết nối" trễ chừng đó. Đóng tab thì báo ngay. Có thể giảm `pingInterval` nếu cần.
- Bản build web có source map và Caddy phục vụ cả file `.map` (lộ mã nguồn giao diện, không lộ bí mật). Có thể tắt khi lên hosting.
- E2E vào stack Docker tạo tài khoản thử trong DB của stack; đăng ký giới hạn 5 lần / 10 phút mỗi IP nên không chạy lại liền được.
- `npx playwright install chromium` bị treo ở 0 byte trên máy dev (curl tải cùng file được, ~285 KB/s) nên E2E dùng Edge có sẵn; đặt `E2E_CHANNEL=chromium` nếu muốn dùng Chromium của Playwright.
- Heartbeat mỗi 5 s ⇒ thời gian ngừng đo sai tối đa ~5 s (có lợi cho người đang tới lượt). Một process server duy nhất (đã duyệt).
- Phiên hết hạn hoặc bị thu hồi từ chỗ khác (không phải logout của chính phiên đó) không ngắt socket đang mở; socket chỉ được xác thực lúc kết nối.
- Test đối xứng màu (FR-117) mới làm một phần: một số test luật cho Đen + property test cả hai màu; chưa có test "gương" cho từng luật.
- Lợi thế của Trắng khi luật bắt đầu: đã giảm bằng D-019 A, nhưng chưa đo được bằng số; đo ở M4 bằng AI tự đấu.
- Ở chế độ vote, tối đa chỉ có 2 luật cùng lúc, vì thời hạn 3–6 lượt còn vote mỗi 5 lượt. Trường hợp 3–4 luật cùng lúc mới được thử ở chế độ combo và unit test.
