# RTM — Requirements Traceability Matrix

Phiên bản: 1.0 · Ngày: 2026-12-21 · Nguồn yêu cầu: `docs/SRS.md` (221 yêu cầu)

Mỗi yêu cầu trong SRS nối tới module, API, bảng dữ liệu, task và test.

> **Lưu ý (2026-12-23):** các dòng M6 và M7 đã cập nhật theo test thật. Nhiều dòng M3–M4 vẫn ghi "Chưa làm" dù tính năng đã có test (xem `docs/STATUS.md` mục Đã xong) — cần rà lại từng dòng, chưa làm để tránh ghi trạng thái khi chưa đối chiếu test.
Module, API, bảng và tên test hiện là **dự kiến** theo kiến trúc đề xuất (`docs/ARCHITECTURE.md`, chưa duyệt). Khi code thật, cột Test sẽ ghi đường dẫn file test có thật và cột Trạng thái chỉ đổi khi có bằng chứng.

## Viết tắt
| Viết tắt | Đường dẫn dự kiến |
|----------|-------------------|
| `eng/core` | `packages/engine/src/core` — bàn cờ, sinh nước, luật chuẩn, FEN/SAN |
| `eng/laws` | `packages/engine/src/laws` — registry luật, hiệu ứng, resolver, chọn luật, vote, thời hạn |
| `eng/ai` | `packages/engine/src/ai` — search, đánh giá, chiến lược vote |
| `shared` | `packages/shared` — schema protocol (zod), kiểu dữ liệu, mã lỗi |
| `i18n` | `packages/i18n` — từ điển VI/EN, kiểm tra thiếu khoá |
| `srv/<x>` | `apps/server/src/modules/<x>` |
| `rt` | `apps/server/src/realtime` — gateway WebSocket |
| `wrk/<x>` | `apps/worker/src/jobs/<x>` — job nền |
| `web/<x>` | `apps/web/src/features/<x>` |
| `ops/` | `ops/` — Docker Compose, script backup, cấu hình Caddy |
| WS `a:b` | sự kiện WebSocket |
| T:u / T:i / T:e | test unit / integration / E2E (Playwright) |

## Trạng thái dùng
Chưa làm / UI xong / Frontend logic / Backend / DB tích hợp / Realtime / Test tự động pass / Test tay / Đã deploy / Đã nghiệm thu

---

## Ràng buộc
| Req ID | Module | API / Event | Bảng DB | Task / Milestone | Test | Trạng thái |
|--------|--------|-------------|---------|------------------|------|------------|
| CON-001 | toàn hệ thống, `ops/` | — | — | M0 chọn stack; mọi M kiểm tra | Review `DEPENDENCIES.md` mỗi M | Chưa làm |
| CON-002 | quy trình | — | — | Mọi M | Review | Chưa làm |
| CON-003 | `ops/`, adapter storage/email | — | — | M3 Docker Compose; M5 export | T:i restore dump vào DB trống | Chưa làm |
| CON-004 | `eng/ai`, `srv/analysis` | — | — | M4 | T:i chạy trận khi tắt mọi API ngoài | Chưa làm |
| CON-005 | `srv/users`, `srv/matchmaking` | — | — | Mọi M | Review schema: không có cột rating/xp/level | Chưa làm |
| CON-006 | `srv/cosmetics` | — | — | M7 | Review | Chưa làm |
| CON-007 | quy trình | — | — | Mọi M | `STATUS.md` | Chưa làm |
| CON-008 | quy trình | — | — | Mọi M | `STATUS.md` ghi lệnh test + kết quả thật | Chưa làm |
| CON-009 | quy trình | — | — | Mọi M | SRS "Mâu thuẫn" | Chưa làm |
| CON-010 | `docs/ARCHITECTURE.md` | — | — | M0 | Review | Đang làm |
| CON-011 | `docs/DEPENDENCIES.md`, adapter | — | — | M1 tạo, cập nhật mọi M | docs/DEPENDENCIES.md | Một phần (M1) |
| CON-012 | `srv/auth`, `srv/admin` | — | `users` | M5, M7 | Review + T:i không có tài khoản seed ở prod | Chưa làm |

## 1. Chơi cờ chuẩn
| Req ID | Module | API / Event | Bảng DB | Task / Milestone | Test | Trạng thái |
|--------|--------|-------------|---------|------------------|------|------------|
| FR-001 | `eng/core/board`, `eng/core/fen` | — | — | M1 | packages/engine/test/fen.test.ts | Test tự động pass |
| FR-002 | `eng/core/movegen` | — | — | M1 | packages/engine/test/perft.test.ts (6 vị trí chuẩn, tới độ sâu 4–5), packages/engine/test/oracle.test.ts | Test tự động pass |
| FR-003 | `eng/core/movegen` | — | — | M1 | packages/engine/test/perft.test.ts (thống kê captures), oracle.test.ts | Test tự động pass |
| FR-004 | `eng/core/rules` | — | — | M1 | packages/engine/test/rules.test.ts (check and pins), perft (checks) | Test tự động pass |
| FR-005 | `eng/core/rules` | — | — | M1 | packages/engine/test/rules.test.ts, game.test.ts, oracle.test.ts | Test tự động pass |
| FR-006 | `eng/core/rules` | — | — | M1 | packages/engine/test/rules.test.ts, game.test.ts, oracle.test.ts | Test tự động pass |
| FR-007 | `eng/core/movegen` | — | — | M1 | packages/engine/test/rules.test.ts (castling), perft Kiwipete | Test tự động pass |
| FR-008 | `eng/core/movegen` | — | — | M1 | packages/engine/test/rules.test.ts (en passant), perft | Test tự động pass |
| FR-009 | `eng/core/movegen` | — | — | M1 | packages/engine/test/rules.test.ts (promotion), perft | Test tự động pass |
| FR-010 | `eng/core/rules` (position key) | — | — | M1 | packages/engine/test/rules.test.ts, game.test.ts (3 lần lặp, 50 nước, thiếu quân — tự động) | Test tự động pass |
| FR-011 | `eng/core/game`, `srv/match` | WS `match:draw-offer`, `match:draw-respond` | `match_events` | M1 (engine), M3 (online) | packages/engine/test/game.test.ts (draw offers) — phần engine; online ở M3 | Backend (engine) — online chưa làm |
| FR-012 | `eng/core/game`, `srv/match` | WS `match:resign` | `match_events`, `matches` | M1, M3 | packages/engine/test/game.test.ts — phần engine; online ở M3 | Backend (engine) — online chưa làm |
| FR-013 | `eng/core/game`, `srv/clock` | WS `match:ended` | `matches` | M1, M3 | packages/engine/test/game.test.ts (timeout, ngoại lệ FIDE) — phần engine; timer server ở M3 | Backend (engine) — online chưa làm |
| FR-014 | `eng/core/notation` | WS `match:state` | `match_events` | M1 | packages/engine/test/notation.test.ts, game.test.ts (history) | Test tự động pass |
| FR-015 | `eng/core/game` | WS `match:ended` | `matches.result`, `matches.end_reason` | M1, M3 | packages/engine/test/game.test.ts | Test tự động pass |
| FR-016 | `srv/match`, `rt` | WS `match:move` → `match:state` | `match_events` | M3 | T:i client gửi nước sai/giả bị từ chối, 2 client nhận cùng state | Chưa làm |

