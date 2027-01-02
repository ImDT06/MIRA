# Bàn giao: MIRA web prototype

Trạng thái ngày 2/1/2027. Đọc kèm [README](../README.md), [hệ thống thiết kế](he-thong-thiet-ke.md) và [nguyên tắc thiết kế](nguyen-tac-thiet-ke.md).

## Hiện trạng

- Prototype chạy ở trình duyệt; phần server duy nhất là `api/chat.js`, chuyển câu hỏi tới Gemini. Dữ liệu nằm trong localStorage, khóa `mira-demo` (Zustand `persist`, có `migrate` theo phiên bản).
- Nhánh `main` tự deploy lên Vercel khi push. Bản production: https://mira-one-liard.vercel.app
- `npm run build` chạy `tsc --noEmit` (strict, `noUnusedLocals`) rồi `vite build`; import thừa là lỗi build.
- Commit theo Conventional Commits: `feat|fix|style|docs|refactor(scope): ...`, scope là tên khu vực (`live`, `ui`, `chat`, `auth`, `design`…).

## Chạy

```bash
npm install
npm run dev        # http://localhost:5173
npm run build && npm run preview
```

Tài khoản mẫu `minh@mira.demo` / `mira1234`, hoặc nút “Dùng tài khoản demo”. OTP luôn là `123456`. Bảng điều khiển demo: Ctrl+Shift+D.

## Những chỗ quan trọng

