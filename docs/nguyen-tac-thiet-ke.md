# Nguyên tắc thiết kế

Tài liệu này ghi lại vì sao giao diện MIRA trông như hiện tại. Mỗi quyết định được đối chiếu với nguyên tắc tương tác của Don Norman (*The Design of Everyday Things*), các quy luật Gestalt, 10 nguyên tắc của Nielsen, định luật Fitts và Hick, 18 nguyên tắc tương tác người và AI của Microsoft, và tâm lý học màu sắc.

## Don Norman

| Quyết định giao diện | Nguyên tắc | Ở đâu trong code |
| --- | --- | --- |
| Ô nhắn có ở mọi màn, câu gợi ý trong ô đổi theo màn đang xem | **Signifier**: người dùng biết có thể nói gì ở đây | `src/features/agent/AgentDock.tsx` |
| Nhắn xong, MIRA trả lời ngay trên ô nhắn và dữ liệu phía sau đổi theo | **Feedback** tức thì, không mất chỗ đang xem | `src/features/agent/AgentDock.tsx` |
| Thanh đáy chỉ có ba icon hay dùng, mục đang mở được tô đặc; thứ ít dùng nằm trong ngăn kéo | **Discoverability**, và ít lựa chọn hơn thì chọn nhanh hơn (định luật Hick) | `src/layout/nav.ts`, `src/layout/Sidebar.tsx` |
| Dòng trạng thái cạnh quả cầu: “Đang nghĩ…”, “2 mục chờ bạn” | **Feedback**: luôn biết MIRA đang làm gì và đang cần gì ở mình | `Presence` trong `src/features/home/HomePage.tsx` |
| Lịch trên điện thoại là dải bảy ngày và danh sách theo giờ, không nhồi lưới bảy cột; ngày đang chọn được tô đặc như thanh đáy | **Recognition over recall**: đọc được đủ tên và giờ mà không phải mở từng ô | `src/features/space/CalendarPage.tsx` |
| Việc đảo ngược được thì làm ngay, việc xóa, dời, đặt lịch phải xác nhận, gửi email có bước xem lại riêng | **Constraints** theo mức rủi ro | `src/features/agent/intents.ts` |
| “Tí nhắc mình…” được đặt ngay, MIRA đọc lại mốc giờ và nói rõ là mình đoán | **Feedback** và phòng lỗi: câu nói mơ hồ thì cho thấy máy đã hiểu thế nào để sửa liền | `src/features/reminders/` |
| Tới giờ, MIRA gọi từ mép trên, không cướp con trỏ đang gõ và không tự biến mất | **Feedback** đúng lúc nhưng người dùng vẫn giữ quyền kiểm soát | `src/features/reminders/Ringing.tsx` |
| Lời nhắc đang giữ hiện ở Trang chủ với vòng vơi dần | **Knowledge in the world**: khỏi phải nhớ là mình đã dặn gì | `src/features/reminders/ReminderCard.tsx` |
| Kế hoạch liệt kê MIRA đã xem những gì, mở ra kiểm tra được | **Conceptual model**: hiểu vì sao MIRA đề xuất như vậy thì mới tin đúng mức | `src/features/agent/PlanCardView.tsx` |
| Nhóm “Đã xong” thu gọn sẵn, mũi tên xoay khi mở/đóng | **Signifier** (mũi tên báo bấm được) và **Feedback** (mũi tên đổi hướng) | `GroupHeading` trong `src/components/SourceTag.tsx` |
| Ô vuông bên trái mỗi việc, cả hàng bấm được để sửa, nút “…” cho thao tác khác | **Affordance**: hình dạng gợi cách dùng | `src/features/space/TasksPage.tsx` |
| Mỗi thẻ chỉ có một nút chính tô tím đặc, nút phụ nền xám nhạt | **Constraints**: giảm bấm nhầm, hành động mong muốn nổi bật nhất | `src/components/ui/Button.tsx` |
| Thẻ đề xuất, thẻ đang chờ xác nhận và thẻ đã thực hiện có hình thức khác nhau | **Conceptual model**: người dùng hiểu MIRA đề xuất trước, chỉ làm sau khi mình đồng ý | `StateCard` trong `src/features/chat/Cards.tsx` |
| Hành động đã thực hiện có Hoàn tác trong 8 giây, lưu lại trong Nhật ký | **Feedback** và khả năng phục hồi lỗi | `src/store/useToast.ts`, `src/features/permissions/ActivityPage.tsx` |
| Việc chia theo Quá hạn, Hôm nay, Sắp tới, Chưa có hạn | **Conceptual model** gần với cách người dùng nghĩ về thời gian | `src/features/space/TasksPage.tsx` |

