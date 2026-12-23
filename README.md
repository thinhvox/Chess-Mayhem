<div align="center">

<img src="docs/images/banner.png" alt="Chess Mayhem" width="100%">

<br>

[![CI](https://github.com/thinhvox/Chess-Mayhem/actions/workflows/ci.yml/badge.svg)](https://github.com/thinhvox/Chess-Mayhem/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![Fastify](https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?logo=socketdotio&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

**Tiếng Việt** · [English](README.en.md)

[Cách chơi](#cách-chơi) · [Tính năng](#tính-năng) · [Cài đặt](#cài-đặt) · [Kiến trúc](#kiến-trúc) · [Tài liệu](#tài-liệu)

</div>

---

**Chess Mayhem** là game cờ vua online mà luật thay đổi ngay giữa ván. Cứ sau mỗi 5 lượt, hai người chơi cùng vote một trong bốn luật đặc biệt. Luật thắng sẽ làm đảo lộn bàn cờ trong vài lượt, rồi cờ trở lại bình thường.

<img src="docs/images/vote.png" alt="Màn hình vote luật đặc biệt giữa ván cờ">

## Cách chơi

1. **Chơi như cờ vua thường** trong 5 lượt đầu.
2. **Vote luật:** cả hai có 15 giây để chọn 1 trong 4 luật. Chọn khác nhau thì hệ thống bốc ngẫu nhiên.
3. **Chuẩn bị:** hai bên biết trước luật sắp tới và còn được đi thêm một chút.
4. **Luật có hiệu lực** trong vài lượt, áp dụng cho cả hai bên. Sau đó lại vote tiếp.

Vài luật trong số 50 luật:

| Luật | Tác dụng |
|---|---|
| Tốt Xung Phong | Tốt được tiến 2 ô từ bất kỳ hàng nào |
| Bàn Cờ Vòng | Xe và Hậu đi xuyên từ cột h sang cột a và ngược lại |
| Hậu Phi Mã | Hậu được đi và ăn thêm như quân mã |
| Thánh Địa Trung Tâm | Quân đứng ở 4 ô trung tâm không thể bị ăn |
| Vua Chiếm Đỉnh | Đưa vua vào một trong 4 ô trung tâm là thắng ngay |

Mô tả đầy đủ cả 50 luật: [docs/LAWS.md](docs/LAWS.md).

## Tính năng

**Trong ván cờ**
- Đi trước (premove), vẽ mũi tên, đồng hồ có cộng giây, tự kết nối lại khi mất mạng
- 50 luật đặc biệt, mỗi luật có hình minh hoạ và âm thanh riêng
- Phân tích từng nước sau trận, xem lại ván cờ, đấu lại với cùng đối thủ

**Tìm người chơi**
- Phòng riêng qua link mời, ghép đối thủ ngẫu nhiên, đấu với máy ở 3 mức
- Bạn bè, chat, mời vào phòng, xem trận đang diễn ra

**Cá nhân hoá**
- 5 màu bàn cờ, 3 kiểu quân, âm thanh và nhạc nền
- Tiếng Việt và tiếng Anh, dùng được trên điện thoại, hướng dẫn 15 bước cho người mới

**Quản trị**
- Phân quyền Admin/Moderator, báo cáo, hình phạt, kháng nghị, nhật ký kiểm toán, chế độ bảo trì

<table>
  <tr>
    <td width="50%"><img src="docs/images/match.png" alt="Ván cờ với một luật đang có hiệu lực"><br><sub>Một luật đang có hiệu lực</sub></td>
    <td width="50%"><img src="docs/images/laws.png" alt="Danh sách 50 luật đặc biệt"><br><sub>50 luật đặc biệt</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/tutorial.png" alt="Hướng dẫn từng bước"><br><sub>Hướng dẫn từng bước</sub></td>
    <td><img src="docs/images/lobby.png" alt="Sảnh chơi"><br><sub>Sảnh chơi</sub></td>
  </tr>
</table>

<details>
<summary>Giao diện trên điện thoại</summary>
<br>
<img src="docs/images/mobile.png" alt="Ván cờ trên điện thoại" width="280">
</details>

## Cài đặt

Cần có [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```sh
git clone https://github.com/thinhvox/Chess-Mayhem.git
cd Chess-Mayhem
cp .env.example .env          # rồi đổi mật khẩu và salt trong .env
docker compose up -d --build
```

Mở <http://localhost:8080>. Muốn thử hai người trên một máy thì mở thêm một cửa sổ ẩn danh.

Dừng game bằng `docker compose down`, dữ liệu vẫn được giữ lại.

<details>
<summary><b>Chạy để phát triển</b></summary>

Cần thêm Node.js 24 trở lên.

```sh
npm install
docker compose up -d db       # PostgreSQL ở 127.0.0.1:5433
npm run server                # API: http://localhost:3000/api/v1
npm run web                   # giao diện: http://localhost:5173
```

| Lệnh | Việc làm |
|---|---|
| `npm run check` | Kiểu dữ liệu, lint, format, bản dịch và toàn bộ test |
| `npm run e2e` | Chơi thử tự động bằng trình duyệt thật (Playwright) |
| `npm run cli` | Chơi hai người trong terminal, không cần database |
| `npm run test:property` | Kiểm tra luật bằng hàng nghìn ván ngẫu nhiên |

Test của server dùng PostgreSQL thật, mỗi file test có một database tạm riêng.

</details>

## Kiến trúc

Server là nơi quyết định mọi thứ: kiểm tra nước đi, chạy đồng hồ, đếm vote. Trình duyệt chỉ hiển thị và gửi yêu cầu.

```mermaid
flowchart LR
    B["Trình duyệt<br/>React + Vite"] -->|HTTP| C["Caddy"]
    B <-->|WebSocket| C
    C --> S["Server<br/>Fastify + Socket.IO"]
    S --> E["Engine cờ<br/>50 luật + máy chơi"]
    S --> D[("PostgreSQL")]
```

| Thư mục | Nội dung |
|---|---|
| [`packages/engine`](packages/engine) | Luật cờ, 50 luật đặc biệt, máy chơi cờ và phân tích |
| [`packages/shared`](packages/shared) | Giao thức chung giữa web và server |
| [`packages/i18n`](packages/i18n) | Bản dịch tiếng Việt và tiếng Anh |
| [`apps/server`](apps/server) | API, trận đấu realtime, database |
| [`apps/web`](apps/web) | Giao diện người chơi |
| [`apps/cli`](apps/cli) | Bản chơi trong terminal |
| [`e2e`](e2e) | Kịch bản chơi thử bằng trình duyệt |

Engine, quân cờ, hình luật, âm thanh và nhạc nền đều tự làm trong dự án.

## Tài liệu

| | |
|---|---|
| [LAWS.md](docs/LAWS.md) | Quy tắc chính xác của 50 luật |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Thiết kế hệ thống |
| [BALANCE.md](docs/BALANCE.md) | Số liệu cân bằng từ các ván máy tự đấu |
| [OPERATIONS.md](docs/OPERATIONS.md) | Quản trị, mở online, sao lưu và khôi phục |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Cách đóng góp |

Toàn bộ tài liệu: [docs/](docs/README.md). Tình trạng hiện tại: [STATUS.md](docs/STATUS.md).
