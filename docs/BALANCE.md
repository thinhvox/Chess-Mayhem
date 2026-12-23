# BALANCE — Đo cân bằng bằng AI tự đấu (D-019, PLAN-M4 M4.2)

Ngày đo: 2026-12-23 · Máy dev Windows 11, 11 worker thread · Script: `packages/engine/scripts/ai-match.ts`

## Cách đo
- Cùng một AI (mức **Medium**: iterative deepening 3 nửa nước + quiescence, giới hạn 80.000 nút/nước, chọn ngẫu nhiên trong các nước kém ≤ 0,3 tốt) cầm cả hai màu.
- Chế độ **có luật**: luật đến từ vote thật (mỗi 5 lượt, 4 lựa chọn, cả hai AI vote theo chiến lược Medium), D-019 A (công bố trước 1 lượt) đang bật.
- Chế độ **không luật**: cờ chuẩn.
- Mỗi ván dùng seed riêng (tái lập được: chỉ giới hạn số nút, không giới hạn thời gian). Ván quá 300 nửa nước tính như hòa.
- Lệnh: `node --import tsx scripts/ai-match.ts <số ván> medium <seed đầu> laws|plain` (chạy trong `packages/engine`).

## Kết quả
| Chế độ | Số ván | Trắng thắng | Đen thắng | Hòa / dừng | **Điểm của Trắng** | Khoảng tin cậy 95% | Số nửa nước TB |
|--------|-------:|------------:|----------:|-----------:|-------------------:|-------------------:|---------------:|
| Có luật (seed 1–132) | 132 | 104 | 24 | 4 | **80,3%** | ± 6,8 | 120 |
| Không luật (seed 1–88) | 88 | 47 | 26 | 15 | **61,9%** | ± 10,1 | 162 |

- Chênh lệch: **+18,4 điểm phần trăm** cho Trắng khi có luật (z ≈ 2,96, tức khoảng p < 0,01): khác biệt **có ý nghĩa thống kê**.
- Lý do kết thúc khi có luật: chiếu hết 124, King of the Hill (L-010) 4, thiếu quân 2, 50 nước 1, quá 300 nửa nước 1.
- Số lần luật có hiệu lực (132 ván): L-002 126 · L-007 125 · L-003 110 · L-004 108 · L-001 100 · L-009 88 · L-005 72 · L-006 66 · L-010 37 · L-008 25.

## Đọc kết quả thế nào
- Ở mức Medium, Trắng vốn đã có lợi (61,9%, cao hơn cờ người ~54–56% vì AI yếu khuếch đại lợi thế đi trước).
- Có luật thì lợi thế này **tăng rõ**. Giả thuyết chính: luật luôn có hiệu lực sau nước của Đen, nên **Trắng luôn là bên đi nước đầu tiên dưới luật mới** và khai thác được trước (chiến thuật mới, quân bị lộ). D-019 A (công bố trước 1 lượt) không đủ bù, ít nhất với AI hiện tại: search của AI chỉ dùng luật *đang* có hiệu lực, chưa tính trước luật *sắp* có hiệu lực, nên không tự phòng thủ trước.
- Giới hạn: một mức AI (Medium); Hard chậm quá để đo hàng trăm ván trên máy dev. Cần đo lại sau khi đổi luật hoặc cải thiện AI.

## Đo lại sau D-021 (2026-12-23)
Cùng cách đo, cùng AI Medium, cùng seed (có luật: 1–132; không luật: 1–88). Lệnh: `node --import tsx scripts/ai-match.ts 132 medium 1 laws <all|legacy> <off|c|cb>` trong `packages/engine` (`c` = bộ lọc G-05d, `cb` = G-05d + luân phiên G-05e). Máy dev, 11 worker; mỗi lượt 132 ván mất 8–11 phút.

| Cấu hình | Bộ luật | Trắng thắng | Đen thắng | Hòa / dừng | **Điểm của Trắng** | KTC 95% | Nửa nước TB |
|----------|---------|------------:|----------:|-----------:|-------------------:|--------:|------------:|
| Không chỉnh (như lần đo đầu) | 10 luật L-001–L-010 | 104 | 24 | 4 | **80,3%** | ± 6,8 | 120 |
| C (bộ lọc ăn quân) | 10 luật | 96 | 28 | 8 | **75,8%** | ± 7,3 | 129 |
| **C + B (luân phiên)** | 10 luật | 62 | 64 | 6 | **49,2%** | ± 8,5 | 122 |
| Không chỉnh | 50 luật | 107 | 22 | 3 | **82,2%** | ± 6,5 | 101 |
| C | 50 luật | 99 | 29 | 4 | **76,5%** | ± 7,2 | 111 |
| **C + B — cấu hình của trận mới trên server** | 50 luật | 63 | 67 | 2 | **48,5%** | ± 8,5 | 115 |
| Không luật (đo lại) | — | 47 | 26 | 15 | **61,9%** | ± 10,1 | 162 |