## 2. Luật đặc biệt và vote
| Req ID | Module | API / Event | Bảng DB | Task / Milestone | Test | Trạng thái |
|--------|--------|-------------|---------|------------------|------|------------|
| FR-100 | `eng/laws/effects` | — | — | M2 | packages/engine/test/laws.test.ts (từng luật thay đổi tập nước hợp lệ, so với cờ chuẩn) | Test tự động pass (M2) |
| FR-101 | `eng/laws/registry`, `docs/LAWS.md` | — | `law_definitions` (M7) | M2 | packages/engine/test/laws.test.ts (catalog: đủ trường, thời hạn/độ hiếm/ưu tiên đúng LAWS.md) | Test tự động pass (M2) |
| FR-102 | `eng/laws/catalog` | — | — | M2 (5–10), M6 (50) | packages/engine/test/laws.test.ts (catalog 10 luật), apps/cli/test/session.test.ts (mọi luật có tên + mô tả VI/EN) | Test tự động pass — 10 luật L-001..L-010 (M2) |
| FR-103 | `eng/laws/catalog` | — | — | M2 | packages/engine/test/property.test.ts + `npm run test:property` (20.000 ván: không vi phạm bất biến, ván nào cũng kết thúc) | Test tự động pass (M2) |
| FR-104 | `eng/laws/registry` | — | — | M2 | Luật = dữ liệu + hook trong `src/laws/catalog`; `catalog` truyền qua `LawOptions` (votes.test.ts dùng catalog rút gọn) | Test tự động pass (M2) |
| FR-105 | `eng/laws/schedule` | WS `vote:open` | `match_events` | M2, M3 | packages/engine/test/votes.test.ts (vote mở sau lượt 5, không sớm hơn) | Backend (engine) — online ở M3 |
| FR-106 | `eng/laws/schedule`, `srv/clock` | WS `vote:open`, `clock:paused` | — | M2, M3 | packages/engine/test/votes.test.ts (nước đi/xin hòa bị từ chối khi vote; đồng hồ dừng và chạy lại) | Backend (engine) — online ở M3 |
| FR-107 | `eng/laws/selection` | WS `vote:open` (4 luật) | `match_events` | M2 | packages/engine/test/votes.test.ts (seed cố định, phân phối trọng số khớp LAWS.md ±1,5 điểm) | Test tự động pass (M2) |
| FR-108 | `srv/vote`, `web/vote` | WS `vote:cast`, `vote:update` | `match_events` | M3 | T:i hai client thấy phiếu nhau | Chưa làm |
| FR-109 | `eng/laws/vote`, `srv/vote` | WS `vote:result` | `match_events` | M2, M3 | packages/engine/test/votes.test.ts (hết giờ → random, hòa phiếu → random, phiếu không đổi) | Backend (engine) — timer server ở M3 |
| FR-110 | `eng/laws/selection` | — | `match_events` | M2 | packages/engine/test/votes.test.ts (không lặp luật đã dùng, làm mới pool khi < 4) | Test tự động pass (M2) |
| FR-111 | `eng/laws/selection` | WS `vote:skipped` | `match_events` | M2 | packages/engine/test/votes.test.ts (0 ứng viên → bỏ qua vote) + property test (không treo) | Test tự động pass (M2) |
| FR-112 | `eng/laws/duration` | WS `law:expired` | `match_events` | M2 | packages/engine/test/votes.test.ts (lượt trước vote và lượt chờ D-019 không tính, hết hạn đúng lượt; công bố → có hiệu lực → huỷ) | Test tự động pass (M2) |
| FR-113 | `web/game/active-laws` | WS `match:state` | — | M3 | T:e hiện số lượt còn lại | Chưa làm |
| FR-114 | `eng/laws/schedule` | WS `vote:skipped` | — | M2 | packages/engine/test/votes.test.ts (đủ 4 luật → bỏ qua vote) | Test tự động pass (M2) |
| FR-115 | `eng/laws/resolver` | — | — | M2 | packages/engine/test/laws.test.ts (G-09, tổ hợp), property.test.ts (tổ hợp 1–4 luật) | Test tự động pass (M2) |
| FR-116 | `eng/laws/resolver` | — | — | M2 | packages/engine/test/laws.test.ts (nhập thành, bắt tốt qua đường, phong cấp, chiếu; xung đột L-002/L-007) | Test tự động pass (M2) |
| FR-117 | `eng/laws/effects` | — | — | M2 | packages/engine/test/laws.test.ts (một số case cho Đen) + property test (cả hai màu) | Một phần — chưa có test đối xứng gương cho từng luật |
| FR-118 | `eng/ai/sim`, script báo cáo | — | — | M4 | T:sim báo cáo cân bằng | Chưa làm |
| FR-119 | `eng/laws/resolver`, `eng/core/rules` | WS `law:expired` | `match_events` | M2 | packages/engine/test/laws.test.ts (L-006 hết hạn → hòa thiếu quân; L-010 hết hạn), votes.test.ts | Test tự động pass (M2) |
| FR-120 | `web/game/law-announce`, `i18n` | WS `vote:result` | — | M3 (nội dung), M5 (hiệu ứng) | T:e hiện thông tin luật VI/EN | Chưa làm |
| FR-121 | `srv/admin/laws`, `web/admin/laws` | REST `/api/v1/admin/laws` | `law_definitions`, `law_versions` | M7 | `admin.test.ts` (bật/tắt luật, tối thiểu 4, audit) | Một phần (M7.1): Admin bật/tắt luật có sẵn trong code; chưa sửa nội dung luật qua web |
| FR-122 | `srv/admin/laws` | REST `.../laws/:id/approve` | `law_versions.status` | M7 | — | Chưa làm: luật mới thêm bằng code + duyệt của chủ dự án (PLAN-M7 F-14) |
| FR-123 | `srv/match`, `eng/laws/registry` | — | `matches.config_snapshot`, `matches.engine_version` | M2 (snapshot từ code), M7 (từ DB) | `LawOptions` (seed, catalog, tham số) truyền vào Game lúc tạo trận | Một phần — snapshot DB ở M3/M7 |
| FR-124 | `eng/ai/vote` | — | — | M4 | T:u AI chọn luật có lợi hơn theo độ khó | Chưa làm |
| FR-125 | `srv/vote`, `shared` | WS `vote:cast` (kèm `voteId`, `seq`) | `match_events` | M3 | T:i trùng / sai người / quá hạn / đổi phiếu bị từ chối | Chưa làm |
| FR-126 | `packages/engine/test/laws/*` | — | — | M2 | packages/engine/test/laws.test.ts (mỗi luật 4–6 test theo LAWS.md) | Test tự động pass (M2) |
| FR-127 | `packages/engine/test/laws/*` | — | — | M2 | packages/engine/test/votes.test.ts, laws.test.ts, property.test.ts | Test tự động pass (M2) |
| FR-128 | `apps/server/test/replay`, `.../reconnect` | — | `match_events` | M3, M5 | T:i replay event log = trạng thái cuối; reconnect | Chưa làm |
| FR-129 | `eng/ai/sim` | — | — | M4 | T:sim N ván tự chơi, seed ghi lại | Chưa làm |
| FR-130 | `srv/admin/laws/sandbox`, `wrk/law-test` | REST `.../laws/:id/test` | `law_test_runs` | M7 | — | Chưa làm: chạy thử luật bằng `npm run test:property` (PLAN-M7 F-14) |

