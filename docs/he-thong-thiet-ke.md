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
| `--border-default` | trong suốt | trong suốt | Không dùng viền: thẻ, hàng, ô nhập tách nhau bằng nền và khoảng trắng |
| `--grid-line` | `#E2E2E7` | `#2D2D33` | Đường lưới trong Lịch tuần |
| `--success` | `#137A45` | `#5FD38C` | Đã xong, thành công |
| `--warning` | `#A84D0C` | `#F4A45C` | Cần chú ý, quan trọng, đang chờ xác nhận |
| `--danger` | `#D81139` | `#FF4757` | Lỗi, xóa |
| `--brief-bg` | `#221A4D` | `#1D1838` | Thẻ Bản tin, khối đậm duy nhất trên Trang chủ |

## Chữ

Be Vietnam Pro, bốn độ đậm 400, 500, 600, 700.

| Tiện ích | Cỡ / dòng | Dùng cho |
| --- | --- | --- |
| `t-display` | 28 / 36 | Tiêu đề lớn |
| `t-h1` | 24 / 32 | Tiêu đề màn tab |
| `t-h2` | 18 / 26 | Tiêu đề mục |
| `t-title` | 16 / 22 | Tên việc, tên thẻ |
| `t-body` | 15 / 22 | Nội dung |
| `t-small` | 14 / 20 | Dòng phụ |
| `t-caption` | 12 / 16 | Chú thích |
| `t-overline` | 11 / 16, in hoa | Nhãn nhóm nhỏ |

## Hình khối

- Bo góc: thẻ 18 px, sheet 24 px, nút, chip và ô nhập bo tròn hoàn toàn.
- Không viền: thẻ là khối nền mềm, nút phụ, chip và ô nhập là nền xám nhạt. Viền chỉ giữ ở nơi có nghĩa: ô đánh dấu, vòng focus, ngày hôm nay trong Lịch, sự kiện do bạn tạo.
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