- Dòng "Không chỉnh, 10 luật" ra **đúng từng ván** như lần đo đầu (104/24/4): phép đo tái lập được, so sánh giữa các dòng là công bằng.
- **C một mình chỉ giảm ~5 điểm** (80,3 → 75,8; 82,2 → 76,5): vẫn > 65%, nên theo D-021 bước 4 đã cài B.
- **C + B đưa điểm của Trắng về ~49%** (cả 10 lẫn 50 luật), dưới ngưỡng 65% của D-021 → **dừng chỉnh**. Điều này khớp giả thuyết ban đầu: lợi thế chủ yếu đến từ việc Trắng *luôn* là bên đi đầu dưới luật mới.
- Lưu ý: 48,5% thấp hơn mức của cờ không luật (61,9%) — tức là khi có luật, lợi thế đi trước vốn có của Trắng gần như bị triệt tiêu. Khác biệt so với 50% nằm trong sai số (± 8,5). Chỉ đo với một mức AI (Medium); người chơi thật có thể khác. Nên đo lại khi đổi luật hoặc AI.

## Đo thêm 400 ván (2026-12-23, seed 133–532)
Cùng cách đo, cấu hình của trận mới trên server (C + B, 50 luật), AI Medium. Lệnh: `node --import tsx scripts/ai-match.ts 400 medium 133 laws all cb` (30 phút). Theo yêu cầu của chủ dự án, đợt này không đo thêm cờ thường.

| Đợt | Số ván | Trắng thắng | Đen thắng | Hòa / dừng | **Điểm của Trắng** | KTC 95% |
|-----|-------:|------------:|----------:|-----------:|-------------------:|--------:|
| Seed 1–132 | 132 | 63 | 67 | 2 | 48,5% | ± 8,5 |
| Seed 133–532 | 400 | 205 | 186 | 9 | 52,4% | ± 4,9 |
| **Gộp** | **532** | **268 (50,4%)** | **253 (47,6%)** | **11 (2,1%)** | **51,4%** | **± 4,2** |

- 50% nằm trong khoảng tin cậy: **chưa thấy bên nào có lợi**. Dưới xa ngưỡng 65% của D-021.
- Lý do kết thúc (400 ván mới): chiếu hết 381, `bare_king` 8, quá 300 nửa nước 4, thiếu quân 3, 50 nước 2, King of the Hill 1, `royal_march` 1. Trung bình 114 nửa nước.
- Cả 50 luật đều đã có hiệu lực ít nhất một lần. Hiếm nhất: L-041 4 lần, L-043 6, L-010 10, L-042 14, L-050 15, L-008 17.

## Lịch sử: đề xuất trước D-021 (đã được chủ dự án quyết, xem D-021)

Đổi luật chơi là quyết định của chủ dự án, nên chưa đổi gì; đã ghi vào STATUS "Câu hỏi mở" (Q-18). Các phương án lấy từ D-019:
- **C kèm A (đề xuất chính, đúng như D-019 đã dự liệu "nếu số liệu M4 cho thấy vẫn lệch"):** mở rộng G-05c — không đưa ra vote luật cho Trắng (bên sẽ đi đầu dưới luật mới) một nước ăn quân mới có lợi, tính bằng trao đổi quân tĩnh. Giữ nhịp vote 5 lượt; giảm nhẹ đa dạng luật.
- **B (luân phiên):** vote lẻ có hiệu lực sau nước của Đen, vote chẵn sau nước của Trắng. Chia đều lợi thế đi đầu trên cả ván, nhưng phá nhịp "đúng 5 lượt đầy đủ" (SPEC §12) — D-019 từng không khuyến nghị.
- **Cải thiện AI trước** (search tính cả luật sắp có hiệu lực), rồi đo lại: không đổi luật, nhưng nếu nguyên nhân là cấu trúc thì người chơi thật vẫn chịu.
- Với bất kỳ lựa chọn nào: đo lại bằng script này (cùng seed) và cập nhật file này.