## 3. Chế độ chơi, phòng, matchmaking, AI, đồng hồ, reconnect
| Req ID | Module | API / Event | Bảng DB | Task / Milestone | Test | Trạng thái |
|--------|--------|-------------|---------|------------------|------|------------|
| FR-200 | `srv/room`, `srv/matchmaking`, `srv/ai-match` | REST `/api/v1/rooms`, `/matchmaking`, `/ai-matches` | `matches.mode` | M3, M4, M6 | T:e mỗi chế độ có vote luật | Chưa làm |
| FR-201 | `srv/clock`, `eng/core/clock` | WS `match:state.clock` | `matches.time_control` | M1 (logic), M3 | packages/engine/test/clock.test.ts, game.test.ts (clock) — logic thuần; đồng hồ server ở M3 | Backend (engine, M1) — cần sửa theo D-017 (đồng hồ chạy sau nước đầu); online chưa làm |
| FR-202 | `srv/clock` (timer server) | WS `match:ended` | `match_events` | M3 | T:i flag fall khi không có nước nào (fake timers) | Chưa làm |
| FR-203 | `srv/clock` | — | — | M3 | T:i client gửi timestamp giả không ảnh hưởng; reconnect không reset đồng hồ | Chưa làm |
| FR-204 | `srv/room` | REST `POST /rooms`, `POST /rooms/:code/join` | `rooms` | M3 | T:u entropy mã; T:i rate limit dò mã | Chưa làm |
| FR-205 | `srv/room`, `web/room` | REST `POST /rooms` (body cấu hình) | `rooms`, `matches` | M3 | T:i màu đối thủ = màu còn lại; random | Chưa làm |
| FR-206 | `srv/matchmaking` | WS `mm:join`, `mm:found` | `matchmaking_queue` (bộ nhớ) | M6 | `matchmaking.test.ts` (unit: khoảng cách, ngưỡng nới 0,5→+0,5/10 s→bất kỳ sau 60 s; socket: ghép cùng lựa chọn); E2E `resilience.spec.ts` | Test tự động pass (M6.4): socket `queue:join`/`queue:matched`, bộ nhớ |
| FR-207 | `srv/matchmaking` | — | `blocks` | M6 | `matchmaking.test.ts` (không ghép người có chặn dù chờ lâu; kiểm lại lúc tạo trận) | Test tự động pass (M6.4) |
| FR-208 | `srv/matchmaking`, `srv/settings` | — | `system_settings` | M6 | — | Một phần (M6.4): tham số là hằng số `MATCHMAKING`; Admin chỉnh ở M7 |
| FR-210 | `rt`, `srv/match` | WS `match:sync` (gửi `lastSeq`) | `match_events`, `match_snapshots` | M3 | T:i ngắt/kết nối lại khôi phục đúng state | Chưa làm |
| FR-211 | `srv/vote`, `rt` | WS `match:sync` khi đang vote | — | M3 | T:i ngắt khi vote, vào lại vote kịp / bị random | Chưa làm |
| FR-212 | `srv/match/presence` | WS `match:ended(cancelled)` | `matches.status` | M3 | T:i cả hai ngắt > 60 s → huỷ, không đổi thống kê | Chưa làm |
| FR-213 | `web/game`, `srv/match` | WS `match:resign`, `match:leave` | — | M3 | T:e Rời phòng ≠ Đầu hàng | Chưa làm |
| FR-214 | `srv/match/recovery` | WS `match:recovered` / `match:ended(cancelled)` | `match_events`, `match_snapshots` | M3 | T:i kill process giữa trận → khởi động lại khôi phục | Chưa làm |
| FR-220 | `rt` (session lock theo match) | WS `match:control-lost` | — | M3 | T:i 2 kết nối cùng user | Chưa làm |
| FR-230 | `eng/ai`, `srv/ai-match` | REST `POST /ai-matches` | `matches.ai_level` | M4 | T:u AI luôn trả nước hợp lệ | Chưa làm |
| FR-231 | `eng/ai/levels` | — | — | M4 | T:u Easy bắt quân treo đơn giản | Chưa làm |
| FR-232 | `eng/ai/levels` | — | — | M4 | T:u bộ puzzle chiến thuật, ngưỡng % | Chưa làm |
| FR-233 | `eng/ai/levels` | — | — | M4 | T:sim Hard thắng Medium > 60% | Chưa làm |
| FR-234 | `eng/ai/search` (dùng `eng/laws`), `wrk/stockfish` | — | — | M4 | T:u AI dùng nước chỉ có nhờ luật | Chưa làm |
| FR-235 | `srv/ai-match` | — | `match_events` | M4 | T:i nước AI đi qua cùng validator | Chưa làm |

