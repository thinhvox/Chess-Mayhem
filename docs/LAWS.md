# LAWS — Đặc tả Luật Đặc Biệt

Mục tiêu: 50 luật. L-001 → L-010 đã duyệt (M2); L-011 → L-050 tự cài ở M6, chờ duyệt (mục "Bộ luật M6"). Mỗi luật điền đủ theo mẫu (SPEC §11).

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
  - (d) ★ **D-021 C, engine 0.4.0, chỉ áp cho trận tạo từ 0.4.0** (`law_config.balanceFilter = true`). Nếu luật được kích hoạt, Trắng **không** được có nước ăn quân lời hơn so với trước khi kích hoạt. Lời của một nước ăn = giá trị quân bị ăn, trừ giá trị quân đi ăn nếu Đen có thể ăn lại ngay trên ô đó (giá trị: tốt 1, mã 3, tượng 3, xe 5, hậu 9). So sánh nước lời nhất sau với nước lời nhất trước. Ví dụ: mã trắng e2, mã đen d5 không được bảo vệ → L-005 không được đưa vào vote, vì bước lạc đà e2–d5 ăn không mã. Trận cũ không có cờ này nên giữ nguyên chuỗi luật và replay. Nếu bộ lọc để lại ít hơn 4 luật thì vote dùng số luật còn lại, không còn luật nào thì bỏ qua vote (giống quy tắc cũ, không lặp vô hạn).
- **G-05e Luân phiên bên đi đầu dưới luật mới (D-021 B, engine 0.5.0, chỉ áp cho trận tạo từ 0.5.0, `law_config.alternateFirstMover = true`).** Luật thắng vote lần thứ 1, 3, 5… vẫn như cũ: công bố, rồi có hiệu lực sau nước Đen kết thúc lượt kế tiếp (Trắng đi đầu dưới luật). Luật thắng vote lần thứ 2, 4, 6… có hiệu lực **sau nước của Trắng ở lượt tiếp theo nữa** (sau lượt công bố thêm nửa lượt), nên **Đen đi đầu** dưới luật đó; luật này cũng đếm lượt và hết hạn sau nước của Trắng, nên vẫn có hiệu lực đủ số lượt. Nước hoàn tất thời gian công bố (lúc này là nước Trắng) phải giữ vua an toàn theo luật sắp có hiệu lực, như D-019. Kích hoạt bị huỷ nếu làm bên vừa đi bị chiếu hoặc kết thúc ván (G-05 b/b2). Bộ lọc G-05d vẫn tính cho bên đang đi lúc vote (Trắng).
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

### Xác suất xuất hiện với 50 luật (M6)
Mô phỏng 200.000 lần chọn bằng chính hàm `weightedSample` của engine, trọng số mặc định, giả định cả 50 luật đều hợp lệ.

| Độ hiếm | Số luật | Xác suất **một** luật có mặt trong 4 lựa chọn |
|---------|---------|-----------------------------------------------|
| Common | 20 | 12,0% |
| Uncommon | 17 | 7,3% |
| Rare | 8 | 3,7% |
| Very Rare | 5 | 1,3% |

Trọng số Admin chỉnh được ở M7.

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

## Bộ luật M6 (L-011 → L-050) — TỰ CÀI theo PLAN-M6 E-01, CHỜ CHỦ DỰ ÁN DUYỆT

Chỉ dùng các loại hook đã có ở M2 (thêm nước, cấm nước, thêm tấn công theo G-03, điều kiện thắng, thiếu quân). Mọi quy tắc chung G-01 → G-10 áp dụng. Trận tạo trước khi có bộ này vẫn dùng 10 luật cũ (E-02).

### L-011: King's Stride / Vua Sải Bước
- **Danh mục:** Movement
- **Mô tả (VI):** Vua được đi thêm 2 ô theo một đường thẳng (mọi hướng) nếu cả 2 ô đều trống. Cách đi này không ăn quân, và không đi ngang 2 ô từ e1/e8.
- **Mô tả (EN):** The king may also move two squares in a straight line (any direction) if both squares are empty. It never captures this way, and never steps sideways two squares from e1/e8.
- **Hiệu ứng chính xác:**
  - Vua được đi thêm đúng 2 ô theo 1 trong 8 hướng nếu ô giữa và ô đích đều trống (không ăn quân).
  - Không thêm nước đi ngang 2 ô khi vua đang ở e1/e8 (tránh nhầm với nhập thành trong UCI).
  - Ô đích không được bị tấn công (luật chuẩn: không để vua bị chiếu). Vua rời ô gốc mất quyền nhập thành (G-06).
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Cả hai vua đều có ít nhất 1 nước sải bước.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước đi)
- **Khi hết hạn:** Các nước đi thêm biến mất; vị trí quân giữ nguyên. Theo G-03, ô bị tấn công chỉ có thể giảm nên không bao giờ tạo thế cờ sai.
- **Ảnh hưởng:** Vua/chiếu: không ăn quân nên không thêm tấn công. Nhập thành: mất quyền khi vua rời ô gốc. Bắt tốt qua đường, phong cấp: không ảnh hưởng.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-011". (1) đi 2 ô mọi hướng; (2) bị chặn khi ô giữa có quân, không ăn quân; (3) không đi ngang 2 ô từ e1; (4) không vào ô bị tấn công.

