# Hệ thống thiết kế

Toàn bộ token nằm trong `src/index.css`. Mỗi token giữ nguyên vai trò ở giao diện Sáng và Tối, chỉ đổi giá trị.

## Màu

| Token | Sáng | Tối | Dùng cho |
| --- | --- | --- | --- |
| `--primary` | `#5337D9` | `#B4A7FF` | Nút chính, mục đang chọn, công tắc |
| `--accent` | `#5337D9` | `#B4A7FF` | Link, icon tab đang chọn, nhãn “MIRA tạo” |
| `--accent-soft` | `#EFECFF` | `#25214A` | Nền thẻ đề xuất, banner “Đang chậm lại” |
| `--bg-default` | `#F6F6F7` | `#0D0D0F` | Nền màn hình |
| `--bg-surface` | `#FFFFFF` | `#17171A` | Thẻ, ô nhắn |
| `--text-primary` | `#131316` | `#F1F1F4` | Chữ chính |
| `--text-secondary` | `#55555F` | `#A9A9B3` | Chữ phụ |
| `--border-default` | đen 8% | trắng 9% | Viền mảnh trung tính cho ô nhập, thẻ và đường chia hàng; không dùng cho nút; chip câu gợi ý có viền để tách khỏi nền |
| `--grid-line` | `#E2E2E7` | `#2D2D33` | Đường lưới trong Lịch tuần (từ 768 px) |
| `--success` | `#137A45` | `#5FD38C` | Đã xong, thành công |
| `--warning` | `#A84D0C` | `#F4A45C` | Cần chú ý, quan trọng, đang chờ xác nhận |
| `--danger` | `#D81139` | `#FF4757` | Lỗi, xóa |

## Chữ

Google Sans Flex (bản variable), dùng ba độ đậm: 400 cho nội dung, 500 cho tên việc, nút và trạng thái, 600 cho tiêu đề (font này đậm hơn hẳn từ 600 nên không dùng cho dòng nhỏ). Font có đủ bộ chữ tiếng Việt và nét hiện đại, trung tính; khoảng dòng rộng ở bảng dưới giữ cho dấu chồng hai tầng (ễ, ặ, ỗ) không chạm dòng trên.

| Tiện ích | Điện thoại (cỡ / dòng) | Từ 768 px | Dùng cho |
| --- | --- | --- | --- |
| `t-display` | 30 / 38 | 34 / 42 | Lời chào lớn |
| `t-h1` | 26 / 34 | 28 / 36 | Lời chào Trang chủ, tiêu đề màn |
| `t-speech` | 20 / 29 | 24 / 34 | Lời MIRA ở Trang chủ và Live |
| `t-h2` | 18 / 25 | 18 / 25 | Tiêu đề mục |
| `t-title` | 16 / 23 | 16 / 23 | Tên việc, tên thẻ |
| `t-body` | 15 / 22 | 16 / 24 | Nội dung (ô nhập luôn 16 px) |
| `t-small` | 13 / 19 | 14 / 21 | Dòng phụ |
| `t-caption` | 12 / 16 | 12 / 16 | Chú thích |
| `t-overline` | 12 / 16, viết thường | 12 / 16 | Nhãn nhóm nhỏ |

Lý do chọn thang chữ (tháng 1/2027):

- Trên điện thoại thân chữ 15 px, dòng phụ 13 px cho gọn; `text-size-adjust: 100%` chặn Chrome Android tự phóng chữ. Ô nhập giữ 16 px để iOS không tự phóng to trang khi chạm vào.
- Khoảng dòng 1,5 cho thân chữ: tiếng Việt có dấu trên và dưới, dòng chật làm dấu dính vào dòng kề.
- Tiêu đề lớn hơn và siết chữ nhẹ, độ đậm vừa phải: tạo phân cấp rõ (Gestalt: tương phản kích thước) mà không nặng nề.
- Bỏ chữ in hoa ở nhãn nhỏ: chữ in hoa có dấu mất hình dạng từ nên đọc chậm hơn.

## Cách dùng màu (theo Claude Duet)

Nền và chữ trung tính. Màu chỉ xuất hiện khi mang nghĩa, và luôn ở dạng nhỏ: một chấm hoặc icon cạnh một chữ ngắn, không tô cả khối.

| Màu | Nghĩa (tâm lý học màu sắc) | Ở đâu |
| --- | --- | --- |
| Tím `--accent` | Thương hiệu, trí tuệ, điềm tĩnh | Logo, nút chính, mục đang chọn, nhãn “MIRA tạo”, bản tin buổi sáng |
| Xanh dương `--info` | Đang tiến triển, thông tin | “Đang thực hiện”, “Mới”, MIRA đang chạy việc (icon xoay) |
| Cam `--warning` | Cần chú ý, chờ bạn | “Quan trọng”, “Cần bạn phản hồi” |
| Xanh lá `--success` | Xong, thành công | “Đã lưu”, “Đã gửi”, thói quen đã làm |
| Đỏ `--danger` | Lỗi, xóa, không hoàn tác | Thông báo lỗi, nút Xóa, nút kết thúc Live |
| San hô `--coral` | Chưa đọc, thời điểm hiện tại | Chấm chưa đọc, vạch giờ hiện tại trên Lịch |