## 4. Tài khoản và profile
| Req ID | Module | API / Event | Bảng DB | Task / Milestone | Test | Trạng thái |
|--------|--------|-------------|---------|------------------|------|------------|
| FR-300 | `srv/auth`, `web/auth` | REST `POST /auth/register`, `/auth/login`, `/auth/logout` | `users` | M3 | T:i đăng ký/đăng nhập | Chưa làm |
| FR-301 | `srv/auth` | — | `users.password_hash` | M3 | T:u argon2id params | Chưa làm |
| FR-302 | `srv/auth` | — | `login_attempts`, `security_events` | M3 | T:i khoá sau N lần sai | Chưa làm |
| FR-303 | `srv/auth/session` | REST `POST /auth/password` | `sessions` | M3 | `apps/server/test/account.test.ts` (đổi mật khẩu thu hồi phiên khác) | Test tự động pass (M5.1) |
| FR-304 | `srv/auth/recovery`, adapter email | REST `/auth/recover` | `recovery_codes`, `email_tokens` | M5 | `account.test.ts` (mã dùng 1 lần, chỉ lưu hash, đặt lại mật khẩu); E2E `game.spec.ts` (quên mật khẩu) | Test tự động pass (M5) — chỉ mã khôi phục, chưa có email (C-02) |
| FR-305 | `srv/auth` | — | — | M3 | Review | Chưa làm |
| FR-306 | `srv/auth/session` | REST `GET/DELETE /me/sessions` | `sessions` | M5 | `account.test.ts` (xem/thu hồi phiên, ngắt socket); web `account.test.tsx` | Test tự động pass (M5) |
| FR-307 | `srv/users/privacy`, `wrk/export` | REST `/me/export`, `DELETE /me` | `users`, mọi bảng liên quan | M5 | `account.test.ts` (export không có hash, xoá = ẩn danh hoá) | Test tự động pass (M5.1) |
| FR-310 | `srv/users/profile`, `web/profile` | REST `GET /users/:name` | `users`, `user_stats` | M5 | `apps/server/test/profile.test.ts` (thống kê với người/với máy, trận huỷ không tính); web `account.test.tsx`; E2E `game.spec.ts` | Test tự động pass (M5) |
| FR-311 | `srv/users/privacy` | REST `PATCH /me/privacy` | `privacy_settings` | M5 | `profile.test.ts` (riêng tư mặc định, công khai khi chọn); E2E `game.spec.ts` | Test tự động pass (M5) — chưa có lựa chọn "Bạn bè" (M6) |
| FR-312 | `srv/assets/avatar` | REST `PUT /me/avatar` | `avatars`, `assets` | M5 | `account.test.ts` (chỉ id trong thư viện); web `account.test.tsx`; E2E | Một phần (M5): thư viện 12 avatar, chưa upload (C-03, Q-14) |
| FR-313 | `srv/assets/image-pipeline` | — | `assets` | M5 | T:u file giả mạo, quá lớn, polyglot bị từ chối | Chưa làm |
| FR-314 | `srv/moderation/avatars` | REST `/admin/avatars` | `assets.moderation_status` | M7 | T:i | Chưa làm |
| FR-315 | `rt` (kênh user), `srv/users` | WS `user:sync` | — | M5 | T:i 2 thiết bị đồng bộ cài đặt | Chưa làm |

## 5. Bạn bè, chặn, chat
| Req ID | Module | API / Event | Bảng DB | Task / Milestone | Test | Trạng thái |
|--------|--------|-------------|---------|------------------|------|------------|
| FR-400 | `srv/social/friends`, `web/friends` | REST `/friends`, `/friend-requests` | `friendships`, `friend_requests` | M6 | `social.test.ts` (gửi, chấp nhận, từ chối, huỷ, hết hạn 30 ngày, gửi ngược = chấp nhận); web `social.test.tsx`; E2E `resilience.spec.ts` | Test tự động pass (M6.3, M6.6) |
| FR-401 | `srv/social/invites` | WS `invite:room` | `room_invites` | M6 | `social.test.ts` (chỉ bạn bè, chỉ phòng mở của mình, thông báo realtime `notify`); web `InviteFriends` | Test tự động pass (M6.3) — qua REST `POST /friends/:username/invite` |
| FR-402 | `srv/social`, `srv/settings` | — | `system_settings` | M6 | `social.test.ts` (200 bạn, 50 lời mời chờ) | Một phần (M6.3): giới hạn là hằng số; Admin chỉnh ở M7 |
| FR-420 | `srv/social/blocks` | REST `/blocks` | `blocks` | M6 | `social.test.ts` (huỷ kết bạn + lời mời, ẩn profile/lịch sử/tìm kiếm/phòng hai chiều, không nhắn tin, không ghép); `chat.test.ts`, `matchmaking.test.ts`; E2E | Test tự động pass (M6.3–M6.5) |
| FR-421 | `srv/spectator` | WS `spectate:revoked` | `blocks` | M7 | `spectate.test.ts` (người bị chặn không xem/không thấy trận) | Test tự động pass (M7.3) |
| FR-422 | `srv/social/blocks`, `srv/history` | — | — | M6 | `social.test.ts`; người chơi luôn xem được replay trận của mình (`profile.test.ts`) | Test tự động pass (M6.3): chặn không đụng tới trận đang chơi |
| FR-423 | `srv/social/blocks` | — | `security_events` | M6 | `social.test.ts` (người bị chặn không nhận thông báo; `security_events` block/unblock) | Test tự động pass (M6.3) |
| FR-424 | `srv/social/blocks`, `srv/admin` | REST `/admin/users/:id/blocks` | `blocks` | M6, M7 | T:i quyền | Chưa làm |
| FR-430 | `srv/chat`, `web/chat` | WS `chat:send`, `chat:delivered`, `chat:read`, `chat:typing` | `conversations`, `messages` | M6 | `chat.test.ts` (đã gửi/đã nhận/đã đọc, đang gõ); web `social.test.tsx`; E2E | Test tự động pass (M6.5): ghi qua REST `/chat/messages`, đẩy qua WS `chat:message`/`chat:update`/`chat:typing`; bảng `messages` (không có `conversations`) |
| FR-431 | `srv/assets/image-pipeline` | REST `POST /chat/images` | `assets` | M6 | — | Chưa làm: chưa gửi ảnh (PLAN-M6 E-06, cần lưu trữ + kiểm duyệt — chờ chủ dự án) |
| FR-432 | `srv/chat` | WS `chat:edit` | `message_edits` | M6 | `chat.test.ts` (sửa trong 15 phút, quá hạn bị từ chối, lịch sử sửa lưu nội bộ) | Test tự động pass (M6.5) |
| FR-433 | `srv/chat` | WS `chat:recall` | `messages.recalled_at`, `sensitive_access_log` | M6 | `chat.test.ts` (thu hồi trong 2 phút, người dùng không thấy nội dung gốc, giữ nội bộ) | Test tự động pass (M6.5) — chưa có `sensitive_access_log` (M7) |
| FR-434 | `wrk/retention` | — | `system_settings`, `messages` | M6 | `cleanup.test.ts` (giữ tin của người có báo cáo mở) | Test tự động pass (M7.5) |

