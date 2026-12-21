# LAWS — Đặc tả Luật Đặc Biệt

Mục tiêu: 50 luật (làm 5–10 luật trước). Mỗi luật điền đủ theo mẫu (SPEC §11).

Trạng thái bộ 10 luật đầu (L-001 → L-010): **ĐÃ DUYỆT (2026-12-21)**, cùng các quy tắc chung G-03, G-05c, G-08. Cài đặt ở M2.
Ngày: 2026-12-21

## Quy tắc chung
- Vote sau mỗi 5 lượt đầy đủ (5 nước Trắng + 5 nước Đen).
- Chọn ngẫu nhiên 4 luật hợp lệ, có trọng số theo độ hiếm.
- Hết 15 giây chưa vote → hệ thống vote ngẫu nhiên thay người chơi đó. Hòa phiếu → chọn ngẫu nhiên.
- Tối đa 4 luật hoạt động cùng lúc; nếu đã đủ 4 thì bỏ qua lượt vote.
- Thời hạn tính bằng lượt đầy đủ. Luật thắng vote được **công bố ngay** nhưng chỉ có hiệu lực sau **1 lượt chờ** (D-019); thời hạn đếm từ lượt kế tiếp sau lượt chờ.
- Mỗi luật chỉ kích hoạt 1 lần mỗi trận; còn dưới 4 luật chưa dùng thì làm mới pool (trừ luật đang hoạt động).

### Quy tắc chung bổ sung (đề xuất cùng bộ luật này)
Các quy tắc G-xx áp dụng cho **mọi** luật, để luật đặc biệt không bao giờ tạo ra thế cờ sai. Mục có dấu ★ là thay đổi hành vi đã được duyệt riêng (2026-12-21).

- **G-01 Thời điểm và công bằng lượt.** Vote diễn ra sau nước của Đen kết thúc lượt 5, 10, 15… Luật thắng vote được công bố, rồi hai bên mỗi bên đi 1 nước khi đã biết luật (lượt chờ, D-019 đã duyệt). Luật có hiệu lực khi **Trắng** sắp đi. Nước của Đen kết thúc lượt chờ phải giữ vua an toàn theo luật sắp có hiệu lực. Nếu lúc có hiệu lực luật làm bên vừa đi bị chiếu hoặc làm ván kết thúc ngay, luật bị huỷ và trả lại pool. Thời hạn đếm theo lượt đầy đủ, nên trong thời gian luật hoạt động **mỗi bên có đúng cùng số nước đi**. Luật hết hạn ngay sau nước của Đen kết thúc lượt cuối.
- **G-02 Luật chuẩn là mặc định.** Luật chỉ thay đổi đúng những gì ghi trong "Hiệu ứng chính xác". Mọi thứ khác giữ nguyên luật cờ chuẩn (engine M1).
- **G-03 ★ Nguyên tắc "khống chế ô".** Khi kiểm tra chiếu, kiểm tra ô vua được đi, và kiểm tra điều kiện nhập thành, một ô bị tấn công nếu nó bị tấn công **theo luật chuẩn**, **hoặc** theo các nước ăn quân mà luật đang hoạt động **thêm vào**. Luật chỉ **hạn chế** nước đi (ví dụ cấm tốt ăn quân, cấm ăn quân ở vùng nào đó) thì **không** làm mất khả năng chiếu và khống chế ô của quân đó.
  - Lý do: khi một luật hết hạn, các ô bị tấn công chỉ có thể **giảm** (luật thêm hết hạn) hoặc giữ nguyên (luật hạn chế hết hạn). Vì vậy sẽ **không bao giờ** xảy ra cảnh vua của bên không đến lượt đang bị chiếu, tức một thế cờ không hợp lệ. Cờ chuẩn cũng vậy: quân bị ghim vẫn chiếu được vua đối phương.
  - Hệ quả người chơi thấy được: ví dụ với L-002 (tốt không được ăn quân), tốt vẫn chiếu được vua, và vua vẫn không được đi vào ô tốt đối phương khống chế.
  - Phương án khác: luật hạn chế cũng làm mất khả năng chiếu. Khi đó phải có thêm cơ chế xử lý lúc hết hạn (hoãn hết hạn, hoặc cấm vua đứng ở ô bị khống chế theo cả hai cách tính). Phức tạp hơn, dễ sinh lỗi và khó giải thích cho người chơi.
- **G-04 Không bao giờ ăn vua.** Nước đi hợp lệ = nước không để vua mình bị tấn công (theo G-03). Chiếu hết và hết nước tính trên tập nước hợp lệ hiện hành, tức đã gồm hiệu ứng của mọi luật đang hoạt động.
- **G-05 Điều kiện hợp lệ chung.** Ngoài điều kiện riêng, một luật chỉ được đưa vào 4 lựa chọn khi đủ cả 3 điều kiện sau:
  - (a) Không xung đột với luật đang hoạt động.
  - (b) Nếu luật được kích hoạt ở thế cờ hiện tại, vua Đen (bên vừa đi) không bị tấn công.
  - (c) ★ Nếu luật được kích hoạt, Trắng **không** có nước chiếu hết ngay lập tức mà trước khi kích hoạt không có. Mục đích: tránh luật trao chiến thắng tức thì cho bên đi trước. Chi phí tính toán nhỏ (kiểm tra chiếu hết trong 1 nước). "Thắng ngay" gồm cả điều kiện thắng của luật (L-010).
  - (b2) *Làm rõ khi cài đặt M2:* kích hoạt luật không được làm ván kết thúc ngay: Trắng vẫn còn nước đi hợp lệ, và không phát sinh hòa vì thiếu quân. Ví dụ: L-002 không được đưa vào vote khi Trắng đang bị chiếu và cách thoát duy nhất là tốt ăn quân, vì như vậy luật trao chiến thắng ngay cho Đen.
