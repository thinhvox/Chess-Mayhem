# ARCHITECTURE — Kiến trúc hệ thống

Trạng thái: **ĐÃ DUYỆT 2026-12-21** (D-005 → D-015 trong `DECISIONS.md`). Riêng xử lý đồng hồ khi khôi phục sau sự cố (§6) còn chờ duyệt.
Ngày: 2026-12-21 · Yêu cầu nguồn: `SRS.md` · Truy vết: `RTM.md`

---

## 1. Tổng quan và sơ đồ

### Nguyên tắc
1. **Một engine cờ + luật duy nhất, thuần TypeScript, không I/O, tất định** (`packages/engine`). Server dùng nó để quyết định; client chỉ dùng để gợi ý nước hợp lệ và vẽ; AI và replay dùng cùng engine → không có hai cách hiểu luật.
2. **Server là bên quyết định duy nhất** (NFR-001): mỗi trận có một *Match Actor* xử lý lệnh tuần tự; mọi thay đổi được ghi vào *event log* trong Postgres **trước** khi phát cho client.
3. **Ít dịch vụ nhất có thể**: 1 Postgres làm cả DB, hàng đợi job (pg-boss) và full-text search. Không Redis, không message broker cho tới khi thật sự cần nhiều instance.
4. **Chạy ở đâu cũng được**: mọi thứ đóng gói Docker Compose → chuyển nhà cung cấp chỉ là copy `docker-compose.yml` + restore DB (CON-003).
5. **Không phụ thuộc AI ngoài**: AI đối thủ và phân tích chạy local (CON-004).

### Sơ đồ khối
```
                    Trình duyệt (desktop / mobile)
        ┌──────────────────────────────────────────────┐
        │  apps/web  (React + Vite, SPA)               │
        │  ├─ board UI, vote panel, clocks, i18n       │
        │  └─ packages/engine (chỉ để gợi ý nước đi)    │
        └──────────────┬──────────────────┬────────────┘
                 HTTPS REST /api/v1   WebSocket (Socket.IO, wss)
                       │                  │
              ┌────────▼──────────────────▼─────────┐
              │ Caddy (reverse proxy, TLS tự động)  │
              └────────┬────────────────────────────┘
                       │  mạng nội bộ Docker
        ┌──────────────▼───────────────────────────────┐
        │ apps/server  (Node.js 24 + Fastify + Socket.IO)│
        │  ├─ modules: auth, room, match, clock, vote,   │
        │  │   history, social, chat, admin, notify…     │
        │  ├─ realtime gateway                           │
        │  └─ MatchActor (1/ trận, trong bộ nhớ)          │
        │        └─ packages/engine (quyết định)         │
        └──────┬─────────────────────────┬──────────────┘
               │ SQL (Drizzle)           │ job (pg-boss)
        ┌──────▼──────────┐      ┌───────▼────────────────────┐
        │ PostgreSQL 17   │◄─────│ apps/worker                 │
        │ - dữ liệu       │      │  ├─ AI search (worker_threads)│
        │ - match_events  │      │  ├─ Stockfish (process UCI)  │
        │ - hàng đợi job  │      │  ├─ phân tích, backup,       │
        └─────────────────┘      │  │  retention, integrity     │
                                 └─────────────────────────────┘
        Volume: /data/uploads (avatar, ảnh chat) qua StorageAdapter
```

### Luồng một nước đi
```
Client ── match:move {matchId, clientActionId, expectedVersion, uci} ──► Gateway
Gateway: xác thực phiên, kiểm user là người chơi đang giữ quyền điều khiển (FR-220)
  └► MatchActor.enqueue(cmd)            (tuần tự, không race — NFR-030)
       1. clientActionId đã thấy? → trả lại ack cũ (idempotent — NFR-002)
       2. expectedVersion ≠ version hiện tại → reject + gửi state mới
       3. tính đồng hồ theo giờ server (FR-201..203)
       4. engine.applyMove(state, move)  → events[] hoặc lỗi
       5. INSERT match_events (match_id, seq, …) trong 1 transaction
       6. cập nhật state trong bộ nhớ, đặt lại timer hết giờ
       7. phát match:event {seq, …} cho 2 người chơi (+ spectator qua hàng trễ)
Client nhận theo seq; thấy hở seq → match:sync {lastSeq} để lấy phần thiếu.
```

---

## 2. Công nghệ đề xuất (miễn phí)

Tất cả thư viện dưới đây là mã nguồn mở, miễn phí. Hosting là phần duy nhất phụ thuộc free-tier của nhà cung cấp.