### L-012: Rook Vault / Xe Nhảy Rào
- **Danh mục:** Movement
- **Mô tả (VI):** Xe được nhảy qua quân đứng sát bên (theo hàng hoặc cột) xuống ô trống ngay phía sau. Cách đi này không ăn quân.
- **Mô tả (EN):** A rook may jump over the piece right next to it (orthogonally) onto the empty square just behind. It never captures this way.
- **Hiệu ứng chính xác:**
  - Xe được nhảy qua đúng 1 quân (bất kỳ màu) đứng sát bên theo hàng/cột, xuống ô trống ngay sau quân đó.
  - Không ăn quân bằng cách nhảy.
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có ít nhất 1 nước nhảy rào.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước đi)
- **Khi hết hạn:** Các nước đi thêm biến mất; vị trí quân giữ nguyên. Theo G-03, ô bị tấn công chỉ có thể giảm nên không bao giờ tạo thế cờ sai.
- **Ảnh hưởng:** Vua/chiếu: không thêm tấn công. Nhập thành: xe rời ô gốc mất quyền nhập thành phía đó (G-06). Bắt tốt qua đường, phong cấp: không ảnh hưởng.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-012". (1) nhảy qua quân sát bên; (2) không ăn quân; (3) chỉ qua quân sát bên; (4) mất quyền nhập thành.

### L-013: Pawn Sidestep / Tốt Bước Ngang
- **Danh mục:** Movement
- **Mô tả (VI):** Tốt được bước ngang 1 ô sang ô trống. Bước này không đặt lại bộ đếm 50 nước.
- **Mô tả (EN):** A pawn may step one square sideways onto an empty square. This step does not reset the fifty-move counter.
- **Hiệu ứng chính xác:**
  - Tốt được bước ngang 1 ô sang ô trống cùng hàng.
  - Bước ngang không đặt lại bộ đếm 50 nước (như L-003), vì không phải nước tiến.
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 1
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có ít nhất 1 tốt bước ngang được.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước đi)
- **Khi hết hạn:** Các nước đi thêm biến mất; vị trí quân giữ nguyên. Theo G-03, ô bị tấn công chỉ có thể giảm nên không bao giờ tạo thế cờ sai.
- **Ảnh hưởng:** Vua/chiếu: tốt vẫn chỉ tấn công chéo. Bắt tốt qua đường: không tạo ô bắt tốt. Phong cấp: tốt không đổi hàng nên không phong cấp.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-013". (1) bước ngang, không reset bộ đếm 50 nước; (2) không vào ô có quân, không vượt mép bàn; (3) Đen cũng được.

### L-014: Queen's Leap / Hậu Phi Mã
- **Danh mục:** Piece ability
- **Mô tả (VI):** Hậu được đi và ăn thêm như quân mã.
- **Mô tả (EN):** Queens may also move and capture like a knight.
- **Hiệu ứng chính xác:**
  - Hậu được đi và ăn thêm theo nước của mã (không ăn vua).
  - Theo G-03, các nước ăn quân được thêm cũng được tính là tấn công (chiếu, ô vua được đi, nhập thành).
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Uncommon (Powerful)
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có hậu.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước đi)
- **Khi hết hạn:** Các nước đi thêm biến mất; vị trí quân giữ nguyên. Theo G-03, ô bị tấn công chỉ có thể giảm nên không bao giờ tạo thế cờ sai.
- **Ảnh hưởng:** Vua/chiếu: hậu chiếu được theo kiểu mã. Nhập thành: ô bị hậu khống chế kiểu mã chặn nhập thành. Phong cấp: không ảnh hưởng.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-014". (1) hậu đi/ăn kiểu mã; (2) chiếu kiểu mã; (3) chỉ hợp lệ khi cả hai có hậu.

### L-015: Nimble Knights / Mã Linh Hoạt
- **Danh mục:** Piece ability
- **Mô tả (VI):** Mã được đi và ăn thêm 1 ô theo mọi hướng, như vua.
- **Mô tả (EN):** Knights may also move and capture one square in any direction, like a king.
- **Hiệu ứng chính xác:**
  - Mã được đi và ăn thêm 1 ô theo 8 hướng như vua (không ăn vua).
  - Theo G-03, các nước ăn quân được thêm cũng được tính là tấn công (chiếu, ô vua được đi, nhập thành).
  - G-10 (thận trọng): trong thời gian luật, mã được tính là quân có thể chiếu hết (vua + mã không còn là hòa tự động).
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Uncommon (Powerful)
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có mã.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước đi)
- **Khi hết hạn:** Các nước đi thêm biến mất; vị trí quân giữ nguyên. Theo G-03, ô bị tấn công chỉ có thể giảm nên không bao giờ tạo thế cờ sai.
- **Ảnh hưởng:** Vua/chiếu: mã chiếu được ở ô kề. Nhập thành: ô kề mã bị khống chế. Phong cấp: không ảnh hưởng.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-015". (1) mã bước như vua; (2) chiếu ở ô kề; (3) vua + mã không là thiếu quân khi luật đang có hiệu lực.

### L-016: Rook Diagonal Step / Xe Bước Chéo
- **Danh mục:** Piece ability
- **Mô tả (VI):** Xe được đi và ăn thêm 1 ô theo đường chéo.
- **Mô tả (EN):** Rooks may also move and capture one square diagonally.
- **Hiệu ứng chính xác:**
  - Xe được đi và ăn thêm 1 ô theo đường chéo (không ăn vua).
  - Theo G-03, các nước ăn quân được thêm cũng được tính là tấn công (chiếu, ô vua được đi, nhập thành).
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Uncommon (Powerful)
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có xe.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước đi)
- **Khi hết hạn:** Các nước đi thêm biến mất; vị trí quân giữ nguyên. Theo G-03, ô bị tấn công chỉ có thể giảm nên không bao giờ tạo thế cờ sai.
- **Ảnh hưởng:** Vua/chiếu: xe chiếu được ở ô chéo kề. Nhập thành: ô chéo kề xe bị khống chế.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-016". (1) xe bước chéo, ăn quân; (2) chiếu chéo.