- **G-06 Nước đi do luật tạo ra.**
  - Không tạo ô bắt tốt qua đường, trừ khi luật ghi rõ.
  - Tốt đến hàng cuối bằng bất kỳ cách nào đều phải phong cấp.
  - Không luật nào được đặt tốt lên hàng 1 hoặc hàng 8 mà không phong cấp.
  - Quyền nhập thành mất khi vua hoặc xe rời ô gốc bằng bất kỳ cách nào, kể cả bằng nước do luật tạo ra.
  - Nước của tốt reset bộ đếm 50 nước, trừ khi luật ghi khác.
- **G-07 Lặp thế cờ** (Q-06): khoá vị trí gồm vị trí quân, bên đi, quyền nhập thành, ô bắt tốt qua đường, các luật đang hoạt động và trạng thái riêng của luật. **Không** gồm số lượt còn lại. Hòa tự động khi lặp 3 lần (D-016).
- **G-08 ★ Giới hạn độ dài ván:** đủ **300 lượt đầy đủ** thì ván hòa, lý do "giới hạn số nước".
  - Lý do: một số luật (L-003) cho tốt đi lùi mà không reset bộ đếm 50 nước, và luật có thể được kích hoạt lại sau khi làm mới pool. Vì vậy luật 50 nước một mình không còn đảm bảo mọi ván đều kết thúc (SPEC §11, §17).
  - Ván cờ chuẩn rất hiếm khi vượt 150 lượt.
- **G-09 Độ ưu tiên** (thứ tự chạy hook khi sinh nước đi):
  - Dải 100: luật **thêm** nước đi.
  - Dải 200: luật **hạn chế** nước đi. Chạy sau dải 100, nên hạn chế thắng thêm. Ví dụ: một nước ăn quân do luật thêm vào vẫn bị cấm nếu quân bị ăn đang được luật bảo vệ.
  - Dải 300: luật về điều kiện thắng/hòa.
  - Cùng dải: theo thứ tự kích hoạt. Mọi thứ đều tất định.
- **G-10 Thiếu quân:** dùng quy tắc chuẩn của engine, trừ khi luật ghi khác (L-006, L-005). Khi một luật kích hoạt hoặc hết hạn, engine tính lại trạng thái ván ngay: chiếu hết, hết nước, thiếu quân.

## Độ hiếm
| Độ hiếm | Trọng số mặc định |
|---------|-------------------|
| Common | 50 |
| Uncommon (Powerful) | 30 |
| Rare | 15 |
| Very Rare | 5 |

### Xác suất xuất hiện với bộ 10 luật đề xuất
Mô phỏng 1.000.000 lần chọn 4 trong 10 luật bằng lấy mẫu có trọng số không lặp, đúng thuật toán ở ARCHITECTURE §5. Giả định cả 10 luật đều hợp lệ.

| Độ hiếm | Số luật | Xác suất **một** luật có mặt trong 4 lựa chọn |
|---------|---------|-----------------------------------------------|
| Common | 4 | 57,5% |
| Uncommon | 3 | 39,6% |
| Rare | 2 | 21,7% |
| Very Rare | 1 | 7,6% |

Khi thư viện lên 50 luật, các tỉ lệ này sẽ giảm. Trọng số Admin chỉnh được ở M7.

## Mẫu một luật
### L-XXX: Tên tiếng Anh / Tên tiếng Việt
- Danh mục: Movement / Capture / Piece ability / Board / Defense / Offense / Win-Draw / Other
- Mô tả (VI):
- Mô tả (EN):
- Hiệu ứng chính xác:
- Thời hạn (lượt):
- Sức mạnh (1–5):
- Độ hiếm:
- Điều kiện hợp lệ (được đưa vào vote khi):
- Điều kiện kích hoạt:
- Tương thích với:
- Xung đột với:
- Độ ưu tiên:
- Khi hết hạn:
- Ảnh hưởng tới vua / chiếu / nhập thành / bắt tốt qua đường / phong cấp:
- Test case:
  1.
  2.

---

## Danh sách luật

### Tổng quan 10 luật đề xuất
| ID | Tên (EN / VI) | Danh mục | Độ hiếm | Thời hạn | Sức mạnh | Kiểu tác động | Xung đột |
|----|---------------|----------|---------|----------|----------|---------------|----------|
| L-001 | Pawn Charge / Tốt Xung Phong | Movement | Common | 4 | 2 | Thêm nước | — |
| L-002 | Pawn Truce / Tốt Đình Chiến | Capture | Common | 3 | 2 | Hạn chế | L-007 |
| L-003 | Pawn Retreat / Tốt Lui Binh | Movement | Common | 5 | 2 | Thêm nước | — |
| L-004 | Sanctuary / Thánh Địa Trung Tâm | Board | Common | 6 | 2 | Hạn chế | — |
| L-005 | Camel Knights / Mã Lạc Đà | Piece ability | Uncommon | 4 | 3 | Thêm nước + tấn công | — |
| L-006 | Bishop Shift / Tượng Đổi Màu | Piece ability | Uncommon | 6 | 2 | Thêm nước (không ăn) | — |
| L-007 | Pawn Sidestrike / Tốt Đánh Ngang | Offense | Uncommon | 3 | 3 | Thêm nước + tấn công | L-002 |
| L-008 | Royal Guard / Cận Vệ Hoàng Gia | Defense | Rare | 5 | 3 | Hạn chế | — |
| L-009 | Wraparound / Bàn Cờ Vòng | Board | Rare | 4 | 4 | Thêm nước + tấn công | — |
| L-010 | King of the Hill / Vua Chiếm Đỉnh | Win-Draw | Very Rare | 4 | 5 | Điều kiện thắng | — |