## Gestalt

| Quyết định giao diện | Quy luật |
| --- | --- |
| Việc và ký ức gom thành nhóm có tiêu đề và số lượng, ví dụ “Hôm nay · 3” | **Proximity** (gần nhau là một nhóm) và **Common region** (cùng nằm trong một khung) |
| Các ký ức nằm chung một danh sách có đường kẻ mảnh, thay vì nhiều thẻ rời | **Common region**, giảm nhiễu thị giác |
| Trạng thái là chấm hoặc icon màu cạnh một chữ ngắn: cam là cần chú ý, xanh dương là đang làm, xanh lá là đã xong | **Similarity**: cùng màu thì cùng ý nghĩa trên mọi màn |
| Mọi thanh tiến độ cùng kiểu và cùng thang màu theo mức hoàn thành | **Similarity** và **Continuity** |
| Bỏ nhãn “Đã ghi nhớ” lặp ở từng thẻ vì tiêu đề nhóm đã nói trạng thái | **Proximity**, bớt thông tin thừa |
| Tên việc đậm, dòng phụ nhỏ màu xám, màu chỉ nằm ở chữ trạng thái | **Figure–ground**: mắt đọc tên việc trước |
| Ô nhắn nổi trên nội dung, phía sau là lớp chuyển màu về màu nền | **Figure–ground**: ô nhắn luôn nổi rõ mà không che mất cảm giác nội dung còn tiếp |
| Chỉ giữ viền mảnh ở ô nhập, mép thẻ và đường chia hàng; nút không viền | **Common region** ở nơi cần tách vùng, bớt đường kẻ ở nơi khoảng trắng đã đủ |
| Bỏ các dòng mô tả nhỏ dưới tiêu đề màn | Giảm tải nhận thức: chỉ giữ tiêu đề và dữ liệu thật |
| Tím dùng nhất quán cho nút chính, mục đang chọn và link | **Similarity** và **Continuity** |

## Nielsen, Fitts, Hick

| Quyết định giao diện | Nguyên tắc |
| --- | --- |
| Báo “Ngoại tuyến” ở đầu màn và “Đã kết nối lại” khi có mạng; Live luôn hiện đang nghe, đang nghĩ hay đang nói | **Nielsen 1: hiển thị trạng thái hệ thống** |
| Hoàn tác sau khi tick việc, xóa, tạo từ chat; Nhật ký cho hoàn tác lại | **Nielsen 3: người dùng kiểm soát và tự do** |
| Cùng một `StateCard`, `ProgressBar`, `Tag` ở mọi màn | **Nielsen 4: nhất quán và chuẩn mực** |
| Nút Gửi chỉ hiện khi có chữ; ô trống thì nút đó mở Live | **Nielsen 5: phòng lỗi**, không có nút mờ không bấm được |
| Thông báo lỗi nói rõ cách sửa, ví dụ email sai dạng kèm ví dụ đúng; Live thiếu quyền micro có Thử lại và Gõ thay | **Nielsen 9: giúp nhận ra, hiểu và sửa lỗi** |
| Các nút “Tiếp tục với…” ở nửa dưới màn đăng nhập, nút Live cao 64 px ở đáy màn | **Fitts**: mục tiêu lớn, nằm trong tầm ngón cái |
| Đăng nhập tách bước: chọn cách vào, rồi email, rồi mật khẩu; mỗi màn một câu hỏi | **Hick**: ít lựa chọn mỗi lúc thì quyết định nhanh hơn |
| Icon thay chữ cho các nút quen thuộc, tên vẫn có trong tooltip | Giảm tải nhận thức, giữ **khả năng khám phá** |
| Live theo kiểu Gemini Live: một dải sáng tím dâng từ đáy, một chữ trạng thái, phụ đề tắt được và ba nút tròn lớn ở đáy, nút kết thúc màu đỏ | **Tối giản** (Nielsen 8) và **Fitts**: nút lớn trong tầm ngón cái |
| Trạng thái Live thể hiện bằng chuyển động của dải sáng (dâng theo giọng, chảy nhanh hơn khi nghĩ, xám lại khi tắt micro) kèm một chữ | **Feedback** của Norman, không dựa vào màu một mình |