### L-017: Pawn Slant / Tốt Đi Chéo
- **Danh mục:** Movement
- **Mô tả (VI):** Tốt được đi chéo lên 1 ô vào ô trống (không vào hàng cuối).
- **Mô tả (EN):** A pawn may move one square diagonally forward onto an empty square (not onto the last rank).
- **Hiệu ứng chính xác:**
  - Tốt được đi chéo lên 1 ô vào ô **trống** (ăn quân vẫn theo luật chuẩn).
  - Không đi chéo vào hàng cuối (không tạo phong cấp kiểu mới, G-06). Không tạo ô bắt tốt qua đường. Nước tiến của tốt reset bộ đếm 50 nước.
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có ít nhất 1 tốt đi chéo được.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước đi)
- **Khi hết hạn:** Các nước đi thêm biến mất; vị trí quân giữ nguyên. Theo G-03, ô bị tấn công chỉ có thể giảm nên không bao giờ tạo thế cờ sai.
- **Ảnh hưởng:** Vua/chiếu: không thêm tấn công. Phong cấp: chỉ theo cách chuẩn.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-017". (1) đi chéo vào ô trống, không có ô bắt tốt; (2) không vào hàng cuối; (3) không vào ô quân mình.

### L-018: Royal Knight / Vua Phi Mã
- **Danh mục:** Piece ability
- **Mô tả (VI):** Vua được đi và ăn thêm như quân mã.
- **Mô tả (EN):** Kings may also move and capture like a knight.
- **Hiệu ứng chính xác:**
  - Vua được đi và ăn thêm theo nước của mã (không ăn vua).
  - Theo G-03, các nước ăn quân được thêm cũng được tính là tấn công (chiếu, ô vua được đi, nhập thành). Vì vậy hai vua không được đứng cách nhau một bước mã.
  - Vua rời ô gốc mất quyền nhập thành (G-06).
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Rare
- **Điều kiện hợp lệ:** G-05. Luôn hợp lệ (ngoài G-05).
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước đi)
- **Khi hết hạn:** Các nước đi thêm biến mất; vị trí quân giữ nguyên. Theo G-03, ô bị tấn công chỉ có thể giảm nên không bao giờ tạo thế cờ sai.
- **Ảnh hưởng:** Vua/chiếu: vua "chiếu" vua kia theo kiểu mã nên không được đứng cách một bước mã. Nhập thành: mất quyền khi vua rời ô gốc. Thiếu quân: giữ quy tắc chuẩn (vua một mình không chiếu hết được theo kiểu này trong thực tế; nếu chủ dự án muốn thận trọng hơn có thể bỏ hòa tự động khi luật có hiệu lực).
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-018". (1) vua đi/ăn kiểu mã; (2) hai vua không cách nhau một bước mã; (3) mất quyền nhập thành.

### L-019: Queen's Peace / Hậu Hòa Hoãn
- **Danh mục:** Capture
- **Mô tả (VI):** Hậu không được ăn quân. Hậu vẫn chiếu và khống chế ô như thường.
- **Mô tả (EN):** Queens cannot capture. They still give check and control squares.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước ăn quân của hậu.
  - Theo G-03, quân bị hạn chế vẫn chiếu và khống chế ô như thường.
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có hậu.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Vua/chiếu: hậu vẫn chiếu. Một chiếu mà chỉ có thể giải bằng hậu ăn quân sẽ thành chiếu hết.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-019". (1) hậu không ăn quân; (2) hậu vẫn chiếu; (3) chỉ hợp lệ khi cả hai có hậu.

### L-020: Knight Truce / Mã Đình Chiến
- **Danh mục:** Capture
- **Mô tả (VI):** Mã không được ăn quân. Mã vẫn chiếu và khống chế ô như thường.
- **Mô tả (EN):** Knights cannot capture. They still give check and control squares.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước ăn quân của mã.
  - Theo G-03, quân bị hạn chế vẫn chiếu và khống chế ô như thường.
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có mã.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Vua/chiếu: mã vẫn chiếu.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-020". (1) mã không ăn quân; (2) mã vẫn chiếu.

### L-021: Heavy Truce / Quân Nặng Đình Chiến
- **Danh mục:** Capture
- **Mô tả (VI):** Xe và hậu không được ăn quân. Chúng vẫn chiếu và khống chế ô như thường.
- **Mô tả (EN):** Rooks and queens cannot capture. They still give check and control squares.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước ăn quân của xe và hậu.
  - Theo G-03, quân bị hạn chế vẫn chiếu và khống chế ô như thường.
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Uncommon (Powerful)
- **Điều kiện hợp lệ:** G-05. Mỗi bên có ít nhất 1 xe hoặc hậu.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Vua/chiếu: xe và hậu vẫn chiếu.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-021". (1) xe/hậu không ăn, tượng vẫn ăn.

