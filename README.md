<div align="center">

<img src="public/favicon.svg" width="72" alt="" />

# MIRA

**Người bạn đồng hành AI hiểu bạn, nhớ bạn và giúp bạn làm việc**

*“Hiểu bạn trước, giúp bạn sau.”*

Prototype giao diện cho đồ án môn SE215 · Nhóm 9 · SE215.R11

**[Xem bản chạy thử →](https://mira-one-liard.vercel.app)**  
Tài khoản mẫu: `minh@mira.demo` / `mira1234`

![React](https://img.shields.io/badge/React-19-5337D9?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-5337D9?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-5337D9?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-5337D9?logo=tailwindcss&logoColor=white)

</div>

<p align="center">
  <img src="docs/screenshots/trang-chu.png" width="200" alt="Trang chủ" />
  <img src="docs/screenshots/nhac-hen.png" width="200" alt="MIRA gọi khi tới giờ nhắc" />
  <img src="docs/screenshots/ke-hoach.png" width="200" alt="MIRA lập kế hoạch tuần" />
  <img src="docs/screenshots/live.png" width="200" alt="MIRA Live" />
</p>

## Giới thiệu

MIRA là trợ lý AI cá nhân theo hướng trò chuyện. Người dùng nhắn với MIRA như nhắn cho một người bạn; MIRA ghi nhớ những điều quan trọng khi được đồng ý, và khi cần thì bắt tay vào làm: tạo việc, đặt lịch, ghi chú, nhắc nhở. Mọi hành động quan trọng đều có bản xem trước và chỉ thực hiện sau khi người dùng xác nhận.

Repo này là **prototype front-end** theo bộ tài liệu của nhóm: P1 (Product Description), D1, D2.1–D2.4 và D3 (Đặc tả giải pháp thiết kế). Dữ liệu lưu trong localStorage của trình duyệt. MIRA làm theo kịch bản với các lệnh đã biết, và hỏi Gemini khi gặp câu ngoài kịch bản (nếu có API key).

## Xem qua từng màn

### Nhắn một câu, MIRA làm

Ô nhắn có ở mọi màn. Việc dễ đảo ngược thì MIRA làm ngay và cho hoàn tác; việc quan trọng thì đưa thẻ xem trước, trả lời “ok” mới làm.

<p>
  <img src="docs/screenshots/tro-chuyen.png" width="220" alt="Trò chuyện và thẻ xác nhận" />
  <img src="docs/screenshots/mira-dang-lam.png" width="220" alt="MIRA đang làm và các mục chờ duyệt" />
</p>

### Việc và lịch

Việc chia theo Quá hạn, Hôm nay, Sắp tới. Lịch trên điện thoại là dải bảy ngày kèm danh sách theo giờ, đọc được đủ tên mà không phải mở từng ô.

<p>
  <img src="docs/screenshots/viec.png" width="220" alt="Việc trong Không gian" />
  <img src="docs/screenshots/lich.png" width="220" alt="Lịch tuần" />
</p>

### Trí nhớ và mục tiêu

MIRA chỉ nhớ điều bạn đồng ý, và bạn sửa hay xóa được bất cứ lúc nào. Mục tiêu và thói quen cho thấy mình đã đi tới đâu.

<p>
  <img src="docs/screenshots/tri-nho.png" width="220" alt="Trí nhớ" />
  <img src="docs/screenshots/muc-tieu.png" width="220" alt="Mục tiêu và thói quen" />
</p>

### Đăng nhập

Mỗi màn chỉ hỏi một câu: chọn cách vào, rồi email, rồi mật khẩu.

<p>
  <img src="docs/screenshots/login.png" width="220" alt="Đăng nhập" />
</p>

### Giao diện tối

Đổi trong Cài đặt hoặc nhắn “giao diện tối”.

<p>
  <img src="docs/screenshots/trang-chu-toi.png" width="220" alt="Trang chủ, giao diện tối" />
  <img src="docs/screenshots/viec-toi.png" width="220" alt="Việc, giao diện tối" />
</p>

## Tính năng chính

| Khu vực | Có gì |
| --- | --- |
| **Trang chủ** (S06) | Một cuộc trò chuyện liền mạch: MIRA mở lời về hôm nay (Bản tin buổi sáng / Nhìn lại cuối ngày), check-in tâm trạng, chế độ “Đang chậm lại”, việc hôm nay, rồi bạn nhắn tiếp ngay tại đó. Màn rộng có khung việc đang chạy và đang chờ duyệt bên phải |
| **Ô nhắn ở mọi màn** | Làm gần như mọi việc bằng lời: “xong báo cáo”, “dời việc chưa gấp sang mai”, “đặt lịch họp nhóm thứ Sáu 9h”, “mai có gì?”, “nhớ giúp mình là…”, “mở lịch”, “giao diện tối”, “hoàn tác”. Gõ có dấu hay không dấu đều được. Thẻ đang chờ có thể duyệt bằng “ok”, bỏ bằng “thôi”, sửa bằng “đổi sang 21h” |
| **Nhắc hẹn** (mới) | Dặn bằng lời thường: “tí nhắc mình xem phim kia”, “30 phút nữa nhắc mình tắt bếp”. MIRA nói rõ mốc giờ đã chọn, đổi được bằng “10 phút nữa thôi”. Tới giờ MIRA gọi trên bất kỳ màn nào; trả lời bằng nút hoặc nhắn “xong rồi”, “tí nữa” |
| **Lập kế hoạch** (mới) | “Lên kế hoạch tuần này”, “Lên kế hoạch cho báo cáo”, “Nên làm gì trước?”. MIRA xem lịch, ghi chú, trí nhớ rồi đề xuất các bước và giờ làm, kèm những gì đã xem. Bỏ chọn từng mục hoặc sửa bằng lời (“buổi tối thôi”), duyệt một lần, hoàn tác một lần |
| **Trò chuyện** (S07–S09) | Chat theo kịch bản, hiểu câu “Nhắc mình… lúc 5 giờ chiều” thành thẻ tạo việc, “Hôm nay có gì?”, đính kèm tệp, giữ mic, trò chuyện tạm thời, thẻ xem trước hành động và bước xác nhận riêng khi gửi email |
| **Live** (S28, mới) | Nói chuyện trực tiếp với MIRA toàn màn hình: dải sáng phản ứng theo giọng, trạng thái nghe / nghĩ / nói, phụ đề, tắt micro, bật camera, gõ thay, chạm để ngắt lời. Hết buổi, bản ghi và các thẻ chờ xác nhận được lưu vào Trò chuyện |
| **Trí nhớ** (S10–S11) | MIRA đề xuất điều cần nhớ, người dùng Đồng ý / Chỉnh sửa / Từ chối; tìm, sửa, xóa ký ức |
| **Không gian** (S12–S19) | Việc (chia nhóm Quá hạn, Hôm nay, Sắp tới…), Lịch tuần, Ghi chú, Mục tiêu và thói quen. Mỗi việc, sự kiện, ghi chú và mục tiêu có trang riêng với nhận xét của MIRA và các mục liên quan nối với nhau |
| **Tôi** (S20–S27) | MIRA đang làm, Tự động hóa, Kết nối & quyền, Nhật ký hành động, Cài đặt |
| **Đăng nhập** (S01–S04) | Tiếp tục với Google (mô phỏng), email và mật khẩu theo từng bước, đăng ký có OTP, quên mật khẩu, trạng thái đang tải, lỗi và mất mạng |
| **Chung** | Giao diện Sáng / Tối, báo ngoại tuyến, hoàn tác, phóng chữ tới 200%, hỗ trợ bàn phím và trình đọc màn hình, bố cục hai cột trên màn rộng |

Ba trạng thái nội dung của MIRA (đề xuất, đang chờ xác nhận, đã thực hiện) dùng chung một thành phần `StateCard` nên trông giống nhau ở mọi màn.

## Thiết kế

- **Màu:** nền và chữ trung tính để nội dung nổi lên, tím `#5337D9` cho thương hiệu và nút chính, màu trạng thái chỉ là chấm hoặc icon nhỏ cạnh một chữ (xanh dương đang làm, cam cần chú ý, xanh lá xong, đỏ lỗi).
- **Tiến độ:** một kiểu thanh cho cả app, màu theo mức: 0% xám, 1–39% vàng cam, 40–79% xanh dương, 80–99% xanh ngọc, 100% xanh lá kèm dấu tích.
- **Chữ:** Google Sans Flex (có đủ bộ chữ tiếng Việt), thân chữ 15 px trên điện thoại và 16 px từ 768 px, khoảng dòng gần 1,5, dùng `rem` để phóng theo cài đặt của người dùng.
- **Tư duy app agent:** trò chuyện là trung tâm; MIRA nhắn trước khi có chuyện cần để ý; luôn cho thấy MIRA đang làm gì và đang chờ gì; việc rủi ro phải xin duyệt, việc đã làm thì hoàn tác được; thứ ít dùng thì giấu đi.
- **Điều hướng:** thanh đáy có Trò chuyện, Việc, Lịch. Live mở bằng nút cạnh ô nhắn. Ghi chú, Mục tiêu, Trí nhớ, Tự động hóa và các cuộc trò chuyện riêng nằm trong ngăn kéo bên trái; tài khoản và cài đặt ở avatar góc phải. Cũng có thể nhắn “mở trí nhớ” để tới thẳng. Từ 768 px là thanh dọc, từ 1280 px ngăn kéo thành cột cố định.
- **Quả cầu MIRA:** đổi sắc theo tâm trạng check-in, xoay khi đang nghĩ, luôn kèm một dòng chữ như “1 mục chờ bạn”.
- **Nguyên tắc:** các quyết định giao diện được đối chiếu với Don Norman, Gestalt, Nielsen, Fitts, Hick, 18 nguyên tắc tương tác người và AI của Microsoft và tâm lý học màu sắc, xem [docs/nguyen-tac-thiet-ke.md](docs/nguyen-tac-thiet-ke.md). Token màu và chữ được mô tả ở [docs/he-thong-thiet-ke.md](docs/he-thong-thiet-ke.md).

## Công nghệ

React 19 · TypeScript (strict) · Vite · Tailwind CSS 4 · Radix UI (dialog, popover, select, switch, tabs, tooltip) · Zustand + Immer · React Router · lucide-react · Google Sans Flex (Fontsource)

## Chạy thử

```bash
npm install
npm run dev
```

Tài khoản mẫu: `minh@mira.demo` / `mira1234`. Mã OTP khi đăng ký hoặc quên mật khẩu: `123456`.

Để MIRA trả lời bằng Gemini, tạo file `.env.local` ở thư mục gốc với dòng `GEMINI_API_KEY=...` (lấy key tại [Google AI Studio](https://aistudio.google.com/apikey)). Khi deploy, thêm biến cùng tên trong Vercel. Không có key thì app vẫn chạy, MIRA dùng câu trả lời mẫu. Gói miễn phí giới hạn số câu mỗi ngày, hết lượt thì MIRA tự thử mô hình kế tiếp trong `api/chat.js`. Không đặt key vào biến `VITE_...` vì sẽ lộ ra trình duyệt.

Khung thiết kế là 390 × 844. Trên máy tính, mở công cụ giả lập điện thoại của trình duyệt để xem đúng bản mobile; từ 768 px thanh đáy chuyển thành thanh điều hướng dọc, từ 1024 px Trang chủ, Trò chuyện và Trí nhớ có hai cột (D2.1.1 mục 4).

## Cài như app trên điện thoại

Mở bản online, rồi thêm vào màn hình chính. Mở từ icon MIRA thì app chạy toàn màn hình, không có thanh địa chỉ.

- **Android:** mở bằng Chrome, bấm ⋮ → Thêm vào màn hình chính → Cài đặt.
- **iPhone:** mở bằng Safari, bấm Chia sẻ → Thêm vào MH chính.

## Cấu trúc thư mục

```
docs/                             Ảnh chụp màn hình, hệ thống thiết kế, nguyên tắc thiết kế
public/                           Favicon, icon và manifest để cài như app
api/                              Vercel Function gọi Gemini, giữ API key ở server
src/
├─ App.tsx, main.tsx, index.css   Định tuyến, điểm vào, token màu và chữ
├─ components/                    Dùng chung, không biết gì về nghiệp vụ
│  └─ ui/                         Nút, ô nhập, sheet, snackbar, vuốt để xóa…
├─ layout/                        Khung màn hình T1–T5, thanh điều hướng dọc
├─ features/                      Mỗi khu vực chức năng một thư mục
│  ├─ agent/                      Ô nhắn ở mọi màn, hiểu câu tiếng Việt và thực hiện lệnh
│  ├─ auth/                       S01–S05
│  ├─ home/                       S06 Trang chủ, S26 Thông báo
│  ├─ chat/                       S07, S08 và kịch bản trả lời của MIRA
│  ├─ live/                       S28 Nói chuyện trực tiếp
│  ├─ memory/                     S10, S11
│  ├─ reminders/                  Nhắc hẹn: hiểu giờ giấc, gọi khi tới giờ
│  ├─ links/                      Nối việc, lịch, ghi chú, mục tiêu liên quan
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

Ghi chú bàn giao cho người làm tiếp: [docs/HANDOFF.md](docs/HANDOFF.md).

## Bảng điều khiển demo

Mở từ màn Tôi, nút bình thí nghiệm ở màn đăng nhập, hoặc Ctrl+Shift+D. Dùng để nhảy tới điểm bắt đầu của luồng F1–F9 và hai luồng thêm N1, N2, cho MIRA nhắn trước ngay, đổi Sáng/Tối, bật trạng thái đang tải/lỗi, mô phỏng mất kết nối, gửi email thất bại, trùng giờ, tự động hóa lỗi, việc nền lỗi, tua tới giờ nhắc gần nhất, và đặt lại toàn bộ dữ liệu.

## Chỗ nhóm cần chốt trong tài liệu

- **Số màn:** D3 gán S12–S19 cho Không gian nhưng chỉ nêu tên S12, S14, S18, S19. Luồng F6 kết thúc ở S17 mà không nói S17 là màn nào; ở đây F6 kết thúc bằng kết quả ngay trong chat và ở màn Việc.
- **Workflow lỗi:** tài liệu chưa chốt có tự chạy lại hay không. Hiện chỉ có nút Chạy lại.
- **Lịch hẹn khi “chậm lại”:** tài liệu nói chỉ giữ việc quan trọng. Ở đây lịch hẹn trong ngày vẫn hiện, để người dùng không lỡ hẹn; chỉ việc chưa gấp bị ẩn.
- **Check-in:** tài liệu chỉ nêu “Mệt”. “Vui”, “Bình thường”, “Căng thẳng” là tạm đặt.
- **Sự kiện người dùng tự tạo:** tài liệu có hai nguồn Google và MIRA tạo; ở đây thêm nhãn “Bạn tạo” với nền trắng có viền.

## Có thêm so với tài liệu

- **Điều khiển bằng lời ở mọi màn:** tài liệu có thanh 5 tab, ở đây thanh đáy còn 3 (Trò chuyện, Việc, Lịch), phần còn lại nằm trong ngăn kéo và mở được bằng lời. Việc dễ đảo ngược (đánh dấu xong, đổi giao diện) MIRA làm ngay và cho Hoàn tác; xóa, dời, đặt lịch vẫn qua thẻ xác nhận; gửi email luôn phải bấm Gửi ở bước cuối.
- **MIRA đang làm** (Tôi → MIRA đang làm, luồng N2): giao việc nhiều bước, xem tiến độ, dừng hoặc làm lại. Mọi thẻ đang chờ quyết định từ Trò chuyện và Tự động hóa được gom về đây. MIRA vẫn không tự lưu hay gửi gì khi chưa được xác nhận.
- **MIRA chủ động nhắn trước** (luồng N1): nhắn khi hạn của việc quan trọng sát lịch hẹn, khi việc quan trọng của ngày mai có thể chuẩn bị trước, hoặc khi có việc quá hạn. Mỗi tin ghi rõ lý do. Mức nhắn và giờ yên lặng nằm trong Cài đặt; nhiều nhất một tin mỗi giờ, và khi đang “chậm lại” chỉ nhắn chuyện gấp.

- **Live**: chế độ nói chuyện trực tiếp như các trợ lý AI hiện nay (Gemini Live, ChatGPT Voice): dải sáng tím nhiều lớp mây dâng từ đáy màn, phản ứng theo giọng nói và trạng thái.

Đính kèm và kéo thả ảnh/tệp vào chat; đánh giá, tạo lại và sửa tin nhắn trong menu nhấn giữ; tìm nhanh Ctrl+K; chọn giao diện Sáng/Tối/Theo máy và ngôn ngữ trong Cài đặt; nút “Dùng tài khoản demo” ở màn đăng nhập.

## Giới hạn của bản demo

- Lịch chạy tự động chỉ hoạt động khi app đang mở; mở app trong vòng 2 giờ sau giờ hẹn thì chạy bù. Không có thông báo đẩy khi app đã đóng; trên máy tính, nếu cho phép thì MIRA báo được khi tab đang ẩn.
- Việc nền và tin chủ động cũng chỉ chạy khi app đang mở. Có năm việc giao được, các bước và kết quả là kịch bản có dùng ghi chú và ký ức đang lưu.
- MIRA hiểu lệnh bằng quy tắc. Câu ngoài các mẫu thì Gemini trả lời, chỉ để trò chuyện: chưa tạo được việc, lịch hay email, và không thấy dữ liệu việc, lịch, ký ức. Nội dung cuộc trò chuyện đó (20 tin gần nhất) được gửi tới Google; trò chuyện tạm thời thì không gửi. Riêng Live gửi giọng nói và kết quả các lệnh bạn nhờ (ví dụ lịch hôm nay) tới Gemini, màn Live có ghi rõ.
- Google, Gmail và OTP đều là mô phỏng, không có email hay sự kiện nào được gửi ra ngoài.
- Nút mic trong ô chat chỉ mô phỏng: giữ rồi thả thì điền sẵn một câu mẫu.
- Live nói chuyện qua Gemini Live, lệnh thì vẫn do MIRA thực hiện. Mỗi phiên tối đa 15 phút rồi tự nối lại. Không dùng được Gemini thì Live quay về Web Speech API của trình duyệt: nhận giọng nói tiếng Việt hoạt động trên Chrome và Edge (cần mạng), đọc to dùng giọng có sẵn trên máy. Trình duyệt không hỗ trợ thì Live hiện câu gợi ý để chạm và ô gõ. Camera chỉ hiện hình xem trước, MIRA chưa nhìn được hình.
- Nút “Tiếp tục với Google” là mô phỏng: vào bằng tài khoản mẫu, không kết nối Google thật.
- Tính cách MIRA mới đổi câu mở đầu trong kịch bản chia sẻ áp lực. Ngôn ngữ và múi giờ chỉ được lưu, chưa có tác dụng.
- Nhắc hẹn chỉ gọi khi app đang mở. Kế hoạch và các bước chia nhỏ được lập bằng quy tắc và mẫu có sẵn, chưa dùng Gemini.
- Tệp đính kèm chỉ lưu tên, dung lượng và ảnh thu nhỏ; MIRA chưa đọc nội dung. “Tạo lại” cho ra cùng nội dung.
- Khi nâng phiên bản dữ liệu, bản lưu cũ của tài khoản mẫu bị thay bằng bộ mới; tài khoản tự đăng ký giữ nguyên.
- Mật khẩu lưu dạng chữ thường trong localStorage, đừng dùng mật khẩu thật.

## Nhóm thực hiện

Nhóm 9, lớp SE215.R11, Trường Đại học Công nghệ Thông tin, ĐHQG-HCM

- Nguyễn Khả An
- Nguyễn Minh Trọng
- Trần Đức Trọng
