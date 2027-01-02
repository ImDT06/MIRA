import { create } from 'zustand'

// Phần chữ đang hiện dần của câu trả lời. Để riêng khỏi kho chính: mỗi chữ mới chỉ vẽ lại đúng tin đang chạy,
// không kéo theo danh sách việc, ngăn kéo hay lần ghi xuống máy. Kho chính nhận chữ theo từng đoạn và khi xong.
export const useStream = create<{ messageId: string | null; text: string }>(() => ({ messageId: null, text: '' }))