### L-022: Home Fortress / Pháo Đài Nhà
- **Danh mục:** Defense
- **Mô tả (VI):** Quân đứng trên 2 hàng đầu tiên phía mình không thể bị ăn.
- **Mô tả (EN):** Pieces standing on their own first two ranks cannot be captured.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước ăn một quân đang đứng trên 2 hàng đầu tiên phía bên của chính quân đó (Trắng: hàng 1–2, Đen: hàng 7–8), kể cả bắt tốt qua đường.
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Uncommon (Powerful)
- **Điều kiện hợp lệ:** G-05. Mỗi bên có ít nhất 1 quân (không phải vua) trên 2 hàng đầu phía mình.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Vua/chiếu: quân được bảo vệ vẫn chiếu; quân chiếu đứng trong vùng nhà của nó không thể bị ăn.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-022". (1) quân ở 2 hàng đầu không bị ăn (cả hai màu); (2) xa hơn thì bị ăn.

### L-023: Edge Shield / Lá Chắn Biên
- **Danh mục:** Defense
- **Mô tả (VI):** Quân đứng trên cột a hoặc cột h không thể bị ăn.
- **Mô tả (EN):** Pieces standing on the a- or h-file cannot be captured.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước ăn một quân đang đứng ở cột a hoặc cột h.
- **Thời hạn:** 5 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Mỗi bên có ít nhất 1 quân (không phải vua) ở cột a hoặc h.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Vua/chiếu: quân chiếu đứng ở cột biên không thể bị ăn.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-023". (1) cột biên được bảo vệ, cột khác không; (2) điều kiện hợp lệ.

### L-024: Pawn Wall / Tường Tốt
- **Danh mục:** Defense
- **Mô tả (VI):** Tốt chỉ có thể bị tốt ăn.
- **Mô tả (EN):** Pawns can only be captured by pawns.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước ăn tốt bằng quân không phải tốt (tốt ăn tốt, kể cả bắt tốt qua đường, vẫn được).
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Uncommon (Powerful)
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có tốt.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Vua/chiếu: vua không ăn được tốt đang chiếu nó.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-024". (1) quân không ăn được tốt, tốt ăn tốt được.

### L-025: Fair Trade / Đổi Ngang Giá
- **Danh mục:** Capture
- **Mô tả (VI):** Một quân chỉ được ăn quân có giá trị bằng hoặc cao hơn (tốt 1, mã và tượng 3, xe 5, hậu 9). Vua được ăn mọi quân.
- **Mô tả (EN):** A piece may only capture a piece of equal or higher value (pawn 1, knight and bishop 3, rook 5, queen 9). Kings may capture anything.
- **Hiệu ứng chính xác:**
  - Giá trị: tốt 1, mã 3, tượng 3, xe 5, hậu 9.
  - Loại bỏ nước ăn quân khi giá trị quân đi lớn hơn giá trị quân bị ăn. Vua được ăn mọi quân. Tốt phong cấp khi ăn vẫn tính là tốt.
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Uncommon (Powerful)
- **Điều kiện hợp lệ:** G-05. Mỗi bên có ít nhất 1 quân không phải vua/tốt.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Vua/chiếu: quân vẫn chiếu như thường.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-025". (1) hậu không ăn tốt; (2) tốt ăn hậu, mã ăn tượng, vua ăn tốt được.

### L-026: Gentle Kings / Vua Hiền
- **Danh mục:** Capture
- **Mô tả (VI):** Vua không được ăn quân.
- **Mô tả (EN):** Kings cannot capture.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước ăn quân của vua.
  - Theo G-03, vua vẫn khống chế các ô kề.
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Luôn hợp lệ (ngoài G-05; G-05 b2 loại trường hợp kích hoạt làm ván kết thúc ngay).
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Vua/chiếu: quân chiếu đứng sát vua không bị vua ăn, có thể thành chiếu hết.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-026". (1) vua không ăn quân; (2) hậu không được bảo vệ đứng sát vua thành chiếu hết.

### L-027: No Retreat / Không Lùi Bước
- **Danh mục:** Movement
- **Mô tả (VI):** Các quân trừ vua không được đi lùi về phía mình.
- **Mô tả (EN):** Pieces other than the king cannot move back towards their own side.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước của quân không phải vua mà hàng đích lùi về phía bên mình (Trắng: hàng nhỏ hơn; Đen: hàng lớn hơn). Đi ngang và tiến vẫn được.
  - Theo G-03, quân bị hạn chế vẫn chiếu và khống chế ô như thường.
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Uncommon (Powerful)
- **Điều kiện hợp lệ:** G-05. Luôn hợp lệ (ngoài G-05).
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** L-003 (Tốt Lui Binh)
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Vua: vua đi tự do. Nhập thành: vẫn được (nước của vua).
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-027". (1) không lùi, tiến/ngang được; (2) vua lùi được; (3) với Đen "lùi" là đi lên.

### L-028: Centre Lock / Khóa Trung Tâm
- **Danh mục:** Board
- **Mô tả (VI):** Không quân nào được đi vào 4 ô trung tâm d4, e4, d5, e5.
- **Mô tả (EN):** No piece may move onto the four centre squares d4, e4, d5, e5.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước đi (kể cả ăn quân, kể cả vua) có ô đích là d4, e4, d5 hoặc e5.
  - Theo G-03, quân bị hạn chế vẫn chiếu và khống chế ô như thường.
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Luôn hợp lệ (ngoài G-05).
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** L-010 (Vua Chiếm Đỉnh)
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Quân đang ở trung tâm vẫn được đi ra.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-028". (1) không vào trung tâm, kể cả ăn quân; (2) xung đột với L-010.

