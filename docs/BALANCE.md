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

## Đề xuất (CHỜ CHỦ DỰ ÁN QUYẾT, chưa cài)
Đổi luật chơi là quyết định của chủ dự án, nên chưa đổi gì; đã ghi vào STATUS "Câu hỏi mở" (Q-18). Các phương án lấy từ D-019:
- **C kèm A (đề xuất chính, đúng như D-019 đã dự liệu "nếu số liệu M4 cho thấy vẫn lệch"):** mở rộng G-05c — không đưa ra vote luật cho Trắng (bên sẽ đi đầu dưới luật mới) một nước ăn quân mới có lợi, tính bằng trao đổi quân tĩnh. Giữ nhịp vote 5 lượt; giảm nhẹ đa dạng luật.
- **B (luân phiên):** vote lẻ có hiệu lực sau nước của Đen, vote chẵn sau nước của Trắng. Chia đều lợi thế đi đầu trên cả ván, nhưng phá nhịp "đúng 5 lượt đầy đủ" (SPEC §12) — D-019 từng không khuyến nghị.
- **Cải thiện AI trước** (search tính cả luật sắp có hiệu lực), rồi đo lại: không đổi luật, nhưng nếu nguyên nhân là cấu trúc thì người chơi thật vẫn chịu.
- Với bất kỳ lựa chọn nào: đo lại bằng script này (cùng seed) và cập nhật file này.
