import { Check, CircleAlert } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import { useSim } from '../../store/useSim'
import { useToast } from '../../store/useToast'
import { hasTabBar } from '../../layout/nav'

// Snackbar nổi cách mép trên thanh tab hoặc vùng hành động 12 px (D2.1.2).
export function Toaster() {
  const toasts = useToast((state) => state.toasts)
  const dismiss = useToast((state) => state.dismiss)
  const typing = useSim((state) => state.typing)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const action = pathname === '/' ? 76 : pathname === '/chat/thread' ? 88 : pathname.startsWith('/me/automation/') ? 72 : 0
  const tabbar = hasTabBar(pathname) && !typing ? 'var(--tabbar)' : 'var(--safe-bottom)'
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 z-[60] flex justify-center" style={{ bottom: `calc(${tabbar} + ${action + 12}px)` }}>
      {toasts.map((toast) => (
        <div key={toast.id} className="snack-in pointer-events-auto flex min-h-12 w-full max-w-[480px] items-center gap-2 rounded-ctl bg-snack-bg px-4 text-snack-text shadow-float">
          {toast.kind === 'success' ? <Check size={20} className="shrink-0" aria-hidden="true" /> : <CircleAlert size={20} className="shrink-0" aria-hidden="true" />}
          <span className="t-small flex-1 py-2">{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              className="t-button -mr-2 min-h-11 shrink-0 rounded-full px-3 underline-offset-2 hover:underline focus-visible:outline-snack-text"
              onClick={() => {
                toast.action?.run?.()
                if (toast.action?.to) navigate(toast.action.to)
                // Hoàn tác có thể đã hiện thông báo mới, chỉ đóng đúng thông báo này.
                dismiss(toast.id)
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
