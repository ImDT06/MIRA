# MIRA – Prototype giao diện web

Prototype front-end theo bộ tài liệu của Nhóm 9: P1 (Product Description), D1, D2.1–D2.4 và D3 (Đặc tả giải pháp thiết kế). Không có backend hay AI thật: dữ liệu lưu trong localStorage của trình duyệt, MIRA trả lời theo kịch bản.

## Chạy

```bash
npm install
npm run dev
```

Tài khoản mẫu: `minh@mira.demo` / `mira1234`. Mã OTP khi đăng ký hoặc quên mật khẩu: `123456`.

Khung thiết kế là 390 × 844. Trên máy tính, mở công cụ giả lập điện thoại của trình duyệt để xem đúng bản mobile; từ 768 px thanh tab chuyển thành thanh điều hướng dọc, từ 1024 px Trò chuyện và Trí nhớ có hai cột (D2.1.1 mục 4).

## Cấu trúc thư mục

```
src/
├─ App.tsx, main.tsx, index.css   Định tuyến, điểm vào, token màu và chữ (D2.2, D2.3)
├─ components/                    Dùng chung, không biết gì về nghiệp vụ
│  └─ ui/                         Nút, ô nhập, sheet, snackbar, vuốt để xóa…
├─ layout/                        Khung màn hình T1–T5, thanh tab, thanh điều hướng dọc
├─ features/                      Mỗi khu vực chức năng một thư mục
│  ├─ auth/                       S01–S05
│  ├─ home/                       S06 Trang chủ, S26 Thông báo
│  ├─ chat/                       S07, S08 và kịch bản trả lời của MIRA
│  ├─ memory/                     S10, S11
│  ├─ space/                      S12 Việc, S14 Lịch, Ghi chú, S18–S19 Mục tiêu & thói quen
│  ├─ me/                         S20 Tôi
│  ├─ jobs/                       Việc MIRA làm nền và tin MIRA chủ động nhắn (thêm so với D3)
│  ├─ automation/                 S21, S22
│  ├─ permissions/                S09, S23–S25
│  └─ settings/                   S27
├─ store/                         Dữ liệu dùng chung, dữ liệu mẫu, thông báo và nhật ký
├─ lib/                           Hàm tiện ích
└─ demo/                          Công cụ demo, không thuộc sản phẩm
```

Ba trạng thái nội dung (đề xuất, đang chờ xác nhận, đã thực hiện) dùng chung `StateCard` trong `features/chat/Cards.tsx`.

Khi nối backend, phần cần thay nằm chủ yếu ở `store/`, `features/*/actions.ts`, `features/automation/run.ts`, `features/jobs/` và `features/chat/engine.ts`, `script.ts`.

## Bảng điều khiển demo

Mở từ tab Tôi, nút bình thí nghiệm ở màn đăng nhập, hoặc Ctrl+Shift+D. Dùng để nhảy tới điểm bắt đầu của luồng F1–F9 và hai luồng thêm N1, N2, cho MIRA nhắn trước ngay, đổi Sáng/Tối, bật trạng thái đang tải/lỗi, mô phỏng mất kết nối, gửi email thất bại, trùng giờ, tự động hóa lỗi, việc nền lỗi, và đặt lại toàn bộ dữ liệu.

## Chỗ nhóm cần chốt trong tài liệu

- **Số màn:** D3 gán S12–S19 cho Không gian nhưng chỉ nêu tên S12, S14, S18, S19. Luồng F6 kết thúc ở S17 mà không nói S17 là màn nào; ở đây F6 kết thúc bằng kết quả ngay trong chat và ở màn Việc.
- **Workflow lỗi:** tài liệu chưa chốt có tự chạy lại hay không. Hiện chỉ có nút Chạy lại.
- **Lịch hẹn khi “chậm lại”:** tài liệu nói chỉ giữ việc quan trọng. Ở đây lịch hẹn trong ngày vẫn hiện, để người dùng không lỡ hẹn; chỉ việc chưa gấp bị ẩn.
- **Check-in:** tài liệu chỉ nêu “Mệt”. “Vui”, “Bình thường”, “Căng thẳng” là tạm đặt.
- **Sự kiện người dùng tự tạo:** tài liệu có hai nguồn Google và MIRA tạo; ở đây thêm nhãn “Bạn tạo” với nền trắng viền navy.

## Có thêm so với tài liệu

- **MIRA đang làm** (Tôi → MIRA đang làm, luồng N2): giao việc nhiều bước, xem tiến độ, dừng hoặc làm lại. Mọi thẻ đang chờ quyết định từ Trò chuyện và Tự động hóa được gom về đây. MIRA vẫn không tự lưu hay gửi gì khi chưa được xác nhận.
- **MIRA chủ động nhắn trước** (luồng N1): nhắn khi hạn của việc quan trọng sát lịch hẹn, khi việc quan trọng của ngày mai có thể chuẩn bị trước, hoặc khi có việc quá hạn. Mỗi tin ghi rõ lý do. Mức nhắn và giờ yên lặng nằm trong Cài đặt; nhiều nhất một tin mỗi giờ, và khi đang “chậm lại” chỉ nhắn chuyện gấp.

Đính kèm và kéo thả ảnh/tệp vào chat; đánh giá, tạo lại và sửa tin nhắn trong menu nhấn giữ; tìm nhanh Ctrl+K; chọn giao diện Sáng/Tối/Theo máy và ngôn ngữ trong Cài đặt; nút “Điền sẵn” ở màn đăng nhập.

## Giới hạn của bản demo

- Lịch chạy tự động chỉ hoạt động khi app đang mở; mở app trong vòng 2 giờ sau giờ hẹn thì chạy bù. Không có thông báo đẩy của hệ điều hành.
- Việc nền và tin chủ động cũng chỉ chạy khi app đang mở. Có ba việc giao được, các bước và kết quả là kịch bản có dùng ghi chú và ký ức đang lưu.
- Google, Gmail và OTP đều là mô phỏng, không có email hay sự kiện nào được gửi ra ngoài.
- Nút mic chỉ mô phỏng: giữ rồi thả thì điền sẵn một câu mẫu.
- Tính cách MIRA mới đổi câu mở đầu trong kịch bản chia sẻ áp lực. Ngôn ngữ và múi giờ chỉ được lưu, chưa có tác dụng.
- MIRA chưa chia nhỏ việc lớn (có nhắc ở mô tả FR-04) và chưa nhắc giờ cho từng việc.
- Tệp đính kèm chỉ lưu tên, dung lượng và ảnh thu nhỏ; MIRA chưa đọc nội dung. “Tạo lại” cho ra cùng nội dung.
- Khi nâng phiên bản dữ liệu, bản lưu cũ của tài khoản mẫu bị thay bằng bộ mới; tài khoản tự đăng ký giữ nguyên.
- Mật khẩu lưu dạng chữ thường trong localStorage, đừng dùng mật khẩu thật.
