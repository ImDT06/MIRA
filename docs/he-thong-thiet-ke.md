# Hệ thống thiết kế

Toàn bộ token nằm trong `src/index.css`. Mỗi token giữ nguyên vai trò ở giao diện Sáng và Tối, chỉ đổi giá trị.

## Màu

| Token | Sáng | Tối | Dùng cho |
| --- | --- | --- | --- |
| `--primary` | `#5337D9` | `#B4A7FF` | Nút chính, mục đang chọn, công tắc, nút nổi |
| `--accent` | `#5337D9` | `#B4A7FF` | Link, icon tab đang chọn, nhãn “MIRA tạo” |
| `--accent-soft` | `#EFECFF` | `#25214A` | Nền thẻ đề xuất, banner “Đang chậm lại” |
| `--bg-default` | `#F6F6F7` | `#0D0D0F` | Nền màn hình |
| `--bg-surface` | `#FFFFFF` | `#17171A` | Thẻ, thanh tab |
| `--text-primary` | `#131316` | `#F1F1F4` | Chữ chính |
| `--text-secondary` | `#55555F` | `#A9A9B3` | Chữ phụ |
| `--border-default` | đen 8% | trắng 9% | Viền mảnh trung tính cho ô nhập, thẻ và đường chia hàng; không dùng cho nút, chip, thanh tab |
| `--grid-line` | `#E2E2E7` | `#2D2D33` | Đường lưới trong Lịch tuần |
| `--success` | `#137A45` | `#5FD38C` | Đã xong, thành công |
| `--warning` | `#A84D0C` | `#F4A45C` | Cần chú ý, quan trọng, đang chờ xác nhận |
| `--danger` | `#D81139` | `#FF4757` | Lỗi, xóa |
| `--brief-bg` | `#221A4D` | `#1D1838` | Thẻ Bản tin, khối đậm duy nhất trên Trang chủ |

## Chữ

Be Vietnam Pro, bốn độ đậm 400, 500, 600, 700. Giữ font này vì nó được thiết kế riêng cho tiếng Việt: dấu chồng hai tầng (ễ, ặ, ỗ) không đè lên dòng trên, chữ có độ mở rộng nên dễ đọc ở cỡ nhỏ.

| Tiện ích | Cỡ / dòng | Dùng cho |
| --- | --- | --- |
| `t-display` | 30 / 38, giãn chữ -2% | Lời chào ở màn đăng nhập |
| `t-h1` | 26 / 34, giãn chữ -1,5% | Tiêu đề màn tab |
| `t-h2` | 19 / 27, đậm 600 | Tiêu đề mục |
| `t-title` | 17 / 24 | Tên việc, tên thẻ |
| `t-body` | 16 / 24 | Nội dung, ô nhập |
| `t-small` | 14 / 21 | Dòng phụ |
| `t-caption` | 13 / 18 | Chú thích |
| `t-overline` | 13 / 18, đậm 600, viết thường | Nhãn nhóm nhỏ |

Lý do đổi thang chữ (tháng 1/2027):

- Thân chữ 16 px thay vì 15 px: cỡ tối thiểu dễ đọc trên điện thoại, và iOS không tự phóng to trang khi chạm vào ô nhập dưới 16 px.
- Khoảng dòng 1,5 cho thân chữ: tiếng Việt có dấu trên và dưới, dòng chật làm dấu dính vào dòng kề.
- Tiêu đề lớn hơn và siết chữ nhẹ, độ đậm vừa phải: tạo phân cấp rõ (Gestalt: tương phản kích thước) mà không nặng nề.
- Bỏ chữ in hoa ở nhãn nhỏ: chữ in hoa có dấu mất hình dạng từ nên đọc chậm hơn.

## Màu dữ liệu

Tím chỉ dành cho thương hiệu, nút chính và mục đang chọn. Dữ liệu dùng bốn màu phụ, mỗi màu có bản đậm (thanh, chấm), bản nhạt (nền ô) và bản chữ đạt tương phản 4,5:1 trên nền nhạt, ở cả chế độ sáng và tối.

| Màu | Dùng cho |
| --- | --- |
| Xanh ngọc `--teal` | Sự kiện bạn tạo, kết nối, tổng kết tuần |
| Xanh dương `--blue` | Sự kiện Google, trạng thái "Đang thực hiện", nhãn "Mới", số bước |
| Vàng cam `--amber` | Chuỗi ngày thói quen, tự động hóa |
| San hô `--coral` | Vạch giờ hiện tại trên Lịch, nhật ký |

Thanh tiến độ mục tiêu lấy một trong bốn màu theo từng mục tiêu (cố định cho mục tiêu đó), và chuyển xanh lá khi đạt 100%. Màu luôn đi kèm chữ hoặc số, không dùng màu một mình để truyền nghĩa.

## Hình khối

- Bo góc: thẻ 18 px, sheet 24 px, nút, chip và ô nhập bo tròn hoàn toàn.
- Viền tiết chế: nút, chip và thanh tab không viền. Viền mảnh trung tính giữ ở ô nhập (cho biết chỗ gõ được), mép thẻ (tách khỏi nền, nhất là chế độ tối), đường chia hàng trong danh sách, ô mã xác thực và sự kiện do bạn tạo trong Lịch.
- Vùng chạm tối thiểu 44 × 44 px.
- Thanh tab: cao 64 px, nổi cách đáy 10 px, không viền, viên nén trượt trong 380 ms. Nội dung cuộn bên dưới thanh; một lớp chuyển màu mờ dần về màu nền ở đáy màn hình giữ thanh dễ đọc.

## Thành phần dùng chung

| Thành phần | Tệp |
| --- | --- |
| `Button`, `IconButton` | `src/components/ui/Button.tsx` |
| `Card`, `Chip`, `Tag`, `Toggle`, `Checkbox`, `Segmented` | `src/components/ui/Controls.tsx` |
| `MetaLine`, `GroupHeading` | `src/components/SourceTag.tsx` |
| `StateCard` (đề xuất / đang chờ / đã thực hiện) | `src/features/chat/Cards.tsx` |
| `Screen`, `SectionHeading`, `Fab` | `src/layout/Screen.tsx` |