## 6. Báo cáo, kháng cáo, kiểm duyệt
| Req ID | Module | API / Event | Bảng DB | Task / Milestone | Test | Trạng thái |
|--------|--------|-------------|---------|------------------|------|------------|
| FR-500 | `srv/moderation/reports` | REST `POST /reports` | `reports` | M7 | `moderation.test.ts` (1 báo cáo mở/cặp, người bị báo cáo không có API xem người báo cáo); web `m7.test.tsx`; E2E `resilience.spec.ts` (M7) | Test tự động pass (M7.2, M7.6) |
| FR-501 | `srv/moderation/reports` | WS `admin:alert` | `reports` | M7 | `moderation.test.ts` (đạt ngưỡng → `staff_alert` 1 lần cho staff có quyền; không tự phạt) | Test tự động pass (M7.2) |
| FR-502 | `srv/moderation`, `web/admin/reports` | REST `/admin/reports` | `reports` | M7 | `moderation.test.ts` (quyền `reports`, xử lý có audit, xem bằng chứng có audit); E2E `resilience.spec.ts` (M7) | Test tự động pass (M7.2, M7.6) |
| FR-510 | `srv/moderation/appeals` | REST `POST /appeals` | `appeals` | M7 | `moderation.test.ts` (1 kháng nghị/hình phạt); E2E `resilience.spec.ts` (M7) | Test tự động pass (M7.2) |
| FR-511 | `srv/moderation/appeals` | REST `/admin/appeals/:id/decide` | `appeals` | M7 | `moderation.test.ts` (Moderator bị 403, Admin chấp nhận = gỡ hình phạt) | Test tự động pass (M7.2) |
| FR-512 | `srv/moderation/appeals`, `wrk/reminders` | — | `appeals.deadline` | M7 | `moderation.test.ts` (hết 14 ngày → `APPEAL_CLOSED`, Admin gia hạn) | Test tự động pass (M7.2) — chưa có nhắc hạn |
| FR-513 | `srv/auth` (chế độ hạn chế) | — | `sanctions` | M7 | `moderation.test.ts` (API 403 `ACCOUNT_RESTRICTED` trừ `/me`, thông báo, kháng nghị; socket bị từ chối/ngắt); web `m7.test.tsx`; E2E `resilience.spec.ts` (M7) | Test tự động pass (M7.2, M7.6) |
| FR-520 | `srv/moderation/sanctions` | REST `/admin/sanctions` | `sanctions`, `sanction_policies` | M7 | `moderation.test.ts` (cảnh cáo, cấm chat, tạm khoá, khoá vĩnh viễn, quyền theo loại, tự hết hạn) | Test tự động pass (M7.2) |
| FR-521 | `srv/admin/permissions`, `srv/audit` | — | `moderator_permissions`, `audit_logs` | M7 | `admin.test.ts`, `moderation.test.ts` (quyền từng Moderator, audit mọi hành động, audit chỉ thêm) | Test tự động pass (M7.1, M7.2) |
| FR-522 | `srv/moderation/filters` | — | `moderation_flags` | M7 | — | Chưa làm: chưa có bộ lọc từ khoá tự động (PLAN-M7 F-14) |