## Tương tác giữa người và AI

Các nguyên tắc ở trên viết cho giao diện nói chung. AI có thêm vấn đề riêng: máy có thể hiểu sai, đoán sai và tự ý làm. Phần này đối chiếu MIRA với *Guidelines for Human-AI Interaction* (Amershi và cộng sự, CHI 2019), gồm 18 nguyên tắc (G1–G18) chia theo thời điểm tương tác.

| Lúc nào | Nguyên tắc | MIRA làm thế nào |
| --- | --- | --- |
| **Ban đầu** | G1: nói rõ hệ thống làm được gì | Câu gợi ý trong ô nhắn đổi theo màn; nhắn “giúp được gì” thì MIRA đưa các câu mẫu |
| | G2: nói rõ hệ thống làm tốt tới đâu | Câu mơ hồ như “tí nhắc mình” thì MIRA nói giờ này là mình đoán |
| **Khi đang dùng** | G3: chọn đúng lúc theo ngữ cảnh | Nhiều nhất một tin chủ động mỗi giờ, có giờ yên lặng, khi đang “chậm lại” chỉ nhắn chuyện gấp |
| | G4: đưa thông tin hợp ngữ cảnh | Trang việc, lịch, ghi chú hiện nhận xét của MIRA và các mục liên quan |
| | G5: hợp chuẩn mực xã hội | Xưng “mình”, gọi “bạn”; chọn được giọng vui vẻ, nhẹ nhàng hay thẳng thắn |
| **Khi AI sai** | G7: gọi ra dễ dàng | Ô nhắn có ở mọi màn |
| | G8: bỏ qua dễ dàng | Nhắn “thôi” hoặc bấm bỏ qua, MIRA không hỏi lại |
| | G9: sửa dễ dàng | Sửa bằng lời ngay trên thẻ: “đổi sang 21h”, “buổi tối thôi”, “10 phút nữa thôi” |
| | G10: chưa chắc thì thu hẹp lại | Việc rủi ro dừng ở thẻ đề xuất; gửi email luôn cần người dùng bấm Gửi |
| | G11: giải thích vì sao | Tin chủ động ghi lý do; kế hoạch liệt kê MIRA đã xem những gì |
| **Về lâu dài** | G12: nhớ chuyện vừa nói | “Dời nó sang mai” hiểu theo mục vừa nhắc tới |
| | G14: thay đổi một cách thận trọng | Ký ức mới phải được đồng ý rồi mới lưu |
| | G16: cho thấy hệ quả của hành động | Thẻ xem trước nêu rõ cái gì sẽ đổi; làm xong có Hoàn tác và Nhật ký |
| | G17: có chỗ điều khiển chung | Kết nối & quyền, mức nhắn chủ động, tắt từng tự động hóa, xóa từng ký ức |

**Chưa đạt trong bản demo:**

- G6 (tránh định kiến): chưa kiểm tra câu trả lời của Gemini một cách có hệ thống.
- G13 (học từ hành vi): MIRA chỉ nhớ điều người dùng đồng ý, chưa tự rút ra thói quen.
- G15 (góp ý chi tiết): có đánh giá từng tin nhắn nhưng chưa dùng để cải thiện câu trả lời.
- G18 (báo khi hệ thống thay đổi): chưa có thông báo khi MIRA có khả năng mới.

## Màu và khả năng tiếp cận

- Tím `#5337D9` là màu chính, gợi cảm giác thông minh và điềm tĩnh. Nền trung tính để nội dung nổi lên.
- Xanh dương là đang tiến triển, cam là cần chú ý, xanh lá là xong, đỏ là lỗi hoặc xóa. Bảng đầy đủ ở [he-thong-thiet-ke.md](he-thong-thiet-ke.md).
- Màu không bao giờ là tín hiệu duy nhất: trạng thái luôn có chữ đi kèm (WCAG 1.4.1).
- Cặp chữ và nền chính đạt tương phản tối thiểu 4,5:1 (WCAG AA).
- Cỡ chữ dùng `rem` để phóng theo cài đặt của người dùng; hỗ trợ giảm chuyển động (`prefers-reduced-motion`).