### L-029: Untouchable Queens / Hậu Bất Khả Xâm Phạm
- **Danh mục:** Defense
- **Mô tả (VI):** Hậu không thể bị ăn.
- **Mô tả (EN):** Queens cannot be captured.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước ăn hậu.
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Uncommon (Powerful)
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có hậu.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Vua/chiếu: hậu chiếu sát vua không bị ăn, dễ thành chiếu hết.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-029". (1) hậu không bị ăn; (2) hậu chiếu sát vua không lối thoát = chiếu hết.

### L-030: Iron Rooks / Xe Sắt
- **Danh mục:** Defense
- **Mô tả (VI):** Xe không thể bị ăn.
- **Mô tả (EN):** Rooks cannot be captured.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước ăn xe.
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có xe.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Vua/chiếu: xe chiếu không bị ăn.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-030". (1) xe không bị ăn.

### L-031: Pawn Escort / Tốt Hộ Tống
- **Danh mục:** Defense
- **Mô tả (VI):** Quân (trừ vua) đang được tốt cùng màu đứng chéo phía sau bảo vệ thì không thể bị ăn.
- **Mô tả (EN):** A piece (not the king) defended by one of its own pawns standing diagonally behind it cannot be captured.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước ăn một quân (không phải vua) đang có tốt cùng màu đứng ở ô chéo ngay phía sau (tức tốt đó đang bảo vệ quân), kể cả bắt tốt qua đường.
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Rare
- **Điều kiện hợp lệ:** G-05. Mỗi bên có ít nhất 1 quân đang được tốt của mình bảo vệ như vậy.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Vua/chiếu: quân chiếu được tốt bảo vệ không bị ăn.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-031". (1) quân được tốt bảo vệ không bị ăn, không được bảo vệ thì bị ăn; (2) với Đen, tốt bảo vệ đứng phía trên.

### L-032: Knight Shield / Khiên Mã
- **Danh mục:** Defense
- **Mô tả (VI):** Mã không thể bị tốt ăn.
- **Mô tả (EN):** Knights cannot be captured by pawns.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước tốt ăn mã.
- **Thời hạn:** 5 lượt
- **Sức mạnh:** 1
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có mã.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Tốt vẫn khống chế ô chéo (G-03).
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-032". (1) tốt không ăn mã, vẫn ăn tượng.

### L-033: Long Pawn Strike / Tốt Đâm Xa
- **Danh mục:** Offense
- **Mô tả (VI):** Tốt được ăn thêm ở ô chéo phía trước cách 2 ô nếu ô ở giữa trống (không ăn vào hàng cuối).
- **Mô tả (EN):** A pawn may also capture two squares diagonally forward if the square in between is empty (not onto the last rank).
- **Hiệu ứng chính xác:**
  - Tốt được ăn thêm quân đối phương (không phải vua) ở ô chéo phía trước cách 2 ô, nếu ô chéo ở giữa trống.
  - Không ăn vào hàng cuối (không tạo phong cấp kiểu mới, G-06). Không tạo ô bắt tốt qua đường.
  - Theo G-03, các nước ăn quân được thêm cũng được tính là tấn công (chiếu, ô vua được đi, nhập thành).
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Uncommon (Powerful)
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có tốt.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước đi)
- **Khi hết hạn:** Các nước đi thêm biến mất; vị trí quân giữ nguyên. Theo G-03, ô bị tấn công chỉ có thể giảm nên không bao giờ tạo thế cờ sai.
- **Ảnh hưởng:** Vua/chiếu: tốt chiếu được từ xa 2 ô chéo.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-033". (1) ăn xa 2 ô khi ô giữa trống, bị chặn khi có quân; (2) chiếu kiểu đó; (3) không vào hàng cuối.

### L-034: King Lunge / Vua Lao Tới
- **Danh mục:** Offense
- **Mô tả (VI):** Vua được ăn thêm quân cách 2 ô theo đường thẳng nếu ô ở giữa trống.
- **Mô tả (EN):** The king may also capture a piece two squares away in a straight line if the square in between is empty.
- **Hiệu ứng chính xác:**
  - Vua được ăn thêm quân đối phương (không phải vua) cách 2 ô theo 8 hướng, nếu ô ở giữa trống.
  - Theo G-03, các nước ăn quân được thêm cũng được tính là tấn công (chiếu, ô vua được đi, nhập thành). Vì vậy hai vua không được đứng cách nhau 2 ô thẳng hàng với ô giữa trống.
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Rare
- **Điều kiện hợp lệ:** G-05. Luôn hợp lệ (ngoài G-05).
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước đi)
- **Khi hết hạn:** Các nước đi thêm biến mất; vị trí quân giữ nguyên. Theo G-03, ô bị tấn công chỉ có thể giảm nên không bao giờ tạo thế cờ sai.
- **Ảnh hưởng:** Vua rời ô gốc mất quyền nhập thành (G-06).
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-034". (1) vua ăn xa 2 ô, bị chặn khi ô giữa có quân; (2) hai vua không đứng cách 2 ô với ô giữa trống.