## 7. Thông báo, spectator, lịch sử, replay, thống kê, phân tích
| Req ID | Module | API / Event | Bảng DB | Task / Milestone | Test | Trạng thái |
|--------|--------|-------------|---------|------------------|------|------------|
| FR-600 | `srv/notify`, `web/notify` | WS `notify:*` | — | M3 | T:i sự kiện trận gửi đúng người | Chưa làm |
| FR-601 | `srv/notify`, Web Push (tuỳ chọn) | WS `notify:*`, REST `/push/subscribe` | `pending_notifications`, `push_subscriptions` | M6 | T:i thông báo chờ giao khi đăng nhập | Chưa làm |
| FR-602 | `srv/notify` | — | — | M3 | Review: không có inbox | Chưa làm |
| FR-603 | `srv/history` | REST `GET /matches/:id` | `matches`, `match_events` | M3 (lưu), M5 (UI) | `realtime.test.ts`, `replay.test.ts`, `profile.test.ts` | Test tự động pass (M3 lưu, M5 UI) |
| FR-604 | `srv/history/replay`, `eng` (phiên bản ghim) | REST `GET /matches/:id/replay` | `match_events`, `matches.engine_version` | M5 | `profile.test.ts` (replay khớp nước đi người chơi thấy, luật theo từng nước, không lộ seed) | Test tự động pass (M5.2) |
| FR-605 | `web/replay` | — | — | M5 | web `account.test.tsx` (bước, chạy/dừng, tốc độ, thanh trượt, nhảy nước, timeline); E2E `game.spec.ts` | Test tự động pass (M5.3) |
| FR-606 | `srv/history/stats` | REST `GET /matches/:id/stats` | `match_stats` | M5 | `profile.test.ts` (quân bị ăn, thời gian nghĩ, luật đã dùng) — trả trong `GET /matches/:id/replay` | Test tự động pass (M5.2) |
| FR-640 | `srv/spectator` | REST `GET /live-matches` | `matches.privacy` | M7 | `spectate.test.ts` (danh sách lọc theo quyền riêng tư, bạn bè, chặn) | Test tự động pass (M7.3) |
| FR-641 | `srv/spectator`, `web/spectate` | WS `spectate:join`, `spectate:event` | — | M7 | `spectate.test.ts` (REST mỗi 2 s thay WS, Q-21; người xem không có nước hợp lệ); web `m7.test.tsx`; E2E `resilience.spec.ts` (M7) | Test tự động pass (M7.3, M7.6) |
| FR-642 | `srv/spectator` | — | `matches.privacy`, `spectator_invites` | M7 | `spectate.test.ts` (public / friends / private) | Test tự động pass (M7.3) |
| FR-643 | `srv/spectator/delay` | — | `system_settings` | M7 | `spectate.test.ts` (dựng lại tới now − trễ; nước, vote, kết thúc đều trễ; Admin đổi trễ) | Test tự động pass (M7.3) |
| FR-644 | `srv/spectator` | — | — | M7 | `spectate.test.ts` (tối đa người xem, 1 trận/người, hết hạn 15 s) | Test tự động pass (M7.3) |
| FR-660 | `wrk/analysis`, `eng/ai/eval` | — | `analysis_results` | M7 | engine `analysis.test.ts` (search tự viết hiểu luật; không dùng Stockfish, PLAN-M7 F-11) | Test tự động pass (M7.4) |
| FR-661 | `wrk/analysis`, `srv/analysis` | REST `POST /matches/:id/analysis` | `analysis_jobs`, `analysis_results` | M7 | server `analysis.test.ts` (Basic tự chạy sau trận, Advanced/Deep theo yêu cầu); E2E `resilience.spec.ts` (M7) | Test tự động pass (M7.4) |
| FR-662 | `srv/analysis` | REST `DELETE /analysis/:id`, `PATCH .../sharing` | `analysis_results` | M7 | server `analysis.test.ts` (xoá Advanced/Deep của mình) | Test tự động pass (M7.4) — chưa chia sẻ công khai (Q-19) |
| FR-663 | `wrk/analysis`, `srv/settings` | — | `system_settings` | M7 | engine `analysis.test.ts` (giới hạn nút theo mức, tái lập được) | Test tự động pass (M7.4) |
| FR-664 | `wrk/analysis/classify` | — | `analysis_results` | M7 | engine `analysis.test.ts` (nhãn theo độ chênh, Brilliant chỉ khi hi sinh rõ) | Test tự động pass (M7.4) |
| FR-665 | `web/analysis` | — | — | M7 | web `m7.test.tsx` (nhãn, giải thích, độ chính xác, tiến độ, huỷ) | Test tự động pass (M7.6) |
| FR-666 | `wrk/analysis/laws` | — | `analysis_results` | M7 | engine `analysis.test.ts` (nước có luật → độ tin cậy thấp) | Test tự động pass (M7.4) |
| FR-667 | `wrk/analysis`, `srv/notify` | WS `analysis:progress`, `analysis:done`, REST `.../cancel` | `analysis_jobs` | M7 | server `analysis.test.ts` (tiến độ socket, huỷ dừng worker, thông báo khi xong) | Test tự động pass (M7.4) |
| FR-668 | `wrk/queue` (pg-boss) | — | `pgboss.*`, `system_settings` | M7 | server `analysis.test.ts` (FIFO 1 việc, worker thread riêng) | Một phần (M7.4): hàng đợi trong process (không pg-boss); chưa load test |
| FR-669 | `srv/analysis/ai-provider` (adapter, mặc định tắt) | — | `ai_provider_config`, `ai_usage` | M7 | — | Không làm: không dùng API AI ngoài (CLAUDE.md, PLAN-M7 F-14) |
| FR-670 | `wrk/retention` | — | `analysis_results`, `audit_logs` | M7 | server `analysis.test.ts` (yêu cầu lại thay kết quả cũ); `cleanup.test.ts` (xoá theo số ngày) | Test tự động pass (M7.4, M7.5) |
| FR-671 | `srv/analysis` | — | — | M7 | server `analysis.test.ts` (người ngoài trận 404) | Test tự động pass (M7.4) |

## 8. UI/UX, i18n, âm thanh, tutorial, accessibility
| Req ID | Module | API / Event | Bảng DB | Task / Milestone | Test | Trạng thái |
|--------|--------|-------------|---------|------------------|------|------------|
| FR-700 | `web/ui` (design tokens) | — | — | M3 nền, M5 hoàn thiện | T:e visual regression (M5+) | Chưa làm |
| FR-701 | `web/dashboard` | REST `GET /me/dashboard` | — | M5 | T:e | Chưa làm |
| FR-702 | `web/admin` (route riêng, bundle riêng) | — | — | M7 | web `m7.test.tsx` (người chơi không thấy trang quản trị; Moderator chỉ thấy tab của mình); E2E `resilience.spec.ts` (M7) | Test tự động pass (M7.6) — chung bundle với web |
| FR-703 | `web/board` | WS `match:state` | — | M3 | T:e + T:u component | Chưa làm |
| FR-704 | `web/*` layout mobile | — | — | M5 | T:e viewport mobile | Chưa làm |
| FR-705 | `web/board/input` | — | — | M3 | T:e tap-tap và drag-drop | Chưa làm |
| FR-706 | `web/settings/board` | REST `PATCH /me/settings` | `user_settings` | M5 | T:i lưu & đồng bộ | Chưa làm |
| FR-707 | `web/board` | — | `user_settings` | M3 | T:e | Chưa làm |
| FR-710 | `i18n`, `web`, `srv` (mã thông điệp) | — | `translations` (M7) | M1 khởi tạo, mọi M | packages/i18n/test/i18n.test.ts, apps/cli/test/session.test.ts | Một phần: khung i18n + CLI; web/server chưa có |
| FR-711 | `shared` (message codes), `web` | — | — | M3 | T:e 2 client khác ngôn ngữ cùng trận | Chưa làm |
| FR-712 | `i18n/scripts/check` | — | — | M1 | packages/i18n/test/i18n.test.ts + `npm run i18n:check` | Test tự động pass |
| FR-713 | `srv/admin/translations` | REST `/admin/translations` | `translations` | M7 | T:i | Chưa làm |
| FR-720 | `web/fx` | — | — | M5 | T:e reduced-motion tắt animation | Một phần (xem STATUS, 2026-12-23) |
| FR-721 | `web/audio`, asset | — | — | M5 | Review license asset | Chưa làm |
| FR-722 | `web/settings/audio` | REST `PATCH /me/settings` | `user_settings` | M5 | T:i | Chưa làm |
| FR-730 | `web/tutorial`, `eng/laws/catalog` | REST `/tutorials` | `tutorials` | M6 | T:e | Một phần (xem STATUS, 2026-12-23) |
| FR-731 | `srv/admin/tutorials` | REST `/admin/tutorials` | `tutorials` | M7 | T:i sắp xếp | Chưa làm |
| FR-740 | `web/*` | — | — | M3 nền, M5 kiểm định | axe-core trong Playwright | Chưa làm |
| FR-741 | `web/board/a11y` | — | — | M3 | T:e chơi hết ván chỉ bằng bàn phím | Chưa làm |
| FR-742 | `web/board`, `web/settings` | — | `user_settings` | M5 | T:e | Chưa làm |