| Phần | Công nghệ | Lý do | Giới hạn free-tier | Phương án thay thế |
|------|-----------|-------|--------------------|--------------------|
| Ngôn ngữ | TypeScript (strict), Node.js 24 LTS (máy bạn đang có v24.22.1) | Một ngôn ngữ cho engine/server/client/AI → engine dùng chung, không viết luật 2 lần | — | — |
| Monorepo | npm workspaces | Có sẵn với Node, không cần cài thêm (máy chưa có pnpm) | — | pnpm |
| Frontend | React 19 + Vite + React Router + Zustand; CSS Modules + design tokens (CSS variables) | Hệ sinh thái lớn, dễ tìm người bảo trì; Vite build nhanh; không khoá vào UI kit | — | Svelte/SvelteKit |
| Bàn cờ UI | Tự viết component bàn cờ (SVG/DOM) | Cần overlay luật, nước đi lạ do luật, a11y đầy đủ (FR-741). Chessground là GPL-3.0 → ràng buộc license cho cả frontend | — | react-chessboard (MIT) nếu cần nhanh |
| Bộ quân | Bộ SVG có license tự do (ví dụ "cburnett" CC BY-SA 3.0 — phải ghi attribution) | Miễn phí, chất lượng tốt | Phải giữ attribution, kiểm license (NFR-090) | Tự vẽ / bộ CC0 |
| Backend | Fastify 5 + zod (validate) | Nhanh, có hệ thống plugin, schema validation tốt | — | NestJS, Express |
| Realtime | Socket.IO 4 | Có sẵn reconnect, ack, room, heartbeat, fallback long-polling (mạng di động) | — | `ws` thuần |
| Luật cờ / validate | **Engine tự viết** (`packages/engine`) | Luật đặc biệt phải can thiệp vào sinh nước, chiếu, nhập thành… chess.js không mở rộng được theo cách đó. Đúng đắn kiểm bằng **perft** theo số liệu chuẩn đã công bố | — | chess.js chỉ dùng làm "oracle" trong test |
| Database | PostgreSQL 17 + Drizzle ORM (migration SQL có phiên bản) | Miễn phí, mạnh, có transaction, JSONB, full-text search; Drizzle nhẹ, SQL rõ ràng | Theo hosting (xem dưới) | Prisma |
| Hàng đợi / job nền | pg-boss (dùng chính Postgres) | Không cần Redis → ít dịch vụ hơn trên hạ tầng free | Chung tài nguyên DB | BullMQ + Redis khi cần scale |
| Xác thực | Tự làm: username + mật khẩu, Argon2id, session server-side (cookie httpOnly) | SPEC §29 không cần OAuth; không phụ thuộc dịch vụ ngoài; thu hồi phiên tức thì (đăng xuất từ xa) | — | Lucia-style tự viết; Auth.js |
| CAPTCHA | ALTCHA (proof-of-work, tự host, MIT) | Miễn phí, không gửi dữ liệu người dùng cho bên thứ ba | — | Cloudflare Turnstile (miễn phí nhưng là bên thứ ba) |
| AI đối thủ | Search riêng (alpha-beta, iterative deepening, quiescence, bảng điểm vị trí) trên engine luật, chạy trong worker thread | Hiểu luật đặc biệt (FR-234) | CPU của VM | — |
| AI / Stockfish | Stockfish (GPL-3.0) bản native, chạy như process riêng qua giao thức UCI | Mạnh nhất, miễn phí; chạy server-side như chương trình độc lập → không ảnh hưởng license mã của dự án | CPU/RAM VM; chỉ dùng khi không có luật làm thay đổi nước đi | stockfish.wasm trong trình duyệt cho phân tích tuỳ chọn |
| Ảnh / upload | `sharp` (re-encode WebP, bỏ metadata, giới hạn kích thước) + StorageAdapter: ổ đĩa local (mặc định) / S3-compatible (tuỳ chọn) | Không cần dịch vụ ngoài; adapter cho phép chuyển sau | Dung lượng ổ VM | MinIO tự host; S3-compatible miễn phí (cần kiểm điều kiện khi dùng) |
| Email (tuỳ chọn) | Nodemailer qua adapter SMTP, **mặc định tắt** | Email là tuỳ chọn (§29); khôi phục chính bằng mã khôi phục | Tuỳ nhà cung cấp SMTP bạn chọn | — |
| i18n | i18next + react-i18next; khoá dùng chung trong `packages/i18n`; script kiểm thiếu khoá trong CI | Tập trung, phát hiện thiếu bản dịch (FR-710..712) | — | FormatJS |
| Reverse proxy / TLS | Caddy 2 (tự lấy chứng chỉ Let's Encrypt) | Cấu hình ngắn, HTTPS tự động, hỗ trợ WebSocket | Cần tên miền (subdomain miễn phí như DuckDNS được) | Nginx + certbot |
| Hosting | **Xem §2.1** — đề xuất chính: 1 VM Oracle Cloud Always Free + Docker Compose | Đủ CPU/RAM cho server + Postgres + Stockfish, không ngủ | 2 OCPU Arm / 12 GB RAM (đã giảm từ 08/2026), có thể bị thu hồi khi idle | Render + Neon (§2.1) ; máy nhà + Cloudflare Tunnel |
| CI/CD | GitHub Actions | Miễn phí; repo public không giới hạn phút, repo private có hạn mức phút miễn phí/tháng | Cần repo GitHub (bạn tạo) | GitLab CI, Forgejo/Woodpecker tự host |
| Test | Vitest (unit/integration), fast-check (property test tổ hợp luật), Playwright (E2E, Chromium/Firefox/WebKit), @axe-core/playwright (a11y), k6 hoặc autocannon (load) | Miễn phí, chạy trong CI | — | Jest, Cypress |
| Monitoring | pino (log JSON, có redact), `/healthz`, `/metrics` (prom-client), Uptime Kuma tự host (cảnh báo); Prometheus + Grafana tuỳ chọn khi RAM cho phép | Toàn bộ tự host, không gửi dữ liệu ra ngoài (NFR-028) | RAM VM | UptimeRobot (bên thứ ba, miễn phí) |
| Bảo mật dependency | `npm audit`, Dependabot, gitleaks (quét secret), license-checker, SBOM CycloneDX | Miễn phí | — | — |

### 2.1 So sánh phương án hosting (đã kiểm tra 2026-12-21)

| Phương án | Tài nguyên miễn phí | Ưu | Nhược / rủi ro |
|-----------|---------------------|----|----------------|
| **A. Oracle Cloud Always Free (đề xuất chính)** — 1 VM Arm chạy Docker Compose | Ampere A1: **2 OCPU, 12 GB RAM** (Oracle giảm từ 4 OCPU/24 GB, áp dụng từ ~18/08/2026), ổ block storage, băng thông ra lớn | Không ngủ; đủ chạy server + Postgres + worker Stockfish; toàn quyền VM | Đăng ký cần thẻ để xác minh (bạn tự đăng ký — mình không tạo tài khoản); VM bị coi là **idle và có thể bị thu hồi** nếu CPU p95 < 20% trong 7 ngày → bắt buộc backup ra ngoài VM; Oracle từng cắt giảm hạn mức không báo trước; có báo cáo về việc khó tạo VM A1 do hết capacity |
| **B. Render (server) + Neon (Postgres) + web tĩnh** | Render free web service: 750 giờ/tháng, **ngủ sau 15 phút không có HTTP request hoặc tin nhắn WebSocket**, khởi động lại ~1 phút, ổ đĩa mất khi restart. Neon Free: 1 GB lưu trữ/project, 100 CU-giờ/project/tháng, compute tự tắt sau 5 phút idle | Không cần quản trị VM | Ngủ → trận đầu tiên phải chờ ~1 phút; ổ đĩa tạm → ảnh phải lưu chỗ khác; CPU rất yếu → AI Hard và phân tích Deep gần như không khả thi; 2 nhà cung cấp |
| **C. Máy của bạn + Cloudflare Tunnel** | Phần cứng của bạn | Không giới hạn free-tier, dữ liệu nằm ở nhà | Uptime phụ thuộc máy bật; cần tài khoản Cloudflare |
| Koyeb (không đề xuất) | 1 instance 512 MB, 0.1 vCPU, ngủ sau 1 giờ không traffic | — | Quá yếu, đang có thông tin trái chiều về yêu cầu thẻ sau khi đổi chủ |

**Đề xuất:** M1–M2 không cần hosting (chạy local). Chọn hosting cụ thể ở đầu **M3**; mặc định là A, B làm phương án dự phòng không cần VM. Nhờ Docker Compose, đổi giữa A/B/C chỉ là cấu hình. Mọi con số trên phải kiểm tra lại ngay trước khi deploy.

Nguồn đã kiểm tra:
- Oracle: [Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm), [InfoQ 07/2026](https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/), [linuxiac](https://linuxiac.com/?p=214114)
- Render: [Deploy for Free](https://render.com/docs/free), [Changelog WebSocket giữ service thức](https://render.com/changelog/free-web-services-now-remain-active-while-receiving-websocket-messages.md)
- Neon: [Free plan](https://neon.com/docs/introduction/free-plan), [FAQ giới hạn](https://neon.com/faqs/free-plan-limits-and-quotas)
- Koyeb: [Pricing FAQ](https://www.koyeb.com/docs/faqs/pricing)

### 2.2 Ước lượng năng lực trên phương án A (sẽ đo thật ở M3)
- Một nước đi = vài ms CPU + 1 INSERT → một process Node xử lý được hàng trăm trận đồng thời.
- Worker: giới hạn 1 OCPU (Docker `cpus: 1`) cho AI + Stockfish, server giữ ưu tiên (NFR-033).
- Không có HA: 1 VM chết = dừng dịch vụ. Không hứa uptime cao (NFR-072). SLO đề xuất 99%/tháng.

---

## 3. Cấu trúc module

```
chess-project/
├─ packages/
│  ├─ engine/            # thuần TS, không I/O, có ENGINE_VERSION
│  │  ├─ src/core/       # board, movegen, rules, fen, notation, clock (thời gian được truyền vào), game
│  │  ├─ src/laws/       # registry, catalog/, effects, resolver, selection, vote, duration, schedule
│  │  ├─ src/ai/         # search, eval, levels, vote strategy, sim
│  │  ├─ src/rng.ts      # PRNG có seed (tất định, tái lập test)
│  │  └─ test/           # perft, rules, laws, property tests
│  ├─ shared/            # schema protocol (zod), kiểu sự kiện, mã lỗi, mã thông điệp i18n
│  └─ i18n/              # vi.json, en.json, script kiểm thiếu khoá
├─ apps/
│  ├─ server/            # Fastify + Socket.IO
│  │  ├─ src/modules/    # auth, users, room, match, clock, vote, history, notify, social, chat,
│  │  │                  # moderation, spectator, analysis, admin, settings, audit, assets, ops…
│  │  ├─ src/realtime/   # gateway, auth handshake, rate limit theo socket
│  │  ├─ src/db/         # schema Drizzle, migrations/
│  │  └─ test/           # integration (DB thật trong Docker), realtime, chaos
│  ├─ worker/            # pg-boss jobs: ai-move, analysis, backup, retention, integrity
│  └─ web/               # React SPA: features/board, game, vote, room, auth, profile, replay, admin…
├─ e2e/                  # Playwright
├─ ops/                  # docker-compose.yml, Caddyfile, backup/restore scripts, .env.example
└─ docs/
```

Quy tắc phụ thuộc: `web`, `server`, `worker` → `engine`, `shared`, `i18n`. `engine` không phụ thuộc gì ngoài TS chuẩn. `server` không import từ `web` và ngược lại.

---

## 4. Game Engine

- **Biểu diễn**: mảng 0x88 (hoặc mailbox 10×12) + thông tin phụ (lượt, quyền nhập thành, ô en passant, đếm nửa nước, số lượt). Chọn mailbox thay vì bitboard vì dễ đọc và dễ cho luật can thiệp; đủ nhanh cho AI mức Hard ở TypeScript (mục tiêu perft ≥ 1 triệu nút/giây, sẽ đo).
- **API thuần, bất biến ở biên ngoài**: `createGame(config)`, `legalMoves(state)`, `applyMove(state, move) → {state, events}`, `status(state)`. Bên trong dùng make/unmake để nhanh.
- **Pipeline sinh nước** (điểm móc cho luật — §5):
  `pseudoMoves = baseGenerators(piece)` → `laws.modifyMoves(...)` → `filterKingSafety(...)` (mặc định chuẩn, luật có thể ghi đè có kiểm soát) → `legalMoves`.
- **Kết thúc trận**: chiếu hết, hết nước, lặp 3 lần (5 lần tự động), 50/75 nước, không đủ quân, hết giờ (ngoại lệ không đủ quân — Q-07), đầu hàng, đồng ý hòa, huỷ.
- **Khoá vị trí cho lặp lại**: hash Zobrist của vị trí chuẩn + ID các luật đang hoạt động + trạng thái riêng của luật (Q-06).
- **Đồng hồ trong engine là thuần**: hàm nhận `nowMs` từ ngoài → test được bằng thời gian giả.
- **Phiên bản**: `ENGINE_VERSION` tăng khi đổi hành vi; trận ghi phiên bản lúc tạo; replay dùng đúng phiên bản (giữ code cũ qua tag + bảng tương thích — NFR-022).
- **Kiểm chứng**: perft cho các vị trí chuẩn (vị trí đầu, "Kiwipete" và các vị trí perft được công bố rộng rãi) phải khớp số liệu tới độ sâu đã định; chess.js làm oracle so sánh ngẫu nhiên.

---

## 5. Special Law Engine

### Định nghĩa một luật
```ts
interface LawDefinition {
  id: 'L-001'; version: 1;
  nameKey; descriptionKey;            // khoá i18n → VI/EN
  category; rarity; power: 1..5; duration: number /* lượt */; priority: number;
  overrides: RuleKey[];               // 'castling' | 'enPassant' | 'promotion' | 'kingSafety' | 'drawRules' | …
  conflictsWith: LawId[]; tags: string[];
  isEligible(state): boolean;         // điều kiện được đưa vào vote
  hooks: {
    onActivate?, modifyMoves?, onMoveApplied?, onRoundEnd?, onExpire?,
    adjustStatus?                     // vd thay đổi điều kiện thắng
  };
  lawState?: schema;                  // trạng thái riêng, nằm trong game state, được hash
}
```
Luật = **dữ liệu + handler code**, đăng ký vào registry → thêm luật không sửa lõi (FR-104). Tham số (thời hạn, trọng số, bật/tắt) có thể ghi đè bằng cấu hình DB ở M7 (Q-12).

### Giải quyết tương tác (FR-115, FR-116)
1. **Ngăn từ lúc chọn**: không bao giờ đưa vào vote một luật xung đột với luật đang hoạt động (`conflictsWith`, hoặc cùng ghi đè một `RuleKey` độc quyền).
2. **Thứ tự tất định**: hook chạy theo `(priority, thứ tự kích hoạt)`.
3. **Bất biến sau mỗi nước**: mỗi bên đúng 1 vua; không tốt ở hàng cuối chưa phong; vua bên vừa đi không bị chiếu (trừ luật được phép ghi đè `kingSafety` có kiểm soát); luật 50/75 nước vẫn hoạt động để mọi trận đều kết thúc được.
4. **Hết hạn**: gọi `onExpire`, khôi phục luật mặc định, tính lại trạng thái (chiếu/hết nước) ngay; sự kiện `law:expired` vào log.
5. **Property test**: hàng nghìn ván ngẫu nhiên với tổ hợp luật ngẫu nhiên (driver riêng dùng RNG có seed của engine, không thêm thư viện; seed ghi lại — đã cài ở M2: 2×10.000 ván) → không vi phạm bất biến, không treo, trận luôn kết thúc.

### Lịch vote và chọn luật (FR-105..114)
- Lượt đầy đủ thứ `n` xong và `n % 5 == 0` → nếu số luật hoạt động < 4 thì vào pha `VOTING`, ngược lại sự kiện `vote:skipped`.
- Ứng viên = luật bật trong snapshot − đang hoạt động − xung đột − không hợp lệ ở thế hiện tại − đã dùng. Nếu < 4 chưa dùng: thêm lại luật đã dùng (trừ đang hoạt động). Lấy mẫu có trọng số không lặp (Efraimidis–Spirakis) → không có vòng lặp vô hạn. 0 ứng viên → bỏ qua vote.
- **RNG**: seed sinh bằng CSPRNG lúc tạo trận, lưu ở server, **không gửi cho client tới khi trận kết thúc** (chống đoán trước lựa chọn/kết quả random); replay dùng lại seed → tái lập chính xác.
- Pha vote: dừng đồng hồ, deadline = now + 15 s (server). Mỗi người 1 phiếu, gửi là chốt (Q-15). Đủ 2 phiếu hoặc hết giờ → điền phiếu ngẫu nhiên cho người thiếu → đếm → hòa thì random → kích hoạt với `remaining = duration` → tiếp tục đồng hồ. Lượt tiếp theo mới bắt đầu trừ thời hạn.

---

## 6. Realtime và đồng hồ

- **Kết nối**: Socket.IO qua `wss`, xác thực bằng cookie phiên ở handshake, kiểm `Origin`. Mỗi trận là một room.
- **Match Actor**: đối tượng trong bộ nhớ, hàng đợi lệnh tuần tự cho mỗi trận → không race giữa nước đi, vote, timer hết giờ, đầu hàng (NFR-030).
- **Sự kiện có thứ tự**: `match_events(match_id, seq)` unique; client theo dõi `lastSeq`, thiếu thì `match:sync`. Mọi lệnh có `clientActionId` (idempotent) và `expectedVersion`.
- **Đồng hồ server**: lưu `remainingMs[white/black]` + `turnStartedAt`. Khi nhận nước: `elapsed = now − turnStartedAt`; nếu `remaining − elapsed ≤ 0` → thua do hết giờ (kể cả nước đến muộn). Một `setTimeout` phía server bắn đúng lúc hết giờ để kết thúc trận mà không cần client gửi gì (FR-202). Client chỉ hiển thị đếm ngược từ giá trị server gửi. Khi vote: ghi `pausedAt`, không trừ thời gian.
- **Reconnect**: client gửi `lastSeq` → nhận các sự kiện thiếu hoặc snapshot đầy đủ. Trạng thái presence: một người vắng → trận tiếp tục; cả hai vắng → hẹn giờ 60 s rồi huỷ (Q-08).
- **Nhiều thiết bị**: kết nối điều khiển mới nhất nhận quyền; kết nối cũ nhận `match:control-lost` và chuyển sang chỉ xem.
- **Khôi phục sau sự cố (FR-214)**: khi server khởi động, nạp các trận chưa kết thúc từ snapshot gần nhất + sự kiện sau đó. Đề xuất: thời gian server ngừng hoạt động **không trừ** vào đồng hồ người chơi; báo người chơi; nếu ngừng quá 10 phút → cho hai người chọn tiếp tục hoặc huỷ (không cập nhật thống kê; không ai trả lời trong 60 s → huỷ). **Đã duyệt 2026-12-21 (PLAN-M3 P-01).** Khôi phục bằng cách chạy lại lệnh trong event log (P-02).
- **Cài đặt khôi phục (M3.4)**: heartbeat mỗi 5 s trong `system_settings`; khi khởi động, thời gian ngừng = giờ khởi động − heartbeat cuối, ghi sự kiện `recovered`. Actor chạy trên "giờ trận" = giờ server − tổng thời gian ngừng và thời gian hỏi, nên đồng hồ/hạn vote không bị trừ. Ngừng > 10 phút: cả hai phải chọn tiếp tục trong 60 s, nếu không thì huỷ.
- **Giới hạn**: Match Actor trong bộ nhớ ⇒ một process server. Khi cần nhiều instance: định tuyến theo matchId + Socket.IO Redis adapter (để sau, cần duyệt).

### Giao thức thực tế (M3.1, `packages/shared`)
Thay cho danh sách nhiều sự kiện riêng lẻ bên dưới, server chỉ phát một loại sự kiện trạng thái:
- `match:state`: đủ trạng thái trận (`MatchState`), kèm `seq` tăng 1 mỗi lần gửi. Chỉ chứa các nước mới từ `movesFrom`, còn các thông báo ngắn (luật công bố / có hiệu lực / hết hạn, từ chối hòa, presence, khôi phục) nằm trong `notices`.
- Client thấy `seq` nhảy cóc → gửi `match:sync` để nhận trạng thái đầy đủ. Như vậy client không bao giờ phải tự suy ra trạng thái từ chuỗi sự kiện.
- Mọi lệnh client → server trả lời qua acknowledgement `{ ok } | { ok: false, error: { code, params } }`.
- Bảng `match_events` vẫn ghi lệnh + sự kiện như §7. Khôi phục bằng `replayGame` (P-02).

### Danh sách sự kiện WebSocket (M3, thiết kế ban đầu)
| Client → Server | Server → Client |
|-----------------|-----------------|
| `match:join`, `match:sync {lastSeq}` | `match:snapshot`, `match:event {seq, type, data}` |
| `match:move {uci, promotion?}` | `match:ack {clientActionId, ok, error?}` |
| `vote:cast {lawId}` | `vote:open`, `vote:update`, `vote:result`, `vote:skipped` |
| `match:resign`, `match:draw-offer`, `match:draw-respond`, `match:leave` | `law:activated`, `law:expired`, `match:ended`, `match:control-lost`, `presence:update` |

### REST (M3, tiền tố `/api/v1`)
`POST /auth/register` · `POST /auth/login` · `POST /auth/logout` · `GET /me` · `POST /rooms` · `POST /rooms/:code/join` · `GET /matches/:id` · `GET /healthz`

Lỗi trả về dạng `{ code: 'ROOM_FULL', params: {...} }` — client dịch theo `code` (FR-711, không hard-code chuỗi).

---

## 7. Database schema

Postgres, migration Drizzle có phiên bản. Chi tiết cho M1–M3; các bảng sau sẽ thiết kế ở milestone tương ứng (danh sách tên đã có trong RTM).

```
users            id uuid PK, username citext UNIQUE, password_hash, email NULL, email_verified_at,
                 role ('player'|'moderator'|'admin'), status ('active'|'locked'|'deleted'),
                 created_at, deleted_at
                 -- KHÔNG có cột rating/elo/xp/level (CON-005)
sessions         id (hash của token) PK, user_id FK, created_at, last_seen_at, expires_at,
                 user_agent, ip_hash, revoked_at
login_attempts   id, username, ip_hash, success bool, created_at
security_events  id, user_id NULL, type, data jsonb, created_at
rooms            id, code UNIQUE, host_id FK, time_initial_ms, increment_ms, color_pref,
                 status ('open'|'started'|'closed'), match_id NULL, created_at, expires_at
matches          id uuid PK, mode ('friend'|'random'|'ai'), white_id, black_id, ai_level NULL,
                 time_control jsonb, engine_version, law_config_snapshot jsonb, rng_seed (bí mật tới khi kết thúc),
                 status ('active'|'finished'|'cancelled'), result ('1-0'|'0-1'|'1/2'|NULL), end_reason,
                 privacy, version int, created_at, started_at, ended_at
match_events     match_id FK, seq int, event_id uuid UNIQUE, type, payload jsonb,
                 actor_id NULL, client_action_id NULL, server_time timestamptz,
                 PRIMARY KEY (match_id, seq)        -- thứ tự & chống trùng (NFR-020)
match_snapshots  match_id, seq, state jsonb, state_hash, created_at  -- mỗi N sự kiện + khi kết thúc
user_stats       user_id PK, wins, losses, draws, games_completed  -- chỉ cập nhật khi trận 'finished'
audit_logs       id bigserial, actor_id, action, target, data jsonb, prev_hash, hash, created_at
                 -- user DB của app chỉ có quyền INSERT/SELECT (NFR-040)
system_settings  key PK, value jsonb, version, updated_by, updated_at
```

Loại sự kiện trong `match_events`: `move`, `clock_flag`, `vote_opened` (4 luật đề xuất), `vote_cast` (phiếu, có cờ `auto`), `vote_resolved`, `vote_skipped`, `law_activated`, `law_expired`, `draw_offered`, `draw_responded`, `resign`, `player_disconnected`, `player_reconnected`, `match_ended`, `match_cancelled`, `server_recovered`. → Lịch sử trận, replay và thống kê đều suy ra từ đây (FR-603..606).

---

## 8. Bảo mật

| Lớp | Biện pháp |
|-----|-----------|
| Mật khẩu | Argon2id (tham số theo khuyến nghị OWASP), kiểm độ dài tối thiểu, khoá tạm sau N lần sai theo username + IP |
| Phiên | Token ngẫu nhiên 256-bit, chỉ lưu hash trong DB; cookie `HttpOnly; Secure; SameSite=Lax`; xoay token khi đăng nhập; thu hồi được |
| CSRF | Kiểm `Origin`/`Referer` + token double-submit cho REST thay đổi dữ liệu |
| XSS | React escape mặc định; cấm `dangerouslySetInnerHTML` (lint); CSP chặt qua `@fastify/helmet` |
| SQL injection | Chỉ truy vấn có tham số (Drizzle) |
| Input | zod cho mọi REST body và mọi payload WebSocket; giới hạn kích thước gói |
| Rate limit | Theo IP và user cho REST, theo socket cho sự kiện WS; dò mã phòng bị giới hạn chặt |
| WebSocket | Xác thực ở handshake, kiểm Origin, chỉ người chơi của trận mới gửi được lệnh trận |
| Gian lận game | Server-authoritative, idempotency, seq, expectedVersion, seed RNG bí mật |
| Hạ tầng | Chỉ mở 80/443 (+SSH bằng key); Postgres không mở ra ngoài; secret trong `.env` (không commit, có `.env.example`); container chạy user không phải root; cập nhật bảo mật định kỳ |
| Log | pino redact mật khẩu, token, cookie, email; IP lưu dạng hash |
| Upload | Whitelist định dạng, giới hạn dung lượng & kích thước ảnh, re-encode bằng sharp, tên file ngẫu nhiên, phục vụ với Content-Type cố định và `nosniff` |

---

## 9. Deploy và backup

- **Môi trường**: `development` (máy bạn, Docker Compose), `test` (DB riêng tạo/xoá trong test và CI), `production` (VM). Staging: xem Q-17.
- **Compose production**: `caddy`, `server`, `worker`, `postgres`, `uptime-kuma` (tuỳ chọn). Web build tĩnh do Caddy phục vụ.
- **Deploy**: build image trong GitHub Actions → deploy thủ công có xác nhận (NFR-081). Graceful shutdown: ngừng nhận trận mới, chờ/ghim trận đang chơi; vì event log ghi trước khi phát nên restart không mất nước đã xác nhận.
- **Backup**: `pg_dump -Fc` hằng ngày + trước mỗi migration → SHA-256 → giữ 7 bản ngày + 4 bản tuần trên VM, **và một bản ra ngoài VM** (bắt buộc vì VM free có thể bị thu hồi; nơi lưu cần bạn chọn). Diễn tập restore vào DB trống mỗi milestone, ghi kết quả vào STATUS.
**Thực tế sau M7 (2026-12-23):** chưa có process `worker` riêng và chưa dùng pg-boss. Việc nền chạy trong process server: AI trong 1 worker thread (PLAN-M4 A-03), phân tích sau trận mỗi việc 1 worker thread, hàng đợi FIFO 1 việc (`apps/server/src/analysis/`), dọn dẹp mỗi giờ trên scheduler của server (`admin/cleanup.ts`). Sao lưu là script chạy tay `npm run db:backup | db:verify | db:restore` (`apps/server/src/ops/`); lịch chạy hằng ngày và bản sao ngoài máy chờ chủ dự án chọn nơi lưu (miễn phí). Module server nằm thẳng trong `apps/server/src/<module>/` (auth, rooms, match, ai, profile, social, chat, matchmaking, admin, moderation, spectate, analysis, ops).
- **Mục tiêu** (đề xuất): RPO ≤ 24 h cho dữ liệu tổng thể; nước đi/vote đã xác nhận không mất khi process crash (đã nằm trong Postgres); RTO ≤ 4 h khi phải dựng VM mới.

---

## 10. Milestone và tiêu chí nghiệm thu

| M | Nội dung | Tiêu chí nghiệm thu (đều phải có lệnh test thật + kết quả ghi trong STATUS) |
|---|----------|------------------------------------------------------------------------------|
| **M1** | Monorepo (npm workspaces, TS strict, ESLint, Prettier, Vitest); `packages/engine/core` đầy đủ luật chuẩn + đồng hồ thuần + xin hòa/đầu hàng; `packages/i18n` khung + kiểm thiếu khoá; CLI chơi 2 người trong terminal để chạy thử; `DEPENDENCIES.md` | Perft khớp số liệu chuẩn cho các vị trí kiểm tra; test hòa/chiếu hết/hết nước/nhập thành/en passant/phong cấp pass; `npm test`, `npm run lint`, `npm run typecheck` xanh |
| **M2** | `packages/engine/laws`: registry, resolver, chọn luật, vote (logic thuần), thời hạn, tối đa 4; 5–10 luật đầu (đặc tả trong LAWS.md, **duyệt trước khi code luật**) | Mỗi luật ≥ 2 test; property test ≥ 10.000 ván ngẫu nhiên không vi phạm bất biến, đều kết thúc; test lịch vote/hòa phiếu/thời hạn/hết hạn pass |
| **M3** | Server + web: đăng ký/đăng nhập tối thiểu, phòng riêng, bàn cờ, vote realtime, đồng hồ server, reconnect, event log, khôi phục sau restart, Docker Compose, chọn & deploy hosting (cần bạn duyệt + tạo tài khoản) | E2E: 2 trình duyệt chơi hết ván có vote; test ngắt kết nối/vote khi ngắt/cả hai ngắt/kill server giữa trận; test client ác ý |
| M4 | AI Easy/Medium/Hard + AI vote; worker + Stockfish; mô phỏng cân bằng | Như RTM FR-230..235, FR-118, FR-129 |
| M5 | Profile, avatar, lịch sử, replay, thống kê, cài đặt, khôi phục tài khoản, mobile UI, a11y kiểm định | Replay khớp 100% trận test; axe không lỗi nghiêm trọng |
| M6 | Đủ 50 luật, matchmaking, bạn bè, chặn, chat, tutorial | Như RTM |
| M7 | Admin/Moderator, kiểm duyệt, kháng cáo, phân tích sau trận, spectator, help, cộng đồng, giải đấu, cosmetic, pháp lý, giám sát đầy đủ | Như RTM + nghiệm thu cuối NFR-091 |

---

## 11. Giới hạn đã biết của hạ tầng miễn phí
- Một VM, không HA → có thời gian chết khi bảo trì/sự cố.
- Oracle có thể thu hồi VM idle hoặc đổi hạn mức → backup ngoài VM là bắt buộc.
- CPU hạn chế → Deep Analysis xếp hàng, chạy chậm; AI Hard có giới hạn thời gian nghĩ.
- Không có dịch vụ kiểm duyệt nội dung ảnh/văn bản miễn phí tin cậy → heuristic local + người duyệt (Q-14).
- Email chỉ hoạt động nếu bạn cấp tài khoản SMTP miễn phí; mặc định dùng mã khôi phục.
- Tên miền: subdomain miễn phí (vd DuckDNS) hoặc tên miền của bạn — mình không mua gì.