### L-035: Rook Pierce / Xe Xuyên Phá
- **Danh mục:** Offense
- **Mô tả (VI):** Xe được ăn xuyên qua đúng 1 quân cùng màu theo hàng hoặc cột.
- **Mô tả (EN):** A rook may capture through exactly one piece of its own colour along a rank or file.
- **Hiệu ứng chính xác:**
  - Xe được ăn quân đối phương (không phải vua) nằm sau đúng 1 quân cùng màu theo hàng/cột (các ô khác trên đường phải trống). Không có nước đi thường xuyên qua quân.
  - Theo G-03, các nước ăn quân được thêm cũng được tính là tấn công (chiếu, ô vua được đi, nhập thành).
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 4
- **Độ hiếm:** Rare
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có xe.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước đi)
- **Khi hết hạn:** Các nước đi thêm biến mất; vị trí quân giữ nguyên. Theo G-03, ô bị tấn công chỉ có thể giảm nên không bao giờ tạo thế cờ sai.
- **Ảnh hưởng:** Vua/chiếu: xe chiếu xuyên qua 1 quân mình — quân đó không còn "che" được vua đối phương.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-035". (1) ăn xuyên đúng 1 quân mình, không qua 2 quân, không qua quân địch; (2) chiếu xuyên.

### L-036: Pawn Ram / Tốt Húc Thẳng
- **Danh mục:** Offense
- **Mô tả (VI):** Tốt được ăn thêm quân đứng ngay phía trước (không ăn vào hàng cuối).
- **Mô tả (EN):** A pawn may also capture the piece directly in front of it (not on the last rank).
- **Hiệu ứng chính xác:**
  - Tốt được ăn thêm quân đối phương (không phải vua) đứng ngay phía trước.
  - Không ăn vào hàng cuối (G-06).
  - Theo G-03, các nước ăn quân được thêm cũng được tính là tấn công (chiếu, ô vua được đi, nhập thành).
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có tốt.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước đi)
- **Khi hết hạn:** Các nước đi thêm biến mất; vị trí quân giữ nguyên. Theo G-03, ô bị tấn công chỉ có thể giảm nên không bao giờ tạo thế cờ sai.
- **Ảnh hưởng:** Vua/chiếu: tốt chiếu được vua đứng ngay phía trước.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-036". (1) ăn thẳng và chiếu thẳng; (2) không vào hàng cuối.

### L-037: Bishop Lance / Tượng Đâm Thẳng
- **Danh mục:** Offense
- **Mô tả (VI):** Tượng được ăn thêm 1 ô theo hàng hoặc cột (lên, xuống, trái, phải).
- **Mô tả (EN):** Bishops may also capture one square orthogonally (up, down, left or right).
- **Hiệu ứng chính xác:**
  - Tượng được ăn thêm quân đối phương (không phải vua) ở ô kề theo hàng/cột (không có nước đi thường kiểu đó).
  - Theo G-03, các nước ăn quân được thêm cũng được tính là tấn công (chiếu, ô vua được đi, nhập thành).
  - G-10 (thận trọng, cờ mới `bishopsAsMajor`): trong thời gian luật, tượng được tính là quân có thể chiếu hết.
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Uncommon (Powerful)
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có tượng.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 100 (thêm nước đi)
- **Khi hết hạn:** Các nước đi thêm biến mất; vị trí quân giữ nguyên. Theo G-03, ô bị tấn công chỉ có thể giảm nên không bao giờ tạo thế cờ sai.
- **Ảnh hưởng:** Vua/chiếu: tượng chiếu được ở ô kề hàng/cột.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-037". (1) ăn kề hàng/cột, không đi thường; (2) vua + tượng không là thiếu quân khi luật có hiệu lực.

### L-038: Narrow Board / Bàn Cờ Hẹp
- **Danh mục:** Board
- **Mô tả (VI):** Không quân nào được đi vào cột a hoặc cột h.
- **Mô tả (EN):** No piece may move onto the a- or h-file.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước có ô đích ở cột a hoặc h (kể cả vua, kể cả ăn quân, kể cả phong cấp). Quân đang ở đó vẫn được đi ra.
  - Theo G-03, quân bị hạn chế vẫn chiếu và khống chế ô như thường.
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Rare
- **Điều kiện hợp lệ:** G-05. Luôn hợp lệ (ngoài G-05).
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Nhập thành: vua đến c/g, xe đến d/f nên vẫn nhập thành được.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-038". (1) không vào cột a/h.

### L-039: Border Line / Đường Biên Giới
- **Danh mục:** Board
- **Mô tả (VI):** Các quân trừ vua không được đi từ nửa bàn của mình sang nửa bàn đối phương.
- **Mô tả (EN):** Pieces other than the king cannot cross from their own half into the opponent’s half.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước của quân không phải vua đi từ nửa bàn của mình (Trắng: hàng 1–4, Đen: hàng 5–8) sang nửa bàn đối phương. Quân đã ở bên kia vẫn đi tự do. Vua không bị hạn chế.
  - Theo G-03, quân bị hạn chế vẫn chiếu và khống chế ô như thường.
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Rare
- **Điều kiện hợp lệ:** G-05. Luôn hợp lệ (ngoài G-05).
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Tốt ở hàng thứ 4 của mình tạm thời không tiến được.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-039". (1) không vượt biên, vua thì được; (2) quân đã sang bên kia đi tự do.