## 9. Admin và vận hành
| Req ID | Module | API / Event | Bảng DB | Task / Milestone | Test | Trạng thái |
|--------|--------|-------------|---------|------------------|------|------------|
| FR-800 | `srv/admin`, `web/admin` | REST `/api/v1/admin/*` | nhiều | M7 | `admin.test.ts`, `moderation.test.ts` (RBAC từng route); E2E `resilience.spec.ts` (M7) | Test tự động pass (M7.1, M7.2, M7.6) |
| FR-801 | `srv/settings` | REST `/admin/settings` | `system_settings`, `audit_logs` | M7 | `admin.test.ts` (đổi cấu hình có audit) | Test tự động pass (M7.1) |
| FR-802 | `srv/admin/permissions` | REST `/admin/moderators/:id/permissions` | `moderator_permissions` | M7 | `admin.test.ts` (quyền từng Moderator, không cấp Admin qua API) | Test tự động pass (M7.1) |
| FR-803 | `srv/admin/releases` | REST `/admin/releases` | `releases` | M7 | `admin.test.ts` (changelog vi/en công khai); E2E `resilience.spec.ts` (M7) | Test tự động pass (M7.1, M7.6) |
| FR-804 | `srv/admin/maintenance` | REST `/admin/maintenance`, WS `system:maintenance` | `maintenance_windows` | M7 | `admin.test.ts` (normal chặn tạo phòng, vào phòng, đấu máy; full chỉ Admin đăng nhập, socket người khác bị từ chối; trận đang chơi vẫn đi tiếp khi bảo trì); web `m7.test.tsx` (banner); E2E `resilience.spec.ts` (M7) | Test tự động pass (M7.1, M7.6) |
| FR-805 | `ops/backup`, `wrk/backup`, `web/admin/backups` | REST `/admin/backups` | `backups` | M3 script, M7 UI | `backup.test.ts` (checksum); chạy tay sao lưu → kiểm tra → khôi phục vào DB tạm (STATUS M7.5) | Test tự động pass + test tay (M7.5) — không có UI tải backup (Q-19) |
| FR-806 | `srv/audit`, logger | REST `/admin/logs` | `audit_logs`, `security_events` | M3 ghi, M7 UI | `admin.test.ts` (audit chỉ thêm: UPDATE/DELETE bị trigger chặn; Moderator cần quyền `reports` để xem) | Test tự động pass (M7.1) |
| FR-807 | `srv/flags` | REST `/admin/flags` | `feature_flags` | M7 | T:i trận đang chơi không đổi | Chưa làm |
| FR-808 | `srv/ops/quota` | WS `admin:alert` | `resource_usage` | M5 | T:u ngưỡng cảnh báo | Chưa làm |

## 10. Help center, feedback, cộng đồng, giải đấu, cosmetic, tài sản, pháp lý
| Req ID | Module | API / Event | Bảng DB | Task / Milestone | Test | Trạng thái |
|--------|--------|-------------|---------|------------------|------|------------|
| FR-900 | `srv/help`, `web/help` | REST `/help/*` | `help_articles`, `support_requests` | M7 | web `m7.test.tsx` (8 mục vi/en) | Một phần (M7.6): trang trợ giúp tĩnh; chưa có tìm kiếm / yêu cầu hỗ trợ |
| FR-901 | `srv/feedback` | REST `/feedback` | `feedback`, `feedback_votes` | M7 | T:i ẩn danh, chống spam | Chưa làm |
| FR-902 | `srv/community` | REST `/community/*` | `posts`, `comments` | M7 | T:i quyền xem | Chưa làm |
| FR-903 | `srv/tournament` | REST `/tournaments` | `tournaments`, `tournament_participants`, `tournament_rounds` | M7 | T:u tạo bracket; T:i vắng mặt | Chưa làm |
| FR-904 | `srv/cosmetics` | REST `/cosmetics` | `cosmetic_items`, `user_cosmetics` | M7 | T:i không ảnh hưởng gameplay | Chưa làm |
| FR-905 | `srv/assets`, `web/assets` | — | `assets` | M5 cơ bản, M7 quản trị | T:e fallback khi asset lỗi | Chưa làm |
| FR-906 | `srv/legal` | REST `/legal/:doc`, `POST /legal/consent` | `legal_documents`, `user_consents` | M5 (đồng ý), M7 (quản trị) | T:i yêu cầu đồng ý lại | Chưa làm |

