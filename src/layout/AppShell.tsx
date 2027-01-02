import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Outlet, useLocation } from 'react-router'
import { OfflineBanner } from '../components/OfflineBanner'
import { WelcomeSheet } from '../features/auth/WelcomeSheet'
import { useWorkflowSchedule } from '../features/automation/run'
import { useBackgroundWork } from '../features/jobs/background'
import { useAccount } from '../store/useApp'
import { useSim } from '../store/useSim'
import { CommandPalette } from './CommandPalette'
import { hasTabBar } from './nav'
import { NavRail, TabBar } from './TabBar'

// Hiện lại thanh tab trễ một nhịp sau khi rời ô nhập, để nút đang chạm không bị đẩy đi giữa chừng.
function useTyping() {
  const typing = useSim((state) => state.typing)
  const [hidden, setHidden] = useState(typing)
  useEffect(() => {
    if (typing) return setHidden(true)
    const timer = setTimeout(() => setHidden(false), 200)
    return () => clearTimeout(timer)
  }, [typing])
  return hidden
}

// Ô nhập chữ được focus nghĩa là bàn phím ảo đang mở: ẩn thanh tab như các app nhắn tin.
const TEXT_INPUT = /^(text|search|email|url|tel|password|number|date|time|datetime-local|month|week)$/
function isTextEntry(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true
  return target instanceof HTMLInputElement && !target.readOnly && TEXT_INPUT.test(target.type)
}

function useKeyboardWatch() {
  useEffect(() => {
    const set = (typing: boolean) => useSim.getState().set({ typing })
    const onIn = (event: FocusEvent) => isTextEntry(event.target) && set(true)
    const onOut = (event: FocusEvent) => isTextEntry(event.target) && set(false)
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', onOut)
    return () => {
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
  const typing = useTyping()
  useKeyboardWatch()
  useWorkflowSchedule()
  useBackgroundWork()

  // Trò chuyện và Không gian giữ khung khi đổi màn bên trong.
  const pageKey = /^\/(chat|space)/.exec(pathname)?.[0] ?? pathname

  // Đổi màn thì đưa focus vào nội dung cho người dùng bàn phím và trình đọc màn hình.
  useEffect(() => {
    if (!firstRender.current && pathname !== '/chat/thread') mainRef.current?.focus({ preventScroll: true })
    firstRender.current = false
  }, [pathname])

  return (
    <div className="flex h-dvh overflow-hidden">
      <a href="#main-content" className="t-button sr-only z-[70] rounded-full bg-primary px-4 py-3 text-on-primary focus:not-sr-only focus:fixed focus:left-2 focus:top-2">
        Bỏ qua đến nội dung
      </a>
      <NavRail />
      <div className="relative flex min-w-0 flex-1 flex-col" style={{ '--nav-space': hasTabBar(pathname) && !typing ? 'var(--tabbar)' : '0px' } as CSSProperties}>
        <main id="main-content" ref={mainRef} tabIndex={-1} className="min-h-0 flex-1 outline-none">
          <div key={pageKey} className="page-enter h-full">
            <Outlet />
          </div>
        </main>
        {hasTabBar(pathname) && <TabBar hidden={typing} />}
        <OfflineBanner />
      </div>
      <CommandPalette />
      {account && !account.welcomed && <WelcomeSheet />}
    </div>
  )
}
