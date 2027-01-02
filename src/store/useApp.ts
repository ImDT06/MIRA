import { create } from 'zustand'
import { persist, type PersistStorage } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'
import { reducedMotion } from '../lib/motion'
import { DEMO_EMAIL, defaultSettings, defaultWorkflows, demoAccount, emptyData, minhData } from './seed'
import type { Account, Personality, ThemePref, UserData } from './types'

interface AppState {
  accounts: Record<string, Account>
  currentEmail: string | null
  theme: ThemePref
  createAccount: (input: Pick<Account, 'name' | 'email' | 'password' | 'interests'>) => void
  login: (email: string) => void
  logout: () => void
  update: (recipe: (data: UserData) => void) => void
  updateProfile: (patch: Partial<Pick<Account, 'name' | 'welcomed'>>) => void
  resetPassword: (email: string, password: string) => void
  setTheme: (theme: ThemePref) => void
  replaceDemoData: (data: UserData) => void
  resetAll: () => void
}

// Đổi tên trạng thái, tính cách và đường dẫn cũ sang cách gọi trong D3.
const upgradeToV3 = (data: UserData) => {
  const personality: Record<string, Personality> = { 'Điềm tĩnh': 'Nhẹ nhàng', 'Thân thiện': 'Vui vẻ' }
  if (data.settings) data.settings.personality = personality[data.settings.personality] ?? data.settings.personality
  for (const task of data.tasks) if ((task.status as string) === 'Đã huỷ') task.status = 'Đã hủy'
  for (const memory of data.memories) {
    if (memory.source === 'Từ trò chuyện') memory.source = 'Từ cuộc trò chuyện'
    if (memory.source === 'Người dùng nhập tay khi đăng ký') memory.source = 'Lúc đăng ký'
  }
  for (const item of data.notifications ?? []) {
    item.to = item.to.replace(/^\/today$/, '/').replace(/^\/(automation|connections|settings)/, '/me/$1')
  }
  // Dữ liệu hoàn tác cũ gắn với tin nhắn nên không dùng lại được.
  for (const entry of data.activity) {
    if (entry.undo && 'conversationId' in entry.undo) delete entry.undo
    if (entry.permission === 'Gmail') entry.irreversible = true
  }
  for (const { messages } of data.conversations) {
    for (const { card } of messages) {
      if (card?.kind === 'reschedule' && (card.state as string) === 'kept') card.state = 'rejected'
    }
  }
}

// Câu trả lời hiện từng chữ nên dữ liệu đổi rất dày. Gom lại rồi mới ghi xuống máy để không chặn khung hình;
// rời trang hoặc chuyển ứng dụng thì ghi ngay.
const SAVE_MS = 400
let pending: (() => void) | null = null
let saveTimer: ReturnType<typeof setTimeout> | undefined
const flush = () => {
  clearTimeout(saveTimer)
  saveTimer = undefined
  const save = pending
  pending = null
  save?.()
}
const storage: PersistStorage<AppState> = {
  getItem: (name) => JSON.parse(localStorage.getItem(name) ?? 'null'),
  setItem: (name, value) => {
    pending = () => localStorage.setItem(name, JSON.stringify(value))
    saveTimer ??= setTimeout(flush, SAVE_MS)
  },
  removeItem: (name) => localStorage.removeItem(name),
}
globalThis.addEventListener?.('pagehide', flush)
globalThis.addEventListener?.('visibilitychange', () => document.visibilityState === 'hidden' && flush(), true)

const normalize = (email: string) => email.trim().toLowerCase()

