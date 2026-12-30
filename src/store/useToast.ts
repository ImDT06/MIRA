import { create } from 'zustand'
import { uid } from '../lib/utils'

export interface ToastItem {
  id: string
  text: string
  kind: 'success' | 'error'
  action?: { label: string; kind: 'undo' | 'retry' | 'open'; run?: () => void; to?: string }
}

interface ToastState {
  toasts: ToastItem[]
  show: (toast: Omit<ToastItem, 'id'>) => void
  dismiss: (id: string) => void
}

export const useToast = create<ToastState>((set, get) => ({
  toasts: [],
  show: (toast) => {
    const id = uid()
    // Mỗi lúc chỉ một thông báo để không che nội dung.
    set({ toasts: [{ ...toast, id }] })
    // Thông báo có nút Hoàn tác hoặc Xem hiện 8 giây thay vì 4 giây.
    setTimeout(() => get().dismiss(id), toast.action && toast.action.kind !== 'retry' ? 8000 : 4000)
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((toast) => toast.id !== id) }),
}))

// Báo việc xảy ra ở nền. Nhường chỗ cho thông báo đang có nút Hoàn tác; nội dung vẫn nằm trong màn Thông báo.
export const announce = (text: string, to: string) => {
  const { toasts, show } = useToast.getState()
  if (toasts.some((item) => item.action?.kind === 'undo')) return
  show({ text, kind: 'success', action: { label: 'Xem', kind: 'open', to } })
}

export const toast = (text: string, undo?: () => void) =>
  useToast.getState().show({
    text,
    kind: 'success',
    action: undo && { label: 'Hoàn tác', kind: 'undo', run: undo },
  })