## 11. Phi chức năng
| Req ID | Module | API / Event | Bảng DB | Task / Milestone | Test | Trạng thái |
|--------|--------|-------------|---------|------------------|------|------------|
| NFR-001 | `srv/match`, `srv/vote`, `srv/clock` | mọi WS game | `match_events` | M3 | T:i bộ test "client ác ý" | Chưa làm |
| NFR-002 | `rt` (idempotency, seq), `srv/match` | mọi WS game (kèm `clientActionId`, `expectedVersion`) | `match_events` unique | M3 | T:i gửi trùng/gửi lại/sai version | Chưa làm |
| NFR-003 | `srv/anticheat` | — | `suspicion_flags` | M7 | T:u heuristic | Chưa làm |
| NFR-004 | middleware rate limit, ALTCHA | — | `rate_limits` (bộ nhớ) | M3 rate limit, M5 CAPTCHA | T:i vượt ngưỡng → 429 | Chưa làm |
| NFR-005 | middleware auth/validation (zod), `rt` handshake | mọi API | — | M3 | T:i CSRF, XSS escaping, Origin WS, SQL param | Chưa làm |
| NFR-006 | `ops/` (Caddy TLS, firewall, Compose network) | — | — | M3 deploy | Checklist hardening + quét cổng | Chưa làm |
| NFR-007 | `srv/auth/admin` | — | `users.totp_secret` | M7 | T:i | Chưa làm |
| NFR-008 | `srv/assets/image-pipeline` | — | `assets` | M5 | T:u | Chưa làm |
| NFR-009 | `srv/room` | — | `rooms` | M3 | T:u entropy, T:i rate limit | Chưa làm |
| NFR-020 | `srv/match/eventlog` | — | `match_events` (PK match_id+seq, event_id UUID) | M3 | T:i trùng/thiếu/sai thứ tự bị phát hiện | Chưa làm |
| NFR-021 | `db/migrations` (Drizzle), `eng` version | `/api/v1` | `schema_migrations` | M1 (engine), M3 (DB) | CI chạy migrate up trên DB trống | Chưa làm |
| NFR-022 | `eng` version, `srv/history/replay` | — | `matches.engine_version`, `config_snapshot` | M3 | T:i replay trận cũ sau khi đổi luật | Chưa làm |
| NFR-023 | `wrk/integrity` | — | `integrity_issues` | M5 | T:i dữ liệu hỏng cố ý bị phát hiện | Chưa làm |
| NFR-024 | `wrk/integrity`, `srv/admin/integrity` | REST `/admin/integrity` | `integrity_issues`, `quarantine` | M7 | T:i | Chưa làm |
| NFR-025 | `wrk/retention`, `wrk/archive` | — | `matches` | M5 | T:i | Chưa làm |
| NFR-026 | `srv/users/privacy` | REST `/me/export`, `DELETE /me` | — | M5 | T:i | Chưa làm |
| NFR-027 | `srv/users/privacy`, `i18n` | — | `privacy_settings` | M5 | Review mặc định | Chưa làm |
| NFR-028 | logger (redact) | — | — | M3 | T:u log không chứa mật khẩu/token/email | Chưa làm |
| NFR-030 | `srv/match/actor` (hàng đợi tuần tự mỗi trận), transaction DB | — | `match_events` | M3 | T:i 2 nước đồng thời, nước sát giờ hết | Chưa làm |
| NFR-031 | `rt`, `srv/match` | WS `match:sync` | — | M3 | T:i | Chưa làm |
| NFR-032 | `apps/server/test/chaos` | — | — | M3 | T:i mô phỏng ngắt, trễ, trùng gói | Chưa làm |
| NFR-033 | `apps/worker` tách process, giới hạn CPU Compose | — | — | M4 | Load test có worker chạy | Chưa làm |
| NFR-034 | `srv/match`, metrics | — | — | M3 đo | Benchmark + k6/autocannon | Chưa làm |
| NFR-040 | `srv/audit` | — | `audit_logs` (append-only, hash chain, quyền DB chỉ INSERT) | M5 | T:i sửa 1 dòng → kiểm chuỗi hash báo lỗi | Chưa làm |
| NFR-050 | `apps/worker` (pg-boss) | — | `pgboss.*` | M4 | T:i job retry | Chưa làm |
| NFR-060 | `ops/backup` | — | — | M3 script, M5 diễn tập | Diễn tập khôi phục vào DB tạm ghi ở STATUS (M7.5) | Test tay (M7.5) |
| NFR-070 | `/healthz`, `/metrics` (prom-client), Uptime Kuma | — | — | M3 health, M5 metrics | T:i health endpoint | Chưa làm |
| NFR-071 | rate limit, hàng đợi, `srv/ops/quota` | — | `resource_usage` | M5 | Load test | Chưa làm |
| NFR-072 | Grafana / dashboard | — | — | M7 | Review | Chưa làm |
| NFR-073 | `wrk/*` cron | — | — | M7 | `cleanup.test.ts` (chạy lúc khởi động rồi mỗi giờ) | Test tự động pass (M7.5) |
| NFR-080 | `.env.*`, Compose profiles | — | DB riêng mỗi môi trường | M1 dev/test, M3 prod | Review cấu hình prod | Chưa làm |
| NFR-081 | `.github/workflows` | — | — | M1 (khi có remote GitHub) | `.github/workflows/ci.yml` (npm ci + npm run check mỗi push/PR) | Đã cài (2026-12-21) — chờ lần chạy đầu tiên trên GitHub |
| NFR-082 | `CHANGELOG.md`, `ops/deploy` | `/healthz` | — | M3 | Diễn tập rollback | Chưa làm |
| NFR-083 | ESLint, Prettier, `tsconfig` strict | — | — | M1 | `npm run check` (tsc strict, ESLint, Prettier) | Đã áp dụng cho code M1 (chưa có CI) |
| NFR-084 | `docs/` | — | — | Mọi M | Review cuối mỗi M | Đang làm |
| NFR-085 | `docs/STATUS.md`, GitHub Issues | — | — | Mọi M | Review | Đang làm |
| NFR-086 | Vitest, Playwright, k6 | — | — | Mọi M | `docs/TESTING.md` | Chưa làm |
| NFR-087 | RNG có seed, ghi seed vào báo cáo test | — | `matches.rng_seed` | M1 | packages/engine/test/oracle.test.ts, votes.test.ts, property.test.ts (replay theo seed khớp 100%) | Test tự động pass: RNG có seed dùng cho chọn luật, vote ngẫu nhiên, hòa phiếu |
| NFR-088 | Playwright (Chromium/Firefox/WebKit, mobile viewport) | — | — | M5 | Ma trận tương thích | Chưa làm |
| NFR-089 | quy trình QA | — | — | M7 | Báo cáo UX | Chưa làm |
| NFR-090 | `docs/DEPENDENCIES.md`, `docs/LICENSES.md`, SBOM (CycloneDX) | — | — | M1, mọi M | docs/DEPENDENCIES.md | Một phần: danh mục dependency trực tiếp; SBOM/CI chưa có |
| NFR-091 | `docs/ACCEPTANCE.md` | — | — | Cuối dự án | — | Chưa làm |
| NFR-092 | `docs/` | — | — | Mọi M | — | Đang làm |
| NFR-093 | Dependabot, `npm audit` | — | — | M3+ | CI | Chưa làm |