### L-040: Light Square Peace / Ô Trắng Hòa Bình
- **Danh mục:** Board
- **Mô tả (VI):** Không được ăn quân trên ô trắng.
- **Mô tả (EN):** No capture may be made on a light square.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước ăn quân mà quân bị ăn đứng trên ô trắng (a1 là ô đen), kể cả bắt tốt qua đường.
  - Theo G-03, quân bị hạn chế vẫn chiếu và khống chế ô như thường.
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Uncommon (Powerful)
- **Điều kiện hợp lệ:** G-05. Luôn hợp lệ (ngoài G-05).
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Vua/chiếu: quân chiếu đứng trên ô trắng không bị ăn.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-040". (1) không ăn trên ô trắng d5, ô đen e5 thì được.

### L-041: Deep Pawn / Tốt Thâm Nhập
- **Danh mục:** Win-Draw
- **Mô tả (VI):** Bên có tốt tiến tới hàng thứ hai của đối phương (hàng 7 với Trắng, hàng 2 với Đen) thắng ngay.
- **Mô tả (EN):** A player whose pawn reaches the opponent’s second rank (rank 7 for White, rank 2 for Black) wins at once.
- **Hiệu ứng chính xác:**
  - Sau mỗi nước, nếu bên vừa đi có tốt ở hàng thứ hai của đối phương (Trắng: hàng 7, Đen: hàng 2) thì bên vừa đi thắng ngay (lý do kết thúc riêng của luật). Nếu nước đó đồng thời chiếu hết thì ghi là chiếu hết. G-05c: không đưa vào vote nếu Trắng thắng được ngay trong 1 nước nhờ luật.
  - Lý do kết thúc: `deep_pawn`.
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 5
- **Độ hiếm:** Very Rare
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có tốt và không tốt nào đã vượt quá hàng thứ 4 của bên mình (cần ít nhất 3 nước mới thắng được).
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 300 (điều kiện thắng)
- **Khi hết hạn:** Điều kiện thắng hết hiệu lực; ván tiếp tục theo luật chuẩn.
- **Ảnh hưởng:** Phong cấp: tốt tới hàng 7 đã thắng trước khi phong cấp.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-041". (1) Trắng và Đen thắng khi tốt tới đích; (2) không hợp lệ khi đã có tốt quá hàng 4.

### L-042: Royal March / Vua Hành Quân
- **Danh mục:** Win-Draw
- **Mô tả (VI):** Bên có vua tiến sang nửa bàn của đối phương thắng ngay.
- **Mô tả (EN):** A player whose king reaches the opponent’s half of the board wins at once.
- **Hiệu ứng chính xác:**
  - Sau mỗi nước, nếu vua của bên vừa đi đứng ở nửa bàn đối phương (Trắng: hàng 5–8, Đen: hàng 1–4) thì bên vừa đi thắng ngay (lý do kết thúc riêng của luật). Nếu nước đó đồng thời chiếu hết thì ghi là chiếu hết. G-05c: không đưa vào vote nếu Trắng thắng được ngay trong 1 nước nhờ luật.
  - Lý do kết thúc: `royal_march`.
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 5
- **Độ hiếm:** Very Rare
- **Điều kiện hợp lệ:** G-05. Cả hai vua đều đang ở 2 hàng đầu phía mình.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 300 (điều kiện thắng)
- **Khi hết hạn:** Điều kiện thắng hết hiệu lực; ván tiếp tục theo luật chuẩn.
- **Ảnh hưởng:** Vua vẫn không được vào ô bị tấn công.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-042". (1) vua sang nửa bàn đối phương thắng; (2) chỉ hợp lệ khi cả hai vua ở 2 hàng đầu.

### L-043: Queen Hunt / Săn Hậu
- **Danh mục:** Win-Draw
- **Mô tả (VI):** Ăn được hậu cuối cùng của đối phương là thắng ngay.
- **Mô tả (EN):** Capturing the opponent’s last queen wins at once.
- **Hiệu ứng chính xác:**
  - Sau mỗi nước, nếu đối phương không còn hậu nào thì bên vừa đi thắng ngay (lý do kết thúc riêng của luật). Nếu nước đó đồng thời chiếu hết thì ghi là chiếu hết. G-05c: không đưa vào vote nếu Trắng thắng được ngay trong 1 nước nhờ luật.
  - Lý do kết thúc: `queen_hunt`.
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 5
- **Độ hiếm:** Very Rare
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có hậu. (G-05c loại trường hợp Trắng ăn được hậu ngay.)
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 300 (điều kiện thắng)
- **Khi hết hạn:** Điều kiện thắng hết hiệu lực; ván tiếp tục theo luật chuẩn.
- **Ảnh hưởng:** Đổi hậu trở thành thắng cho bên ăn trước.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-043". (1) ăn hậu cuối cùng thắng; còn hậu khác thì ván tiếp tục.

### L-044: Knightly Promotion / Phong Mã
- **Danh mục:** Other
- **Mô tả (VI):** Tốt chỉ được phong cấp thành mã.
- **Mô tả (EN):** Pawns may only promote to a knight.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước phong cấp thành quân khác mã.
- **Thời hạn:** 5 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Uncommon (Powerful)
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có tốt.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Phong cấp: chỉ thành mã.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-044". (1) chỉ phong mã.

### L-045: No Castling / Cấm Nhập Thành
- **Danh mục:** Other
- **Mô tả (VI):** Không được nhập thành. Quyền nhập thành vẫn được giữ cho sau này.
- **Mô tả (EN):** Castling is not allowed. Castling rights are kept for later.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước nhập thành. Quyền nhập thành không bị xoá: hết luật lại nhập thành được nếu vua và xe chưa đi.
- **Thời hạn:** 5 lượt
- **Sức mạnh:** 1
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Còn ít nhất 1 quyền nhập thành.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Nhập thành: tạm cấm.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-045". (1) không nhập thành, quyền vẫn giữ; (2) không hợp lệ khi không ai còn quyền.