Phân bố: 4 Common, 3 Uncommon, 2 Rare, 1 Very Rare. Thời hạn từ 3 đến 6 lượt. Với vote mỗi 5 lượt, chỉ luật 6 lượt mới chồng sang chu kỳ vote sau, nên trường hợp "đủ 4 luật" sẽ hiếm cho tới khi có thêm luật dài.

---

### L-001: Pawn Charge / Tốt Xung Phong
- **Danh mục:** Movement
- **Mô tả (VI):** Tốt được tiến thẳng 2 ô từ bất kỳ hàng nào, không chỉ ở hàng xuất phát.
- **Mô tả (EN):** Pawns may advance two squares from any rank, not only from their starting rank.
- **Hiệu ứng chính xác:**
  - Tốt của cả hai bên có thêm nước tiến thẳng 2 ô, khi ô ngay trước và ô đích đều trống.
  - Áp dụng cho tốt ở bất kỳ hàng nào, trừ khi ô đích là hàng cuối. Tốt không được đi 2 ô để phong cấp.
  - Nước này không ăn quân.
  - Nước 2 ô từ **hàng xuất phát** vẫn là nước chuẩn và tạo ô bắt tốt qua đường như thường. Nước 2 ô từ hàng khác **không** tạo ô bắt tốt qua đường (G-06).
  - Nước đi này reset bộ đếm 50 nước như mọi nước tốt.
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Mỗi bên có ít nhất 1 tốt đã rời hàng xuất phát và có thể đi 2 ô theo luật này (2 ô phía trước trống, ô đích không phải hàng cuối).
- **Điều kiện kích hoạt:** Có hiệu lực ngay khi thắng vote.
- **Tương thích với:** L-002 → L-010
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước)
- **Khi hết hạn:** Mất nước đi 2 ô ngoài hàng xuất phát. Không thay đổi vị trí quân.
- **Ảnh hưởng:**
  - Vua / chiếu: không thêm ô bị tấn công, vì nước này không ăn quân. Có thể dùng nước đi 2 ô để chặn chiếu.
  - Nhập thành: không ảnh hưởng.
  - Bắt tốt qua đường: chỉ nước 2 ô từ hàng xuất phát mới tạo ô bắt tốt qua đường.
  - Phong cấp: không được phong cấp bằng nước đi 2 ô.
- **Test case:**
  1. Tốt trắng e4, ô e5 và e6 trống → `e4e6` hợp lệ. Tốt trắng đi qua ô e5, nhưng tốt đen ở d6 hoặc f6 **không** được bắt tốt qua đường ở e5.
  2. Tốt trắng e6, ô e7 và e8 trống → `e6e8` **không** hợp lệ (không được đi 2 ô để phong cấp). `e6e7` vẫn hợp lệ.
  3. Tốt trắng e3, có quân ở e4 → `e3e5` không hợp lệ (bị chặn).
  4. Tốt trắng e2 → `e2e4` vẫn tạo ô bắt tốt qua đường e3 như chuẩn.
  5. Vua trắng a5 bị xe đen h5 chiếu theo hàng 5, ô d4 và d5 trống → tốt trắng `d3d5` chặn chiếu, hợp lệ.

### L-002: Pawn Truce / Tốt Đình Chiến
- **Danh mục:** Capture
- **Mô tả (VI):** Tốt không được ăn quân, nhưng vẫn khống chế các ô chéo phía trước.
- **Mô tả (EN):** Pawns cannot capture, but they still control the diagonal squares in front of them.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước ăn quân của tốt cả hai bên, gồm ăn chéo, ăn kèm phong cấp và bắt tốt qua đường.
  - Theo G-03, tốt vẫn chiếu được vua, và vua vẫn không được đi vào ô bị tốt đối phương khống chế.
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Mỗi bên có ít nhất 1 tốt.
- **Điều kiện kích hoạt:** Ngay khi thắng vote.
- **Tương thích với:** L-001, L-003, L-004, L-005, L-006, L-008, L-009, L-010
- **Xung đột với:** **L-007** (một luật cấm tốt ăn quân, luật kia thêm nước ăn quân cho tốt)
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:**
  - Tốt ăn quân lại bình thường.
  - Nếu nước cuối cùng của lượt (của Đen) là tốt đi 2 ô, ô bắt tốt qua đường vẫn còn. Trắng được bắt tốt qua đường ngay ở nước kế tiếp, vì luật đã hết hạn.
- **Ảnh hưởng:**
  - Vua / chiếu: vua bị tốt chiếu không thể thoát bằng cách dùng tốt của mình ăn quân. Có thể xuất hiện chiếu hết mà ở cờ chuẩn không phải chiếu hết.
  - Nhập thành: tốt vẫn khống chế ô (G-03), nên ô bị tốt khống chế vẫn chặn nhập thành.
  - Bắt tốt qua đường: bị cấm.
  - Phong cấp: chỉ phong cấp bằng nước tiến thẳng. Ăn quân kèm phong cấp bị cấm.
