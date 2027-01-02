import { create } from 'zustand'
import { uid } from '../lib/utils'

export interface ToastItem {
  id: string
  text: string
  kind: 'success' | 'error'
  // Đang mờ đi trước khi gỡ khỏi trang.
  leaving?: boolean
  action?: { label: string; kind: 'undo' | 'retry' | 'open'; run?: () => void; to?: string }
}

interface ToastState {
  toasts: ToastItem[]
  show: (toast: Omit<ToastItem, 'id'>) => void
  dismiss: (id: string) => void
}

const LEAVE_MS = 180

export const useToast = create<ToastState>((set, get) => ({
  toasts: [],
  show: (toast) => {
    const id = uid()
    // Mỗi lúc chỉ một thông báo để không che nội dung.
    set({ toasts: [{ ...toast, id }] })
    // Thông báo có nút Hoàn tác hoặc Xem hiện 8 giây thay vì 4 giây.
    setTimeout(() => get().dismiss(id), toast.action && toast.action.kind !== 'retry' ? 8000 : 4000)
  },
  dismiss: (id) => {
    set({ toasts: get().toasts.map((toast) => (toast.id === id ? { ...toast, leaving: true } : toast)) })
    setTimeout(() => set({ toasts: get().toasts.filter((toast) => toast.id !== id) }), LEAVE_MS)
  },
}))

// Báo việc xảy ra ở nền. Nhường chỗ cho thông báo đang có nút Hoàn tác; nội dung vẫn nằm trong màn Thông báo.
export const announce = (text: string, to: string) => {
  const { toasts, show } = useToast.getState()
  if (toasts.some((item) => item.action?.kind === 'undo' && !item.leaving)) return
  show({ text, kind: 'success', action: { label: 'Xem', kind: 'open', to } })
}

// Việc gần nhất còn hoàn tác được, để câu “hoàn tác” vẫn có tác dụng sau khi snackbar đã tắt.
let lastUndo: { text: string; run: () => void } | null = null
export const takeLastUndo = () => {
  const undo = lastUndo
  lastUndo = null
  return undo
}
export const peekLastUndo = () => lastUndo

export const toast = (text: string, undo?: () => void) => {
  const run = undo && (() => {
    lastUndo = null
    undo()
  })
  lastUndo = run ? { text, run } : null
  useToast.getState().show({
    text,
    kind: 'success',
    action: run && { label: 'Hoàn tác', kind: 'undo', run },
  })
}