Icon ở Tôi, Tự động hóa để trung tính; ở Thông báo mỗi loại có một màu kèm tên loại để lướt là phân biệt được; sự kiện Google và sự kiện bạn tạo dùng nền xám, chỉ sự kiện MIRA tạo mang tím.

## Thang màu tiến độ

Mọi thanh tiến độ dùng chung thành phần `ProgressBar`: cao 8 px, bo tròn, rãnh `--bg-muted`. Màu theo mức hoàn thành, giống nhau ở mọi nơi:

| Mức | Màu | Ý nghĩa |
| --- | --- | --- |
| 0% | Chỉ có rãnh xám | Chưa bắt đầu |
| 1–39% | Vàng cam `--amber` | Mới khởi động, cần thêm đà |
| 40–79% | Xanh dương `--blue` | Đang tiến triển đều |
| 80–99% | Xanh ngọc `--teal` | Sắp xong |
| 100% | Xanh lá `--success-line` kèm dấu tích | Hoàn thành |
| Tạm dừng | Xám | Không tính tiến độ |

## Icon thay chữ

Nút nào icon đã đủ rõ thì chỉ dùng icon, tên nằm trong `aria-label` và tooltip: tìm, thêm, đóng, bỏ qua check-in, đánh dấu đã đọc hết, trò chuyện tạm thời, xem lịch, tích thói quen, các nút của Live. Giữ chữ ở hành động dễ hiểu nhầm hoặc quan trọng như Xác nhận, Từ chối, Gửi email.

## Hình khối

- Bo góc: thẻ 18 px, sheet 24 px, nút, chip và ô nhập bo tròn hoàn toàn.
- Viền tiết chế: nút và chip lựa chọn không viền. Viền mảnh trung tính giữ ở ô nhập (cho biết chỗ gõ được), mép thẻ (tách khỏi nền, nhất là chế độ tối), đường chia hàng trong danh sách, ô mã xác thực và sự kiện do bạn tạo trong Lịch.
- Vùng chạm tối thiểu 44 × 44 px.
- Ô nhắn: cao 50 px, nổi ở đáy mọi màn. Dưới ô nhắn là thanh đáy 56 px ở Trò chuyện, Việc và Lịch: viên thuốc ba icon không chữ, viên nén xám trượt tới mục đang mở và icon ở đó chuyển từ nét viền sang tô đặc. Nút Live tròn 48 px nằm cạnh ô nhắn, đổi thành nút Gửi khi đã gõ chữ. Phía sau có lớp chuyển màu mờ dần về màu nền. Chip câu gợi ý chỉ hiện ở Trang chủ khi hôm nay chưa nhắn gì.
- Lời MIRA ở Trang chủ dùng `t-speech` (22/31, từ 768 px là 26/36), câu chính màu đậm, câu phụ màu xám. Trong cuộc trò chuyện chính, MIRA nói bằng chữ thường không khung; chỉ tin của người dùng có bong bóng.

## Thành phần dùng chung

| Thành phần | Tệp |
| --- | --- |
| `Button`, `IconButton` | `src/components/ui/Button.tsx` |
| `Card`, `Chip`, `Tag`, `Toggle`, `Checkbox`, `Segmented` | `src/components/ui/Controls.tsx` |
| `MetaLine`, `GroupHeading` | `src/components/SourceTag.tsx` |
| `StateCard` (đề xuất / đang chờ / đã thực hiện) | `src/features/chat/Cards.tsx` |
| `Screen`, `SectionHeading`, `Fab` | `src/layout/Screen.tsx` |

## Chuyển động

- Hai đường cong dùng chung, khai báo ở `src/index.css`: `--ease-glide` cho thứ đi vào (nhanh lúc đầu, dừng êm), `--ease-leave` cho thứ rời đi. Vào 220–340 ms, rời đi 110–220 ms.
- Ưu tiên `transform`, `translate`, `opacity`. Không chuyển động `height`, `width`, `top` cho khối lớn; ngoại lệ là hàng việc thu lại khi đánh dấu xong.
- Thứ gì trượt vào thì cũng phải trượt ra. `Dialog` để lại một bản sao chạy hiệu ứng đóng khi màn gỡ nó ngay; phần tử khác dùng `usePresence` ở `src/lib/motion.ts`.
- Ô nhắn trượt tới chỗ mới khi thanh đáy hiện hay ẩn. Cuộc trò chuyện cuộn theo bằng `createGlide`, dừng ngay khi người dùng chạm vào.
- Chữ đang hiện dần nằm ở `useStream`, không ghi vào kho chính từng chữ, để các phần khác không phải vẽ lại.
- Máy bật giảm chuyển động (`prefers-reduced-motion`) thì chỉ còn mờ dần.