- **Test case:**
  1. Tốt trắng e4, quân đen ở d5 → `e4d5` không hợp lệ.
  2. Thế cờ có ô bắt tốt qua đường hợp lệ ở cờ chuẩn → nước bắt tốt qua đường không có trong danh sách nước hợp lệ.
  3. Tốt trắng e4 khống chế d5 → vua đen không được đi vào d5 (theo G-03).
  4. Vua trắng bị chiếu, cách thoát duy nhất ở cờ chuẩn là tốt ăn quân đang chiếu → dưới luật này là chiếu hết.
  5. Tốt trắng b7, xe đen ở a8, ô b8 trống → `b7b8q` hợp lệ, `b7a8q` không hợp lệ.

### L-003: Pawn Retreat / Tốt Lui Binh
- **Danh mục:** Movement
- **Mô tả (VI):** Tốt được lùi thẳng 1 ô vào ô trống.
- **Mô tả (EN):** Pawns may step one square straight back onto an empty square.
- **Hiệu ứng chính xác:**
  - Tốt của cả hai bên có thêm nước lùi thẳng 1 ô, không ăn quân, khi ô phía sau trống.
  - Tốt không được lùi vào hàng 1 của chính bên đó: tốt trắng không xuống hàng 1, tốt đen không lên hàng 8.
  - Nước lùi **không** reset bộ đếm 50 nước, và không tạo ô bắt tốt qua đường.
  - Tốt lùi về hàng xuất phát được xử lý như mọi tốt đang ở hàng xuất phát, nên được đi 2 ô theo luật chuẩn, và nước đó tạo ô bắt tốt qua đường như thường.
- **Thời hạn:** 5 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Mỗi bên có ít nhất 1 tốt có thể lùi (ô phía sau trống và không phải hàng 1 của bên đó).
- **Điều kiện kích hoạt:** Ngay khi thắng vote.
- **Tương thích với:** L-001, L-002, L-004 → L-010
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước)
- **Khi hết hạn:** Mất nước lùi. Tốt giữ nguyên vị trí.
- **Ảnh hưởng:**
  - Vua / chiếu: không thêm ô bị tấn công. Tốt lùi có thể chặn chiếu, hoặc mở đường cho quân khác chiếu (vẫn hợp lệ).
  - Nhập thành: không ảnh hưởng trực tiếp.
  - Bắt tốt qua đường: nước lùi không tạo ô bắt tốt qua đường.
  - Phong cấp: không ảnh hưởng.
  - Lưu ý: đi lùi rồi tiến lại có thể kéo dài ván, nên cần hòa tự động khi lặp 3 lần (D-016) và giới hạn độ dài ván (G-08).
- **Test case:**
  1. Tốt trắng e4, e3 trống → `e4e3` hợp lệ. Bộ đếm 50 nước **tăng** 1, không về 0.
  2. Tốt trắng e2, e1 trống → `e2e1` không hợp lệ.
  3. Tốt trắng lùi e3 → e2. Nước sau `e2e4` hợp lệ và tạo ô bắt tốt qua đường e3.
  4. Tốt trắng d5 nằm trên đường chéo giữa tượng trắng b3 và vua đen g8 (c4, e6, f7 trống), d4 trống → `d5d4` mở đường chéo, là nước chiếu (SAN `d4+`).
  5. Tốt đen e5, e6 trống → `e5e6` hợp lệ cho Đen. Tốt đen e7 → `e7e8` không hợp lệ.

### L-004: Sanctuary / Thánh Địa Trung Tâm
- **Danh mục:** Board
- **Mô tả (VI):** Quân (trừ vua) đứng ở 4 ô trung tâm d4, e4, d5, e5 không thể bị ăn.
- **Mô tả (EN):** Pieces (other than kings) standing on the four centre squares d4, e4, d5, e5 cannot be captured.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước ăn quân mà quân bị ăn đang đứng ở d4, e4, d5 hoặc e5, kể cả bắt tốt qua đường một tốt đang đứng ở các ô đó.
  - Quân đứng trong vùng vẫn đi và ăn quân ra ngoài như thường.
  - Theo G-03, quân trong vùng vẫn chiếu được vua. Vua đứng trong vùng vẫn bị chiếu như thường, vì vua không bao giờ bị ăn.
- **Thời hạn:** 6 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Có ít nhất 1 quân (không phải vua) đang đứng ở 4 ô trung tâm.
- **Điều kiện kích hoạt:** Ngay khi thắng vote. Bảo vệ áp dụng cho bất kỳ quân nào đứng ở trung tâm, kể cả quân vào sau khi kích hoạt.
- **Tương thích với:** L-001 → L-003, L-005 → L-010. Với L-008: một quân được bảo vệ nếu thoả **ít nhất một** trong hai luật.
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Quân ở trung tâm lại có thể bị ăn. Không thay đổi vị trí quân.
- **Ảnh hưởng:**
  - Vua / chiếu: quân trong vùng chiếu vua thì đối phương **không** thể ăn quân đó, chỉ có thể chạy vua hoặc chặn. Có thể dẫn tới chiếu hết.
  - Nhập thành: không ảnh hưởng.
  - Bắt tốt qua đường: không được bắt tốt qua đường một tốt đứng ở d5/e5 (với Trắng) hoặc d4/e4 (với Đen).
  - Phong cấp: không ảnh hưởng.
