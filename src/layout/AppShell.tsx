import { useEffect, useRef } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router'
import { OfflineBanner } from '../components/OfflineBanner'
import { AgentDock, useHasDock } from '../features/agent/AgentDock'
import { AgentOverlays } from '../features/agent/AgentOverlays'
import { WelcomeSheet } from '../features/auth/WelcomeSheet'
import { useWorkflowSchedule } from '../features/automation/run'
import { useBackgroundWork } from '../features/jobs/background'
import { setAgentNavigator, useAgent } from '../store/useAgent'
import { useAccount } from '../store/useApp'
import { useSim } from '../store/useSim'
import { CommandPalette } from './CommandPalette'
import { NavRail } from './NavRail'
import { Drawer, Sidebar } from './Sidebar'

// Ô nhập chữ được focus nghĩa là bàn phím ảo đang mở. Thanh đáy ẩn đi, và ô nhắn cũng ẩn nếu đang gõ ở ô khác.
const TEXT_INPUT = /^(text|search|email|url|tel|password|number|date|time|datetime-local|month|week)$/
function isTextEntry(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true
  return target instanceof HTMLInputElement && !target.readOnly && TEXT_INPUT.test(target.type)
}

function useKeyboardWatch() {
  useEffect(() => {
    const phone = matchMedia('(max-width: 767.98px)')
    let timer: ReturnType<typeof setTimeout>
    const onIn = (event: FocusEvent) => {
      if (!isTextEntry(event.target)) return
      clearTimeout(timer)
      useSim.getState().set({ typing: true })
      useAgent.getState().set({ keyboard: !phone.matches ? 'none' : (event.target as HTMLElement).closest('[data-dock]') ? 'dock' : 'other' })
    }
    // Hiện lại trễ một nhịp, để nút đang chạm không bị đẩy đi giữa chừng.
    const onOut = (event: FocusEvent) => {
      if (!isTextEntry(event.target)) return
      useSim.getState().set({ typing: false })
      timer = setTimeout(() => useAgent.getState().set({ keyboard: 'none' }), 200)
    }
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', onOut)
    return () => {
      clearTimeout(timer)
      useAgent.getState().set({ keyboard: 'none' })
      document.removeEventListener('focusin', onIn)
      document.removeEventListener('focusout', onOut)
    }
  }, [])
}

export function AppShell() {
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const firstRender = useRef(true)
  const account = useAccount()
  const navigate = useNavigate()
  const hasDock = useHasDock()
  useKeyboardWatch()
  useWorkflowSchedule()
  useBackgroundWork()

  useEffect(() => {
    setAgentNavigator((path) => void navigate(path))
    return () => setAgentNavigator(null)
  }, [navigate])

  // Trò chuyện giữ khung khi đổi cuộc bên trong.
  const pageKey = /^\/chat/.exec(pathname)?.[0] ?? pathname

  // Đổi màn thì đưa focus vào nội dung cho người dùng bàn phím và trình đọc màn hình.
  useEffect(() => {
    // Đang gõ dở ở ô nhắn thì giữ nguyên con trỏ, vì chính câu nhắn có thể vừa mở màn này.
    if (!firstRender.current && pathname !== '/chat/thread' && !document.activeElement?.closest('[data-dock]')) mainRef.current?.focus({ preventScroll: true })
    firstRender.current = false
  }, [pathname])

  return (
    <div className="flex h-dvh overflow-hidden">
      <a href="#main-content" className="t-button sr-only z-[70] rounded-full bg-primary px-4 py-3 text-on-primary focus:not-sr-only focus:fixed focus:left-2 focus:top-2">
        Bỏ qua đến nội dung
      </a>
      <NavRail />
      <Sidebar />
      <div className="relative flex min-w-0 flex-1 flex-col">
        <main id="main-content" ref={mainRef} tabIndex={-1} className="min-h-0 flex-1 outline-none">
          <div key={pageKey} className="page-enter h-full">
            <Outlet />
          </div>
        </main>
        {hasDock && <AgentDock />}
        <OfflineBanner />
      </div>
      <Drawer />
      <AgentOverlays />
      <CommandPalette />
      {account && !account.welcomed && <WelcomeSheet />}
    </div>
  )
}
