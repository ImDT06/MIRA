# Nguyên tắc thiết kế

Tài liệu này ghi lại vì sao giao diện MIRA trông như hiện tại. Mỗi quyết định được đối chiếu với nguyên tắc tương tác của Don Norman (*The Design of Everyday Things*) và các quy luật Gestalt về tri giác thị giác.

## Don Norman

| Quyết định giao diện | Nguyên tắc | Ở đâu trong code |
| --- | --- | --- |
| Viên nén trượt tới tab đang chọn trên thanh điều hướng | **Feedback**: người dùng thấy ngay mình vừa bấm vào đâu. **Mapping**: vị trí viên nén khớp đúng vị trí tab | `src/layout/TabBar.tsx`, `.tab-pill` trong `src/index.css` |
| Chỉ icon của tab đang chọn được tô tím, các icon khác màu xám | **Signifier**: màu cho biết đang ở màn nào | `src/layout/TabBar.tsx` |
| Thanh tab chỉ có icon nhưng vẫn giữ tên trong `aria-label` và tooltip | **Discoverability**: chức năng vẫn tìm ra được, kể cả với trình đọc màn hình | `src/layout/TabBar.tsx` |
| Nhóm “Đã xong” thu gọn sẵn, mũi tên xoay khi mở/đóng | **Signifier** (mũi tên báo bấm được) và **Feedback** (mũi tên đổi hướng) | `GroupHeading` trong `src/components/SourceTag.tsx` |
| Ô vuông bên trái mỗi việc, cả hàng bấm được để sửa, nút “…” cho thao tác khác | **Affordance**: hình dạng gợi cách dùng | `src/features/space/TasksPage.tsx` |
| Mỗi thẻ chỉ có một nút chính tô tím đặc, nút phụ nền trắng viền xám | **Constraints**: giảm bấm nhầm, hành động mong muốn nổi bật nhất | `src/components/ui/Button.tsx` |
| Thẻ đề xuất, thẻ đang chờ xác nhận và thẻ đã thực hiện có hình thức khác nhau | **Conceptual model**: người dùng hiểu MIRA đề xuất trước, chỉ làm sau khi mình đồng ý | `StateCard` trong `src/features/chat/Cards.tsx` |
| Hành động đã thực hiện có Hoàn tác trong 8 giây, lưu lại trong Nhật ký | **Feedback** và khả năng phục hồi lỗi | `src/store/useToast.ts`, `src/features/permissions/ActivityPage.tsx` |
| Việc chia theo Quá hạn, Hôm nay, Sắp tới, Chưa có hạn | **Conceptual model** gần với cách người dùng nghĩ về thời gian | `src/features/space/TasksPage.tsx` |

## Gestalt

| Quyết định giao diện | Quy luật |
| --- | --- |
| Việc và ký ức gom thành nhóm có tiêu đề và số lượng, ví dụ “Hôm nay · 3” | **Proximity** (gần nhau là một nhóm) và **Common region** (cùng nằm trong một khung) |
| Các ký ức nằm chung một danh sách có đường kẻ, thay vì nhiều thẻ rời | **Common region**, giảm nhiễu thị giác |
| Trạng thái là chữ màu nhỏ trên dòng phụ: cam là cần chú ý, tím là MIRA tạo, xanh lá là đã xong | **Similarity**: cùng màu thì cùng ý nghĩa trên mọi màn |
| Bỏ nhãn “Đã ghi nhớ” lặp ở từng thẻ vì tiêu đề nhóm đã nói trạng thái | **Proximity**, bớt thông tin thừa |
| Tên việc đậm, dòng phụ nhỏ màu xám, màu chỉ nằm ở chữ trạng thái | **Figure–ground**: mắt đọc tên việc trước |
| Thanh tab nổi trên nội dung, nền trong suốt với lớp chuyển màu tối dần ở đáy | **Figure–ground**: thanh luôn nổi rõ mà không che mất cảm giác nội dung còn tiếp |
| Bỏ viền thừa: thẻ là khối nền mềm, hàng tách nhau bằng khoảng trắng | **Common region** và **Proximity** thay cho đường kẻ; giao diện nhẹ và mềm hơn |
| Bỏ các dòng mô tả nhỏ dưới tiêu đề màn | Giảm tải nhận thức: chỉ giữ tiêu đề và dữ liệu thật |
| Tím dùng nhất quán cho nút chính, mục đang chọn và link | **Similarity** và **Continuity** |

## Màu và khả năng tiếp cận

- Tím `#5337D9` là màu chính. Xanh lá, cam, đỏ chỉ dùng cho nhãn trạng thái nhỏ.
- Màu không bao giờ là tín hiệu duy nhất: trạng thái luôn có chữ đi kèm (WCAG 1.4.1).
- Cặp chữ và nền chính đạt tương phản tối thiểu 4,5:1 (WCAG AA).
- Cỡ chữ dùng `rem` để phóng theo cài đặt của người dùng; hỗ trợ giảm chuyển động (`prefers-reduced-motion`).