- **Test case:**
  1. Mã trắng e5, tượng đen c7 → `c7e5` không hợp lệ.
  2. Tốt đen `d7d5` đứng cạnh tốt trắng e5 → `e5d6` (bắt tốt qua đường) không hợp lệ.
  3. Hậu trắng e4 chiếu vua đen e8 theo cột e (e5–e7 trống), mã đen f6 vốn ăn được e4 → `f6e4` không hợp lệ; Đen phải chặn hoặc chạy vua.
  4. Mã trắng rời e5 sang f7 → mã ở f7 lại có thể bị ăn.
  5. Không đưa luật vào vote khi không có quân nào (trừ vua) ở 4 ô trung tâm.

### L-005: Camel Knights / Mã Lạc Đà
- **Danh mục:** Piece ability
- **Mô tả (VI):** Mã có thêm bước nhảy "lạc đà": 3 ô theo một hướng rồi 1 ô theo hướng vuông góc.
- **Mô tả (EN):** Knights gain the "camel" leap: three squares in one direction and one square sideways.
- **Hiệu ứng chính xác:**
  - Ngoài 8 nước nhảy thường, mỗi mã có thêm 8 bước nhảy (±3, ±1) và (±1, ±3).
  - Bước nhảy lạc đà nhảy qua quân như mã thường, ăn quân đối phương ở ô đích.
  - Bước lạc đà luôn giữ mã trên cùng màu ô.
  - Bước lạc đà **tạo thêm ô bị tấn công** (G-03): mã chiếu được bằng bước lạc đà.
  - *Làm rõ khi cài đặt M2:* trong lúc luật hoạt động, mã được tính là quân đủ sức chiếu hết khi xét thiếu quân. Ví dụ: vua + mã đấu vua trơ **không** hòa tự động. Đây là cách làm thận trọng: chưa chứng minh được mã có bước lạc đà không thể chiếu hết, nên không kết thúc ván oan.
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Uncommon
- **Điều kiện hợp lệ:** G-05, đặc biệt (b): không có mã trắng nào đang khống chế vua đen bằng bước lạc đà. Mỗi bên có ít nhất 1 mã.
- **Điều kiện kích hoạt:** Ngay khi thắng vote.
- **Tương thích với:** L-001 → L-004, L-006 → L-010
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước)
- **Khi hết hạn:** Mất bước lạc đà. Chỉ làm giảm ô bị tấn công, nên không thể tạo thế cờ sai.
- **Ảnh hưởng:**
  - Vua / chiếu: thêm ô bị tấn công; vua không được đứng ở ô mã lạc đà khống chế.
  - Nhập thành: nếu ô vua đi qua hoặc ô đích bị mã lạc đà khống chế thì không nhập thành được.
  - Bắt tốt qua đường và phong cấp: không ảnh hưởng.
- **Test case:**
  1. Mã trắng b1, các ô đích trống → `b1c4` và `b1e2` hợp lệ (bước lạc đà). SAN của nước lạc đà vẫn là `Nc4`, `Ne2`, có khử nhập nhằng như thường.
  2. Mã đen ở c4 chiếu vua trắng ở d1 bằng bước lạc đà (3 xuống, 1 phải) → Trắng phải xử lý chiếu.
  3. Mã đen khống chế g1 bằng bước lạc đà → Trắng không được nhập thành cánh vua.
  4. Thế cờ có mã trắng khống chế vua đen bằng bước lạc đà → luật không được đưa vào vote (G-05b).
  5. Mã ở góc a1 → chỉ có các bước lạc đà nằm trong bàn: b4 và d2.

### L-006: Bishop Shift / Tượng Đổi Màu
- **Danh mục:** Piece ability
- **Mô tả (VI):** Tượng được đi 1 ô theo hàng ngang hoặc hàng dọc vào ô trống, nhờ đó đổi màu ô.
- **Mô tả (EN):** Bishops may step one square orthogonally onto an empty square, switching square colour.
- **Hiệu ứng chính xác:**
  - Tượng của cả hai bên có thêm 4 nước đi 1 ô (lên, xuống, trái, phải), **chỉ vào ô trống**, không ăn quân. Vì không ăn quân nên **không** thêm ô bị tấn công.
  - Quy tắc thiếu quân trong lúc luật hoạt động: tượng được tính như mã. Ví dụ "vua + tượng cùng màu với vua + tượng cùng màu" **không** còn được coi là thiếu quân, vì tượng có thể đổi màu. Vua + 1 tượng với vua trống vẫn là thiếu quân.
- **Thời hạn:** 6 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Uncommon
- **Điều kiện hợp lệ:** G-05. Mỗi bên có ít nhất 1 tượng.
- **Điều kiện kích hoạt:** Ngay khi thắng vote.
- **Tương thích với:** L-001 → L-005, L-007 → L-010
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước)
- **Khi hết hạn:**
  - Tượng giữ màu ô hiện tại.
  - Quy tắc thiếu quân trở về chuẩn và được tính lại ngay (G-10), nên ván có thể **hòa ngay lúc hết hạn** nếu lúc đó chỉ còn vua và các tượng cùng màu.
- **Ảnh hưởng:**
  - Vua / chiếu: không thêm tấn công. Nước đi ngang/dọc của tượng có thể chặn chiếu hoặc mở đường chiếu.
  - Nhập thành, bắt tốt qua đường, phong cấp: không ảnh hưởng.