| Phần | Ở đâu | Ghi chú |
| --- | --- | --- |
| Token màu, chữ, bóng | `src/index.css` | Tailwind 4 `@theme inline`; `--color-*: initial` nên màu nào cũng phải khai báo (kể cả `white`, `black`). Sáng/Tối đổi qua `html[data-theme]`. |
| Thang chữ | `src/index.css`, các `@utility t-*` | Mobile trước (thân 15/22, phụ 13/19), từ 768 px tăng một bậc. `html { text-size-adjust: 100% }` chặn Chrome Android tự phóng chữ. Ô nhập luôn 16 px. |
| Thang màu tiến độ | `src/components/ui/ProgressBar.tsx`, hàm `progressFill` | 0% chỉ rãnh xám, 1–39% amber, 40–79% blue, 80–99% teal, 100% green kèm dấu tích, tạm dừng xám. Mọi thanh tiến độ dùng component này. |
| Quy tắc dùng màu | `docs/he-thong-thiet-ke.md` | Tím chỉ cho thương hiệu, hành động chính, trạng thái chọn. Màu trạng thái chỉ là chấm hoặc icon kèm chữ ngắn. |
| Live | `src/features/live/` | `geminiLive.ts`: nối thẳng tới Gemini Live bằng vé dùng một lần do `api/live.js` cấp (mô hình và lời dặn khóa trong vé), gửi PCM 16 kHz, phát giọng 24 kHz, phụ đề hai bên, ngắt lời; Gemini gọi hàm `mira` để chạy lệnh qua `addLiveTurn`. `LivePage.tsx`: giao diện và đường dự phòng Web Speech API (vi-VN), `speechSynthesis`; mức mic qua `AnalyserNode` ghi vào ref (không setState mỗi khung hình). `Aurora.tsx`: canvas nhỏ (≤160 px ngang) + CSS blur, một dải sóng nền và năm đám mây trôi; mỗi trạng thái (nghe, nghĩ, nói, tắt mic) chuyển động khác nhau. `LiveButton.tsx`: nút mở Live trong ô nhắn. |
| Kịch bản trả lời | `src/features/chat/script.ts`, `engine.ts` | Gọi `agentReply` trước rồi tới các kịch bản F3–F6. `Reply.act` là việc làm ngay, chạy ngoài `updateData`; `effect` chạy bên trong nên không được gọi `updateData`. Thay bằng gọi mô hình thật ở đây. |
| Gemini | `api/chat.js`, `src/features/chat/gemini.ts` | Chỉ gọi khi `buildReply` trả về `unknown`. Key ở `GEMINI_API_KEY` (`.env.local` hoặc Vercel). Khi dev, `vite.config.ts` chạy `api/chat.js` ngay trong Vite. Đổi mô hình và lời dặn ở đầu `api/chat.js`. |
| Thẻ đề xuất và hoàn tác | `src/features/chat/Cards.tsx`, `actions.ts` | Mọi hành động của MIRA đi qua thẻ chờ xác nhận; có Hoàn tác. |
| Dữ liệu và store | `src/store/` | `useApp.ts` (dữ liệu bền), `useSim.ts` (trạng thái mô phỏng), `seed.ts` (dữ liệu mẫu). |
| Khung và điều hướng | `src/layout/` | Ba mục thanh đáy khai báo ở `nav.ts`, icon hai trạng thái ở `NavIcon.tsx`; `NavRail.tsx` có thanh đáy (điện thoại, nằm trong khối ô nhắn, ẩn khi bàn phím mở) và thanh dọc (768–1279 px); `Sidebar.tsx` là ngăn kéo, từ 1280 px thành cột cố định. `Screen.tsx`: có `back` là màn mở từ ngăn kéo, không có là màn trên thanh đáy. |
| Quả cầu MIRA | `src/components/MiraOrb.tsx`, `.mira-orb` trong `index.css` | Sắc phụ theo `checkin.mood`, xoay khi cuộc trò chuyện chính đang trả lời. Nút Live dùng cùng chất liệu. |
| Việc MIRA đang lo | `src/features/jobs/WorkList.tsx` | Dùng ở đầu màn Việc và khung phải Trang chủ. |
| Ô nhắn ở mọi màn | `src/features/agent/AgentDock.tsx` | Tự đo chiều cao và đặt biến `--dock` để nội dung và snackbar chừa chỗ. Ẩn khi đang gõ ở ô khác trên điện thoại. Câu nhắn từ đây luôn vào cuộc trò chuyện chính (`FEED_ID`), Trang chủ hiện phần của hôm nay. |
| Hiểu lệnh | `src/features/agent/` | `language.ts` đọc giờ, ngày và tìm mục theo tên trên chữ đã bỏ dấu; `intents.ts` chọn việc cần làm; `operations.ts` sửa dữ liệu, ghi Nhật ký và hoàn tác. Thêm lệnh mới ở `intents.ts`. `here.ts` hiểu “xong rồi”, “dời sang mai” theo mục đang mở. |
| Lập kế hoạch | `src/features/agent/planner.ts`, `PlanCardView.tsx` | Đọc lịch, ghi chú đã nối và trí nhớ, xếp tối đa hai buổi mỗi ngày, tránh giờ trưa. Hiện là luật viết tay; thay bằng mô hình thật thì giữ nguyên kiểu `PlanCard` và `executePlan`. |
| Nhắc hẹn | `src/features/reminders/` | `when.ts` hiểu “tí nữa”, “nửa tiếng nữa”; `reminders.ts` đặt, dời, gọi; `Ringing.tsx` là thẻ gọi ở mép trên. Việc có giờ hẹn cũng được nhắc. Bảng demo có nút “Tua tới giờ nhắc gần nhất” để thuyết trình khỏi chờ. |
| Liên kết giữa các mục | `src/features/links/` | `data.links` là các cặp `việc / lịch / ghi chú / mục tiêu / trí nhớ / trò chuyện`; `Related.tsx` hiện ở mọi trang chi tiết. |

## Phần chỉ là demo

- Google, Gmail, OTP là mô phỏng; không gửi gì ra ngoài.
- Các lệnh làm theo kịch bản, câu ngoài kịch bản do Gemini trả lời; Live nói chuyện qua Gemini, camera chỉ xem trước.
- Việc nền, tự động hóa, tin chủ động và nhắc hẹn chỉ chạy khi app đang mở. Lỡ giờ nhắc thì MIRA nhắc bù khi mở lại; muốn nhắc cả khi đã đóng app cần máy chủ và service worker.
- Mật khẩu lưu dạng chữ thường trong localStorage.
- Danh sách đầy đủ ở mục “Giới hạn của bản demo” trong README.

## Kiểm tra trước khi push

- `npm run build` sạch.
- Xem ở 390 × 844 (sáng và tối) và 1440 × 900; thử 360 px cho màn hẹp.
- Live: thử trên Chrome thật vì headless không có mic.
