import { create } from 'zustand'

interface AgentState {
  // Câu trả lời đang hiện ngay trên ô nhắn, khi người dùng nhắn từ một màn không phải Trò chuyện.
  replyOpen: boolean
  // Ngăn kéo bên trái.
  drawerOpen: boolean
  // Bàn phím đang mở trên điện thoại: cho ô nhắn (dock) hay cho một ô nhập khác trên màn (other).
  // Cả hai đều ẩn thanh đáy; gõ ở ô khác thì ẩn luôn ô nhắn.
  keyboard: 'none' | 'dock' | 'other'
  // Email đang chờ bước xác nhận cuối (S09), mở được từ thẻ hoặc từ câu “gửi đi”.
  emailRequest: { conversationId: string; messageId: string } | null
  // Ký ức đã dùng cho một câu trả lời, đang được mở xem.
  memoriesShown: string[] | null
  set: (patch: Partial<Omit<AgentState, 'set'>>) => void
}

export const useAgent = create<AgentState>((set) => ({
  replyOpen: false,
  drawerOpen: false,
  keyboard: 'none',
  emailRequest: null,
  memoriesShown: null,
  set: (patch) => set(patch),
}))

// Câu trả lời nằm ngoài React nên cần mượn hàm điều hướng của khung app.
let navigator: ((path: string) => void) | null = null
export const setAgentNavigator = (next: typeof navigator) => {
  navigator = next
}
export const agentOpen = (path: string) => {
  useAgent.getState().set({ replyOpen: false })
  navigator?.(path)
}