- **Test case:**
  1. Tượng trắng d3, d4 trống → `d3d4` hợp lệ; sau nước này tượng đứng ô màu khác.
  2. Tượng trắng d3, quân đen ở d4 → `d3d4` không hợp lệ (không ăn quân theo hàng/cột).
  3. Thế cờ chỉ còn vua + tượng ô đen mỗi bên → khi luật hoạt động **không** hòa tự động. Khi luật hết hạn mà vẫn thế cờ đó → hòa vì thiếu quân.
  4. Tượng chặn chiếu theo hàng bằng nước đi 1 ô ngang → hợp lệ.

### L-007: Pawn Sidestrike / Tốt Đánh Ngang
- **Danh mục:** Offense
- **Mô tả (VI):** Tốt được ăn quân đối phương đứng ngay bên trái hoặc bên phải nó (cùng hàng).
- **Mô tả (EN):** Pawns may capture an enemy piece directly to their left or right on the same rank.
- **Hiệu ứng chính xác:**
  - Tốt của cả hai bên có thêm 2 nước ăn quân sang ngang 1 ô (cùng hàng).
  - **Không** được đi ngang vào ô trống.
  - Nước ăn ngang **tạo thêm ô bị tấn công** (G-03): tốt chiếu được vua đứng ngay cạnh ngang.
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Uncommon
- **Điều kiện hợp lệ:** G-05, đặc biệt (b): vua đen không đứng ngay cạnh ngang một tốt trắng. Mỗi bên có ít nhất 1 tốt.
- **Điều kiện kích hoạt:** Ngay khi thắng vote.
- **Tương thích với:** L-001, L-003 → L-006, L-008 → L-010
- **Xung đột với:** **L-002**
- **Độ ưu tiên:** 100 (thêm nước)
- **Khi hết hạn:** Mất nước ăn ngang. Chỉ làm giảm ô bị tấn công.
- **Ảnh hưởng:**
  - Vua / chiếu: vua không được đứng cạnh ngang tốt đối phương.
  - Nhập thành: tốt ở hàng 1 không tồn tại nên không ảnh hưởng ô nhập thành của Trắng. Với Đen tương tự ở hàng 8.
  - Bắt tốt qua đường: không thay đổi. Một tốt vừa đi 2 ô và dừng cạnh tốt đối phương có thể bị ăn **ngang trực tiếp** ở ô nó đang đứng, ngoài cách bắt tốt qua đường như thường.
  - Phong cấp: nước ăn ngang không đổi hàng, nên không phong cấp.
- **Test case:**
  1. Tốt trắng e4, mã đen d4 → `e4d4` hợp lệ; tốt trắng chuyển sang d4.
  2. Tốt trắng e4, d4 trống → `e4d4` không hợp lệ.
  3. Vua đen f5, tốt trắng e4 đi `e4e5` → nước chiếu (tốt đứng cạnh ngang vua). Vua đen cũng không được tự đi vào ô cạnh ngang tốt trắng.
  4. Tốt đen `d7d5` dừng cạnh tốt trắng e5 → Trắng có cả `e5d6` (bắt tốt qua đường) và `e5d5` (ăn ngang).
  5. Không đưa luật vào vote khi L-002 đang hoạt động.

### L-008: Royal Guard / Cận Vệ Hoàng Gia
- **Danh mục:** Defense
- **Mô tả (VI):** Quân (trừ tốt) đứng ngay cạnh vua của mình không thể bị ăn.
- **Mô tả (EN):** Pieces (other than pawns) standing next to their own king cannot be captured.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước ăn quân mà quân bị ăn là mã, tượng, xe hoặc hậu, đang đứng ở một trong 8 ô kề vua cùng phe.
  - Xét theo vị trí **trước** nước đi.
  - Theo G-03, quân cận vệ vẫn chiếu và khống chế ô bình thường.
- **Thời hạn:** 5 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Rare
- **Điều kiện hợp lệ:** G-05. Mỗi bên có ít nhất 1 quân (không phải tốt, không phải vua) đang đứng kề vua mình.
- **Điều kiện kích hoạt:** Ngay khi thắng vote. Vùng cận vệ di chuyển theo vua.
- **Tương thích với:** L-001 → L-007, L-009, L-010. Với L-004: được bảo vệ nếu thoả ít nhất một luật.
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Quân cạnh vua lại có thể bị ăn.
- **Ảnh hưởng:**
  - Vua / chiếu: quân cận vệ đang chiếu vua đối phương thì không thể bị ăn, đối phương phải chạy vua hoặc chặn. Ví dụ hậu được vua mình đứng cạnh hỗ trợ chiếu sát nhau. Có thể dẫn tới chiếu hết.
  - Nhập thành: không ảnh hưởng; nhập thành vẫn theo luật chuẩn.
  - Bắt tốt qua đường và phong cấp: không ảnh hưởng, vì tốt không được bảo vệ.
- **Test case:**
  1. Xe đen f8 cạnh vua đen g8, hậu trắng d8 → `d8f8` không hợp lệ.
  2. Xe đen rời sang a8 (không còn kề vua) → hậu trắng ăn `a8` hợp lệ.
  3. Hậu trắng g7 kề vua trắng h6, vua đen g8, mã đen e6. Ở cờ chuẩn `e6g7` (mã ăn hậu) thoát chiếu; dưới luật này hậu là cận vệ nên không bị ăn → **chiếu hết**.
  4. Tốt đứng cạnh vua vẫn bị ăn bình thường.
  5. Vua đi làm một quân không còn kề vua → quân đó mất bảo vệ ngay ở nước kế tiếp.

