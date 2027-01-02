import { Check, CircleAlert } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import { cn } from '../../lib/utils'
import { useToast } from '../../store/useToast'

// Snackbar nổi cách mép trên ô nhắn hoặc vùng hành động 12 px (D2.1.2).
export function Toaster() {
  const toasts = useToast((state) => state.toasts)
  const dismiss = useToast((state) => state.dismiss)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const action = pathname === '/chat/thread' ? 88 : pathname.startsWith('/me/automation/') ? 72 : 0
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 z-[60] flex justify-center transition-[bottom] duration-300 ease-glide" style={{ bottom: `calc(var(--dock, var(--safe-bottom)) + ${action + 4}px)` }}>
      {toasts.map((toast) => (
        <div key={toast.id} className={cn('flex min-h-12 w-full max-w-[480px] items-center gap-2 rounded-ctl bg-snack-bg px-4 text-snack-text shadow-float', toast.leaving ? 'snack-out' : 'snack-in pointer-events-auto')} inert={toast.leaving}>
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
