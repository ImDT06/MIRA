import { ChevronLeft, CircleAlert, RefreshCw } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/Controls'
import { cn } from '../lib/utils'
import { useSim } from '../store/useSim'
import { useToast } from '../store/useToast'

// Khung T5 cho trạng thái đang tải và lỗi; header và thanh tab của màn gốc giữ nguyên.
function SimulatedState({ state }: { state: 'loading' | 'error' }) {
  const set = useSim((sim) => sim.set)
  if (state === 'error') {
    return (
      <EmptyState
        icon={<CircleAlert />}
        text="Mình chưa tải được nội dung. Bạn kiểm tra kết nối mạng rồi thử lại nhé."
        action={
          <Button onClick={() => set({ page: 'normal' })}>
            <RefreshCw size={20} />
            Thử lại
          </Button>
        }
      />
    )
  }
  return (
    <div className="flex flex-col gap-3" role="status" aria-label="Đang tải">
      {['h-36', 'h-[74px]', 'h-[74px]', 'h-[74px]'].map((height, index) => (
        <div key={index} className={cn('animate-pulse rounded-card bg-navy-soft', height)} />
      ))}
    </div>
  )
}

interface ScreenProps {
  title: string
  // Dòng nhỏ phía trên tiêu đề, ví dụ ngày ở Trang chủ.
  eyebrow?: string
  description?: string
  // Có back là màn con: header gọn 56 px. Không có là màn tab: header lớn, thu gọn khi cuộn.
  back?: string
  actions?: ReactNode
  // Phần nằm ngay dưới header, ví dụ ô tìm kiếm.
  top?: ReactNode
  // Dính lên đầu khi cuộn, dùng cho thanh tab con.
  sticky?: ReactNode
  footer?: ReactNode
  fab?: ReactNode
  // Màn cần nhiều chiều ngang như Lịch.
  wide?: boolean
  children: ReactNode
}

// Vùng nút chính cố định ở đáy của khung T4.
export const ActionBar = ({ children }: { children: ReactNode }) => (
  <div className="border-t border-border-default bg-bg-default">
    <div className="mx-auto flex max-w-[720px] flex-col gap-2 px-4 pb-[max(16px,var(--safe-bottom))] pt-3">{children}</div>
  </div>
)

export function Screen({ title, eyebrow, description, back, actions, top, sticky, footer, fab, wide, children }: ScreenProps) {
  const [collapsed, setCollapsed] = useState(false)
  const page = useSim((state) => state.page)

  useEffect(() => {
    document.title = `${title} · MIRA`
  }, [title])

  const width = cn('mx-auto w-full px-4', wide ? 'max-w-[1040px]' : 'max-w-[720px]')

  return (
    <div className="relative flex h-full flex-col">
      {back ? (
        <header className="shrink-0 border-b border-border-default pt-[var(--safe-top)]">
          <div className="mx-auto grid h-14 max-w-[720px] grid-cols-[minmax(44px,1fr)_auto_minmax(44px,1fr)] items-center px-1">
            <Link to={back} aria-label="Quay lại" className="inline-flex size-11 items-center justify-center rounded-full text-text-primary hover:bg-bg-muted">
              <ChevronLeft size={24} aria-hidden="true" />
            </Link>
            <h1 className="t-title truncate text-center">{title}</h1>
            <div className="flex justify-end">{actions}</div>
          </div>
        </header>
      ) : (
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-x-0 top-0 z-20 border-b border-border-default bg-bg-default pt-[var(--safe-top)] transition-opacity duration-150 ease-out',
            collapsed ? 'opacity-100' : 'opacity-0',
          )}
        >
          <p className="t-title flex h-14 items-center justify-center px-14">
            <span className="truncate">{title}</span>
          </p>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto" onScroll={(event) => !back && setCollapsed(event.currentTarget.scrollTop > 56)}>
        {!back && (
          <header className={cn(width, 'pt-[calc(var(--safe-top)+24px)]')}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {eyebrow && <p className="t-small text-text-secondary">{eyebrow}</p>}
                <h1 className="t-h1">{title}</h1>
                {description && <p className="t-small mt-1 text-text-secondary">{description}</p>}
              </div>
              {actions}
            </div>
          </header>
        )}
        {top && <div className={cn(width, 'pt-4')}>{top}</div>}
        {sticky && (
          <div className="sticky top-[calc(var(--safe-top)+56px)] z-10 bg-bg-default">
            <div className={cn(width, 'py-3')}>{sticky}</div>
          </div>
        )}
        {/* Chừa chỗ cho thanh tab nổi: nội dung vẫn cuộn xuống dưới thanh, nhưng mục cuối không bị che. */}
        <div className={cn(width, 'flex flex-col gap-3', sticky ? 'pt-0' : 'pt-4', fab || footer ? 'pb-[calc(var(--nav-space,0px)+96px)]' : 'pb-[calc(var(--nav-space,0px)+24px)]')}>{page === 'normal' ? children : <SimulatedState state={page} />}</div>
      </div>

      {/* Ô nhập như “Hỏi MIRA” nổi ngay trên thanh tab, nền trong suốt để nội dung cuộn bên dưới. */}
      {footer && <div className="pointer-events-none absolute inset-x-0 bottom-[var(--nav-space,0px)] z-20 transition-[bottom] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] bg-linear-to-t from-bg-default from-55% to-transparent pt-6 *:pointer-events-auto">{footer}</div>}
      {fab}
    </div>
  )
}

// Tiêu đề mục trong màn, kèm liên kết bên phải khi cần.
export function SectionHeading({ id, title, action }: { id?: string; title: string; action?: ReactNode }) {
  return (
    <div className="mt-3 flex min-h-8 items-center justify-between gap-2">
      <h2 id={id} className="t-h2">
        {title}
      </h2>
      {action}
    </div>
  )
}

export const linkClass = 't-small inline-flex min-h-11 items-center rounded-tag px-1 font-semibold text-accent hover:underline'

// Nút nổi “+” của Không gian: cách lề và thanh tab 16 px, dịch lên khi snackbar xuất hiện.
export function Fab({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  const lifted = useToast((state) => state.toasts.length > 0)
  const typing = useSim((state) => state.typing)
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'absolute bottom-[calc(var(--nav-space,0px)+16px)] right-4 z-10 inline-flex size-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-float transition-[translate,scale,opacity,background-color] duration-200 ease-out hover:bg-primary-pressed active:scale-95 md:bottom-6 md:right-6',
        lifted && '-translate-y-[60px]',
        typing && 'pointer-events-none scale-75 opacity-0',
      )}
    >
      {children}
    </button>
  )
}
