import { create } from 'zustand'

// Các tình huống chỉ dùng khi demo, bật từ bảng điều khiển demo.
interface SimState {
  page: 'normal' | 'loading' | 'error'
  demoOpen: boolean
  paletteOpen: boolean
  // Đang gõ thì MIRA không chen tin chủ động vào.
  typing: boolean
  chatError: boolean
  sendFailure: boolean
  scheduleConflict: boolean
  workflowFailure: boolean
  jobFailure: boolean
  set: (patch: Partial<Omit<SimState, 'set'>>) => void
}

export const useSim = create<SimState>((set) => ({
  page: 'normal',
  demoOpen: false,
  paletteOpen: false,
  typing: false,
  chatError: false,
  sendFailure: false,
  scheduleConflict: false,
  workflowFailure: false,
  jobFailure: false,
  set: (patch) => set(patch),
}))