export const useApp = create<AppState>()(
  persist(
    immer((set) => ({
      accounts: { [demoAccount().email]: demoAccount() },
      currentEmail: null,
      theme: 'system',
      createAccount: (input) =>
        set((state) => {
          const email = normalize(input.email)
          state.accounts[email] = { ...input, email, welcomed: false, data: emptyData() }
          state.currentEmail = email
        }),
      login: (email) =>
        set((state) => {
          state.currentEmail = normalize(email)
        }),
      logout: () =>
        set((state) => {
          state.currentEmail = null
        }),
      update: (recipe) =>
        set((state) => {
          if (state.currentEmail) recipe(state.accounts[state.currentEmail].data)
        }),
      updateProfile: (patch) =>
        set((state) => {
          if (state.currentEmail) Object.assign(state.accounts[state.currentEmail], patch)
        }),
      resetPassword: (email, password) =>
        set((state) => {
          const account = state.accounts[normalize(email)]
          if (account) account.password = password
        }),
      setTheme: (theme) =>
        set((state) => {
          state.theme = theme
        }),
      replaceDemoData: (data) =>
        set((state) => {
          const account = demoAccount()
          state.accounts[account.email] = { ...account, data }
          state.currentEmail = account.email
        }),
      resetAll: () =>
        set((state) => {
          const account = demoAccount()
          state.accounts = { [account.email]: account }
          state.currentEmail = null
        }),
    })),
    {
      name: 'mira-demo',
      storage,
      version: 3,
      // Bản lưu cũ của tài khoản mẫu được thay bằng bộ dữ liệu mẫu mới; tài khoản tự đăng ký giữ nguyên.
      migrate: (persisted, version) => {
        const state = persisted as Partial<AppState>
        if (version < 3) {
          if (state.accounts?.[DEMO_EMAIL]) state.accounts[DEMO_EMAIL].data = minhData()
          for (const account of Object.values(state.accounts ?? {})) {
            account.welcomed ??= true
            upgradeToV3(account.data)
          }
        }
        return state as AppState
      },
      // Câu trả lời đang chạy dở và trò chuyện tạm thời không được giữ lại sau khi tải lại trang.
      onRehydrateStorage: () => (state) => {
        if (!state) return
        for (const account of Object.values(state.accounts)) {
          const { data } = account
          data.habits ??= []
          data.slowDate ??= null
          data.workflows ??= defaultWorkflows()
          data.notifications ??= []
          data.settings = { ...defaultSettings(), ...data.settings }
          data.jobs ??= []
          data.links ??= []
          data.reminders ??= []
          data.nudges ??= { lastAt: null, sent: [] }
          data.conversations = data.conversations.filter((c) => !c.temporary)
          if (!data.conversations.some((c) => c.id === data.activeConversationId)) data.activeConversationId = null
          for (const conversation of data.conversations) {
            for (const message of conversation.messages) {
              if (message.status === 'streaming') message.status = 'stopped'
            }
          }
        }
      },
    },
  ),
)

const FALLBACK = emptyData()

export const getData = () => {
  const { accounts, currentEmail } = useApp.getState()
  return currentEmail ? accounts[currentEmail].data : FALLBACK
}

export const updateData = (recipe: (data: UserData) => void) => useApp.getState().update(recipe)

export const useData = <T,>(selector: (data: UserData) => T) =>
  useApp((state) => selector(state.currentEmail ? state.accounts[state.currentEmail].data : FALLBACK))

export const useAccount = () => useApp((state) => (state.currentEmail ? state.accounts[state.currentEmail] : null))

export const accountExists = (email: string) => normalize(email) in useApp.getState().accounts

export const checkLogin = (email: string, password: string) =>
  useApp.getState().accounts[normalize(email)]?.password === password

export const isDark = (pref: ThemePref) => pref === 'dark' || (pref === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
export const useDark = () => useApp((state) => isDark(state.theme))

const paintTheme = (dark: boolean) => {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  // Thanh trạng thái của máy cùng màu nền màn hình (--bg-default), nhất là khi mở như app từ màn hình chính.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0d0d0f' : '#f7f7f9')
}

paintTheme(isDark(useApp.getState().theme))
useApp.subscribe((state, previous) => {
  if (state.theme === previous.theme) return
  const paint = () => paintTheme(isDark(useApp.getState().theme))
  // Cả màn hòa từ sáng sang tối cùng lúc, thay vì từng phần đổi màu lệch nhau.
  if (!document.startViewTransition || reducedMotion()) return paint()
  document.startViewTransition(paint)
})
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => paintTheme(isDark(useApp.getState().theme)))