### L-009: Wraparound / Bàn Cờ Vòng
- **Danh mục:** Board
- **Mô tả (VI):** Xe và Hậu đi theo hàng ngang được đi xuyên mép bàn: từ cột h sang cột a và ngược lại.
- **Mô tả (EN):** Rooks and queens moving along a rank may wrap around the board edge, from the h-file to the a-file and back.
- **Hiệu ứng chính xác:**
  - Khi xe hoặc hậu đi theo **hàng ngang**, sau cột h là cột a (đi sang phải), sau cột a là cột h (đi sang trái).
  - Quân tiếp tục đi cho đến khi gặp quân: quân đối phương thì ăn được, quân mình thì dừng trước. Quân không bao giờ đi qua hoặc dừng ở ô xuất phát của chính nó.
  - Không áp dụng cho đi chéo, đi dọc, hay cho các quân khác.
  - Tạo thêm ô bị tấn công (G-03).
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 4
- **Độ hiếm:** Rare
- **Điều kiện hợp lệ:** G-05, đặc biệt (b): không có xe/hậu trắng nào khống chế vua đen qua mép. Mỗi bên có ít nhất 1 xe hoặc hậu.
- **Điều kiện kích hoạt:** Ngay khi thắng vote.
- **Tương thích với:** L-001 → L-008, L-010
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước)
- **Khi hết hạn:** Mất khả năng đi xuyên mép. Chỉ làm giảm ô bị tấn công.
- **Ảnh hưởng:**
  - Vua / chiếu: thêm ô bị tấn công theo hàng ngang. Vua đứng mép bàn có thể bị chiếu từ phía bên kia.
  - Nhập thành: trên thực tế không ảnh hưởng. Khi còn quyền nhập thành, vua ở e1/e8 và xe ở góc chắn đường đi xuyên mép tới các ô vua đi qua.
  - Bắt tốt qua đường và phong cấp: không ảnh hưởng.
- **Test case:**
  1. Xe trắng a1, ô h1 trống, b1 có quân → `a1h1` hợp lệ (đi trái xuyên mép).
  2. Xe đen h4, vua trắng a4, ô giữa (b4–g4) có quân chắn → vẫn bị chiếu qua mép.
  3. Hậu trắng a1 đi chéo **không** xuyên mép (không có nước sang h8 qua mép chéo).
  4. Xe trắng d1, mọi ô khác của hàng 1 trống → có đúng 7 nước ngang, không tính lại d1.
  5. Xe trắng a5 khống chế vua đen h5 qua mép → luật không được đưa vào vote (G-05b).

### L-010: King of the Hill / Vua Chiếm Đỉnh
- **Danh mục:** Win-Draw
- **Mô tả (VI):** Bên nào đưa vua lên một trong 4 ô trung tâm (d4, e4, d5, e5) thì thắng ngay.
- **Mô tả (EN):** The first side to bring its king onto one of the four centre squares (d4, e4, d5, e5) wins immediately.
- **Hiệu ứng chính xác:**
  - Sau một nước đi hợp lệ, nếu vua của bên vừa đi đứng ở d4, e4, d5 hoặc e5, ván kết thúc. Bên đó thắng, lý do "vua chiếm đỉnh".
  - Vua vẫn chỉ đi theo luật chuẩn, không được đi vào ô bị khống chế. Chiếu hết và hết nước vẫn áp dụng.
  - Nếu nước đó đồng thời là chiếu hết, kết quả giống nhau (bên vừa đi thắng); lý do ghi "chiếu hết".
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 5
- **Độ hiếm:** Very Rare
- **Điều kiện hợp lệ:**
  - G-05.
  - Khoảng cách vua (số nước vua) từ **mỗi** vua tới ô trung tâm gần nhất ≥ 3, nên không bên nào thắng ngay trong 2 nước đầu.
  - Chênh lệch khoảng cách giữa hai vua ≤ 1, để không bên nào có lợi thế áp đảo khi đua về trung tâm.
  - *Làm rõ khi cài đặt M2:* trên bàn 8×8, khoảng cách lớn nhất tới trung tâm là 3 (ví dụ từ a1 tới d4). Vì vậy điều kiện "≥ 3" nghĩa là **cả hai vua đều ở vòng ngoài cùng** (hàng 1, hàng 8, cột a hoặc cột h), và điều kiện chênh lệch ≤ 1 luôn tự thoả. Engine vẫn giữ kiểm tra này để an toàn nếu sau này đổi ngưỡng.
- **Điều kiện kích hoạt:** Ngay khi thắng vote.
- **Tương thích với:** L-001 → L-009. Với L-004: vua đứng trong thánh địa vẫn thắng, vì L-004 không bảo vệ vua.
- **Xung đột với:** Không (luật sau này thay đổi cách đi của vua phải khai báo xung đột với L-010)
- **Độ ưu tiên:** 300 (điều kiện thắng)
- **Khi hết hạn:** Vua vào trung tâm không còn thắng.
- **Ảnh hưởng:**
  - Vua / chiếu: không đổi cách đi của vua; chỉ thêm điều kiện thắng.
  - Nhập thành, bắt tốt qua đường, phong cấp: không ảnh hưởng.
  - Công bằng: khi hai vua cách trung tâm bằng nhau, Trắng có lợi thế đi trước, giống lợi thế đi trước của cờ chuẩn. Điều kiện "chênh lệch ≤ 1" giới hạn lợi thế này.