### L-046: Pawn Lock / Khóa Tốt
- **Danh mục:** Movement
- **Mô tả (VI):** Tốt không được đi 2 ô một lúc.
- **Mô tả (EN):** Pawns cannot move two squares at once.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước tốt đi 2 ô (kể cả nước 2 ô chuẩn từ hàng xuất phát).
- **Thời hạn:** 5 lượt
- **Sức mạnh:** 1
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Mỗi bên có ít nhất 1 tốt ở hàng xuất phát.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** L-001 (Tốt Xung Phong)
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Bắt tốt qua đường: không phát sinh ô bắt tốt mới.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-046". (1) không đi 2 ô.

### L-047: Sleeping Rooks / Xe Ngủ Yên
- **Danh mục:** Other
- **Mô tả (VI):** Xe không được di chuyển và không được nhập thành. Xe vẫn chiếu và khống chế ô như thường.
- **Mô tả (EN):** Rooks cannot move, and castling is not allowed. Rooks still give check and control squares.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước của xe và mọi nước nhập thành (nhập thành cũng di chuyển xe).
  - Theo G-03, quân bị hạn chế vẫn chiếu và khống chế ô như thường.
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 2
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Cả hai bên đều có xe.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** L-009, L-012, L-016, L-035 (các luật thêm nước cho xe)
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Vua/chiếu: xe vẫn chiếu, nhưng không thể ăn quân chiếu bằng xe.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-047". (1) xe không đi, không nhập thành; (2) xe vẫn chiếu.

### L-048: Short Reach / Tầm Ngắn
- **Danh mục:** Movement
- **Mô tả (VI):** Tượng, xe và hậu chỉ được đi tối đa 2 ô.
- **Mô tả (EN):** Bishops, rooks and queens may move at most two squares.
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước của tượng, xe, hậu đi xa hơn 2 ô.
  - Theo G-03, quân bị hạn chế vẫn chiếu và khống chế ô như thường. (Quân ở xa vẫn chiếu được, nhưng không ăn được quân ở xa.)
- **Thời hạn:** 3 lượt
- **Sức mạnh:** 3
- **Độ hiếm:** Uncommon (Powerful)
- **Điều kiện hợp lệ:** G-05. Mỗi bên có ít nhất 1 tượng, xe hoặc hậu.
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Nhập thành: không ảnh hưởng (nước của vua).
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-048". (1) đi tối đa 2 ô.

### L-049: Diagonal Kings / Vua Đi Chéo
- **Danh mục:** Movement
- **Mô tả (VI):** Vua chỉ được đi chéo (vẫn được nhập thành).
- **Mô tả (EN):** Kings may only move diagonally (castling is still allowed).
- **Hiệu ứng chính xác:**
  - Loại bỏ mọi nước vua đi theo hàng hoặc cột (trừ nhập thành).
- **Thời hạn:** 4 lượt
- **Sức mạnh:** 1
- **Độ hiếm:** Common
- **Điều kiện hợp lệ:** G-05. Luôn hợp lệ (ngoài G-05).
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 200 (hạn chế)
- **Khi hết hạn:** Hạn chế hết hiệu lực; vị trí quân giữ nguyên.
- **Ảnh hưởng:** Vua/chiếu: vua chỉ thoát chiếu bằng nước chéo, dễ bị chiếu hết hơn.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-049". (1) vua chỉ đi chéo, vẫn nhập thành được.

### L-050: Bare King / Vua Trơ Trọi
- **Danh mục:** Win-Draw
- **Mô tả (VI):** Bên ăn hết mọi quân của đối phương, chỉ còn lại vua, thắng ngay.
- **Mô tả (EN):** A player who captures every piece of the opponent except the king wins at once.
- **Hiệu ứng chính xác:**
  - Sau mỗi nước, nếu đối phương chỉ còn lại vua thì bên vừa đi thắng ngay (lý do kết thúc riêng của luật). Nếu nước đó đồng thời chiếu hết thì ghi là chiếu hết. G-05c: không đưa vào vote nếu Trắng thắng được ngay trong 1 nước nhờ luật.
  - Lý do kết thúc: `bare_king`.
- **Thời hạn:** 5 lượt
- **Sức mạnh:** 4
- **Độ hiếm:** Very Rare
- **Điều kiện hợp lệ:** G-05. Mỗi bên còn ít nhất 1 quân ngoài vua, và bên ít quân hơn có tối đa 3 quân ngoài vua (tàn cuộc).
- **Điều kiện kích hoạt:** Có hiệu lực sau lượt chờ (G-01, D-019); áp dụng cho mọi quân thoả điều kiện, kể cả quân đến sau.
- **Tương thích với:** mọi luật khác ngoài mục Xung đột. Luật hạn chế luôn thắng luật thêm nước (G-09).
- **Xung đột với:** Không
- **Độ ưu tiên:** 300 (điều kiện thắng)
- **Khi hết hạn:** Điều kiện thắng hết hiệu lực; ván tiếp tục theo luật chuẩn.
- **Ảnh hưởng:** Ván có thể kết thúc trước khi chiếu hết.
- **Test case:** `packages/engine/test/laws-m6.test.ts`, khối "L-050". (1) ăn quân cuối cùng thắng; (2) chỉ hợp lệ ở tàn cuộc.