- **Test case:**
  1. Luật đang hoạt động, vua trắng e3 đi `e3e4` (e4 không bị khống chế) → Trắng thắng ngay, lý do "vua chiếm đỉnh".
  2. Ô e4 bị tốt đen d5 khống chế → `e3e4` không hợp lệ (luật chuẩn).
  3. Vua trắng cách trung tâm 2 → luật không được đưa vào vote.
  4. ~~Vua trắng cách 3, vua đen cách 5~~ (không thể xảy ra, xem phần làm rõ ở trên). Thay bằng: vua đen ở c6 (cách 1) → luật không được đưa vào vote. Thêm: Đen đưa vua vào trung tâm ở nước cuối của lượt cuối → Đen vẫn thắng, vì luật còn hiệu lực lúc đi nước đó.
  5. Luật hết hạn → vua vào e4 không kết thúc ván.

---

## Ma trận tương thích (10 luật đầu)
Chỉ có một cặp xung đột: **L-002 ↔ L-007**. Mọi cặp khác đều kết hợp được, với các quy tắc:
- L-004 + L-008: quân được bảo vệ nếu thoả ít nhất một luật.
- Luật thêm nước (dải 100) + luật hạn chế (dải 200): hạn chế thắng. Ví dụ: L-007 cho tốt ăn ngang, nhưng nếu quân bị ăn đang ở thánh địa (L-004) thì vẫn không được ăn.
- L-005 / L-007 / L-009 cùng thêm ô bị tấn công; chúng cộng dồn (hợp các ô bị tấn công).
- L-001 + L-003: tốt đi lùi rồi có thể đi 2 ô từ hàng bất kỳ. Nước đi 2 ô vẫn không tạo ô bắt tốt qua đường nếu không phải từ hàng xuất phát.

Test tổ hợp ở M2: property test chạy mọi tập con hợp lệ (tối đa 4 luật) với nhiều ván ngẫu nhiên, kiểm tra các bất biến:
- Mỗi bên đúng 1 vua.
- Không có tốt ở hàng 1/8.
- Vua bên vừa đi không bị tấn công.
- Ván luôn kết thúc (G-08).
- Replay từ event log ra đúng trạng thái.

## Làm rõ khi cài đặt (M2, 2026-12-21 — chủ dự án đã đồng ý)
Những điểm sau không đổi tinh thần các luật đã duyệt. Chúng chỉ ghi lại cách engine xử lý các trường hợp mà đặc tả chưa nói rõ:
- **Kích hoạt không làm ván kết thúc ngay** (G-05 b2), **L-005 và thiếu quân**, **khoảng cách L-010**: xem tại mục tương ứng ở trên.
- **Ký hiệu nước đi (SAN):** với L-001, L-003, L-007, hai tốt có thể đi tới cùng một ô. Khi đó SAN ghi đủ ô xuất phát, ví dụ `e4e3` (tốt e4 lùi) và `e2e3` (tốt e2 tiến), hoặc `e4xd4`. Khi không trùng thì SAN giữ như cờ chuẩn.
- **Dấu chiếu `+` / `#`** của nước đi được tính theo luật mà đối phương sẽ phải đi: tức là **sau** khi các luật hết hạn ở cuối lượt. Điều kiện thắng của luật (L-010) thì xét theo luật còn hiệu lực lúc đi nước đó.
- **Chọn luật khi thiếu ứng viên:** pool chỉ được làm mới khi còn dưới 4 luật *chưa dùng*, đúng SPEC §13. Nếu còn đủ 4 luật chưa dùng nhưng ít hơn 4 luật hợp lệ ở thế cờ hiện tại, vote đưa ra ít lựa chọn hơn (1–3). Nếu không còn luật nào hợp lệ thì bỏ qua vote. Engine không lấy thêm luật đã dùng để bù cho đủ 4.
- **Sự kiện luật:** engine ghi `vote_started`, `vote_cast` (kèm cờ `random`), `vote_resolved`, `law_announced`, `law_activated`, `law_cancelled`, `law_expired`, `vote_skipped` (`max_active` / `no_candidates`) và `pool_refreshed`. M3 sẽ ghi các sự kiện này vào `match_events`.

## Ghi chú cho lập trình (M2 — đã cài, `packages/engine/src/laws/catalog`)
| Luật | Hook | Thay đổi tấn công (G-03) | Trạng thái riêng |
|------|--------------|--------------------------|------------------|
| L-001 | `addMoves` | Không | Không |
| L-002 | `allowMove` (bỏ nước ăn của tốt) | Không (giữ nguyên tấn công chuẩn) | Không |
| L-003 | `addMoves` (cờ `FLAG_KEEP_HALFMOVE`: không reset đếm 50 nước) | Không | Không |
| L-004 | `allowMove` (bỏ nước ăn vào 4 ô) | Không | Không |
| L-005 | `addMoves` + `extraAttack` + `material.knightsAsMajor` | Có (thêm) | Không |
| L-006 | `addMoves` + `material.bishopsAsKnights` | Không | Không |
| L-007 | `addMoves` + `extraAttack` | Có (thêm) | Không |
| L-008 | `allowMove` (bỏ nước ăn quân cận vệ) | Không | Không |
| L-009 | `addMoves` + `extraAttack` | Có (thêm) | Không |
| L-010 | `win` (điều kiện thắng) | Không | Không |

Cả 10 luật đều không cần trạng thái riêng, nên khoá lặp thế cờ chỉ cần thêm danh sách luật đang hoạt động.
